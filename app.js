// Переписка с управляющим: семь дней, семь решений. Числа берёт из engine.js.
(() => {
  'use strict';
  const { GOODS, MILK, YOGURT, NEW, PHANTOM, DISCOUNT, forecast, week, effects } = Shop;
  const [MON, TUE, WED, THU, FRI, SAT, SUN] = [0, 1, 2, 3, 4, 5, 6];
  const NAMES = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
  const FEE = 5000 * 12 / 52; // подписка в пересчёте на неделю
  const LIMIT = 100000;       // заказы до этой суммы владелец разрешил отправлять без вопросов

  const chat = document.getElementById('chat');
  const dots = [...document.getElementById('week').children];
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
  const num = n => Math.round(n).toLocaleString('ru-RU');
  const rub = n => num(n) + '\u00a0₽';
  const signed = n => (Math.round(n) ? n < 0 ? '−' : '+' : '') + rub(Math.abs(n));
  const plural = (n, one, few, many) => {
    const a = n % 100, b = n % 10;
    return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many;
  };
  const short = i => GOODS[i].name.split(/,| \d/)[0].toLowerCase();
  let choice, everyOrder;

  function add(cls, html = '') {
    const e = document.createElement('div');
    e.className = cls;
    e.innerHTML = html;
    chat.append(e);
    down();
    return e;
  }
  const down = () => requestAnimationFrame(() => chat.scrollTo({ top: chat.scrollHeight, behavior: calm ? 'auto' : 'smooth' }));

  /** Управляющий печатает и присылает карточку. */
  async function say(html, cls = 'card') {
    const t = add('card typing', '<i></i><i></i><i></i>');
    await wait(620);
    t.remove();
    return add(cls, html);
  }
  /** Кнопки под карточкой. Отдаёт номер ответа: 0 – первая, 1 – вторая. */
  function ask(card, ...labels) {
    return new Promise(done => {
      const box = document.createElement('div');
      box.className = 'ask' + (labels.length === 1 ? ' one' : '');
      labels.forEach((label, k) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.onclick = () => { box.remove(); done(k); };
        box.append(b);
      });
      card.append(box);
      down();
    });
  }
  /** Вопрос с двумя ответами; ответ владельца встаёт справа. */
  async function decide(html, yes, no) {
    const k = await ask(await say(html), yes, no);
    add('me', k ? no : yes);
    await wait(250);
    return k === 0;
  }
  function morning(d, time) {
    dots.forEach((e, k) => { e.className = k < d ? 'done' : k === d ? 'now' : ''; });
    add('time', `${NAMES[d]}, ${time}`);
  }
  async function evening(d) {
    await wait(500);
    const day = week(choice).days[d];
    const gone = day.short.sort((a, b) => b.q - a.q).slice(0, 3).map(x => short(x.i));
    add('evening', `Вечер: продали на\u00a0<b>${rub(day.sales)}</b>` + (gone.length ? `<br>Не\u00a0хватило: ${gone.join(', ')}` : '<br>Товара хватило до\u00a0закрытия'));
    await wait(1100);
  }

  // ── Заказ: строки, причина каждой цифры и правки ─────────────────────────
  const WHEN = { 0: 'Во\u00a0вторник берут', 1: 'В\u00a0среду берут', 2: 'В\u00a0четверг берут', 3: 'За\u00a0пятницу и\u00a0выходные берут' };
  function why(l, d) {
    const g = GOODS[l.i];
    if (l.i === NEW) return 'Новинка: пробуем одну упаковку.';
    const left = Math.round(l.left);
    return `${WHEN[d]} около ${num(l.need)}, к\u00a0утру останется ${left}, плюс запас.`
      + (g.pack > 1 ? ` Беру упаковками по\u00a0${g.pack}.` : '')
      + (g.life < 7 ? ' Срок короткий, лишнего не\u00a0беру.' : '');
  }
  async function order(d, title) {
    const lines = week(choice).days[d].order.map(l => ({ ...l, was: l.q })).sort((a, b) => b.q * GOODS[b.i].cost - a.q * GOODS[a.i].cost);
    const card = await say('', 'card wide order');
    let all = false, edit = false, open = -1;
    const total = () => lines.reduce((s, l) => s + l.q * GOODS[l.i].cost, 0);
    const body = document.createElement('div');
    card.append(body);
    const draw = () => {
      const n = lines.filter(l => l.q).length, rest = lines.length - 5;
      body.innerHTML = `<h2>${title}</h2><div class="total"><b>${rub(total())}</b><span>${n}\u00a0${plural(n, 'товар', 'товара', 'товаров')}</span></div><ul></ul>`;
      const ul = body.querySelector('ul');
      lines.slice(0, all ? undefined : 5).forEach((l, k) => {
        const g = GOODS[l.i], li = document.createElement('li');
        if (edit) {
          li.innerHTML = `<div class="line"><span>${g.name}</span><span class="step"><button aria-label="Меньше">−</button><span>${l.q}\u00a0${g.unit}</span><button aria-label="Больше">+</button></span></div>`;
          const [less, more] = li.querySelectorAll('button');
          const step = g.pack > 1 ? g.pack : Math.max(1, Math.round(l.was / 8));
          const top = l.was + step * (l.i === MILK ? 1 : 4);
          less.disabled = l.q <= 0; more.disabled = l.q >= top;
          less.onclick = () => { l.q = Math.max(0, l.q - step); draw(); };
          more.onclick = () => { l.q = Math.min(top, l.q + step); draw(); };
        } else {
          li.innerHTML = `<button class="line" aria-expanded="${open === k}"><span>${g.name}</span><span class="q">${l.q}\u00a0${g.unit}</span></button>` + (open === k ? `<div class="why">${why(l, d)}</div>` : '');
          li.querySelector('button').onclick = () => { open = open === k ? -1 : k; draw(); };
        }
        ul.append(li);
      });
      if (rest > 0) {
        const b = document.createElement('button');
        b.className = 'more';
        b.textContent = all ? 'Свернуть' : `Ещё ${rest} ${plural(rest, 'товар', 'товара', 'товаров')}`;
        b.onclick = () => { all = !all; draw(); };
        body.append(b);
      }
      if (!edit) body.insertAdjacentHTML('beforeend', '<p class="muted">Нажмите на\u00a0товар, и\u00a0я\u00a0объясню, почему столько.</p>');
    };
    draw();
    if (await ask(card, 'Отправить', 'Изменить')) { edit = true; open = -1; draw(); await ask(card, 'Отправить'); }
    const changed = lines.filter(l => l.q !== l.was);
    edit = false; open = -1; all = false; draw();
    body.querySelector('p.muted')?.remove();
    add('me', changed.length ? 'Поправил, отправляй' : 'Отправляй');
    await wait(250);
    return Object.fromEntries(changed.map(l => [l.i, l.q]));
  }

  // ── Неделя ───────────────────────────────────────────────────────────────
  async function play() {
    choice = { order: {}, milk: false, fresh: false, heat: false, sale: false };
    chat.innerHTML = '';

    morning(MON, '9:00');
    await say('Доброе утро! Я\u00a0ваш управляющий. Посчитал, чего и\u00a0сколько привезти завтра.');
    choice.order = await order(MON, 'Заказ на\u00a0вторник');
    everyOrder = !await decide(`Готово, привезут утром. Дальше присылать каждый заказ? Или спрашивать, только если выйдет больше ${rub(LIMIT)}?`, 'Только если больше', 'Каждый');
    await evening(MON);

    // Вторник: в программе молоко есть, на полке его нет
    const tue = week(choice).days[TUE];
    const sold = tue.sold[MILK], miss = tue.short.find(x => x.i === MILK)?.q || 0;
    const hour = Math.min(21, Math.ceil(8 + 14 * sold / (sold + miss)) + 2);
    morning(TUE, `${hour}:00`);
    choice.milk = await decide(`<p>Странно с\u00a0молоком. По\u00a0программе на\u00a0полке ${tue.book[MILK] - sold} пачек, а\u00a0два часа ни\u00a0одной продажи. Обычно за\u00a0это время берут пять.</p><p>Посмотрите, пожалуйста, на\u00a0полку.</p>${SHELF}`, 'Молока нет', 'Всё на\u00a0месте');
    const milk = week(choice).days[TUE].order.find(l => l.i === MILK)?.q || 0;
    await say(choice.milk ? `Так и\u00a0думал: ошибка в\u00a0остатках. Исправил и\u00a0заказал на\u00a0завтра ${milk} пачек.` : 'Хорошо, остаток не\u00a0трогаю.');
    if (everyOrder) await order(TUE, 'Заказ на\u00a0среду');
    await evening(TUE);

    // Среда: новинка одной упаковкой
    morning(WED, '9:00');
    const cake = GOODS[NEW];
    choice.fresh = await decide(`<p>Есть новинка: сырники. В\u00a0магазинах рядом их берут, у\u00a0вас их нет.</p><p>Взять одну упаковку, ${cake.pack} штук за\u00a0${rub(cake.pack * cake.cost)}? Платить через 40\u00a0дней, а\u00a0продаются они или нет, увидим к\u00a0воскресенью.</p>`, 'Попробуем', 'Не\u00a0надо');
    await say(choice.fresh ? 'Беру одну. В\u00a0воскресенье расскажу.' : 'Понял, не\u00a0берём.');
    if (everyOrder) await order(WED, 'Заказ на\u00a0четверг');
    await evening(WED);

    // Четверг: заказ на три дня и жара
    morning(THU, '9:00');
    const plain = week({ ...choice, heat: false }).days[THU].orderSum, hot = week({ ...choice, heat: true }).days[THU].orderSum;
    choice.heat = await decide(`<p>В\u00a0выходные не\u00a0возят, поэтому заказываю сразу на\u00a0три дня. Выходит ${rub(plain)}${everyOrder ? '' : ': больше вашего лимита'}.</p><p>И\u00a0обещают +29°. Мороженого и\u00a0кваса возьмут раза в\u00a0полтора больше. Добавить запас на\u00a0${rub(hot - plain)}?</p>`, 'Добавить', 'Как обычно');
    await say(choice.heat ? 'Отправил с\u00a0запасом.' : 'Отправил как обычно.');
    if (everyOrder) await order(THU, 'Заказ на\u00a0пятницу и\u00a0выходные');
    await evening(THU);

    // Пятница: выходит срок у йогурта
    morning(FRI, '9:00');
    const yo = GOODS[YOGURT], have = week(choice).days[FRI].morning[YOGURT];
    const usual = Math.round(forecast(YOGURT, FRI) + forecast(YOGURT, SAT) + forecast(YOGURT, SUN));
    const cheap = yo.price * (1 - DISCOUNT);
    choice.sale = await decide(`У\u00a0йогурта в\u00a0воскресенье выходит срок. Осталось ${have}, а\u00a0по\u00a0обычной цене купят штук ${usual}. Продать дешевле: ${rub(cheap)} вместо ${rub(yo.price)}?`, 'Снизить цену', 'Не\u00a0надо');
    await say(choice.sale ? 'Новый ценник готов, распечатайте и\u00a0поставьте.' : 'Хорошо, цену не\u00a0трогаю.');
    await evening(FRI);

    morning(SAT, '9:00');
    await say('Сегодня вопросов нет. Отдыхайте.');
    await evening(SAT);

    morning(SUN, '20:00');
    const got = week(choice).days.reduce((s, d) => s + (d.sold[NEW] || 0), 0);
    const again = choice.fresh
      ? await decide(`Сырники: за\u00a0четыре дня купили ${got} из\u00a0${cake.pack}. За\u00a0месяц это около ${rub(Math.round(got / 4 * 30 * (cake.price - cake.cost) / 100) * 100)} заработка. Повторить или убрать?`, 'Повторить', 'Убрать')
      : await decide('Завтра собираю заказ на\u00a0новую неделю. Попробуем одну новинку, одной упаковкой?', 'Попробуем', 'Пока нет');
    await say(again ? 'Записал. Завтра в\u00a09:00 пришлю заказ.' : 'Хорошо. Завтра в\u00a09:00 пришлю заказ без неё.');
    await evening(SUN);
    await result();
  }

  async function result() {
    dots.forEach(e => { e.className = 'done'; });
    const w = week(choice), e = effects(choice);
    const fix = Object.keys(choice.order).length ? w.earned - week({ ...choice, order: {} }).earned : 0;
    const NAMED = { milk: 'Проверили полку с\u00a0молоком', fresh: 'Взяли сырники', heat: 'Запаслись на\u00a0жару', sale: 'Снизили цену на\u00a0йогурт' };
    const MISSED = { milk: 'Полка с\u00a0молоком', fresh: 'Сырники', heat: 'Запас на\u00a0жару', sale: 'Цена йогурта' };
    const total = fix + Object.keys(e).reduce((s, k) => s + (choice[k] ? e[k] : 0), 0);
    const money = n => `<dd class="${n < 0 ? 'minus' : n ? 'plus' : 'no'}">${signed(n)}</dd>`;
    const rows = Object.keys(e).map(k => choice[k] ? `<dt>${NAMED[k]}</dt>${money(e[k])}` : `<dt class="no">${MISSED[k]}: отказались</dt><dd class="no">было бы ${signed(e[k])}</dd>`).join('')
      + (fix ? `<dt>Ваши правки заказа</dt>${money(fix)}` : '');
    const card = await say(`
      <h2>Неделя прошла</h2>
      <dl><dt>Продали</dt><dd>${rub(w.sales)}</dd><dt>Заработали на\u00a0товаре</dt><dd>${rub(w.earned)}</dd><dt>Выбросили</dt><dd>${rub(w.thrownSum)}</dd></dl>
      <h3>Что дали ваши ответы</h3>
      <dl>${rows}</dl><dl class="sum"><dt>За неделю</dt>${money(total)}</dl>
      ${Object.keys(e).some(k => choice[k]) ? '' : '<p class="muted">Вы от\u00a0всего отказались, и\u00a0это нормально: магазин ваш.</p>'}
      <p class="fee">Управляющий стоит 5\u00a0000\u00a0₽ в\u00a0месяц, это ${rub(FEE)} в\u00a0неделю.</p>
      <p class="muted">Магазин придуманный. Сколько выйдет в\u00a0настоящих, покажут первые десять.</p>
      <details><summary>Как это посчитано</summary>
        <p>Заказ: продажи за\u00a0восемь недель, отдельно по\u00a0дням недели, плюс запас, минус остаток, целыми упаковками. Короткий срок и\u00a0выходные без привоза учтены.</p>
        <p>Польза ответа: та\u00a0же неделя с\u00a0ним и\u00a0без него. Неделя не\u00a0самая удачная, а\u00a0обычная: близка к\u00a0средней из\u00a0тысячи.</p>
        <p>Реплики здесь написаны заранее. В\u00a0рабочей версии управляющий отвечает на\u00a0любые вопросы. <a href="https://github.com/anima-universe/magazin">Код открыт</a>.</p>
      </details>
      <div class="links"><a href="https://t.me/Uruk_Han">Написать Алихану в\u00a0Telegram</a><a href="aria.html">Как ИИ ведёт мою компанию: ролик, 3\u00a0минуты</a><button>Прожить неделю ещё раз</button></div>`, 'card wide result');
    card.querySelector('.links button').onclick = play;
    // Итог длинный: показываем его с начала, а не с конца.
    requestAnimationFrame(() => setTimeout(() => chat.scrollTo({ top: card.offsetTop - chat.offsetTop - 10, behavior: calm ? 'auto' : 'smooth' }), 60));
  }

  const carton = (x, y, c) => `<path d="M${x} ${y + 12}l5-9h16l5 9v38H${x}z" fill="${c}"/><path d="M${x} ${y + 12}h26" stroke="#fff" stroke-opacity=".6"/><rect x="${x + 5}" y="${y + 23}" width="16" height="13" rx="2" fill="#fff" fill-opacity=".75"/>`;
  const SHELF = `<svg class="shelf" viewBox="0 0 320 104" role="img" aria-label="Полка: кефир и сметана стоят, место для молока пустое">
    <rect width="320" height="104" fill="#f3f6fc"/>
    ${[12, 41, 70].map(x => carton(x, 22, '#5f8de0')).join('')}
    ${[222, 251, 280].map(x => `<rect x="${x}" y="40" width="26" height="32" rx="4" fill="#e9a23b"/><rect x="${x - 1}" y="36" width="28" height="7" rx="3" fill="#fff"/>`).join('')}
    <rect x="110" y="25" width="98" height="47" rx="5" fill="none" stroke="#b9c7e0" stroke-dasharray="5 5"/>
    <rect y="72" width="320" height="8" fill="#c3cfe4"/>
    ${[['Кефир 95 ₽', 53], ['Молоко 99 ₽', 159], ['Сметана 129 ₽', 264]].map(([t, x]) => `<rect x="${x - 42}" y="82" width="84" height="17" rx="3" fill="#fff"/><text x="${x}" y="94" text-anchor="middle" font-size="11" fill="#121e35" font-family="inherit">${t}</text>`).join('')}
  </svg>`;

  (async () => {
    const card = add('card wide hello', `<div class="small"><h1>Побудьте владельцем магазина</h1>
      <p>Семь дней, семь решений, две минуты. Управляющий считает заказ, следит за\u00a0сроками и\u00a0пробует новинки. Решаете вы.</p>
      <p class="muted">Магазин придуманный, а\u00a0заказ считается по\u2011настоящему: из\u00a0продаж, остатков и\u00a0сроков годности.</p>
      <p class="muted">Сделал Алихан Урумов</p></div>
      <p class="large">Понедельник, без пяти девять. Управляющий уже посчитал заказ.</p>`);
    await ask(card, 'Открыть магазин');
    play();
  })();
})();
