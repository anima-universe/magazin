import { ALL_NO, week } from './week.ts';
import type { Choice } from './week.ts';

export const SAMPLES=1000;
export function compare(c:Choice,seed:number){
  return week(c,seed).earned-week(ALL_NO,seed).earned;
}
export function summary(diffs:number[], fee:number) {
  const values=diffs.map(x=>x-fee).sort((a,b)=>a-b);
  const pick=(p:number)=>values[Math.floor((values.length-1)*p)];
  return {low:pick(.1),mid:pick(.5),high:pick(.9),covered:values.filter(x=>x>=0).length};
}
