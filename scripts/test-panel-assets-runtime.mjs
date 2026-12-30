import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import console from 'node:console';
import { realpathSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(
  realpathSync(resolve('apps/installer-worker/node_modules/wrangler/package.json')),
);
const { Miniflare } = require('miniflare');
const source = await readFile('dist/edge-worker.js', 'utf8');
const runtime = new Miniflare({
  telemetry: { enabled: false },
  workers: [
    {
      config: {
        name: 'panel-assets-runtime',
        type: 'worker',
        compatibilityDate: '2026-09-19',
        manifest: {
          mainModule: 'entry.js',
          modules: {
            'edge-worker.js': { type: 'esm', contents: source },
            'entry.js': {
              type: 'esm',
              contents: `import worker from './edge-worker.js';
// Asset routes need an empty config read, but do not use the control-plane database.
export default {fetch(request, env, ctx) { return worker.fetch(request, {C:{async get(){return null}}}, ctx); }};`,
            },
          },
        },
      },
    },
  ],
});
try {
  const paths = [
    'index.html',
    ...(await readdir('apps/panel/dist/assets')).map((name) => `assets/${name}`),
  ];
  for (const path of paths) {
    const url = `https://runtime.test${path === 'index.html' ? '/admin' : `/panel-assets/${path}`}`;
    const expected = await readFile(`apps/panel/dist/${path}`);
    const responses = await Promise.all(
      Array.from({ length: 3 }, () => runtime.dispatchFetch(url)),
    );
    for (const response of responses) {
      assert.equal(response.status, 200, path);
      assert.equal(response.headers.get('content-encoding'), null);
      assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
      assert.deepEqual(
        Buffer.from(await response.arrayBuffer()),
        expected,
        `UTF-8 bytes differ: ${path}`,
      );
    }
    const head = await runtime.dispatchFetch(url, { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal((await head.arrayBuffer()).byteLength, 0);
  }
  console.log(
    'PASS real workerd: compiled panel HTML/JS/CSS retain exact bytes, CSP and HEAD behavior across concurrent requests',
  );
} finally {
  await runtime.dispose();
}
