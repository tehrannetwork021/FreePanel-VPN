import type {
  CloudflareAccountView,
  InstallErrorCode,
  InstallRequest,
  InstallResult,
  InstallStage,
} from '@tehrannetwork/shared';
import { validateAdminPassword, validateWorkerName } from './validation';
import {
  CloudflareApiError,
  enableScriptSubdomain,
  ensureAccountSubdomain,
  findOrCreateD1Database,
  findOrCreateKvNamespace,
  listAccounts,
  uploadWorkerModule,
} from './cloudflare';
import {
  EDGE_WORKER_SHA256,
  EDGE_WORKER_SOURCE_BASE64,
  EDGE_WORKER_VERSION,
} from './generated/edgeWorkerArtifact';

export class ProvisionError extends Error {
  constructor(
    public readonly stage: InstallStage,
    public readonly code: InstallErrorCode,
  ) {
    super(code);
    this.name = 'ProvisionError';
  }
}

type Artifact = { source: string; sha256: string; version: string };
type Kv = { id: string; title: string };
type D1 = { uuid: string; name: string };

export type ProvisionDeps = {
  artifact: Artifact;
  listAccounts(token: string): Promise<CloudflareAccountView[]>;
  findOrCreateKvNamespace(token: string, accountId: string, workerName: string): Promise<Kv>;
  findOrCreateD1Database(token: string, accountId: string, workerName: string): Promise<D1>;
  uploadWorkerModule(
    token: string,
    accountId: string,
    workerName: string,
    namespaceId: string,
    databaseId: string,
    source: string,
    adminPassword: string,
    installGeneration: string,
  ): Promise<void>;
  ensureAccountSubdomain(token: string, accountId: string, workerName: string): Promise<string>;
  enableScriptSubdomain(token: string, accountId: string, workerName: string): Promise<void>;
  fetchHealth(
    url: string,
  ): Promise<{ ok: boolean; version?: string; schemaVersion?: number; d1?: boolean }>;
  verifyAdminLogin(url: string, password: string): Promise<boolean>;
  generateInstallGeneration(): string;
  now(): number;
  sleep(ms: number): Promise<void>;
};

async function sha256Hex(source: string): Promise<string> {
  const bytes = new TextEncoder().encode(source);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function verifyArtifact(artifact: Artifact): Promise<string> {
  const source = artifact.source;
  if ((await sha256Hex(source)) !== artifact.sha256) {
    throw new Error('artifact-integrity-failed');
  }
  return source;
}

// Cache only immutable source text. No request, promise, token or I/O object is retained.
let decodedEdgeSource: string | undefined;
function readEdgeSource(): string {
  if (decodedEdgeSource === undefined) {
    const bytes = Uint8Array.from(atob(EDGE_WORKER_SOURCE_BASE64), (char) => char.charCodeAt(0));
    decodedEdgeSource = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  }
  return decodedEdgeSource;
}

export const defaultProvisionDeps: ProvisionDeps = {
  artifact: {
    get source() {
      return readEdgeSource();
    },
    sha256: EDGE_WORKER_SHA256,
    version: EDGE_WORKER_VERSION,
  },
  listAccounts,
  findOrCreateKvNamespace,
  findOrCreateD1Database,
  uploadWorkerModule,
  ensureAccountSubdomain,
  enableScriptSubdomain,
  async fetchHealth(url) {
    const response = await fetch(`${url}/health`, {
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return { ok: false };
    return (await response.json()) as {
      ok: boolean;
      version?: string;
      schemaVersion?: number;
      d1?: boolean;
    };
  },
  async verifyAdminLogin(url, password) {
    const response = await fetch(`${url}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password }),
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok || !response.headers.get('content-type')?.startsWith('application/json')) {
      return false;
    }
    let body: { ok?: boolean; expiresAt?: number } | null;
    try {
      body = (await response.json()) as typeof body;
    } catch {
      return false;
    }
    if (body?.ok !== true || typeof body.expiresAt !== 'number' || body.expiresAt <= Date.now()) {
      return false;
    }
    // A proxy error page or unrelated HTTP 200 cannot prove successful login.
    const cookies = response.headers.getSetCookie();
    const session = cookies.find((cookie) => /^tn_session=[^;]+;/u.test(cookie));
    const csrf = cookies.find((cookie) => /^tn_csrf=[^;]+;/u.test(cookie));
    const secure = (cookie: string | undefined) =>
      cookie !== undefined &&
      /;\s*Secure(?:;|$)/iu.test(cookie) &&
      /;\s*SameSite=Strict(?:;|$)/iu.test(cookie);
    return secure(session) && /;\s*HttpOnly(?:;|$)/iu.test(session!) && secure(csrf);
  },
  generateInstallGeneration: () => crypto.randomUUID(),
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

async function stageCall<T>(
  stage: InstallStage,
  code: InstallErrorCode,
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (
      stage === 'd1' &&
      error instanceof CloudflareApiError &&
      error.message === 'd1-quota-exceeded'
    ) {
      throw new ProvisionError(stage, 'd1-quota-exceeded');
    }
    if (error instanceof CloudflareApiError && error.message === 'insufficient-scope') {
      throw new ProvisionError(stage, 'insufficient-scope');
    }
    throw new ProvisionError(stage, code);
  }
}

export async function provisionPanel(
  accessToken: string,
  request: InstallRequest,
  deps: ProvisionDeps = defaultProvisionDeps,
): Promise<InstallResult> {
  const worker = validateWorkerName(request.workerName);
  if (!worker.ok) throw new ProvisionError('worker', worker.error);
  const password = validateAdminPassword(request.adminPassword);
  if (!password.ok) throw new ProvisionError('secret', password.error);

  const accounts = await stageCall('account', 'invalid-account', () =>
    deps.listAccounts(accessToken),
  );
  if (!accounts.some((account) => account.id === request.accountId)) {
    throw new ProvisionError('account', 'invalid-account');
  }

  let source: string;
  try {
    source = await verifyArtifact(deps.artifact);
  } catch {
    throw new ProvisionError('worker', 'worker-upload-failed');
  }

  const kv = await stageCall('kv', 'kv-failed', () =>
    deps.findOrCreateKvNamespace(accessToken, request.accountId, worker.value),
  );
  const d1 = await stageCall('d1', 'd1-failed', () =>
    deps.findOrCreateD1Database(accessToken, request.accountId, worker.value),
  );
  const installGeneration = deps.generateInstallGeneration();
  await stageCall('worker', 'worker-upload-failed', () =>
    deps.uploadWorkerModule(
      accessToken,
      request.accountId,
      worker.value,
      kv.id,
      d1.uuid,
      source,
      request.adminPassword,
      installGeneration,
    ),
  );

  const subdomain = await stageCall('subdomain', 'subdomain-failed', () =>
    deps.ensureAccountSubdomain(accessToken, request.accountId, worker.value),
  );
  await stageCall('subdomain', 'subdomain-failed', () =>
    deps.enableScriptSubdomain(accessToken, request.accountId, worker.value),
  );

  const workerUrl = `https://${worker.value}.${subdomain}.workers.dev`;
  const deadline = deps.now() + 30_000;
  while (deps.now() < deadline) {
    try {
      const health = await deps.fetchHealth(workerUrl);
      if (
        health.ok &&
        health.version === deps.artifact.version &&
        health.schemaVersion === 1 &&
        health.d1 === true
      ) {
        const loginOk = await deps.verifyAdminLogin(workerUrl, request.adminPassword);
        if (!loginOk) throw new ProvisionError('health', 'health-failed');
        return {
          ok: true,
          workerUrl,
          workerName: worker.value,
          version: deps.artifact.version,
          schemaVersion: health.schemaVersion,
          adminUrl: `${workerUrl}/admin`,
        };
      }
    } catch (error) {
      if (error instanceof ProvisionError) throw error;
      // workers.dev may need a few seconds to become reachable after the upload.
    }
    const remaining = deadline - deps.now();
    if (remaining <= 0) break;
    await deps.sleep(Math.min(1000, remaining));
  }
  throw new ProvisionError('health', 'health-failed');
}
