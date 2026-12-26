#!/usr/bin/env node
// Zero-dependency static server for the standalone folder.
// Usage: node tools/serve.cjs [port]   (default 8080)
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const port = Number(process.argv[2]) || 8080;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.cjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.ae': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.css': 'text/css', '.txt': 'text/plain; charset=utf-8' };
http.createServer((req, res) => {
  let rel = decodeURIComponent((req.url || '/').split('?')[0]);
  if (rel === '/') rel = '/os/AetherOS-Next.html';
  const file = path.resolve(root, '.' + rel);
  if (!file.startsWith(root)) { res.writeHead(403).end('forbidden'); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404).end('not found: ' + rel); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size });
    fs.createReadStream(file).pipe(res);
  });
}).listen(port, () => console.log('Æ Aether standalone → http://localhost:' + port + '/  (Ctrl+C to stop)'));
