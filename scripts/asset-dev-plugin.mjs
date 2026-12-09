import { execFile } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { resolve } from 'node:path';

/** Opt-in local API. No shell or caller-selected executable/paths. */
export function assetDevPlugin({ enabled = process.env.EMBER_ASSET_TOOLS === '1', runner } = {}) {
  const token = randomBytes(32).toString('hex');
  let queue = Promise.resolve();
  return { name: 'ember-asset-tools', apply: 'serve', configureServer(server) {
    if (!enabled) return;
    const run = runner ?? (payload => new Promise((resolveResult, reject) => {
      const child = execFile(process.env.EMBER_ASSET_PYTHON || 'python', [resolve(server.config.root, 'scripts/asset_service.py')],
        { cwd: server.config.root, env: {...process.env, PYTHONUTF8:'1'}, windowsHide: true, timeout: 120000, maxBuffer: 4*1024*1024 },
        (error, stdout) => { try { resolveResult(JSON.parse(stdout)); } catch { reject(new Error(error ? `Local processor failed: ${error.message}` : 'Invalid processor response; check Python/Pillow setup')); } });
      child.stdin.on('error', () => {});
      child.stdin.end(JSON.stringify(payload));
    }));
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith('/__asset-api/')) return next();
      const reply = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(data)); };
      const port = server.httpServer?.address()?.port;
      const sameOrigin = req.headers.origin ? req.headers.origin === `http://${req.headers.host}` : req.headers['sec-fetch-site'] === 'same-origin';
      if (!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress) || ![`localhost:${port}`,`127.0.0.1:${port}`,`[::1]:${port}`].includes(req.headers.host) || !sameOrigin || ['cross-site','same-site'].includes(req.headers['sec-fetch-site'])) return reply(403, {error:'Local same-origin development access required'});
      if (req.url === '/__asset-api/session' && req.method === 'GET') return reply(200, { token });
      const provided = req.headers['x-ember-asset-token'];
      if (req.url !== '/__asset-api/action' || req.method !== 'POST' || typeof provided !== 'string' || !/^[a-f0-9]{64}$/.test(provided) || !timingSafeEqual(Buffer.from(provided),Buffer.from(token)) || !req.headers['content-type']?.startsWith('application/json')) return reply(403, {error:'Authorised development session required'});
      try {
        let body = '';
        for await (const chunk of req) { body += chunk; if (Buffer.byteLength(body)>256*1024) return reply(413,{error:'Configuration too large'}); }
        const payload = JSON.parse(body);
        if (!['describe','save','process','approve','reject','reference','preset','promote','withdraw','reference-check'].includes(payload.action)) return reply(400,{error:'Unknown asset action'});
        const task = queue.then(() => run(payload)); queue = task.catch(() => {});
        const result = await task; reply(result.ok ? 200 : 422,result);
      } catch (error) { reply(400,{error:String(error.message || error)}); }
    });
  }};
}
