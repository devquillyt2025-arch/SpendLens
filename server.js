const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const port = Number(process.env.PORT) || 5173;
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    response.end('Method not allowed');
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400);
    response.end('Bad request');
    return;
  }

  const segments = pathname.split(/[\\/]+/).filter(Boolean);
  if (segments.some(segment => segment.startsWith('.'))) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }

  const filePath = path.resolve(root, `.${pathname}`);
  if (!filePath.startsWith(`${root}${path.sep}`) && filePath !== root) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }

  fs.stat(filePath, (statError, stats) => {
    const resolvedPath = stats && stats.isDirectory()
      ? path.join(filePath, 'index.html')
      : filePath;

    fs.readFile(resolvedPath, (readError, content) => {
      if (statError || readError) {
        response.writeHead(404);
        response.end('Not found');
        return;
      }

      response.writeHead(200, {
        'Content-Type': mimeTypes[path.extname(resolvedPath).toLowerCase()] || 'application/octet-stream',
        'Content-Length': content.length,
        'X-Content-Type-Options': 'nosniff',
      });
      response.end(request.method === 'HEAD' ? undefined : content);
    });
  });
});

function listenOnAvailablePort(candidatePort) {
  const onError = error => {
    server.removeListener('listening', onListening);

    if (error.code === 'EADDRINUSE' && candidatePort < 65535) {
      listenOnAvailablePort(candidatePort + 1);
      return;
    }

    console.error(`Unable to start SpendLens dev server: ${error.message}`);
    process.exitCode = 1;
  };

  const onListening = () => {
    server.removeListener('error', onError);
    const address = server.address();
    console.log(`SpendLens dev server running at http://127.0.0.1:${address.port}`);
  };

  server.once('error', onError);
  server.once('listening', onListening);
  server.listen(candidatePort, '127.0.0.1');
}

listenOnAvailablePort(port);
