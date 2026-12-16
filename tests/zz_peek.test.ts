import { it } from 'vitest';
import { GEN_BY_ID } from '../src/gen';
import { makeProblem, stats } from '../src/gen/runner';
it('peek', () => {
  const ids = (process.env.IDS ?? '').split(',');
  for (const id of ids) for (const s of [1, 2, 3]) {
    const p = makeProblem(GEN_BY_ID[id], s * 101);
    console.log('====', id, s, '\n', p.statement, '\n', p.fields.map((f) => `${f.label} = ${f.tex} | ${'value' in f ? f.value : ''} | check ${'check' in f && f.check && typeof f.check !== 'function' ? JSON.stringify(f.check) : ''}`).join('\n '), '\n', p.steps.join('\n '));
  }
  console.log(stats);
});
