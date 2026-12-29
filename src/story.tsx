// Неделя по дням: что происходит, о чём спрашивает Рэй и зачем это магазину.
import type { ComponentChildren } from 'preact';
import {
  ALL_NO,
  ALL_YES,
  DISCOUNT,
  FRI,
  GOODS,
  LIMIT,
  MILK,
  MON,
  NOVELTY,
  SAT,
  SUN,
  THU,
  TUE,
  WED,
  YOGURT,
  forecast,
  week,
} from './engine/index.ts';
import type { Choice } from './engine/index.ts';
import { choice, draft, focus, life, messages, moment, note, product, repeatTrial, shelfOpen, skipped, stage } from './store.ts';
import type { Message, Note } from './store.ts';
import { plural, rub } from './format.ts';
import { calm } from './calm.ts';
import { Order } from './ui/Order.tsx';
import { Strip } from './ui/Shelf.tsx';
import { Heat, Leftover, Offer, PriceCut } from './ui/Cards.tsx';

const NAMES = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];

const NOTES = {
  order: {
    title: 'Совет, который можно проверить',
    text: 'Откройте строку товара. Рэй покажет продажи, остаток и запас до следующей поставки. Количество можно изменить перед отправкой.',
  },
  limit: {
    title: 'Доверие растёт постепенно',
    text: 'Сначала владелец смотрит каждый заказ. Потом отпускает мелкие, а крупные проверяет сам. Границу ставит он, а не программа.',
  },
  milk: {
    title: 'Чего не видит обычный автозаказ',
    text: 'Если реальный остаток меньше учётного, автозаказ привезёт слишком мало. Рэй просит сверить полку. Чтобы выяснить причину расхождения, одной кассовой истории мало.',
  },
  fresh: {
    title: 'Новинка без страха',
    text: 'Смотрим, что покупают в магазинах рядом. Начинаем с одной коробки. Если никто не возьмёт сырники до конца срока, магазин потеряет стоимость коробки.',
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
    title: 'Что показала пробная партия',
    text: 'Четырёх дней мало для точного прогноза. Посмотрите, сколько упаковок осталось на полке. После итогов недели можно изменить прогноз спроса в разделе «Магазины».',
  },
  later: {
    title: 'Отказ – тоже ответ',
    text: 'Рэй запоминает отказ. Если сейчас важнее работать с текущим ассортиментом, новые позиции могут подождать.',
  },
  end: {
    kicker: 'Как это посчитано',
    title: 'Откуда взялась польза',
    text: 'Сравниваем с той же неделей без изменений. По очереди учитываем принятые советы, затем ручные правки. У отказов показываем, что изменилось бы при согласии.',
  },
} satisfies Record<string, Note>;

const wait = (ms: number): Promise<void> => new Promise(r => setTimeout(r, calm ? 0 : ms));
let id = 0;

type NewMessage = Message extends infer M ? (M extends Message ? Omit<M, 'id'> : never) : never;
const add = (m: NewMessage): number => {
  id++;
  messages.value = [...messages.value, { ...m, id } as Message];
  return id;
};
const drop = (gone: number): void => {
  messages.value = messages.value.filter(m => m.id !== gone);
};
const change = (at: number, part: object): void => {
  messages.value = messages.value.map(m => (m.id === at ? ({ ...m, ...part } as Message) : m));
};

interface Extra {
  extra?: ComponentChildren;
  wide?: boolean;
  note?: Note;
}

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
const agree = async (text: string, yes: string, no: string, more?: Extra): Promise<boolean> =>
  (await ask(text, [yes, no], more)) === 0;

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
const decide = (part: Partial<Choice>): void => {
  choice.value = { ...choice.value, ...part };
};

async function order(d: number, title: string, text: string, more?: Extra): Promise<void> {
  draft.value = d;
  await ask(text, ['Отправить'], { extra: <Order d={d} title={title} />, wide: true, ...more });
  draft.value = null;
}

function reset(): void {
  choice.value = ALL_NO;
  repeatTrial.value = undefined;
  messages.value = [];
  note.value = null;
  focus.value = null;
  product.value = null;
  shelfOpen.value = false;
  draft.value = null;
  skipped.value = false;
}

function finish(): void {
  note.value = NOTES.end;
  stage.value = 'end';
}

/** Для тех, кому некогда: сразу итог недели, в которой на всё ответили «да». */
export function skip(): void {
  reset();
  choice.value = ALL_YES;
  skipped.value = true;
  moment.value = { d: SUN, evening: true };
  finish();
}

export async function play(): Promise<void> {
  reset();
  stage.value = 'week';
  let every = false;

  // ── Понедельник: заказ и лимит ──
  morning(MON, '9:00');
  await say('Доброе утро! Я Рэй. Могу объяснить любую строчку заказа. Спросите, например, почему столько курицы.');
  await order(MON, 'Заказ на вторник', 'Вот что я предлагаю привезти завтра.', { note: NOTES.order });
  every = !(await agree(
    `Отправил, привезут утром. Присылать вам каждый заказ? Или только те, что дороже ${rub(LIMIT)}?`,
    'Только крупные',
    'Каждый',
    { note: NOTES.limit }
  ));
  await evening(MON);

  // ── Вторник: в программе молоко есть, на полке его нет ──
  const tue = life.value.days[TUE];
  const sold = tue.sold[MILK],
    more = tue.short.find(x => x.i === MILK)?.q ?? 0;
  const hour = Math.min(21, Math.ceil(8 + (14 * sold) / Math.max(1, sold + more)) + 2);
  morning(TUE, `${hour}:00`, true);
  focus.value = MILK;
  const actual = tue.evening[MILK];
  const milk = await agree(
    actual
      ? `После пересчёта на полке ${actual} шт. молока, в учёте — ${tue.book[MILK] - sold}. Исправим остаток перед заказом?`
      : `Странно с молоком. По программе на полке ${tue.book[MILK] - sold} пачек, а за два часа никто не взял ни одной. Обычно за это время уходит пять.\n\nПосмотрите, пожалуйста, на полку.`,
    actual ? 'Исправить' : 'Молока нет',
    actual ? 'Оставить' : 'Всё на месте',
    { extra: <Strip items={[1, MILK, YOGURT, 3, 4]} />, note: NOTES.milk }
  );
  decide({ milk });
  await say(
    milk
      ? `Спасибо. Поправил остаток, в заказе на завтра ${life.value.days[TUE].lines[MILK].q} шт.`
      : 'Хорошо, остаток не трогаю.'
  );
  if (every) await order(TUE, 'Заказ на среду', 'Заказ на среду готов.');
  await evening(TUE, !every);

  // ── Среда: одна коробка на пробу ──
  morning(WED, '9:00');
  focus.value = NOVELTY;
  const g = GOODS[NOVELTY];
  const fresh = await agree(
    `В магазинах рядом берут сырники. У нас их ещё не было.\n\nВозьмём на пробу коробку из ${g.pack} упаковок? Платить через 40 дней. В воскресенье скажу, сколько купили.`,
    'Попробуем',
    'Не надо',
    { extra: <Offer />, note: NOTES.fresh }
  );
  decide({ fresh });
  await say(fresh ? 'Добавил коробку в заказ на четверг.' : 'Понял, не берём.');
  if (every) await order(WED, 'Заказ на четверг', 'Заказ на четверг готов.');
  await evening(WED, !every);

  // ── Четверг: заказ на три дня, лимит и жара ──
  morning(THU, '9:00');
  const plain = week({ ...choice.value, heat: false }).days[THU],
    hot = week({ ...choice.value, heat: true }).days[THU];
  const heat = await agree(
    `По выходным не возят, поэтому заказываю сразу на три дня. Вышло ${rub(plain.orderSum)}${every ? '.' : ', это больше вашего лимита.'}\n\nВ субботу обещают +29°. Добавить холодного на ${rub(hot.orderSum - plain.orderSum)}?`,
    'Добавить',
    'Как обычно',
    { extra: <Heat plain={plain} hot={hot} />, wide: true, note: NOTES.heat }
  );
  decide({ heat });
  if (every) await order(THU, 'Заказ на пятницу и выходные', 'Вот что получилось.');
  else await say(heat ? 'Отправил с запасом.' : 'Отправил как обычно.');
  await evening(THU);

  // ── Пятница: выходит срок ──
  morning(FRI, '9:00');
  focus.value = YOGURT;
  const y = GOODS[YOGURT],
    have = life.value.days[FRI].morning[YOGURT];
  const expect = Math.round(forecast(YOGURT, FRI) + forecast(YOGURT, SAT) + forecast(YOGURT, SUN));
  const cheap = await agree(
    `У йогурта в воскресенье кончается срок. Осталось ${have}, а по обычной цене купят штук ${expect}.\n\nПоставим ${rub(y.price * (1 - DISCOUNT))} вместо ${rub(y.price)}?`,
    'Поставить',
    'Не надо',
    { extra: <PriceCut have={have} expect={expect} />, note: NOTES.sale }
  );
  decide({ sale: cheap });
  await say(cheap ? 'Новый ценник готов, распечатайте и поставьте.' : 'Хорошо, цену не трогаю.');
  if (every) await order(FRI, 'Заказ на понедельник', 'Заказ на понедельник готов.');
  await evening(FRI, !every);

  morning(SAT, '9:00');
  await say('Суббота прошла без срочных решений.', { note: NOTES.rest });
  await evening(SAT);

  // ── Воскресенье: повторить или убрать ──
  morning(SUN, '20:00', true);
  if (choice.value.fresh) {
    focus.value = NOVELTY;
    const got = life.value.days.reduce((s, x) => s + (x.sold[NOVELTY] ?? 0), 0);
    const margin = got * (g.price - g.cost);
    const left = g.pack - got;
    const shelf = left === 0 ? 'Полка пустая.' : left === 1 ? 'На полке осталась одна упаковка.' :
      `На полке осталось ${left} ${plural(left, 'упаковка', 'упаковки', 'упаковок')}.`;
    const keep = await agree(
      `За четыре дня купили ${got} из ${g.pack} упаковок сырников. Маржа с продаж ${rub(margin)}. ${shelf} Повторить заказ?`,
      'Повторить',
      'Пропустить',
      { extra: <Leftover got={got} />, note: NOTES.again }
    );
    repeatTrial.value = keep;
    await say(keep ? 'Включу их в следующий заказ.' : 'Понял, новую коробку пока не берём.');
  } else {
    const later = await agree(
      'Сырники оставим в стороне. Хотите отложить остальные новинки на неделю?',
      'Отложить',
      'Показать завтра',
      { note: NOTES.later }
    );
    await say(
      later
        ? 'Хорошо. На следующей неделе останемся с привычным ассортиментом.'
        : 'Хорошо. Подготовлю другой вариант для обсуждения.'
    );
  }
  await evening(SUN);
  finish();
}
