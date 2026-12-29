import { stage } from '../store.ts';
import { play, skip } from '../story.tsx';
import { navigate } from '../ray/dialogue.ts';

const symbols = {
  arrow: 'M4 12h16M14 6l6 6-6 6',
  send: 'M12 20V4m-7 7 7-7 7 7',
  back: 'M15 5l-7 7 7 7',
  bag: 'M4 8h16l1 13H3L4 8Zm4 1V6a4 4 0 0 1 8 0v3',
  close: 'M6 6l12 12M6 18 18 6',
  store: 'M3 9l2-6h14l2 6c0 4-6 4-6 0 0 4-6 4-6 0 0 4-6 4-6 0Zm2 5v7h14v-7m-9 7v-6h4v6',
  chart: 'M4 20V4m0 16h16M8 16v-3m5 3V9m5 7V5',
  chat: 'M21 11a9 8 0 0 1-12 7.5L4 21l1-5a9 8 0 1 1 16-5Zm-13 0h.2m3.7 0h.2m3.7 0h.2',
  reply: 'M10 5 3 12l7 7v-4c5 0 8 0 11 4 0-7-3-10-11-10V5Z',
  tick: 'M4 12l5 5L20 6',
  list: 'M8 5h12M8 12h12M8 19h12M3 5h.3M3 12h.3M3 19h.3',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9 4v-5m0-4v.5',
};
export const Mark = ({ name, size = 21 }: { name: keyof typeof symbols; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={symbols[name]} />
  </svg>
);
export const Brand = () => (
  <span class="brand">
    <svg width="23" height="23" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C14 9 15 10 24 12C15 14 14 15 12 24C10 15 9 14 0 12C9 10 10 9 12 0Z" />
    </svg>
    Садовая
  </span>
);
export const Avatar = () => (
  <span class="avatar">
    <img src="./ray.svg#portrait" alt="" width="50" height="50" />
  </span>
);
export const Portrait = () => (
  <div class="art">
    <img src="./ray.svg" alt="Рэй, лис в зелёном пиджаке с золотым значком" width="480" height="380" />
  </div>
);
export function Welcome() {
  const ready = stage.value !== 'start';
  const enter = () => {
    navigate('owner');
    if (!ready) {
      void play();
    }
  };
  return (
    <section class="welcome">
      <header>
        <Brand />
        <button
          type="button"
          class="skip"
          onClick={() => {
            navigate('owner');
            if (!ready) {
              skip();
            }
          }}
        >
          {ready ? 'К моей неделе' : 'Итоги недели'}
          <Mark name="chart" size={18} />
        </button>
      </header>
      <div class="lobby">
        <Portrait />
        <div class="invitation">
          <div>
            <span class="kicker">Ваш ИИ-управляющий</span>
            <h1>
              {ready ? 'С возвращением.' : 'Доброе утро.'} <br />
              {ready ? 'Я на месте.' : 'Я Рэй.'}
            </h1>
            <p>
              {ready
                ? 'Я сохранил ход недели. Продолжим с того же места или посмотрим на магазин глазами покупателя?'
                : 'За две минуты проживём неделю в вашем магазине. Я посчитаю заказ и покажу, где теряются деньги. Решать вам.'}
            </p>
            <button class="primary" type="button" onClick={enter}>
              {ready ? (stage.value === 'end' ? 'Вернуться к итогам' : 'Продолжить неделю') : 'Открыть магазин'}{' '}
              <Mark name="arrow" />
            </button>
            <button class="secondary" type="button" onClick={() => navigate('buyer')}>
              <Mark name="bag" size={19} />
              Зайти покупателем
            </button>
            <small>Магазин вымышленный. Расчёт настоящий.</small>
          </div>
        </div>
      </div>
    </section>
  );
}
