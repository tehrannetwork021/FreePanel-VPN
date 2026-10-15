import { PANEL_GZIP_ASSETS, PANEL_INDEX_GZIP_BASE64 } from '../generated/panelAssets';

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};

function response(
  body: BodyInit | null,
  status: number,
  contentType: string,
  cacheControl: string,
): Response {
  return new Response(body, {
    status,
    headers: {
      ...SECURITY_HEADERS,
      'content-type': contentType,
      'cache-control': cacheControl,
    },
  });
}

function unpack(base64: string): ReadableStream<Uint8Array> {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  // Each response owns its stream; no request-bound I/O is cached between requests.
  return new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
}

export function handlePanelAssetRoute(request: Request): Response | null {
  const { pathname } = new URL(request.url);
  const isAdmin = pathname === '/admin' || pathname === '/admin/';
  const isAsset = pathname.startsWith('/panel-assets/');
  if (!isAdmin && !isAsset) return null;

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return response('Method not allowed', 405, 'text/plain; charset=utf-8', 'no-store');
  }
  const bodyAllowed = request.method === 'GET';
  if (isAdmin) {
    return response(
      bodyAllowed ? unpack(PANEL_INDEX_GZIP_BASE64) : null,
      200,
      'text/html; charset=utf-8',
      'no-store',
    );
  }

  const asset = PANEL_GZIP_ASSETS[pathname];
  if (!asset) {
    return response('Not found', 404, 'text/plain; charset=utf-8', 'no-store');
  }
  return response(
    bodyAllowed ? unpack(asset.base64) : null,
    200,
    asset.contentType,
    'public, max-age=31536000, immutable',
  );
}
