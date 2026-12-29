import { signal } from '@preact/signals';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ALL_YES, NOVELTY, week } from '../engine/index.ts';
import { PRICE, COST, FEE } from '../ray/shop.ts';
import { boxOutcome, subscriptions, trial } from '../business.ts';
import { num, rub, signed, tidy } from '../format.ts';

export const TELEGRAM = 'https://t.me/Uruk_Han';
const visible = signal(false);
const scenario = 50_000;

export function IdeaButton({ label = 'Идея для X5' }: { label?: string }) {
  return (
    <button class="brief-open" type="button" aria-haspopup="dialog" onClick={() => (visible.value = true)}>
      {label} <span aria-hidden="true">↗</span>
    </button>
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

function Proposal() {
  const modal = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    modal.current?.showModal();
  }, []);
  const high = subscriptions(scenario),
    low = subscriptions(scenario / 10);
  return (
    <dialog ref={modal} class="brief-modal" aria-labelledby="brief-title" onClose={() => (visible.value = false)}>
      <div class="brief-nav">
        <span id="brief-title">Предложение для X5</span>
        <button type="button" onClick={() => modal.current?.close()}>
          Закрыть <span aria-hidden="true">×</span>
        </button>
      </div>
      <div class="brief-body">
        <div class="brief-page">
          <section>
            <div class="kicker">Алихан Урумов · основатель Amavie</div>
            <h1>{tidy('От первой коробки до повторного заказа')}</h1>
            <p>
              {tidy(
                `Предлагаю продавать владельцам магазинов «ОКОЛО» подписку на ИИ-управляющего за ${rub(PRICE)} в месяц.`
              )}
            </p>
            <p>
              {tidy(
                '«Умный ассортимент» X5 подсказывает, что поставить на полку. Рэй предложит взять одну коробку, посчитает результат по чекам и спросит, повторить ли заказ.'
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
                  'Через три месяца предложу платное продолжение. Если заплатят меньше пяти владельцев, закрою идею.'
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
                <a href="./aria.html">Ария в работе ↗</a>
              </div>
            </div>
          </section>
          <section>
            <Sample />
            <div class="money-model">
              <h2>{tidy(`Откуда ${num(high.revenue / 1e9)} млрд ₽ в год`)}</h2>
              <p>
                {tidy(
                  `Такую выручку дадут ${num(scenario)} платящих магазинов по ${rub(PRICE)} в месяц. При подключении 10 % из них выручка составит ${num(low.revenue / 1e6)} млн ₽ в год.`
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
            </div>
          </section>
        </div>
      </div>
    </dialog>
  );
}

export function Business() {
  return visible.value ? <Proposal /> : null;
}
