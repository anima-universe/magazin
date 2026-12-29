// Состояние недели. Всё, что видно на экране, считается из ответов владельца.
import { computed, signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { ALL_NO, GOODS, NOVELTY, SUN, week } from './engine/index.ts';
import type { Choice } from './engine/index.ts';

export type Message =
  | { id: number; kind: 'time'; text: string }
  | { id: number; kind: 'typing' }
  | { id: number; kind: 'me'; text: string }
  | { id: number; kind: 'evening'; d: number; auto: boolean }
  | { id: number; kind: 'ray'; text: string; extra?: ComponentChildren; wide?: boolean; note?: Note; answers?: string[]; answer?: (k: number) => void };

/** Зачем этот шаг нужен магазину. */
export interface Note { title: string; text: string; kicker?: string }

export const choice = signal<Choice>(ALL_NO);
/** Решение воскресенья по следующей поставке, за пределами завершившейся недели. */
export const repeatTrial = signal<boolean | undefined>(undefined);
export const life = computed(() => week(choice.value));

/** Какой момент недели показываем: день и утро это или вечер. */
export const moment = signal<{ d: number; evening: boolean }>({ d: 0, evening: false });
export const stock = computed(() => {
  const day = life.value.days[moment.value.d];
  return moment.value.evening ? day.evening : day.morning;
});
/** Сколько мест на полке пустует. Место под новинку не в счёт. */
export const gaps = computed(() => stock.value.filter((q, i) => !q && !(i === NOVELTY && !choice.value.fresh)).length);
/** Воскресенье, вечер: пустые места заполнит утренний привоз, тревожиться не о чем. */
export const waiting = computed(() => moment.value.d === SUN && moment.value.evening);
/** Заработок с начала недели. */
export const earned = computed(() => life.value.days
  .slice(0, moment.value.d + (moment.value.evening ? 1 : 0)).reduce((s, x) => s + x.earned, 0));

export const stage = signal<'start' | 'week' | 'end'>('start');
/** Неделю не проживали, а сразу открыли итог. */
export const skipped = signal(false);
export const note = signal<Note | null>(null);
export const messages = signal<Message[]>([]);
/** Открытая карточка товара. */
export const product = signal<number | null>(null);
/** Открыта ли полка поверх переписки (на телефоне). */
export const shelfOpen = signal(false);
/** День, заказ которого ещё можно править. */
export const draft = signal<number | null>(null);
/** Товар, о котором сейчас речь: он подсвечен на полке. */
export const focus = signal<number | null>(null);

export function edit(d: number, i: number, q: number): void {
  const advice = life.value.days[d].lines[i].advice;
  const day = { ...choice.value.edits[d] };
  if (q === advice) delete day[i]; else day[i] = q;
  choice.value = { ...choice.value, edits: { ...choice.value.edits, [d]: day } };
}
export const sale = (i: number): boolean => choice.value.sale && moment.value.d >= 4 && GOODS[i].name.startsWith('Йогурт');
