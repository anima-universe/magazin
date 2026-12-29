import { orderQuestion, present } from './presentation.ts';
import { GOODS } from '../engine/index.ts';
import { signal } from '@preact/signals';
import { choice, draft, focus, messages, moment, stage } from '../store.ts';
import { analysis, boundary, local, personal } from './adviser.ts';
import type { Ask, Frame, Item, Reply, Turn } from './shop.ts';
import { fits, join, MAX_INPUT, shelves, sumCart, money } from './shop.ts';

export const screen = signal<'door' | 'owner' | 'buyer'>('door');
export const panel = signal<'catalog' | 'cart' | null>(null);
export const shops = signal(50000);
export const consulting = signal(false);
export const basket = signal<Item[]>([]);
export const quote = signal('');
export const status = signal<'' | 'sending' | 'checking' | 'typing'>('');
export const shopTime = signal<Frame | null>(null);
type Entry = Reply & Turn & { id: number; quote?: string; cancelled?: boolean; private?: boolean };
export const owner = signal<Entry[]>([]),
  buyer = signal<Entry[]>([]);
export const message = signal('');
export const thread = () => (screen.value === 'buyer' ? buyer : owner);
let pending: AbortController | null = null,
  serial = 0;
const drafts = { buyer: '', owner: '', door: '' };
export function cancel() {
  pending?.abort();
  if (pending) {
    const list = thread();
    list.value = [...list.value, { me: false, text: 'Ответ остановлен', id: ++serial, cancelled: true }];
  }
  pending = null;
  status.value = '';
}
export function frame(): Frame {
  const { d, evening } = moment.value;
  return {
    d,
    evening,
    focus: focus.value,
    buyer: false,
    c: choice.value,
    end: stage.value === 'end',
    cart: [],
    draft: draft.value !== null,
    shops: shops.value,
  };
}
export function navigate(to: typeof screen.value) {
  cancel();
  drafts[screen.value] = message.value;
  message.value = drafts[to];
  quote.value = '';
  panel.value = null;
  if (to === 'buyer') {
    const next = { ...frame(), buyer: true, focus: null, draft: false },
      prev = shopTime.value;
    if (prev && (prev.d !== next.d || prev.evening !== next.evening || prev.c !== next.c)) {
      const stock = shelves(next);
      basket.value = basket.value.map(l => ({ ...l, q: Math.min(stock[l.i], l.q) })).filter(l => l.q > 0);
      buyer.value = [];
    }
    shopTime.value = next;
  }
  screen.value = to;
}
export function resetTalk() {
  cancel();
  buyer.value = [];
  owner.value = [];
  basket.value = [];
  shopTime.value = null;
  drafts.owner = '';
  drafts.buyer = '';
  message.value = '';
  quote.value = '';
  consulting.value = false;
  shops.value = 50000;
}
export function put(items: Item[]) {
  const next = join(basket.value, items);
  if (!shopTime.value || !fits(shelves(shopTime.value), next)) return false;
  basket.value = next;
  return true;
}
export function contextText() {
  const last = [...messages.value].reverse().find(m => m.kind === 'ray' && !!m.answers);
  if (stage.value === 'end') return 'Итоги вашей недели';
  return last?.kind === 'ray' ? last.text : 'Заказ магазина';
}
function push(entry: Omit<Entry, 'id'>) {
  const list = thread();
  list.value = [...list.value.slice(-69), { ...entry, id: ++serial }];
}
const endpoint = import.meta.env.VITE_RAY_URL || 'https://sadovaya-ray-503201109039.europe-north1.run.app';
async function request(a: Ask, ac: AbortController): Promise<Reply> {
  const r = await fetch(endpoint + '/chat', {
    method: 'POST',
    credentials: 'omit',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    signal: ac.signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(a),
  });
  if (!r.ok || !r.body) throw Error('offline');
  const reader = r.body.getReader(),
    decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop()!;
    for (const line of lines) {
      if (!line || pending !== ac) continue;
      const event = JSON.parse(line);
      if (event.status === 'typing' || event.status === 'checking') status.value = event.status;
      if (event.reply?.text && typeof event.reply.text === 'string') return event.reply;
    }
  }
  throw Error('missing reply');
}

export async function send(text = message.value) {
  const question = text.trim();
  if (!question || question.length > MAX_INPUT || pending || screen.value === 'door') return;
  const shop = screen.value === 'buyer';
  const f = shop ? { ...shopTime.value!, cart: basket.value } : frame();
  const turns = thread()
    .value.filter(t => !t.cancelled && !t.private)
    .slice(-10)
    .map(({ me, text, items }) => ({
      me,
      text: (
        text +
        (items?.length ? ' ' + items.map(l => GOODS[l.i].name).join(', ') + ' · ' + money(sumCart(f, items)) : '')
      ).slice(0, 480),
    }));
  const a = { question, turns, frame: f, quote: (quote.value || (!shop ? contextText() : '')).slice(0, 240) };
  if (!shop) consulting.value = true;
  const sensitive = personal(question);
  push({ me: true, text: sensitive ? 'Личные данные скрыты' : question, quote: quote.value, private: sensitive });
  message.value = '';
  quote.value = '';
  const safe = boundary(a) ?? analysis(a) ?? orderQuestion(a);
  if (safe) {
    push({ ...safe, me: false, private: sensitive });
    return;
  }
  const ac = new AbortController();
  pending = ac;
  status.value = 'sending';
  const deadline = setTimeout(() => ac.abort(), 14500);
  try {
    const reply = await request(a, ac);
    if (pending === ac) push({ ...present(a, reply), me: false });
  } catch {
    if (pending === ac) push({ ...present(a, local(a)), me: false, source: 'offline' });
  } finally {
    clearTimeout(deadline);
    if (pending === ac) {
      status.value = '';
      pending = null;
    }
  }
}
