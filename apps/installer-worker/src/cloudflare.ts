import type { CloudflareAccountView } from '@tehrannetwork/shared';

const API_ROOT = 'https://api.cloudflare.com/client/v4';
const API_TIMEOUT_MS = 30_000;

type CfEnvelope<T> = {
  success: boolean;
  result: T;
  result_info?: { page?: number; total_pages?: number };
  errors?: Array<{ code?: number }>;
};

export class CloudflareApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code?: number,
    localCode?: 'token-invalid' | 'd1-quota-exceeded',
  ) {
    super(localCode ?? (status === 403 ? 'insufficient-scope' : 'cloudflare-api-failed'));
    this.name = 'CloudflareApiError';
  }
}

async function readEnvelope<T>(token: string, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set('authorization', `Bearer ${token}`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_ROOT}${path}`, {
      ...init,
      headers,
      // workerd supports only manual/follow. Never forward the bearer token.
      redirect: 'manual',
      signal: controller.signal,
    });
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      throw new Error('api-redirect');
    }
    const body = (await response.json().catch(() => undefined)) as CfEnvelope<T> | undefined;
    // The deadline covers response consumption as well as receipt of headers.
    if (controller.signal.aborted) throw new Error('api-timeout');
    return { response, body };
  } catch {
    // Never expose transport errors, token-bearing request details or upstream text.
    throw new CloudflareApiError(502);
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyApiToken(token: string): Promise<void> {
  const { response, body } = await readEnvelope<{ status?: string }>(token, '/user/tokens/verify');
  if (response.status >= 500) throw new CloudflareApiError(response.status);
  if (!response.ok || !body?.success || body.result?.status !== 'active') {
    throw new CloudflareApiError(response.status || 401, undefined, 'token-invalid');
  }
}

async function cfRequest<T>(
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<{ result: T; resultInfo?: CfEnvelope<T>['result_info'] }> {
  const { response, body } = await readEnvelope<T>(token, path, init);
  if (!response.ok || !body?.success) {
    throw new CloudflareApiError(response.status, body?.errors?.[0]?.code);
  }
  return { result: body.result, resultInfo: body.result_info };
}

export async function listAccounts(token: string): Promise<CloudflareAccountView[]> {
  const accounts: CloudflareAccountView[] = [];
  let page = 1;
  while (true) {
    const { result, resultInfo } = await cfRequest<CloudflareAccountView[]>(
      token,
      `/accounts?per_page=50&page=${page}`,
    );
    accounts.push(...result.map(({ id, name }) => ({ id, name })));
    const totalPages = resultInfo?.total_pages ?? page;
    if (page >= totalPages) break;
    page += 1;
  }
  return accounts;
}

type KvNamespace = { id: string; title: string };

export async function findOrCreateKvNamespace(
  token: string,
  accountId: string,
  workerName: string,
): Promise<KvNamespace> {
  const title = `${workerName}-config`;
  let page = 1;
  while (true) {
    const { result, resultInfo } = await cfRequest<KvNamespace[]>(
      token,
      `/accounts/${encodeURIComponent(accountId)}/storage/kv/namespaces?per_page=100&page=${page}`,
    );
    const existing = result.find((namespace) => namespace.title === title);
    if (existing) return existing;
    const totalPages = resultInfo?.total_pages ?? page;
    if (page >= totalPages) break;
    page += 1;
  }

  const { result } = await cfRequest<KvNamespace>(
    token,
    `/accounts/${encodeURIComponent(accountId)}/storage/kv/namespaces`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title }),
    },
  );
  return result;
}

type D1DatabaseView = { uuid: string; name: string };

export async function findOrCreateD1Database(
  token: string,
  accountId: string,
  workerName: string,
): Promise<D1DatabaseView> {
  const name = `${workerName}-control`;
  try {
    const { result } = await cfRequest<D1DatabaseView[]>(
      token,
      `/accounts/${encodeURIComponent(accountId)}/d1/database?name=${encodeURIComponent(name)}&per_page=100`,
    );
    const existing = result.find((database) => database.name === name);
    if (existing) return existing;
    return (
      await cfRequest<D1DatabaseView>(
        token,
        `/accounts/${encodeURIComponent(accountId)}/d1/database`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name }),
        },
      )
    ).result;
  } catch (error) {
    // D1 uses HTTP 403 for capacity (7406) as well as insufficient access (7403).
    if (error instanceof CloudflareApiError && error.code === 7406) {
      throw new CloudflareApiError(error.status, error.code, 'd1-quota-exceeded');
    }
    throw error;
  }
}

export async function uploadWorkerModule(
  token: string,
  accountId: string,
  workerName: string,
  namespaceId: string,
  databaseId: string,
  source: string,
  adminPassword: string,
  installGeneration: string,
): Promise<void> {
  const metadata = {
    main_module: 'worker.mjs',
    compatibility_date: '2026-09-19',
    bindings: [
      { type: 'kv_namespace', name: 'C', namespace_id: namespaceId },
      { type: 'd1', name: 'DB', database_id: databaseId },
      { type: 'secret_text', name: 'ADMIN_PASSWORD', text: adminPassword },
      { type: 'plain_text', name: 'INSTALL_GENERATION', text: installGeneration },
    ],
  };
  const form = new FormData();
  form.set('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.set(
    'worker.mjs',
    new Blob([source], { type: 'application/javascript+module' }),
    'worker.mjs',
  );
  await cfRequest(
    token,
    `/accounts/${encodeURIComponent(accountId)}/workers/scripts/${encodeURIComponent(workerName)}`,
    { method: 'PUT', body: form },
  );
}

function randomHex(bytes: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (value) =>
    value.toString(16).padStart(2, '0'),
  ).join('');
}

export async function ensureAccountSubdomain(
  token: string,
  accountId: string,
  workerName: string,
): Promise<string> {
  const basePath = `/accounts/${encodeURIComponent(accountId)}/workers/subdomain`;
  try {
    const { result } = await cfRequest<{ subdomain: string }>(token, basePath);
    if (result.subdomain) return result.subdomain;
  } catch (error) {
    if (!(error instanceof CloudflareApiError) || error.status !== 404) throw error;
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const candidate = `tn-${workerName.slice(0, 30)}-${randomHex(3)}`;
    try {
      const { result } = await cfRequest<{ subdomain: string }>(token, basePath, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ subdomain: candidate }),
      });
      return result.subdomain || candidate;
    } catch (error) {
      const collision =
        error instanceof CloudflareApiError && (error.status === 400 || error.status === 409);
      if (!collision || attempt === 2) throw error;
    }
  }
  throw new Error('subdomain-failed');
}

export async function enableScriptSubdomain(
  token: string,
  accountId: string,
  workerName: string,
): Promise<void> {
  await cfRequest(
    token,
    `/accounts/${encodeURIComponent(accountId)}/workers/scripts/${encodeURIComponent(workerName)}/subdomain`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ enabled: true, previews_enabled: false }),
    },
  );
}
