import { describe, expect, it } from 'vitest';
import { handlePanelAssetRoute } from './panelAssets';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

describe('embedded panel assets', () => {
  it('serves exact built UTF-8 bytes through independent response streams', async () => {
    const dist = new URL('../../../../apps/panel/dist/', import.meta.url);
    const paths = [
      'index.html',
      ...(await readdir(new URL('assets/', dist))).map((name) => `assets/${name}`),
    ];
    for (const path of paths) {
      const url = `https://edge.example${path === 'index.html' ? '/admin' : `/panel-assets/${path}`}`;
      const expected = await readFile(fileURLToPath(new URL(path, dist)));
      const responses = [
        handlePanelAssetRoute(new Request(url)),
        handlePanelAssetRoute(new Request(url)),
      ];
      const bodies = await Promise.all(
        responses.map(async (res) => new Uint8Array(await res!.arrayBuffer())),
      );
      expect(bodies[0]).toEqual(new Uint8Array(expected));
      expect(bodies[1]).toEqual(new Uint8Array(expected));
      expect(handlePanelAssetRoute(new Request(url, { method: 'HEAD' }))?.body).toBeNull();
    }
  });
  it('serves /admin with locked-down no-store headers and rejects non-GET', () => {
    const response = handlePanelAssetRoute(new Request('https://edge.example/admin'));
    expect(response?.status).toBe(200);
    expect(response?.headers.get('content-type')).toContain('text/html');
    expect(response?.headers.get('cache-control')).toBe('no-store');
    expect(response?.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(response?.headers.get('referrer-policy')).toBe('no-referrer');
    expect(response?.headers.get('x-content-type-options')).toBe('nosniff');
    expect(
      handlePanelAssetRoute(new Request('https://edge.example/admin', { method: 'POST' }))?.status,
    ).toBe(405);
  });

  it('returns immutable asset responses only for generated panel paths', () => {
    const missing = handlePanelAssetRoute(
      new Request('https://edge.example/panel-assets/missing.js'),
    );
    expect(missing?.status).toBe(404);
    expect(missing?.headers.get('cache-control')).toBe('no-store');
    expect(handlePanelAssetRoute(new Request('https://edge.example/elsewhere'))).toBeNull();
  });
});
