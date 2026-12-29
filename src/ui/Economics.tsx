import { signal } from '@preact/signals';
import { initialMarket, market, TARGET } from '../business.ts';
import { PRICE, COST } from '../ray/shop.ts';
import { num, rub, signed, tidy, plural } from '../format.ts';

type RangeProps = {
  label: string;
  unit: string;
  value: number;
  onChange: (value: number) => void;
  max: number;
  min?: number;
  step?: number;
  hint?: string;
};
export function Range({ label, unit, value, onChange, min = 0, max, step = 1, hint }: RangeProps) {
  return (
    <div class="adjustment">
      <label>
        <span class="spread">
          <span>{label}</span>
          <b>{unit}</b>
        </span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          aria-valuetext={unit}
          style={{ '--p': ((value - min) / (max - min)) * 100 + '%' }}
          onInput={e => onChange(Number(e.currentTarget.value))}
        />
      </label>
      {hint && <small>{tidy(hint)}</small>}
    </div>
  );
}

const model = signal(initialMarket);

export function Economics() {
  const m = model.value;
  const set = (patch: Partial<typeof m>) => {
    model.value = { ...m, ...patch };
  };
  const { paying, revenue, expense, contribution, orders, unit, pilot } = market(m);
  const scale = m.share === 100 && m.reach === TARGET;
  return (
    <div class="ledger">
      <section>
        <span class="kicker">Сценарий · оценка автора</span>
        <h1>Сколько дадут подписки?</h1>
        <p>
          {tidy(
            `Магазин платит за Рэя ${rub(PRICE)} в месяц. Сдвиньте ползунки, чтобы проверить, что останется бизнесу.`
          )}
        </p>
        <Range
          label="Доступно магазинов"
          value={m.reach}
          min={1000}
          max={TARGET}
          step={1000}
          unit={num(m.reach)}
          onChange={reach => set({ reach })}
        />
        <Range
          label="Доля платящих"
          value={m.share}
          max={100}
          unit={m.share + ' %'}
          onChange={share => set({ share })}
        />
        <Range
          label="Расходы на точку в месяц"
          value={m.cost}
          max={8000}
          step={100}
          unit={rub(m.cost)}
          onChange={cost => set({ cost })}
        />
        <div class="desk-links">
          <button
            class="desk-link"
            type="button"
            onClick={() =>
              set(
                scale ? { share: initialMarket.share, reach: initialMarket.reach } : { share: 100, reach: TARGET }
              )
            }
          >
            {scale ? 'Вернуть исходное число оплат' : 'Как получить 3 млрд ₽ в год'}{' '}
            <span aria-hidden="true">→</span>
          </button>
          {m !== initialMarket && (
            <button
              class="subtle"
              type="button"
              onClick={() => {
                model.value = initialMarket;
              }}
            >
              Сбросить
            </button>
          )}
        </div>
        {scale && (
          <small>
            Для этого каждый из 50 000 магазинов должен платить весь год. Это верхняя граница нашего сценария.
          </small>
        )}
        <div class="pilot">
          <h2>Первые десять магазинов</h2>
          <p>
            Проверка через три месяца. Сколько владельцев действительно продлили подписку за свой счёт, без
            компенсации за новинки?
          </p>
          <Range
            label="Платных продлений"
            unit={m.renewals + ' из 10'}
            value={m.renewals}
            max={10}
            onChange={renewals => set({ renewals })}
          />
          <div class="pilot-result" aria-live="polite">
            <b>
              {pilot === 'stop'
                ? 'Закрою проект'
                : pilot === 'revise'
                  ? 'Пересмотрю цену или остановлюсь'
                  : 'Проверю повторные оплаты'}
            </b>
            <small>
              {tidy(
                pilot === 'stop'
                  ? 'Заплатили меньше пяти владельцев. Этого недостаточно, чтобы продолжать по нашему плану.'
                  : pilot === 'revise'
                    ? `Расходы выше цели ${rub(COST)} на магазин в месяц при работе с сотнями точек.`
                    : 'Первый порог пройден. Сверю списания, прирост заработка и удержание перед расширением.'
              )}
            </small>
          </div>
        </div>
      </section>
      <section>
        <div class="performance" aria-live="polite" aria-atomic="true">
          <div class="kicker">
            Выручка за год · {num(paying)} {plural(paying, 'точка', 'точки', 'точек')}
          </div>
          <strong>{rub(revenue)}</strong>
          <dl class="desk-math">
            <dt>Обслуживание</dt>
            <dd>{signed(-expense)}</dd>
            <dt>{contribution < 0 ? 'Дефицит' : 'Останется'}</dt>
            <dd>{contribution < 0 ? signed(contribution) : rub(contribution)}</dd>
          </dl>
          <small>
            {tidy(
              `С платящего магазина ${signed(unit)} в месяц до затрат на разработку, продажи и управление. Число оплат каждый месяц одинаковое.`
            )}
          </small>
        </div>
        <div class="supply">
          <h2>Что получает X5</h2>
          <p>
            Долю X5 в доходах от подписок предстоит согласовать. Отдельно проверим, станут ли магазины больше
            заказывать у X5 через OKOLO.Market.
          </p>
          <Range
            label="Дополнительные закупки у X5"
            value={m.extraOrders}
            max={30000}
            step={500}
            unit={rub(m.extraOrders)}
            onChange={extraOrders => set({ extraOrders })}
            hint="На одну платящую точку в месяц. Исходная оценка нулевая, пока нет данных."
          />
          <dl class="desk-math" aria-live="polite">
            <dt>Прирост поставок за год</dt>
            <dd>{rub(orders)}</dd>
          </dl>
          <small>
            Этот оборот показан отдельно. Для оценки заработка X5 понадобятся маржа конкретных товаров и стоимость
            доставки.
          </small>
          <details>
            <summary>Как проверю эффект</summary>
            <p>
              Сопоставлю заказы до и после подключения с динамикой ста похожих магазинов. Проверю, что товар купили
              с полки и заказ повторили. Рост запаса сам по себе пользы магазину не приносит.
            </p>
          </details>
        </div>
      </section>
    </div>
  );
}
