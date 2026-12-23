// node tools/build.mjs            -> dist/, preview/ and docs/
// node tools/build.mjs --serve    -> also serves preview/ on http://localhost:8080
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const css = readFileSync('src/style.css', 'utf8');
const font = readFileSync('node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2').toString('base64');
const face = `@font-face{font-family:"Lilita One";src:url(data:font/woff2;base64,${font}) format("woff2")}\n`;
const html = readFileSync('src/index.html', 'utf8');
const debug = process.argv.includes('--debug');

// Vercel sets this while building. Link previews need the full address.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = host ? `https://${host}/` : 'https://hbsnippet.github.io/PokiGame/';
const about = 'Swing a wrecking ball, smash the whole town and flatten the giant landmark. Free to play in your browser.';
const HEAD = {
  poki: '<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>',
  preview: '',
  web: `<meta name="description" content="${about}">
<meta property="og:title" content="Wreckoon">
<meta property="og:description" content="${about}">
<meta property="og:url" content="${site}">
<meta property="og:image" content="${site}cover.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="icon.svg">`,
};
// dist: upload to Poki. preview: test page. docs: the public page served by GitHub Pages.
for (const [dir, target] of [['dist', 'poki'], ['preview', 'preview'], ['docs', 'web']]) {
  if (debug && target === 'web' && !process.argv.includes('--web')) continue; // never leave a debug build in docs/
  const { outputFiles } = await build({
    entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020', legalComments: 'inline',
    define: { TARGET: JSON.stringify(target), DEBUG: String(debug) },
  });
  const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  let out = html
    .replace('<!--SDK-->', () => HEAD[target])
    .replace('/*CSS*/', () => face + css)
    .replace('/*JS*/', () => js);
  if (target !== 'preview') out = out.replace(/<meta name="claude:search".*\n/, '');
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/index.html`, out);
  console.log(`${dir}/index.html  ${(out.length / 1024).toFixed(0)} KB`);
}
if (process.argv.includes('--serve')) {
  createServer((_, res) => res.setHeader('content-type', 'text/html').end(readFileSync('preview/index.html'))).listen(8080);
  console.log('http://localhost:8080');
}
