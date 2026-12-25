'use strict';

const staticFiles = require('@fastify/static');
const Negotiator = require('negotiator');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { brotliCompressSync, gzipSync, constants: zlibConstants } = require('node:zlib');
const { VERSION } = require('./release');
const { socialPreview, PREVIEW } = require('./social-preview');

// Keep each page's stylesheet and complete module graph on the same client build.
const ASSET_SETTINGS = Object.freeze({ prefix: '/client', worker: 'service-worker.js', hashLength: 20, maxAgeSeconds: 31536000, retiredDirectories:Object.freeze(['compatibility-player']), compressMinBytes: 1024, compressionMinSaving: 32, brotliQuality: 4, gzipLevel: 6 });
const MIME_TYPES = Object.freeze({ '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' });

function installPublicAssets(app, directory, { version = VERSION, publicOrigin = '' } = {}) {
  app.decorateReply('fileMime', null);
  app.register(staticFiles, {
    root: directory, serve: false, index: false, dotfiles: 'deny',
    // Private storage keys have no extension. The upload signature determines their MIME.
    setHeaders(reply) {
      if (reply.fileMime) reply.type(reply.fileMime).header('Cache-Control', 'private, no-store');
    }
  });
  const assets = new Map(), files = new Set();
  function collect(folder, relative = '') {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name.startsWith('.') || !relative && ASSET_SETTINGS.retiredDirectories.includes(entry.name)) continue;
      const name = relative + entry.name, filename = path.join(folder, entry.name);
      if (name === ASSET_SETTINGS.worker) continue;
      if (entry.isDirectory()) collect(filename, name + '/');
      else if (entry.isFile() && !MIME_TYPES[path.extname(name)]) files.add(name);
      else if (entry.isFile() && MIME_TYPES[path.extname(name)]) {
        const bytes = fs.readFileSync(filename);
        const digest = createHash('sha256').update(bytes).digest('hex'), representations = new Map([['identity', { bytes, etag: `"${digest}"` }]]);
        if (bytes.length >= ASSET_SETTINGS.compressMinBytes) {
          const variants = [['br', brotliCompressSync(bytes, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: ASSET_SETTINGS.brotliQuality } })], ['gzip', gzipSync(bytes, { level: ASSET_SETTINGS.gzipLevel })]];
          for (const [encoding, compressed] of variants) if (compressed.length + ASSET_SETTINGS.compressionMinSaving < bytes.length) representations.set(encoding, { bytes: compressed, etag: `"${createHash('sha256').update(compressed).digest('hex')}-${encoding}"` });
        }
        assets.set(name, { bytes, type: MIME_TYPES[path.extname(name)], representations });
      }
    }
  }
  collect(directory);
  const template = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
  const hash = createHash('sha256').update('index.html\0').update(template).update('\0version\0' + version);
  const workerFile = path.join(directory, ASSET_SETTINGS.worker), worker = fs.existsSync(workerFile) ? fs.readFileSync(workerFile) : null;
  if (worker) hash.update('\0worker\0').update(worker);
  for (const [name, asset] of assets) hash.update('\0' + name + '\0').update(asset.bytes);
  const buildId = hash.digest('hex').slice(0, ASSET_SETTINGS.hashLength), prefix = `${ASSET_SETTINGS.prefix}/${buildId}`;
  const versioned = template.replace(/\b(src|href)=(['"])\/([^'"?#]+\.(?:js|css))(?:\?[^'"]*)?\2/g,
    (match, attribute, quote, name) => assets.has(name) ? `${attribute}=${quote}${prefix}/${name}${quote}` : match);
  const metadata = `<meta name="nexus-version" content="${version}"><meta name="nexus-build" content="${buildId}">`;
  const html = versioned.includes('<head>') ? versioned.replace('<head>', '<head>' + metadata) : metadata + versioned;
  const imageFile = path.join(directory, PREVIEW.image.slice(1));
  const imageRevision = fs.existsSync(imageFile) ? createHash('sha256').update(fs.readFileSync(imageFile)).digest('hex').slice(0, 16) : '';

  function sendIndex(req, res) {
    res.headers({ 'Cache-Control': 'no-store', 'X-Nexus-Build': buildId, 'Content-Type': 'text/html; charset=utf-8' });
    res.send(html.replace('<!-- nexus-social-preview -->', socialPreview(req, { origin: publicOrigin, imageRevision })));
  }
  function missing(res, status = 404) {
    return res.status(status).header('Cache-Control', 'no-store').type('text/plain').send('Client asset unavailable. Reload Nexus.');
  }

  app.get('/', sendIndex);
  app.get('/index.html', sendIndex);
  // Browsers reject redirected worker scripts. Keep its root scope stable and
  // revalidate it on every update; it never caches application requests.
  app.all('/' + ASSET_SETTINGS.worker, (req, res) => {
    if (!['GET', 'HEAD'].includes(req.method)) return res.status(405).headers({ Allow: 'GET, HEAD', 'Cache-Control': 'no-store' }).send();
    if (!worker) return missing(res);
    res.headers({ 'Cache-Control': 'no-store', 'Service-Worker-Allowed': '/', 'Content-Type': 'text/javascript; charset=utf-8', 'X-Nexus-Build': buildId });
    res.send(worker);
  });
  app.all(ASSET_SETTINGS.prefix + '/*', (req, res) => {
    if (!['GET', 'HEAD'].includes(req.method)) return res.headers({ Allow: 'GET, HEAD', 'Cache-Control': 'no-store' }).status(405).send();
    let pathname;
    try { pathname = decodeURIComponent(req.raw.url.split('?')[0].slice(ASSET_SETTINGS.prefix.length)); } catch { return missing(res, 400); }
    const match = pathname.match(/^\/([^/]+)\/(.+)$/);
    if (!match || match[1] !== buildId) return missing(res);
    const asset = assets.get(match[2]);
    if (!asset) return missing(res);
    res.header('Vary', 'Accept-Encoding');
    const encoding = new Negotiator(req.raw).encoding(['br', 'gzip', 'identity'].filter(value => asset.representations.has(value)));
    if (!encoding) return res.status(406).header('Cache-Control', 'no-store').send();
    const representation = asset.representations.get(encoding);
    res.headers({ 'Cache-Control': `public, max-age=${ASSET_SETTINGS.maxAgeSeconds}, immutable`,
      'X-Nexus-Build': buildId, 'Content-Type': asset.type, ETag: representation.etag });
    if (encoding !== 'identity') res.header('Content-Encoding', encoding);
    const tags = req.headers['if-none-match']?.split(',').map(tag => tag.trim().replace(/^W\//, ''));
    if (tags?.includes('*') || tags?.includes(representation.etag)) return res.status(304).send();
    res.send(representation.bytes);
  });
  // Old entry URLs migrate to the current build; relative ESM imports retain its prefix.
  app.get('/*', (req, res) => {
    const name = req.params['*'];
    if (name.split('/').some(part => part.startsWith('.')) || name.includes('\\')) return missing(res);
    if (assets.has(name)) return res.header('Cache-Control', 'no-store').redirect(`${prefix}/${name}`, 307);
    if (files.has(name)) {
      const immutable = name.startsWith('assets/emoji/twemoji-17.0.3/');
      return res.sendFile(name, { immutable, maxAge: immutable ? '1y' : 0 });
    }
    // Never serve the SPA shell as an image, script, private file or removed player.
    if (/^(?:assets|files|client|api|compatibility-player)(?:\/|$)/.test(name) || path.extname(name)) return missing(res);
    return sendIndex(req, res);
  });
  return Object.freeze({ buildId, prefix, sendIndex });
}

module.exports = { installPublicAssets, ASSET_SETTINGS };
