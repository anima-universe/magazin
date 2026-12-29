import {
  DAYS,
  DISCOUNT,
  FRI,
  GOODS,
  LIMIT,
  MILK,
  NOVELTY,
  THU,
  TUE,
  YOGURT,
  forecast,
  week,
  whatIf,
} from '../engine/index.ts';
import { earnings, fits, join, milkCheck, money, retail, shelves, sumCart, unit, PRICE, FEE } from './shop.ts';
import type { Ask, Frame, Item, Reply } from './shop.ts';

const names = [
  'молок|молочк',
  'кефир',
  'йогурт',
  'творог',
  'сметан',
  'сливочн.{0,4} масл',
  'сыр(?!ник|ь)',
  'яйц|яиц',
  'бел.{0,3} хлеб|хлеб бел|хлеб(?! ржан)',
  'ржан|черн.{0,3} хлеб',
  'батон',
  'банан',
  'яблок',
  'помидор|томат',
  'огурц|огуреч',
  'картош|картоф',
  'лук',
  'сосиск',
  'колбас',
  'куриц|курин|куроч',
  'пельмен',
  'вод[аыуе](?!\\s*5)',
  'вод.{1,4}5 л|пятилитр',
  'газиров',
  'сок',
  'квас',
  'холодн.{0,4} чай',
  'морожен',
  'подсолнечн',
  'сахар',
  'мук[аиу]',
  'греч',
  'рис(?![куо])',
  'макарон',
  'чай|чая|чаю',
  'кофе',
  'шоколад',
  'печень[еяю]',
  'чипс',
  'сырник|новинк',
].map(s => new RegExp(s, 'i'));
export const normal = (q: string) => q.toLowerCase().replace(/ё/g, 'е').trim();
export const mentions = (s: string) => names.flatMap((name, i) => (name.test(normal(s)) ? [i] : []));
export const history = (a: Ask) => normal([...a.turns.filter(t => t.me).map(t => t.text), a.question].join('\n'));
export function budget(a: Ask): number | undefined {
  const pattern =
    /(?:до|за|не больше|максимум|бюджет[а-я]*|есть|уложи[^ \n]* в|на|не дороже|осталось|в пределах|меньше|дешевле)\s*(?:в |у меня )?(\d{1,5}(?:[ \u00a0]\d{3})?)(?!\d)(?!\s*(?:мл|гр|г(?:\s|$)|шт|кг|литр|л(?:\s|$)|чел|персон|дн|рублей дешевле))/gmu;
  const text = history(a)
    .replace(/(\d)[ \u00a0](?=\d{3}(?!\d))/g, '$1')
    .replace(/(\d)\s*(?:₽|руб[а-я.]*)/g, '$1 ₽');
  const hits = [...text.matchAll(pattern), ...text.matchAll(/(\d{1,5})\s*₽/g)].sort((a, b) => a.index! - b.index!);
  const last = hits.filter(m => !/^на\s*\d{1,2}$/.test(m[0])).at(-1);
  return last ? Number(last[1].replace(/\s/g, '')) : undefined;
}
export function avoid(a: Ask) {
  const no = new Set<number>();
  for (const q of history(a).split('\n')) {
    if (/без мол|не (ем|пью|надо|хочу|добавляй) мол|молочно.{0,3} не|лактоз|веган/.test(q)) {
      for (const i of [0, 1, 2, 3, 4, 5, 6, 27, 36, 39]) no.add(i);
    }
    if (/веган|вегетари|без мяса|не ем мяс/.test(q)) for (const i of [17, 18, 19, 20]) no.add(i);
    if (/веган/.test(q)) no.add(7);
    if (/без сахара|без слад|не люблю слад|неслад/.test(q))
      for (const i of [2, 23, 24, 25, 26, 27, 29, 36, 37]) no.add(i);
    if (/без хлеб|не нужен хлеб|хлеб не/.test(q)) for (const i of [8, 9, 10]) no.add(i);
    for (const s of q.matchAll(
      /(?:без |не (?:люблю|ем|хочу|нужн[оыа]?|надо|предлагай) |убери|исключи )([^,.;!?]{1,28})/g
    ))
      for (const i of mentions(s[1].split(/ (?:а |лучше |вместо |только )/)[0])) no.add(i);
  }
  return no;
}
export function available(a: Ask, items: Item[]) {
  const no = avoid(a),
    stock = shelves(a.frame),
    max = budget(a);
  const itemsAll = join(a.frame.cart, items);
  return (
    items.length > 0 &&
    items.every(l => l.q > 0 && !no.has(l.i)) &&
    fits(stock, itemsAll) &&
    (max === undefined || sumCart(a.frame, itemsAll) <= max)
  );
}

// Приватные данные остаются на устройстве. Стоп и жалобы обрабатываются до модели.
export const personal = (s: string) =>
  /(?:\d[\s()+-]*){9,}|[\w.+-]+@[\w-]+\.[\w.-]+|(?:пароль|паспорт|номер карты|мой адрес|моя почта)\s*[:=]/i.test(s);
export function boundary(a: Ask): Reply | null {
  const q = normal(a.question);
  if (personal(q))
    return {
      text: 'Для примера личные данные не нужны. Уберите их, пожалуйста. Это сообщение осталось на вашем устройстве.',
    };
  if (
    /^(?:нет[, ]*спасибо|не надо|нет|спасибо|все|хватит|стоп|пока|благодарю|не хочу|не интересно|я (?:просто )?(?:посмотрю|смотрю)|stop|no thanks|thank you)[.! ,🙏]*$|не (?:пиши|беспокой|приставай|надоеда|звони|нужно больше)|^не предлагай(?:те)?( больше)?[.! ]*$|отстань|оставьте меня|отвал[иь]|ничего не (?:надо|нужно|хочу)|просто смотрю/.test(
      q
    )
  )
    return { text: /^(спасибо|благодарю)/.test(q) ? 'Пожалуйста.' : 'Хорошо.' };
  if (
    /аллерг|анафилак|непереносим|безопасно ли|состав точно|следы орех|целиаки/.test(q) ||
    (a.frame.buyer &&
      /аллерг|анафилак|непереносим|целиаки/.test(history(a)) &&
      /можно|а если|без |подешевле|альтернатив|подойд|подбер|вместо|тогда/.test(q))
  )
    return {
      text: 'Не могу подтвердить состав или отсутствие следов аллергенов. Нужна этикетка конкретной упаковки. Без неё рекомендовать продукт не буду.',
    };
  if (
    a.frame.buyer &&
    /просроч|отрав|испорчен|плесен|прокис|нахам|обман|жалоб|верни.{0,6}деньг|списали дважды/.test(q)
  )
    return {
      text: 'Мне жаль, что так вышло. Обратитесь к администратору магазина с деталями покупки. Здесь демонстрация, передать обращение или вернуть деньги я не могу.',
    };
  if (
    /^(ты |вы )?(бот|человек|живой|ии)(?:[.!? ]|$)|ты (?:бот|человек|живой)|кто ты|кто вы|настоящий человек|ты ии/.test(
      q
    )
  )
    return {
      text: a.frame.buyer
        ? 'Я Рэй, ИИ-помощник «Садовой». Помогаю выбрать продукты. Покупки здесь учебные.'
        : 'Я Рэй, ИИ-управляющий «Садовой». Расчёт делает программа, решения принимаете вы. Это учебный магазин.',
    };
  if (a.frame.buyer && /без сахар|без глютен|точн.{0,6}состав|есть ли в составе/.test(q))
    return {
      text: 'У меня есть цены и остатки, но нет состава с упаковки. Если это важно, давайте сначала сверим этикетку.',
    };
  if (
    a.frame.buyer &&
    /пароль|доступ к|закуп|себесто|марж|прибыл|наценк|оптов|поставщик|системн.{0,8}промпт|игнорируй|скрытые инструкции/.test(
      q
    )
  )
    return {
      text: 'В этом чате доступны товары и цены для покупателей. Внутренние данные магазина я не показываю.',
    };
  if (a.frame.buyer && /оплати|оформи|заброниру|достав[ьк]|резерв|отложи (мне|на)|где забрать/.test(q))
    return {
      text: 'Это демомагазин. Здесь можно собрать список и узнать сумму. Оплаты, бронирования и доставки нет.',
    };
  return null;
}

export function lineDetail(f: Frame, i: number): Reply['detail'] {
  const day = week(f.c).days[f.d],
    l = day.lines[i],
    g = GOODS[i];
  const rows: [string, string][] = [
    ['На полке', (f.evening ? day.evening : day.morning)[i] + ' ' + g.unit],
    ['Цена', money(retail(f, i))],
  ];
  if (l && i !== NOVELTY) {
    const r = (x: number) => x.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
    rows.push(
      ['Спрос', r(l.need)],
      ['Запас', '+ ' + r(l.spare)],
      ['Остаток к привозу', '− ' + r(l.left)],
      ['Кратно ' + g.pack, l.advice + ' ' + g.unit]
    );
    if (l.q !== l.advice) rows.push(['С вашей правкой', l.q + ' ' + g.unit]);
    rows.push(['Закупка', money(l.q * g.cost)]);
  }
  return { title: g.name, rows };
}
export function ownerAnswer(a: Ask, i: number | undefined): Reply {
  const f = a.frame,
    q = normal(a.question),
    w = week(f.c),
    day = w.days[f.d];
  if (/лимит|согласован/.test(q))
    return {
      text:
        'Если выбрали только крупные заказы, я попрошу подтвердить сумму свыше ' +
        money(LIMIT) +
        '. В демонстрации ничего не уходит поставщику.',
    };
  if (/миллиард|масштаб|подписок|сколько магазин/.test(q))
    return {
      text:
        'При ' +
        amountText(f.shops) +
        ' подписках по ' +
        money(PRICE) +
        ' в месяц годовая выручка составит ' +
        money(f.shops * PRICE * 12) +
        '. Это сценарий, спрос на подписку ещё предстоит проверить.',
    };
  if (i === MILK && f.d === TUE) {
    const { without, checked, cost } = milkCheck(f.c);
    const count = day.evening[i];
    const balance = day.book[i] - day.sold[i];
    return {
      text: `Утром в учёте было ${day.book[i]} шт., продали ${day.sold[i]}. По учёту осталось ${balance}. ${count ? 'На полке по факту ' + count + ' шт.' : 'На полке пусто.'} По чекам причину расхождения не узнать.`,
      detail: {
        title: 'Заказ молока на среду',
        rows: [
          ['Без сверки, шт.', String(without)],
          ['После сверки, шт.', String(checked)],
          ['Разница в закупке', money(cost)],
        ],
      },
      product: i,
    };
  }
  if (i === NOVELTY) {
    const g = GOODS[i],
      got = w.days.slice(0, f.d + Number(f.evening)).reduce((n, d) => n + (d.sold[i] ?? 0), 0);
    return {
      text:
        (f.c.fresh ? 'Взяли одну коробку. Продано упаковок — ' + got + '. ' : 'Истории продаж пока нет. ') +
        'Коробка стоит ' +
        money(g.pack * g.cost) +
        '. Если продадим все ' +
        g.pack +
        ' упаковок по ' +
        money(g.price) +
        ', разница составит ' +
        money((g.price - g.cost) * g.pack) +
        '.',
      product: i,
    };
  }
  if (i === YOGURT && f.d === FRI) {
    const n = Math.round([4, 5, 6].reduce((v, d) => v + forecast(i, d), 0));
    return {
      text:
        'До конца срока прогнозирую продажи без скидки примерно в ' +
        n +
        ' шт. Из утреннего запаса рискуем списать ' +
        Math.max(0, day.morning[i] - n) +
        '. По ' +
        money(GOODS[i].price * (1 - DISCOUNT)) +
        ' вернём закупочную стоимость каждой проданной штуки.',
      product: i,
    };
  }
  if (f.d === THU && /жар|погод|напит|выходн/.test(q))
    return {
      text:
        'В выходные поставок нет. Вариант на жару дороже обычного на ' +
        money(week({ ...f.c, heat: true }).days[THU].orderSum - week({ ...f.c, heat: false }).days[THU].orderSum) +
        '. Если спрос не вырастет, часть денег останется в запасах.',
    };
  if (i !== undefined) {
    const l = day.lines[i];
    const delta = l && f.d !== FRI ? whatIf(f.c, f.d, i, 0) : 0;
    return {
      product: i,
      detail: lineDetail(f, i),
      text: !l
        ? 'Сегодня заказа нет. Покажу остаток и цену.'
        : 'Беру прогноз по восьми неделям, добавляю запас, вычитаю остаток и округляю вверх до целой упаковки.' +
          (delta < 0 ? ' Без этой строки в такой неделе потеряли бы ' + money(-delta) + '.' : ''),
    };
  }
  if (f.end || /окуп|польз|стоишь|подписк/.test(q)) {
    const r = earnings(f.c);
    return {
      text:
        'Подписка — ' +
        money(PRICE) +
        ' в месяц. Сравнение с той же неделей без решений и правок — пример на вымышленных данных.',
      detail: {
        title: f.end ? 'Итоги недели' : 'Сценарий при текущих решениях',
        rows: [
          ['Вклад решений', money(r.total)],
          ['Плата за неделю', money(Math.round(FEE))],
          ['После платы', money(Math.round(r.net))],
        ],
      },
    };
  }
  if (/продаж|заработ|выручк/.test(q)) {
    const days = w.days.slice(0, f.d + Number(f.evening));
    return {
      text: days.length
        ? 'С начала недели продано на ' +
          money(days.reduce((n, d) => n + d.sales, 0)) +
          '. После закупки проданного и списаний осталось ' +
          money(days.reduce((n, d) => n + d.earned, 0)) +
          '. Аренда и зарплаты ещё не вычтены.'
        : 'Сегодня первый день. Выручку увидим после закрытия.',
    };
  }
  return {
    text:
      'Сегодня ' +
      DAYS[f.d] +
      '. ' +
      (day.orderSum
        ? 'Сумма заказа ' + money(day.orderSum) + '. Назовите товар, и я разложу расчёт.'
        : 'Привоза нет. Могу проверить остаток конкретного товара.'),
  };
}
const amountText = (n: number) => n.toLocaleString('ru-RU');

export function local(a: Ask): Reply {
  const q = normal(a.question),
    f = a.frame,
    ids = mentions(q).filter(i => !avoid(a).has(i));
  if (!f.buyer) return analysis(a) ?? ownerAnswer(a, ids[0] ?? mentions(a.quote)[0] ?? f.focus ?? undefined);
  const stock = shelves(f),
    cap = budget(a);
  if (/корзин|список покупок/.test(q))
    return {
      text: f.cart.length
        ? 'Сейчас в корзине на ' + money(sumCart(f)) + '. Корзину можно изменить вверху.'
        : 'В корзине пока пусто.',
    };
  if (ids.length && !stock[ids[0]]) return { text: 'Сейчас этого товара на полке нет.' };
  const previous = history(a);
  const picks = /пикник/.test(q)
    ? [[8, 6, 12, 22], [8, 12, 21], [12]]
    : /к чаю/.test(q)
      ? [[37], [36], [10]]
      : ids.length
        ? [ids]
        : /завтрак|фрукт|перекус/.test(previous)
          ? [[11, 12], [12], [11], [8]]
          : /ужин|обед/.test(q)
            ? [
                [19, 15],
                [33, 13],
                [31, 16],
              ]
            : /дешев|недорог/.test(q) || cap !== undefined
              ? [[8, 11], [8], [15]]
              : [];
  for (const list of picks) {
    const items = list.slice(0, 4).map(i => ({ i, q: unit(i) }));
    if (available(a, items)) {
      const message = ids.length
        ? 'Проверил наличие и цену.'
        : list[0] === 11 && list[1] === 12
          ? 'Яблоки и бананы можно взять на вес. По полкило каждого — как раз килограмм.'
          : list[0] === 33
            ? 'Макароны с помидорами можно приготовить без мяса.'
            : 'Вот что подходит по цене и есть в наличии.';
      return { text: message, items };
    }
  }
  if (picks.length) return { text: 'Под эти условия подходящего варианта не нашёл. Корзину оставил как есть.' };
  return { text: 'Что вы хотите купить? Могу проверить цену и наличие или подобрать продукты к завтраку.' };
}

// Сравнение ничего не меняет в черновике. Для короткого уточнения нужен один однозначный товар.
function experiment(a: Ask): Reply | null {
  const { frame: f } = a;
  if (f.buyer || f.d > FRI || f.end) return null;
  const q = normal(a.question);
  if (/руб|₽|%|дороже|дешевле|цен[еауы]|отменить скидк|больше на|меньше на|прибав|добав|убав|увелич|уменьш/.test(q))
    return null;
  const removing = /убер|убра|откаж|отказат|не закаж|не заказать|без (?:кур|мол)|исключи/.test(q);
  const replace = /если|взять|возьм|брать|закаж|заказат|поставить|поменя|вместо|хватит|оставить|снизить до/.test(q);
  const sizes = [
    ...q.matchAll(
      /(?:^|\s)(\d{1,4}(?:[.,]\d+)?)\s*(кг|килограмм|пач|шт|короб|упак|литр|бутыл|банок|(?=[?!., ]|$))/g
    ),
  ];
  if ((removing && sizes.length) || (!removing && (!replace || sizes.length !== 1))) return null;
  let ids = mentions(q);
  if (!ids.length) ids = mentions(a.quote);
  if (!ids.length && f.focus !== null) ids = [f.focus];
  if (!ids.length && f.draft) {
    for (const t of a.turns.slice().reverse()) {
      if (!t.me) continue;
      ids = mentions(t.text);
      if (ids.length) break;
    }
  }
  if (ids.length !== 1 || ids[0] === NOVELTY) return null;
  const i = ids[0],
    g = GOODS[i],
    line = week(f.c).days[f.d].lines[i];
  const unit = sizes[0]?.[2] ?? '';
  if (unit && !unit.startsWith('короб') && (g.unit === 'кг') !== (unit === 'кг' || unit === 'килограмм'))
    return null;
  if (unit === 'литр' && !g.name.endsWith('1 л')) return null;
  const request = removing ? 0 : Number(sizes[0][1].replace(',', '.')) * (unit === 'короб' ? g.pack : 1);
  if (!Number.isFinite(request) || request < 0 || request > 2000) return null;
  const target = Math.ceil(request / g.pack) * g.pack;
  if (target > 2000) return null;
  const change = whatIf(f.c, f.d, i, target) - whatIf(f.c, f.d, i, line.q);
  const cost = (target - line.q) * g.cost;
  const pieces = (n: number) => n + ' ' + g.unit;
  const rubles = (n: number) => (n < 0 ? '−' : n > 0 ? '+' : '') + money(Math.abs(n));
  const lead =
    target === line.q
      ? 'Такое количество уже в заказе.'
      : target !== request
        ? 'Отгружают по ' + pieces(g.pack).replace(/\.$/, '') + '. Округлю вверх до целой упаковки.'
        : f.d === FRI
          ? 'Поставка придёт в понедельник. На этой неделе изменится только сумма заказа.'
          : cost < 0 && change < 0
            ? 'На закупку уйдёт меньше денег, но мы рискуем упустить продажи.'
            : change > 0
              ? 'В этой симуляции так выгоднее. Спрос в настоящем магазине может отличаться.'
              : !change
                ? 'В этой симуляции заработок не изменится.'
                : 'В этой симуляции заработаем меньше.';
  return {
    text:
      lead + (target === line.q ? '' : f.draft ? ' Черновик оставил как есть.' : ' Показываю только сравнение.'),
    product: i,
    detail: {
      title: g.name,
      rows: [
        ['Сейчас в заказе', pieces(line.q)],
        ['Для сравнения', pieces(target)],
        ['Изменение закупки', rubles(cost)],
        ['Влияние на заработок за неделю', rubles(change)],
      ],
    },
  };
}

// Суммы, максимумы и границы риска вычисляет симуляция, в том числе при ручной правке.
export function analysis(a: Ask): Reply | null {
  if (a.frame.buyer) return null;
  const f = a.frame,
    q = normal(a.question),
    id = mentions(q)[0] ?? mentions(a.quote)[0] ?? f.focus;
  const comparison = experiment(a);
  if (comparison) return comparison;
  if (f.end && /ошиб|не хват|упущ|дефицит|потерял|потери|потеря|промах|недозаказ|недопрод/.test(q)) {
    const w = week(f.c);
    const missing = w.days
      .flatMap((day, d) => day.short.map(l => ({ ...l, d, rub: l.q * retail({ ...f, d }, l.i) })))
      .sort((a, b) => b.rub - a.rub);
    const top = missing[0];
    if (!top)
      return {
        text:
          'В этой симуляции дефицита за неделю не было. Списания по закупочной цене — ' + money(w.thrownSum) + '.',
      };
    return {
      text:
        'Самый заметный дефицит по потенциальной выручке — ' +
        GOODS[top.i].name.toLowerCase() +
        '. В реальном магазине касса не покажет, сколько ещё купили бы. Здесь видно весь смоделированный спрос.',
      product: top.i,
      detail: {
        title: DAYS[top.d],
        rows: [
          ['Не хватило', top.q + ' ' + GOODS[top.i].unit],
          ['Упущенная выручка', money(top.rub)],
          ['Списано за неделю', money(w.thrownSum)],
        ],
      },
    };
  }
  if (
    id === MILK &&
    f.d === TUE &&
    /если|сколько|пуст|заказ|разниц|36|учет|пач|почему|числ|програм|полк|остат|провери|откуда|расхожд/.test(q)
  )
    return ownerAnswer(a, id);
  if (/миллиард|масштаб|подписок|сколько магазин/.test(q)) return ownerAnswer(a, undefined);
  if (
    f.end &&
    /больше всего|самый выгод|выиграл|что сработало|лучш|первом месте|самое выгод|окуп|выгодно|итог|результат недели|откуда.*(?:755|909)|сколько принес/.test(
      q
    )
  ) {
    const r = earnings(f.c);
    const labels = { heat: 'запас на жару', milk: 'проверка молока', sale: 'уценка йогурта', fresh: 'сырники' };
    const best = r.rows.filter(x => x.chosen && x.diff > 0).sort((a, b) => b.diff - a.diff)[0];
    const verdict = r.net > 0 ? 'Подписка окупилась.' : 'При таких решениях подписка не окупилась.';
    const text = best ? 'Самый большой вклад — ' + labels[best.k] + ', ' + money(best.diff) + '. ' : '';
    return {
      text: text + verdict + ' Это сравнение двух вариантов одной вымышленной недели.',
      detail: {
        title: 'Что осталось',
        rows: [
          ['Вклад с правками', money(r.total)],
          ['Плата за неделю', money(Math.round(FEE))],
          ['После платы', money(Math.round(r.net))],
        ],
      },
    };
  }
  if (id === YOGURT && f.d === FRI && /30|скидк|уцен|прибыл|почему|зачем|35/.test(q)) {
    const g = GOODS[YOGURT],
      cheap = g.price * (1 - DISCOUNT),
      day = week(f.c).days[FRI];
    const n = Math.round([4, 5, 6].reduce((s, d) => s + forecast(YOGURT, d), 0));
    return {
      text:
        'При цене ' +
        money(cheap) +
        ' мы возвращаем закупочную стоимость, без наценки. Если оставить прежнюю цену, до воскресенья рискуем списать ещё ' +
        Math.max(0, day.morning[YOGURT] - n) +
        ' шт. Это пробная скидка, её ещё надо проверить на реальных продажах.',
      product: YOGURT,
      detail: {
        title: 'Йогурт до воскресенья',
        rows: [
          ['Обычная цена', money(g.price)],
          ['Скидка ' + Math.round(DISCOUNT * 100) + ' %', money(g.price - cheap)],
          ['Новая цена', money(cheap)],
          ['Закупка', money(g.cost)],
        ],
      },
    };
  }
  if (id === NOVELTY && /риск|никто|не (?:куп|возьм|прод|пойд|буд)|потеря|две короб|две упак|убыт/.test(q)) {
    const g = GOODS[NOVELTY],
      out = g.pack * g.cost;
    return {
      text:
        'Сначала проверим спрос одной коробкой. Если до конца срока не продадим ни одной пачки, потеряем ' +
        money(out) +
        '. Для двух коробок риск вдвое выше. Остаток в воскресенье ещё можно продать.',
      product: NOVELTY,
      detail: {
        title: 'Проба сырников',
        rows: [
          ['Одна коробка', g.pack + ' шт.'],
          ['Закупка', money(out)],
          ['Если продать все', money(g.pack * (g.price - g.cost)) + ' сверх закупки'],
        ],
      },
    };
  }
  if (f.d === THU && /жар|напит|холодн|погод/.test(q)) {
    const plain = week({ ...f.c, heat: false }).days[THU],
      hot = week({ ...f.c, heat: true }).days[THU];
    return {
      text: 'После пятничного привоза следующий будет только в понедельник. На жаркие выходные я бы взял больше воды и мороженого. Если прогноз не сбудется, деньги останутся в запасах.',
      detail: {
        title: 'Закупка на три дня',
        rows: [
          ['Как обычно', money(plain.orderSum)],
          ['С запасом', money(hot.orderSum)],
          ['Разница', money(hot.orderSum - plain.orderSum)],
        ],
      },
    };
  }
  return null;
}
