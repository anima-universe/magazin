// Как показываем числа и текст.
export const NB = '\u00a0';
export const num = (n: number): string => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, NB);
export const rub = (n: number): string => num(n) + NB + '₽';
export const signed = (n: number): string => (Math.round(n) ? (n < 0 ? '−' : '+') : '') + rub(Math.abs(n));

export function plural(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many;
}

const SHORT = /(^|[\s(«])([А-Яа-яЁё]{1,2}) (?=\S)/g;
/** Короткие слова не висят в конце строки, число не отрывается от своего слова, «ИИ-управляющий» не рвётся. */
export const tidy = (s: string): string =>
  s.replace(SHORT, `$1$2${NB}`).replace(SHORT, `$1$2${NB}`).replace(/(\d) (?=[\dА-Яа-яЁё₽%])/g, `$1${NB}`).replace(/ –/g, `${NB}–`).replace(/ИИ-/g, 'ИИ-\u2060');

/** «Молоко 3,2 %, 1 л» → «молоко». */
export const shortName = (name: string): string => name.split(/,| \d/)[0].toLowerCase();
