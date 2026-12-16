import { useCallback, useMemo, useState } from 'react';
import { GEN_BY_ID } from '../gen';
import { makeProblem, randomSeed } from '../gen/runner';
import { navigate } from '../lib/router';
import type { Problem } from '../lib/types';
import { recordAttempt, rememberSeed } from '../state/appState';
import { useAppState } from '../state/AppStateContext';
import { ProblemSolver } from './ProblemSolver';
import { RichText } from './RichText';

function build(genId: string): { problem: Problem | null; error: string | null } {
  const gen = GEN_BY_ID[genId];
  if (!gen) return { problem: null, error: `Нет такого типа задач: ${genId}` };
  try {
    return { problem: makeProblem(gen, randomSeed()), error: null };
  } catch (e) {
    return { problem: null, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Бесконечная практика по одному генератору. */
export function Practice({ genId, onBack }: { genId: string; onBack?: () => void }) {
  const { state, update } = useAppState();
  const [cur, setCur] = useState(() => build(genId));
  const gen = GEN_BY_ID[genId];
  const st = state.stats[genId];

  const next = useCallback(() => setCur(build(genId)), [genId]);
  const head = useMemo(() => gen && (
    <div className="practice-head">
      {onBack && <button type="button" className="btn link-btn" onClick={onBack}>← к списку</button>}
      <h2><RichText text={gen.title} /></h2>
      <div className="muted small">
        {st ? `Решено верно ${st.correct} из ${st.attempts}` : 'Ещё не решали'}
        {' · '}билеты: {gen.tickets.map((t, i) => (
          <span key={t}>{i ? ', ' : ''}<button type="button" className="link-btn inline" onClick={() => navigate('tickets', String(t))}>{t}</button></span>
        ))}
      </div>
    </div>
  ), [gen, st, onBack]);

  if (!gen) return <div className="panel">Неизвестный тип задачи.</div>;
  if (!cur.problem) return <div className="panel bad-text">Не удалось построить вариант: {cur.error}. <button type="button" className="btn" onClick={next}>Попробовать ещё</button></div>;
  const p = cur.problem;
  return (
    <ProblemSolver
      key={`${p.gen}:${p.seed}`}
      problem={p}
      head={head}
      onNext={next}
      onTicket={() => navigate('tickets', String(gen.tickets[0]))}
      onAttempt={(ok) => update((s) => rememberSeed(recordAttempt(s, genId, ok), genId, p.seed))}
    />
  );
}
