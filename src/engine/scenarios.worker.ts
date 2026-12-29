import { compare, SAMPLES } from './variation.ts';
import type { Choice } from './week.ts';

// Для обеих стратегий один и тот же случайный спрос. Считаем вне потока экрана.
self.onmessage=(event:MessageEvent<Choice>)=>{
  const diffs:number[]=[];
  for(let seed=1;seed<=SAMPLES;seed++){
    diffs.push(compare(event.data,seed));
    if(seed%100===0)self.postMessage({progress:seed});
  }
  self.postMessage({diffs});
};
