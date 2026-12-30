import { signal } from '@preact/signals';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ALL_YES, NOVELTY, week } from '../engine/index.ts';
import { Shift } from './Shift.tsx';
import { Network } from './Network.tsx';
import { Economics } from './Economics.tsx';
import { PRICE, COST, FEE } from '../ray/shop.ts';
import { boxOutcome, subscriptions, trial, TARGET } from '../business.ts';
import { num, rub, signed, tidy } from '../format.ts';

export const TELEGRAM = 'https://t.me/Uruk_Han';
const areas = {
  idea: 'Идея',
  network: 'Магазины',
  shift: 'Смена',
  economics: 'Экономика',
  author: 'Автор',
} as const;
type Page = keyof typeof areas;
const current = signal<Page | null>(null);
function visit(page: Page) {
  current.value = page;
}

export function IdeaButton({ label = 'Идея для X5', page = 'idea' }: { label?: string; page?: Page }) {
  return (
    <button
      class={
        page === 'shift'
          ? 'shift-open'
          : page === 'network'
            ? 'network-open'
            : page === 'author'
              ? 'author-open'
              : 'brief-open'
      }
      type="button"
      aria-haspopup="dialog"
      onClick={() => visit(page)}
    >
      {page === 'network' && (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          aria-hidden="true"
        >
          <path d="M3 9l2-6h14l2 6c0 4-6 4-6 0 0 4-6 4-6 0 0 4-6 4-6 0Zm2 5v7h14v-7m-9 7v-6h4v6" />
        </svg>
      )}
      {page === 'shift' && (
        <svg
          width="20"
          height="22"
          viewBox="0 0 20 22"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 19V2l3 2 4-2 4 2 3-2v17l-3-2-4 2-4-2zM6 8h8m-8 4h5" />
        </svg>
      )}
      {label}
      {page === 'shift' && <span aria-hidden="true">→</span>} {page === 'idea' && <span aria-hidden="true">↗</span>}
    </button>
  );
}

function Founder() {
  return (
    <div class="ledger founder">
      <section>
        <span class="kicker">Основатель Amavie</span>
        <h1 class="founder-h">Алихан Урумов</h1>
        <p>
          {tidy(
            'Я запустил Amavie без внешних инвесторов. На момент отклика мы впятером ведём семь продуктов. Первые клиенты уже платят. Большой выручки пока нет.'
          )}
        </p>
        <h2>Что я поручил Арии</h2>
        <p>
          {tidy(
            'Ария следит за расходами, проверяет сервисы, разбирает почту и заявки. Решения о деньгах оставляю за собой. Такой же контроль хочу дать владельцу магазина.'
          )}
        </p>
        <h2>Моя роль в проекте</h2>
        <p>
          {tidy(
            'Я уже делал рекомендательную систему для продуктовой розницы. Теперь хочу проверить путь от совета до повторного заказа. Проведу день в каждом из десяти магазинов и сам продам первые подписки.'
          )}
        </p>
        <a href={TELEGRAM} class="desk-link" target="_blank" rel="noopener noreferrer">
          Написать Алихану в Telegram ↗
        </a>
      </section>
      <section>
        <video
          controls
          playsInline
          preload="none"
          poster="./aria.jpg"
          src="./aria.mp4"
          aria-label="Как Ария помогает вести Amavie"
        />
        <small>Ария в Amavie · как устроена работа команды</small>
        <h2>С чего начну продажи</h2>
        <p>
          {tidy(
            'Первую «Садовую» собрал с ИИ-помощниками меньше чем за сутки после письма X5. В реальном магазине начну с одного вопроса. Какой товар за прошлую неделю пришлось списать, а чего не хватило?'
          )}
        </p>
        <p>
          {tidy(
            'Вместе с владельцем разберём одну категорию по чекам, остаткам и накладным. Сверим результат после закупки и списаний. Затем предложу владельцу оплатить следующий месяц.'
          )}
        </p>
        <button class="desk-link" type="button" onClick={() => visit('idea')}>
          К плану запуска →
        </button>
      </section>
    </div>
  );
}

function Sample() {
  const [sold, setSold] = useState(() => week(ALL_YES).days.reduce((n, d) => n + (d.sold[NOVELTY] ?? 0), 0));
  const result = boxOutcome(sold);
  return (
    <div class="box-proof">
      <div class="kicker">Пример · вымышленные данные</div>
      <h2>Сырники, {trial.pack} упаковок</h2>
      <p>
        Закупка по {rub(trial.cost)}, продаём по {rub(trial.price)}.
      </p>
      <div class="quantity">
        <button
          type="button"
          aria-label="Продать на упаковку меньше"
          disabled={!sold}
          onClick={() => setSold(sold - 1)}
        >
          −
        </button>
        <b>
          Купили {sold} из {trial.pack}
        </b>
        <button
          type="button"
          aria-label="Продать ещё одну упаковку"
          disabled={sold === trial.pack}
          onClick={() => setSold(sold + 1)}
        >
          +
        </button>
      </div>
      <div class="units" aria-hidden="true">
        {Array.from({ length: trial.pack }, (_, i) => (
          <i key={i} class={i < sold ? '' : 'off'} />
        ))}
      </div>
      <dl aria-live="polite" aria-atomic="true">
        <dt>Выручка</dt>
        <dd>{rub(result.revenue)}</dd>
        <dt>Закупка всей коробки</dt>
        <dd>{signed(-result.purchase)}</dd>
        <dt>{result.writeOff ? 'Если остаток списать' : 'Вся коробка продана'}</dt>
        <dd>{signed(result.net)}</dd>
      </dl>
      <small>
        {tidy(
          sold === 0
            ? 'Если ничего не продадим, потеряем всю стоимость коробки.'
            : result.writeOff
              ? `Маржа от продаж ${rub(result.margin)}. Списание остатка обойдётся в ${rub(result.writeOff)}.`
              : 'Списывать нечего. Вся маржа остаётся магазину.'
        )}{' '}
        {tidy(`Закупка окупится, если продать хотя бы ${result.breakEven} упаковок.`)}
      </small>
    </div>
  );
}

function Idea() {
  const high = subscriptions(TARGET),
    low = subscriptions(TARGET / 10);
  return (
    <div class="brief-page">
      <section>
        <div class="kicker">Алихан Урумов · основатель Amavie</div>
        <h1>{tidy('От первой коробки до повторного заказа')}</h1>
        <p>
          {tidy(
            `Предлагаю владельцам прямой франшизы «ОКОЛО» подписку на ИИ-управляющего за ${rub(PRICE)} в месяц.`
          )}
        </p>
        <p>
          {tidy(
            '«Умный ассортимент» X5 подскажет, что поставить на полку. Рэй предложит взять одну коробку, посчитает результат по чекам и спросит, повторить ли заказ. Решает владелец.'
          )}
        </p>
        <div class="start">
          <h2>Как получу первые оплаты</h2>
          <p>
            {tidy(
              `Покажу владельцу, окупается ли Рэй. С учётом закупки и списаний магазину нужно зарабатывать примерно на ${rub(FEE)} больше в неделю.`
            )}
          </p>
          <p>
            {tidy(
              'Попрошу X5 познакомить меня с десятью владельцами в одном городе. Проведу день в каждом магазине. Сравним заказы Рэя и владельца. Отправим только то, что одобрит владелец.'
            )}
          </p>
          <p>
            {tidy(
              'Через три месяца предложу продлить подписку без компенсации за новинки. Если заплатят меньше пяти владельцев, закрою идею.'
            )}
          </p>
          <details>
            <summary>Команда, бюджет и проверка продаж</summary>
            <p>
              {tidy(
                'Первую версию сделаю сам. Позову предпринимателя с опытом в рознице и инженера для подключения касс. Бюджет проверки до 3 млн ₽ без моей оплаты. В него заложил по 30 000 ₽ на магазин для компенсации непроданных новинок. В примере с сырниками показан результат до компенсации.'
              )}
            </p>
            <p>
              {tidy(
                'Попрошу X5 дать данные ста похожих магазинов для сравнения. Проверим, вырастут ли продажи на 5 % относительно них. Отдельно учтём списания. Меньший эффект потребует проверки на большей группе.'
              )}
            </p>
          </details>
        </div>
        <div class="brief-by">
          <p>
            {tidy(
              'В Amavie наш ИИ-помощник Ария следит за расходами и разбирает заявки. Первые продажи Рэя и проверку в магазинах беру на себя.'
            )}
          </p>
          <div class="brief-foot">
            <a href={TELEGRAM}>Написать Алихану ↗</a>
            <button type="button" class="desk-link" onClick={() => visit('author')}>
              Обо мне и Арии →
            </button>
          </div>
        </div>
      </section>
      <section>
        <Sample />
        <button type="button" class="desk-link compare-link" onClick={() => visit('network')}>
          Сравнить 10 магазинов →
        </button>
        <button type="button" class="desk-link shift-demo" onClick={() => visit('shift')}>
          Сверить 18 поставок с Рэем →
        </button>
        <div class="money-model">
          <h2>{tidy(`Откуда ${num(high.revenue / 1e9)} млрд ₽ в год`)}</h2>
          <p>
            {tidy(
              `Такую выручку дадут ${num(TARGET)} платящих магазинов по ${rub(PRICE)} в месяц. При подключении 10 % из них выручка составит ${num(low.revenue / 1e6)} млн ₽ в год.`
            )}
          </p>
          <details>
            <summary>Что остаётся с одной подписки</summary>
            <p>
              {tidy(
                `Когда подключим несколько сотен магазинов, рассчитываю тратить до ${rub(COST)} в месяц на каждый. Из ${rub(PRICE)} останется ${rub(PRICE - COST)} до расходов на разработку и продажи. Если затраты окажутся выше, пересмотрю цену или закрою проект.`
              )}
            </p>
          </details>
          <button type="button" class="desk-link" onClick={() => visit('economics')}>
            Изменить условия →
          </button>
        </div>
      </section>
    </div>
  );
}

function Proposal({ page }: { page: Page }) {
  const modal = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    modal.current?.showModal();
  }, []);
  return (
    <dialog ref={modal} class="brief-modal" aria-labelledby="brief-title" onClose={() => (current.value = null)}>
      <div class="brief-nav">
        <span id="brief-title">
          <i aria-hidden="true">✦</i> Рэй для X5
        </span>
        <nav class="desk-tabs" aria-label="Разделы проекта">
          {(Object.keys(areas) as Page[]).map(id => (
            <button
              type="button"
              key={id}
              aria-current={page === id ? 'page' : undefined}
              onClick={() => visit(id)}
            >
              {areas[id]}
            </button>
          ))}
        </nav>
        <button type="button" onClick={() => modal.current?.close()}>
          Закрыть <span aria-hidden="true">×</span>
        </button>
      </div>
      <div class="brief-body" key={page}>
        {page === 'idea' ? (
          <Idea />
        ) : page === 'network' ? (
          <Network />
        ) : page === 'shift' ? (
          <Shift pricePage={() => visit('economics')} />
        ) : page === 'economics' ? (
          <Economics />
        ) : (
          <Founder />
        )}
      </div>
    </dialog>
  );
}

export function Business() {
  return current.value ? <Proposal page={current.value} /> : null;
}
