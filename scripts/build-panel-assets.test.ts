import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { generatePanelAssets } from './build-panel-assets.mjs';

describe('embedded panel asset generator', () => {
  it('generates deterministic local-only HTML/CSS/JS assets', async () => {
    const root = await mkdtemp(join(tmpdir(), 'tn-panel-assets-'));
    const dist = join(root, 'dist');
    await mkdir(join(dist, 'assets'), { recursive: true });
    await writeFile(
      join(dist, 'index.html'),
      '<!doctype html><link rel="stylesheet" href="/panel-assets/assets/a.css"><script type="module" src="/panel-assets/assets/a.js"></script>',
    );
    await writeFile(join(dist, 'assets/a.css'), '.sentinel{content:"PANEL_SENTINEL"}');
    await writeFile(join(dist, 'assets/a.js'), 'console.log("PANEL_SENTINEL")');
    const output = join(root, 'panelAssets.ts');
    await generatePanelAssets({ distDir: dist, outputFile: output });
    const generated = await readFile(output, 'utf8');
    expect(generated).toContain('PANEL_SENTINEL');
    expect(generated).toContain('/panel-assets/assets/a.js');
    expect(generated).not.toMatch(/https?:\/\//u);
  });

  it('rejects runtime external script/style/font references', async () => {
    const root = await mkdtemp(join(tmpdir(), 'tn-panel-assets-bad-'));
    const dist = join(root, 'dist');
    await mkdir(dist, { recursive: true });
    await writeFile(
      join(dist, 'index.html'),
      '<script src="https://evil.example/app.js"></script>',
    );
    await expect(
      generatePanelAssets({ distDir: dist, outputFile: join(root, 'out.ts') }),
    ).rejects.toThrow(/external-panel-asset/u);
  });

  it('packs panel payloads as deterministic gzip/Base64 without changing UTF-8 bytes', async () => {
    const root = await mkdtemp(join(tmpdir(), 'tn-panel-packed-'));
    const dist = join(root, 'dist');
    await mkdir(join(dist, 'assets'), { recursive: true });
    const html = '<!doctype html><p>سلام 🌍 PANEL_SENTINEL</p>';
    const css = '.sentinel{content:"سلام 🌍 PANEL_SENTINEL"}';
    const js = 'console.log("سلام 🌍 PANEL_SENTINEL")';
    await writeFile(join(dist, 'index.html'), html);
    await writeFile(join(dist, 'assets/a.css'), css);
    await writeFile(join(dist, 'assets/a.js'), js);
    const output = join(root, 'packed.ts');
    await generatePanelAssets({ distDir: dist, outputFile: output, compress: true });
    const generated = await readFile(output, 'utf8');
    expect(generated).not.toContain('PANEL_SENTINEL');
    const index = /PANEL_INDEX_GZIP_BASE64\s*=\s*['"]([A-Za-z0-9+/=]+)['"]/u.exec(generated);
    expect(index).not.toBeNull();
    expect(gunzipSync(Buffer.from(index![1], 'base64'))).toEqual(Buffer.from(html));
    const assets = [...generated.matchAll(/base64:\s*['"]([A-Za-z0-9+/=]+)['"]/gu)];
    expect(assets).toHaveLength(2);
    expect(assets.map((match) => gunzipSync(Buffer.from(match[1], 'base64')))).toEqual([
      Buffer.from(css),
      Buffer.from(js),
    ]);
    await generatePanelAssets({ distDir: dist, outputFile: output, compress: true });
    expect(await readFile(output, 'utf8')).toBe(generated);
  });
});
