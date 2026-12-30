import { examples } from './variation.ts';
import type { Choice } from './week.ts';

// У всех трёх вариантов один и тот же спрос. Считаем вне потока экрана.
self.onmessage = (event: MessageEvent<Choice>) => {
  self.postMessage(examples(event.data, progress => self.postMessage({ progress })));
};
