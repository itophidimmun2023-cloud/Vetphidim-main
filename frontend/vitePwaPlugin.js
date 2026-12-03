import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default function pwaServiceWorkerPlugin() {
  return {
    name: 'phidim-pwa-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle).filter((file) => !file.endsWith('.map'));
      const urls = [
        '/',
        '/index.html',
        '/manifest.webmanifest',
        '/icons/icon-192.png',
        '/icons/icon-512.png',
        ...assets.map((file) => `/${file}`),
      ];
      const cacheVersion = createHash('sha256')
        .update(urls.slice().sort().join('\n'))
        .digest('hex')
        .slice(0, 10);
      const template = fs.readFileSync(path.join(__dirname, 'src', 'service-worker.js'), 'utf8');
      const source = template
        .replace('__CACHE_NAME__', JSON.stringify(`phidim-ai-shell-${cacheVersion}`))
        .replace('__PRECACHE_URLS__', JSON.stringify(urls));

      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}
