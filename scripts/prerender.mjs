import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

// The Vite server bundle imports React and React Router from node_modules.
process.env.NODE_ENV = 'production';
const { render, noteRoutes } = await import('../build/ssr/entry-server.js');
const { source, include } = JSON.parse(await readFile('prerender.config.json', 'utf8'));
const template = await readFile(join(source, 'index.html'), 'utf8');
const root = '<div id="root"></div>';
if (!template.includes(root)) throw new Error('Missing React root in the built index.html');

for (const route of new Set([...include, '/404.html', ...noteRoutes])) {
  const markup = await render(route);
  let html = template.replace(root, () => `<div id="root" data-prerendered="true">${markup}</div>`);
  if (route === '/404.html') {
    html = html.replace(/<title>.*?<\/title>/, '<title>404 - Page not found | Bernhard Hayden</title>');
  }
  const file = join(source, route, route.endsWith('.html') ? '' : 'index.html');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}
