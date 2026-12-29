import { GOODS, FRI, NOVELTY, week } from '../engine/index.ts';
import { avoid, budget, mentions, normal } from './adviser.ts';
import { goodId, join, money, sumCart } from './shop.ts';
import type { Ask, Reply } from './shop.ts';

// На экране остаток всегда положителен. Вычитаем его только в формуле.
const number = (v: number) => v.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
function explainOrder(a: Ask, i: number): Reply {
  const f = a.frame,
    l = week(f.c).days[f.d].lines[i],
    g = GOODS[i];
  const qty = (n: number) => number(n) + ' ' + g.unit;
  const remains =
    l.left > 0 ? 'К привозу останется около ' + qty(l.left) : 'К привозу полка, скорее всего, опустеет';
  const need = l.advice
    ? 'С учётом запаса я бы заказал ' + qty(l.advice)
    : 'Этого хватит даже с запасом. Можно пропустить поставку';
  const mine = l.q === l.advice ? '' : ' После вашей правки в заказе ' + qty(l.q) + '.';
  const detail = {
    title: g.name,
    rows: [
      ['Ожидаемый спрос', number(l.need)],
      ['Запас', '+ ' + number(l.spare)],
      ['Вычитаю остаток', '− ' + number(l.left)],
      [g.pack > 1 ? 'По ' + qty(g.pack) + ' в коробке' : 'Округляю вверх', qty(l.advice)],
      ...(l.q === l.advice ? [] : [['С вашей правкой', qty(l.q)] as [string, string]]),
      ['Закупка', money(l.q * g.cost)],
    ] as [string, string][],
  };
  return { text: remains + '. ' + need.replace(/\.\s*$/, '') + '.' + mine, detail, product: i, source: 'local' };
}

// Для прямого вопроса о количестве расчёт известен до обращения к модели.
export function orderQuestion(a: Ask): Reply | null {
  const f = a.frame;
  if (f.buyer || f.end || !f.draft || f.d > FRI) return null;
  const q = normal(a.question);
  if (!/почему|зачем|столько|откуда|рассчит|посчитал|сколько.*заказ|сколько.*взять|объясни.*заказ/.test(q))
    return null;
  if (/цен[аеыу]|дорог|поставщик|отказ|отмен|поменя|убра|дешев|стоим|прибы|выруч|скидк/.test(q)) return null;
  const ids = mentions(q);
  const i = ids[0] ?? mentions(a.quote)[0];
  return ids.length <= 1 && goodId(i) && i !== NOVELTY ? explainOrder(a, i) : null;
}

// Названия, граммовки и итог показывает чек. В разговоре достаточно пояснить выбор.
export function present(a: Ask, r: Reply): Reply {
  const f = a.frame;
  if (!f.buyer) {
    const i = r.product;
    if (
      goodId(i) &&
      i !== NOVELTY &&
      f.d <= FRI &&
      r.detail &&
      /остат(ок|ка)|к привозу|не хватает|округля|запас/.test(normal(r.text)) &&
      /\d/.test(r.text)
    )
      return explainOrder(a, i);
    return r;
  }
  if (!r.items?.length) return r;
  const items = r.items,
    cap = budget(a),
    excluded = avoid(a);
  const combined = join(f.cart, items),
    spend = sumCart(f, combined);
  const rest = cap !== undefined && cap > spend ? ' До лимита останется ' + money(cap - spend) + '.' : '';
  const byWeight = items.every(l => GOODS[l.i].unit === 'кг');
  if (byWeight) {
    const weight = items.reduce((s, l) => s + l.q, 0);
    if (items.length === 1 && excluded.size && /без |не хочу|исключи|убери/.test(normal(a.question))) {
      const name = GOODS[items[0].i].name.toLowerCase();
      return { ...r, text: 'Тогда вот мой выбор — ' + name + '. Вес можно изменить в корзине.' + rest };
    }
    const forms: Record<string, string> = {
      Яблоки: 'яблок',
      Бананы: 'бананов',
      Лук: 'лука',
      Картофель: 'картофеля',
      Помидоры: 'помидоров',
      Огурцы: 'огурцов',
      'Курица охлаждённая': 'курицы',
    };
    if (items.length === 2 && items.every(x => x.q === 0.5 && forms[GOODS[x.i].name])) {
      const names = items.map(x => forms[GOODS[x.i].name]);
      return { ...r, text: 'Я бы взял по полкило ' + names[0] + ' и ' + names[1] + '.' + rest };
    }
    if (r.source !== 'model')
      return { ...r, text: 'Продаём на вес. Можно начать с ' + number(weight) + ' кг.' + rest };
  }
  if (r.source !== 'model' && items.length === 1 && mentions(a.question).includes(items[0].i))
    return {
      ...r,
      text:
        'Есть на полке. ' +
        (GOODS[items[0].i].unit === 'кг' ? 'Продаём на вес.' : 'Количество можно изменить в корзине.') +
        rest,
    };
  if (f.cart.length && cap !== undefined && r.source !== 'model')
    return { ...r, text: 'Вместе с тем, что уже в корзине, получится ' + money(spend) + '.' + rest };
  return r;
}
