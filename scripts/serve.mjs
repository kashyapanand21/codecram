// Serves the production build in `out/` with the same headers vercel.json sends,
// so "works locally" means "works with the real security policy".
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = path.join(project, 'out');
const port = Number(process.env.PORT) || 3000;
const config = JSON.parse(await readFile(path.join(project, 'vercel.json'), 'utf8'));
const headers = Object.fromEntries(config.headers[0].headers.map((h) => [h.key, h.value]));
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8',
};

createServer(async (req, res) => {
  let file;
  try {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    file = path.join(root, url.endsWith('/') ? `${url}index.html` : url);
    if (!file.startsWith(root + path.sep)) throw new Error('outside root');
    const body = await readFile(file);
    res.writeHead(200, { ...headers, 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404, headers).end('Not found');
  }
}).listen(port, () => console.log(`Codecram production build: http://localhost:${port}`));
