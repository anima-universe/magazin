import { IdeaButton } from './Business.tsx';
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
    if (!ready) void play();
  };
  return (
    <section class="welcome">
      <header>
        <Brand />
        <nav aria-label="Демонстрация для X5">
          <IdeaButton page="network" label="10 магазинов" />
          <IdeaButton />
        </nav>
      </header>
      <div class="lobby">
        <div class="facade" aria-hidden="true">
          <img class="market" src="./facade.svg" alt="" width="720" height="442" />
          <img class="host" src="./ray.svg" alt="" width="480" height="380" />
        </div>
        <div class="invitation">
          <span class="kicker">Семь решений · Две минуты</span>
          <h1>{ready ? 'С возвращением в «Садовую»' : 'Сколько заказать на завтра?'}</h1>
          <p>
            {ready
              ? 'Рэй сохранил ход недели. Можно вернуться к своим решениям или посмотреть на магазин глазами покупателя.'
              : 'Вы — владелец магазина. ИИ‑управляющий Рэй предложит, что взять и когда снизить цену. В воскресенье посчитаем, окупились ли его советы.'}
          </p>
          <button class="primary" type="button" onClick={enter}>
            {ready ? (stage.value === 'end' ? 'Вернуться к итогам' : 'Продолжить неделю') : 'Открыть магазин'}
            <Mark name="arrow" />
          </button>
          <div class="visit-actions">
            {!ready && (
              <button
                type="button"
                class="skip"
                onClick={() => {
                  navigate('owner');
                  skip();
                }}
              >
                Сразу к итогам
              </button>
            )}
            <button class="secondary" type="button" onClick={() => navigate('buyer')}>
              {ready && <Mark name="bag" size={18} />}Зайти покупателем
            </button>
          </div>
          <IdeaButton page="shift" label="Как Рэй ведёт пять магазинов" />
          <div class="signature">
            <IdeaButton page="author" label="Алихан Урумов" /> · основатель Amavie
            <small>Демо на вымышленных данных</small>
          </div>
        </div>
      </div>
    </section>
  );
}
