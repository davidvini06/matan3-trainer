import { useState, type ReactNode } from 'react';
import { checkAll, initialValues, type CheckResult } from '../lib/check';
import type { Problem } from '../lib/types';
import { AnswerFields, ReferenceAnswers } from './AnswerFields';
import { FigureView } from './FigureView';
import { FourierView } from './FourierView';
import { HotkeyBar, useOptionHotkeys } from './Hotkeys';
import { RichText } from './RichText';

export function SolutionSteps({ problem }: { problem: Problem }) {
  return (
    <div className="panel solution">
      <div className="panel-title">Решение</div>
      <ol className="steps">
        {problem.steps.map((s, i) => <li key={i}><RichText text={s} block /></li>)}
      </ol>
      {problem.solutionFigure && <FigureView fig={problem.solutionFigure} />}
      <ReferenceAnswers fields={problem.fields} />
    </div>
  );
}

/** Условие задачи с рисунком. */
export function Statement({ problem }: { problem: Problem }) {
  return (
    <>
      <RichText className="statement" text={problem.statement} block />
      {problem.figure && <FigureView fig={problem.figure} />}
    </>
  );
}

/**
 * Практика: условие и поля ответа; справа — подсказки (по одной) и пошаговое решение.
 * Enter — проверить (после верного ответа — следующая), ⌥N — следующая, ⌥H — ещё подсказка, ⌥S — решение.
 * Перемонтируйте компонент (key) при смене задачи.
 */
export function ProblemSolver({ problem, onAttempt, onNext, head, onTicket }: {
  problem: Problem;
  onAttempt: (correct: boolean) => void;
  onNext: () => void;
  head?: ReactNode;
  onTicket?: () => void;
}) {
  const [values, setValues] = useState<string[][]>(() => problem.fields.map(initialValues));
  const [results, setResults] = useState<CheckResult[] | null>(null);
  const [hints, setHints] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [recorded, setRecorded] = useState(false);

  const allCorrect = results?.every((r) => r.status === 'correct') ?? false;
  const anyEmpty = results?.some((r) => r.status === 'empty' || r.status === 'invalid');

  const check = () => {
    if (allCorrect) { onNext(); return; }
    const res = checkAll(problem.fields, values);
    setResults(res);
    const complete = res.every((r) => r.status === 'correct' || r.status === 'wrong');
    // в статистику идёт первая полная попытка; подсмотренное решение — не засчитываем
    if (complete && !recorded) {
      setRecorded(true);
      onAttempt(res.every((r) => r.status === 'correct') && !showSolution);
    }
  };

  const moreHint = () => setHints((h) => Math.min(problem.hints.length, h + 1));
  const toggleSolution = () => {
    setShowSolution((v) => !v);
    if (!recorded) { setRecorded(true); onAttempt(false); }
  };

  useOptionHotkeys({ KeyH: moreHint, KeyS: toggleSolution, KeyN: onNext, KeyL: () => onTicket?.() });

  return (
    <div className="solver-grid">
      <div className="solver-main">
        {head}
        <Statement problem={problem} />
        {problem.fourier && !showSolution && <div className="muted small">График суммы ряда появится в решении.</div>}
        <AnswerFields
          idPrefix={`${problem.gen}-${problem.seed}`}
          fields={problem.fields}
          values={values}
          onChange={(v) => { setValues(v); if (!allCorrect) setResults(null); }}
          results={results}
          onSubmit={check}
        />
        {results && !anyEmpty && (
          <div className={`verdict ${allCorrect ? 'ok' : 'bad'}`} role="status">
            {allCorrect ? '✓ Верно. Enter — следующая задача' : '✗ Есть ошибки — исправьте или возьмите подсказку'}
          </div>
        )}
        {results && anyEmpty && <div className="verdict neutral" role="status">Заполните поля, отмеченные выше</div>}
        <div className="row actions">
          <button type="button" className="btn primary" onClick={check}>{allCorrect ? 'Следующая' : 'Проверить'} <kbd>↵</kbd></button>
          <button type="button" className="btn" onClick={onNext}>Другой вариант <kbd>⌥N</kbd></button>
          {onTicket && <button type="button" className="btn link-btn" onClick={onTicket}>Теория к задаче <kbd>⌥L</kbd></button>}
        </div>
      </div>
      <aside className="solver-side">
        <div className="side-block">
          <div className="side-head">
            <span>Подсказки {hints}/{problem.hints.length}</span>
            {hints < problem.hints.length && <button type="button" className="btn tiny-btn" onClick={moreHint}>{hints ? 'Ещё' : 'Показать'} <kbd>⌥H</kbd></button>}
          </div>
          {problem.hints.slice(0, hints).map((h, i) => (
            <div key={i} className="panel hint"><span className="hint-n">{i + 1}</span><RichText text={h} block /></div>
          ))}
        </div>
        <button type="button" className={`side-toggle ${showSolution ? 'open' : ''}`} aria-expanded={showSolution} onClick={toggleSolution}>
          <span>Пошаговое решение</span><kbd>⌥S</kbd>
        </button>
        {showSolution && <SolutionSteps problem={problem} />}
        {showSolution && problem.fourier && <FourierView plot={problem.fourier} />}
      </aside>
      <HotkeyBar items={[['↵', 'проверить / дальше'], ['⌥N', 'другой вариант'], ['⌥H', 'подсказка'], ['⌥S', 'решение'], ['⌥L', 'теория']]} />
    </div>
  );
}
