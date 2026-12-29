// Неделя по дням: что происходит, о чём спрашивает Рэй и зачем это магазину.
import type { ComponentChildren } from 'preact';
import { ALL_NO, ALL_YES, DISCOUNT, FRI, GOODS, LIMIT, MILK, MON, NOVELTY, SAT, SUN, THU, TUE, WED, YOGURT, forecast, week } from './engine/index.ts';
import type { Choice } from './engine/index.ts';
import { choice, draft, focus, life, messages, moment, note, product, shelfOpen, skipped, stage } from './store.ts';
import type { Message, Note } from './store.ts';
import { rub } from './format.ts';
import { calm } from './calm.ts';
import { Order } from './ui/Order.tsx';
import { Strip } from './ui/Shelf.tsx';
import { Heat, Leftover, Offer, PriceCut } from './ui/Cards.tsx';

const NAMES = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];

const NOTES = {
  order: {
    title: 'Совет, который можно проверить',
    text: 'Владельцы не верят цифрам, взятым из воздуха. Поэтому за каждой цифрой Рэя стоит расчёт: продажи, остаток, запас. Не согласны – поправьте прямо в карточке товара.',
  },
  limit: {
    title: 'Доверие растёт постепенно',
    text: 'Сначала владелец смотрит каждый заказ. Потом отпускает мелкие, а крупные проверяет сам. Границу ставит он, а не программа.',
  },
  milk: {
    title: 'Чего не видит обычный автозаказ',
    text: 'В программе молоко есть, а на полке его нет: разбилось, украли, пробили не тот товар. Автозаказ поверит программе и молока не привезёт. Рэй следит за продажами и замечает, что товар перестали брать.',
  },
  fresh: {
    title: 'Новинка без страха',
    text: 'Товар поставщику не вернёшь, поэтому пробовать новое страшно. А здесь риск – одна упаковка, тысяча рублей. Что предложить, Рэй видит по магазинам рядом: чем их больше, тем точнее совет.',
  },
  heat: {
    title: 'Крупное решение – за владельцем',
    text: 'В жару холодное берут почти в полтора раза чаще, и Рэй помнит про погоду. Но платит владелец, поэтому крупный заказ без его «да» не уйдёт.',
  },
  sale: {
    title: 'Лучше дешевле, чем в мусор',
    text: 'До конца срока три дня. За это время по обычной цене купят меньше половины, остальное пришлось бы выбросить. Скидка возвращает деньги, которые уже потрачены на закупку.',
  },
  rest: {
    title: 'Молчать тоже надо уметь',
    text: 'Вопросов нет, и Рэй не отвлекает. Владелец сам стоит за прилавком, его время дороже.',
  },
  again: {
    title: 'Решает не мнение, а продажи',
    text: 'Четыре дня показали, берут новинку или нет. Нужное остаётся на полке, ненужное уходит. Так ассортимент каждую неделю становится чуть лучше.',
  },
  later: {
    title: 'Отказ – тоже ответ',
    text: 'Рэй его помнит и сырники больше не предлагает. Но раз в неделю приносит новую идею: без новинок полка стоит на месте.',
  },
  end: {
    kicker: 'Как это посчитано',
    title: 'Откуда взялась польза',
    text: 'Расчёт проживает эту же неделю ещё раз, но без одного ответа. Разница в заработке и есть его польза. Неделя обычная: из тысячи посчитанных она ближе всех к средней.',
  },
} satisfies Record<string, Note>;

const wait = (ms: number): Promise<void> => new Promise(r => setTimeout(r, calm ? 0 : ms));
let id = 0;

type NewMessage = Message extends infer M ? M extends Message ? Omit<M, 'id'> : never : never;
const add = (m: NewMessage): number => {
  id++;
  messages.value = [...messages.value, { ...m, id } as Message];
  return id;
};
const drop = (gone: number): void => { messages.value = messages.value.filter(m => m.id !== gone); };
const change = (at: number, part: object): void => {
  messages.value = messages.value.map(m => m.id === at ? { ...m, ...part } as Message : m);
};

interface Extra { extra?: ComponentChildren; wide?: boolean; note?: Note }

async function say(text: string, more: Extra = {}): Promise<number> {
  const typing = add({ kind: 'typing' });
  await wait(620);
  drop(typing);
  if (more.note) note.value = more.note;
  return add({ kind: 'ray', text, ...more });
}

/** Вопрос с кнопками. Отдаёт номер ответа; ответ владельца встаёт справа. */
async function ask(text: string, answers: string[], more: Extra = {}): Promise<number> {
  const at = await say(text, more);
  const k = await new Promise<number>(answer => change(at, { answers, answer }));
  change(at, { answers: undefined, answer: undefined });
  add({ kind: 'me', text: answers[k] });
  await wait(260);
  return k;
}
const agree = async (text: string, yes: string, no: string, more?: Extra): Promise<boolean> => await ask(text, [yes, no], more) === 0;

function morning(d: number, time: string, evening = false): void {
  moment.value = { d, evening };
  focus.value = null;
  add({ kind: 'time', text: `${NAMES[d]}, ${time}` });
}
/** Вечер дня. auto – заказ меньше лимита, и Рэй отправил его сам. */
async function evening(d: number, auto = false): Promise<void> {
  await wait(480);
  moment.value = { d, evening: true };
  focus.value = null;
  add({ kind: 'evening', d, auto });
  await wait(1150);
}
const decide = (part: Partial<Choice>): void => { choice.value = { ...choice.value, ...part }; };

async function order(d: number, title: string, text: string, more?: Extra): Promise<void> {
  draft.value = d;
  await ask(text, ['Отправить'], { extra: <Order d={d} title={title} />, wide: true, ...more });
  draft.value = null;
}

function reset(): void {
  choice.value = ALL_NO; messages.value = []; note.value = null; focus.value = null;
  product.value = null; shelfOpen.value = false; draft.value = null; skipped.value = false;
}

function finish(): void {
  note.value = NOTES.end;
  stage.value = 'end';
}

/** Для тех, кому некогда: сразу итог недели, в которой на всё ответили «да». */
export function skip(): void {
  reset();
  choice.value = ALL_YES; skipped.value = true;
  moment.value = { d: SUN, evening: true };
  finish();
}

export async function play(): Promise<void> {
  reset();
  stage.value = 'week';
  let every = false;

  // ── Понедельник: заказ и лимит ──
  morning(MON, '9:00');
  await say('Доброе утро! Я Рэй, ваш управляющий.');
  await order(MON, 'Заказ на вторник', 'Посчитал, что привезти завтра.', { note: NOTES.order });
  every = !await agree(`Отправил, привезут утром. Присылать вам каждый заказ? Или только те, что дороже ${rub(LIMIT)}?`, 'Только крупные', 'Каждый', { note: NOTES.limit });
  await evening(MON);

  // ── Вторник: в программе молоко есть, на полке его нет ──
  const tue = life.value.days[TUE];
  const sold = tue.sold[MILK], more = tue.short.find(x => x.i === MILK)?.q ?? 0;
  const hour = Math.min(21, Math.ceil(8 + 14 * sold / Math.max(1, sold + more)) + 2);
  morning(TUE, `${hour}:00`, true);
  focus.value = MILK;
  const milk = await agree(
    `Странно с молоком. По программе на полке ${tue.book[MILK] - sold} пачек, а за два часа никто не взял ни одной. Обычно за это время уходит пять.\n\nПосмотрите, пожалуйста, на полку.`,
    'Молока нет', 'Всё на месте', { extra: <Strip items={[1, MILK, YOGURT, 3, 4]} />, note: NOTES.milk });
  decide({ milk });
  await say(milk ? `Так и думал. Поправил остаток и заказал на завтра ${life.value.days[TUE].lines[MILK].q} пачек.` : 'Хорошо, остаток не трогаю.');
  if (every) await order(TUE, 'Заказ на среду', 'Заказ на среду готов.');
  await evening(TUE, !every);

  // ── Среда: новинка одной упаковкой ──
  morning(WED, '9:00');
  focus.value = NOVELTY;
  const g = GOODS[NOVELTY];
  const fresh = await agree(
    'Есть идея: сырники. В магазинах рядом их берут, а у вас их нет.\n\nВозьмём одну упаковку? Платить через 40 дней, а понравились они или нет, увидим к воскресенью.',
    'Попробуем', 'Не надо', { extra: <Offer />, note: NOTES.fresh });
  decide({ fresh });
  await say(fresh ? 'Беру одну. В воскресенье расскажу, как пошли.' : 'Понял, не берём.');
  if (every) await order(WED, 'Заказ на четверг', 'Заказ на четверг готов.');
  await evening(WED, !every);

  // ── Четверг: заказ на три дня, лимит и жара ──
  morning(THU, '9:00');
  const plain = week({ ...choice.value, heat: false }).days[THU], hot = week({ ...choice.value, heat: true }).days[THU];
  const heat = await agree(
    `По выходным не возят, поэтому заказываю сразу на три дня. Вышло ${rub(plain.orderSum)}${every ? '.' : ', это больше вашего лимита.'}\n\nИ ещё: в субботу обещают +29°. Добавить холодного на ${rub(hot.orderSum - plain.orderSum)}?`,
    'Добавить', 'Как обычно', { extra: <Heat plain={plain} hot={hot} />, wide: true, note: NOTES.heat });
  decide({ heat });
  if (every) await order(THU, 'Заказ на пятницу и выходные', 'Вот что получилось.');
  else await say(heat ? 'Отправил с запасом.' : 'Отправил как обычно.');
  await evening(THU);

  // ── Пятница: выходит срок ──
  morning(FRI, '9:00');
  focus.value = YOGURT;
  const y = GOODS[YOGURT], have = life.value.days[FRI].morning[YOGURT];
  const expect = Math.round(forecast(YOGURT, FRI) + forecast(YOGURT, SAT) + forecast(YOGURT, SUN));
  const cheap = await agree(
    `У йогурта в воскресенье кончается срок. Осталось ${have}, а по обычной цене купят штук ${expect}.\n\nПоставим ${rub(y.price * (1 - DISCOUNT))} вместо ${rub(y.price)}?`,
    'Поставить', 'Не надо', { extra: <PriceCut have={have} expect={expect} />, note: NOTES.sale });
  decide({ sale: cheap });
  await say(cheap ? 'Новый ценник готов, распечатайте и поставьте.' : 'Хорошо, цену не трогаю.');
  if (every) await order(FRI, 'Заказ на понедельник', 'Заказ на понедельник готов.');
  await evening(FRI, !every);

  morning(SAT, '9:00');
  await say('Сегодня вопросов нет. Отдыхайте.', { note: NOTES.rest });
  await evening(SAT);

  // ── Воскресенье: повторить или убрать ──
  morning(SUN, '20:00', true);
  if (choice.value.fresh) {
    focus.value = NOVELTY;
    const got = life.value.days.reduce((s, x) => s + (x.sold[NOVELTY] ?? 0), 0);
    const month = Math.round(got / 4 * 30 * (g.price - g.cost) / 100) * 100;
    const keep = await agree(`Сырники за четыре дня: привезли ${g.pack}, купили ${got}. За месяц это около ${rub(month)} заработка. Повторить заказ?`,
      'Повторить', 'Убрать', { extra: <Leftover got={got} />, note: NOTES.again });
    await say(keep ? 'Повторю. Завтра в 9:00 пришлю новый заказ.' : 'Убрал. Завтра в 9:00 пришлю новый заказ.');
  } else {
    const later = await agree('Завтра собираю заказ на новую неделю. Попробуем одну новинку, одной упаковкой?', 'Давайте', 'Пока нет', { note: NOTES.later });
    await say(later ? 'Записал. Завтра в 9:00 пришлю заказ с ней.' : 'Хорошо. Завтра в 9:00 пришлю заказ без неё.');
  }
  await evening(SUN);
  finish();
}
