import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('embedded panel release contract', () => {
  it('builds panel assets before bundling the edge Worker', () => {
    const root = JSON.parse(readFileSync('package.json', 'utf8')) as {
      scripts: Record<string, string>;
    };
    const build = root.scripts.build ?? '';
    const panel = build.indexOf('@tehrannetwork/panel build');
    const edge = build.indexOf('build:edge-artifact');
    expect(panel).toBeGreaterThanOrEqual(0);
    expect(edge).toBeGreaterThan(panel);
  });

  it('embeds the current real control-plane bundle in the install artifact', () => {
    const outdir = mkdtempSync(join(tmpdir(), 'tn-panel-artifact-test-'));
    try {
      execFileSync(process.execPath, [
        'scripts/build-edge-worker-artifact.mjs',
        '--outdir',
        outdir,
      ]);
      const source = readFileSync(join(outdir, 'dist/edge-worker.js'), 'utf8');
      expect(source).toContain('/panel-assets/');
      for (const text of ['Edge Control Plane', 'Control overview', 'Logs & Security']) {
        expect(source.includes(text)).toBe(false);
      }
      const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
      const packed = [...source.matchAll(/base64: "([A-Za-z0-9+/=]+)"/gu)];
      const expected = readdirSync('apps/panel/dist/assets').map((name) =>
        sha(readFileSync(join('apps/panel/dist/assets', name))),
      );
      expect(
        packed.map((match) => sha(gunzipSync(Buffer.from(match[1], 'base64')))).sort(),
      ).toEqual(expected.sort());
    } finally {
      rmSync(outdir, { recursive: true, force: true });
    }
  });
});
