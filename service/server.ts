import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { decode } from '../src/ray/shop.ts';
import { analysis, boundary } from '../src/ray/adviser.ts';
import { allocate, take } from './meter.ts';
import { chat } from './model.ts';
import { fallback } from './prompt.ts';

const ORIGIN = 'https://anima-universe.github.io';
const usage = new Map<string, { spent: number; expiry: number }>();
function allow(req: IncomingMessage) {
  const net =
    String(req.headers['x-forwarded-for'] || req.socket.remoteAddress)
      .split(',')
      .at(-1)
      ?.trim() || 'unknown';
  const now = Date.now();
  if (usage.size >= 4096) for (const [ip, b] of usage) if (now > b.expiry) usage.delete(ip);
  if (!usage.has(net) && usage.size >= 4096) return false;
  const old = usage.get(net);
  const state = old && old.expiry > now ? old : { spent: 0, expiry: now + 60_000 };
  usage.set(net, state);
  return ++state.spent <= 18;
}

async function serve(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const stop = (code: number) => {
    res.statusCode = code;
    res.end();
  };
  if (req.url === '/health' && req.method === 'GET') return stop(204);
  if (req.url !== '/chat') return stop(404);
  if (req.headers.origin !== ORIGIN) return stop(403);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Origin', ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '3600');
  if (req.method === 'OPTIONS') return stop(204);
  if (req.method !== 'POST' || req.headers['content-type']?.split(';')[0] !== 'application/json') return stop(415);
  if (!allow(req)) return stop(429);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    if ((size += part.length) > 24576) return stop(413);
    chunks.push(part);
  }
  let a;
  try {
    a = decode(JSON.parse(Buffer.concat(chunks).toString()));
  } catch {
    return stop(400);
  }
  if (!a) return stop(400);
  const controller = new AbortController();
  res.once('close', () => controller.abort());
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  function write(o: unknown) {
    if (!res.destroyed) res.write(JSON.stringify(o) + '\n');
  }
  const safe = boundary(a) ?? analysis(a);
  if (safe) {
    write({ reply: { ...safe, source: 'local' } });
    return res.end();
  }
  write({ status: 'checking' });
  const budget = await take(allocate).catch(e => {
    console.warn('meter unavailable', e instanceof Error ? e.message.slice(0, 40) : '');
    return false;
  });
  if (controller.signal.aborted) return;
  const reply = budget
    ? await chat(a, process.env.DEEPINFRA_KEY ?? '', controller.signal, () => write({ status: 'typing' }))
    : fallback(a);
  write({ reply });
  res.end();
}
const server = createServer({ requestTimeout: 12_000, headersTimeout: 8_000 }, (req, res) => {
  void serve(req, res).catch(() => {
    if (!res.headersSent) res.statusCode = 500;
    res.end();
  });
});
server.listen(Number(process.env.PORT ?? 8080), '0.0.0.0');
process.once('SIGTERM', () => server.close());
