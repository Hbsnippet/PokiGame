// node tools/build.mjs            -> dist/ (upload to Poki) and preview/ (test page without ads)
// node tools/build.mjs --serve    -> also serves preview/ on http://localhost:8080
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const css = readFileSync('src/style.css', 'utf8');
const font = readFileSync('node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2').toString('base64');
const face = `@font-face{font-family:"Lilita One";src:url(data:font/woff2;base64,${font}) format("woff2")}\n`;
const html = readFileSync('src/index.html', 'utf8');
const debug = process.argv.includes('--debug');

for (const [dir, preview] of [['dist', false], ['preview', true]]) {
  const { outputFiles } = await build({
    entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020', legalComments: 'inline',
    define: { PREVIEW: String(preview), DEBUG: String(debug) },
  });
  const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const out = html
    .replace('<!--SDK-->', preview ? '' : '<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>')
    .replace('/*CSS*/', () => face + css)
    .replace('/*JS*/', () => js);
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/index.html`, preview ? out : out.replace(/<meta name="claude:search".*\n/, ''));
  console.log(`${dir}/index.html  ${(out.length / 1024).toFixed(0)} KB`);
}
if (process.argv.includes('--serve')) {
  createServer((_, res) => res.setHeader('content-type', 'text/html').end(readFileSync('preview/index.html'))).listen(8080);
  console.log('http://localhost:8080');
}
