import { useEffect, useMemo, useState } from 'react';
import { GEN_BY_ID } from '../gen';
import { makeProblem } from '../gen/runner';
import { buildExamTasks, buildWorkTasks, workDef, WORKS } from '../data/works';
import { TICKETS } from '../data/tickets';
import { checkAll, initialValues, type CheckResult } from '../lib/check';
import { Rng } from '../lib/random';
import { navigate } from '../lib/router';
import type { Problem } from '../lib/types';
import { AnswerFields } from '../components/AnswerFields';
import { SolutionSteps, Statement } from '../components/ProblemSolver';
import { FourierView } from '../components/FourierView';
import { RichText } from '../components/RichText';
import { TicketView } from '../components/TicketView';
import { recordAttempt, type MockState, type WorkId } from '../state/appState';
import { useAppState } from '../state/AppStateContext';

function fmtTime(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(sec).padStart(2, '0')}`;
}

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

function problemsOf(m: MockState): (Problem | null)[] {
  return m.tasks.map((t) => {
    const g = GEN_BY_ID[t.gen];
    try { return g ? makeProblem(g, t.seed) : null; } catch { return null; }
  });
}

/** Баллы за задачу: доля верных полей × вес задачи. */
function scoreOf(results: CheckResult[], points: number): number {
  if (!results.length) return 0;
  const ok = results.filter((r) => r.status === 'correct').length;
  return Math.round((ok / results.length) * points * 100) / 100;
}

export function MockMode({ exam, arg }: { exam: boolean; arg: string | null }) {
  const { state, update } = useAppState();
  const m = state.mock && (state.mock.work === 'exam') === exam ? state.mock : null;
  const otherRunning = state.mock && state.mock.finishedAt === null && (state.mock.work === 'exam') !== exam;
  const [minutes, setMinutes] = useState(exam ? 120 : state.settings.mockMinutes);

  const start = (work: WorkId) => {
    const rng = new Rng(Date.now() % 2 ** 31);
    const tasks = work === 'exam' ? buildExamTasks(state.settings.examTasks, rng) : buildWorkTasks(workDef(work)!, rng);
    const mock: MockState = {
      work, startedAt: Date.now(), minutes, tasks, inputs: {}, selfMarks: {}, finishedAt: null,
      ticket: work === 'exam' ? rng.int(1, TICKETS.length) : undefined,
    };
    update((s) => ({ ...s, mock, settings: work === 'exam' ? s.settings : { ...s.settings, mockMinutes: minutes } }));
  };

  if (otherRunning) {
    return (
      <div className="page">
        <h1>{exam ? 'Пробный экзамен' : 'Пробные КР'}</h1>
        <div className="panel">Сейчас идёт {exam ? 'пробная КР' : 'пробный экзамен'}. Завершите её или откажитесь от неё, чтобы начать новую работу.
          <div className="row actions">
            <button type="button" className="btn primary" onClick={() => navigate(exam ? 'mock' : 'exam')}>Перейти к ней</button>
          </div>
        </div>
      </div>
    );
  }

  if (!m) {
    const preset = arg && WORKS.some((w) => w.id === arg) ? arg : null;
    return (
      <div className="page">
        <header className="page-head">
          <h1>{exam ? 'Пробный экзамен' : 'Пробные контрольные'}</h1>
          <p className="muted">Решения скрыты до сдачи. После сдачи — разбор каждой задачи, баллы и история.</p>
        </header>
        <div className="row wrap">
          <label className="row">Время, минут: <input type="number" min={10} max={300} className="answer narrow" value={minutes} onChange={(e) => setMinutes(Math.max(10, Math.min(300, Number(e.target.value) || 80)))} /></label>
          {exam && (
            <label className="row">Задач:
              <select value={state.settings.examTasks} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, examTasks: Number(e.target.value) as 5 | 6 } }))}>
                <option value={6}>6 (по одной на раздел А–Е)</option>
                <option value={5}>5 (В и Г объединены)</option>
              </select>
            </label>
          )}
        </div>
        {exam ? (
          <div className="ready-grid">
            <button type="button" className="ready-card" onClick={() => start('exam')}>
              <b>Начать экзамен</b>
              <div className="muted small">{state.settings.examTasks} задач (по 2 балла) + 1 теоретический вопрос из 35 (2 балла, самооценка)</div>
            </button>
          </div>
        ) : (
          <div className="ready-grid">
            {WORKS.map((w) => (
              <button key={w.id} type="button" className={`ready-card ${preset === w.id ? 'highlight' : ''}`} onClick={() => start(w.id)}>
                <b>{w.title}</b>
                <div className="muted small">{w.topics}</div>
                <ol className="tiny muted">{w.slots.map((s, i) => <li key={i}>{s.title}</li>)}</ol>
              </button>
            ))}
          </div>
        )}
        <History exam={exam} />
      </div>
    );
  }

  return <MockRun key={m.startedAt} m={m} />;
}

function History({ exam }: { exam: boolean }) {
  const { state } = useAppState();
  const list = state.history.filter((h) => (h.work === 'exam') === exam).slice(-12).reverse();
  if (!list.length) return null;
  return (
    <section>
      <h2>История</h2>
      <table className="table">
        <thead><tr><th>Работа</th><th>Дата</th><th>Баллы</th></tr></thead>
        <tbody>
          {list.map((h, i) => (
            <tr key={i}>
              <td>{h.work === 'exam' ? 'Экзамен' : workDef(h.work)?.title}</td>
              <td>{new Date(h.finishedAt).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</td>
              <td>{h.score} / {h.total} ({Math.round((h.score / h.total) * 100)}%)</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function MockRun({ m }: { m: MockState }) {
  const { update } = useAppState();
  const problems = useMemo(() => problemsOf(m), [m.tasks]); // eslint-disable-line react-hooks/exhaustive-deps
  const finished = m.finishedAt !== null;
  const now = useNow(!finished);
  const deadline = m.startedAt + m.minutes * 60_000;
  const left = deadline - now;
  const ticket = m.ticket ? TICKETS.find((t) => t.n === m.ticket) : undefined;
  const [showTicket, setShowTicket] = useState(false);
  const title = m.work === 'exam' ? 'Пробный экзамен' : `Пробная ${workDef(m.work)?.title}`;

  const valuesOf = (i: number, p: Problem) => m.inputs[i] ?? p.fields.map(initialValues);
  const results = useMemo(() => problems.map((p, i) => (p ? checkAll(p.fields, m.inputs[i] ?? p.fields.map(initialValues)) : [])), [problems, m.inputs]);
  const theoryPoints = ticket ? 2 : 0;
  const total = m.tasks.reduce((a, t) => a + t.points, 0) + theoryPoints;
  const score = Math.round((m.tasks.reduce((a, t, i) => a + scoreOf(results[i], t.points), 0) + (ticket && m.selfMarks[-1] ? theoryPoints : 0)) * 100) / 100;

  const finish = () => {
    update((s) => {
      if (!s.mock || s.mock.finishedAt !== null) return s;
      let next = s;
      const wrong: string[] = [];
      m.tasks.forEach((t, i) => {
        const ok = results[i].length > 0 && results[i].every((r) => r.status === 'correct');
        const statGen = t.gen === 'b-green-kr' ? 'b-green' : t.gen === 'e-kr4' ? 'e-series' : t.gen;
        next = recordAttempt(next, statGen, ok);
        if (!ok) wrong.push(statGen);
      });
      return { ...next, mock: { ...s.mock, finishedAt: Date.now() }, history: [...s.history, { work: m.work, finishedAt: Date.now(), score, total, wrong }].slice(-100) };
    });
  };

  // время вышло — сдаём автоматически
  useEffect(() => {
    if (!finished && left <= 0) finish();
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const setInputs = (i: number, v: string[][]) => update((s) => (s.mock && s.mock.finishedAt === null ? { ...s, mock: { ...s.mock, inputs: { ...s.mock.inputs, [i]: v } } } : s));
  const abandon = () => update((s) => ({ ...s, mock: null }));

  return (
    <div className="page mock">
      <header className="page-head mock-head">
        <div>
          <div className="eyebrow">{finished ? 'Работа сдана' : 'Идёт работа · решения скрыты до сдачи'}</div>
          <h1>{title}</h1>
        </div>
        {!finished ? (
          <div className={`timer ${left < 5 * 60_000 ? 'bad-text' : ''}`} aria-live="off">⏱ {fmtTime(left)}</div>
        ) : (
          <div className="score">{score} / {total}</div>
        )}
      </header>

      {problems.map((p, i) => {
        const t = m.tasks[i];
        if (!p) return <div key={i} className="panel bad-text">Задача {i + 1}: не удалось построить вариант.</div>;
        const res = finished ? results[i] : null;
        return (
          <section key={i} className="mock-task">
            <div className="task-head">
              <b>Задача {i + 1}.</b> <span className="muted">{t.title}</span>
              <span className="muted small"> · {t.points} балл{t.points === 1 ? '' : t.points < 5 ? 'а' : 'ов'}</span>
              {finished && <span className={`pill ${res!.every((r) => r.status === 'correct') ? 'ok' : 'bad'}`}>{scoreOf(res!, t.points)} / {t.points}</span>}
            </div>
            <Statement problem={p} />
            <AnswerFields idPrefix={`mock${i}`} fields={p.fields} values={valuesOf(i, p)} onChange={(v) => setInputs(i, v)} results={res} disabled={finished} />
            {finished && (
              <details className="review">
                <summary>Разбор решения</summary>
                <SolutionSteps problem={p} />
                {p.fourier && <FourierView plot={p.fourier} />}
              </details>
            )}
          </section>
        );
      })}

      {ticket && (
        <section className="mock-task">
          <div className="task-head"><b>Теоретический вопрос.</b> <span className="muted small">· 2 балла, самооценка</span></div>
          <h3>Билет {ticket.n}. <RichText text={ticket.title} /></h3>
          {!finished ? (
            <p className="muted">Подготовьте ответ письменно: определения, формулировки, формулы, доказательство. После сдачи откроется конспект для самопроверки.</p>
          ) : (
            <>
              <div className="row">
                <span>Ответил(а) на билет полностью?</span>
                <button type="button" className={`btn ${m.selfMarks[-1] === true ? 'ok' : ''}`} onClick={() => update((s) => (s.mock ? { ...s, mock: { ...s.mock, selfMarks: { ...s.mock.selfMarks, [-1]: true } }, history: fixLast(s.history, m.selfMarks[-1] === true ? 0 : 2) } : s))}>✓ Да</button>
                <button type="button" className={`btn ${m.selfMarks[-1] === false ? 'bad' : ''}`} onClick={() => update((s) => (s.mock ? { ...s, mock: { ...s.mock, selfMarks: { ...s.mock.selfMarks, [-1]: false } }, history: fixLast(s.history, m.selfMarks[-1] === true ? -2 : 0) } : s))}>✗ Нет</button>
              </div>
              <button type="button" className={`side-toggle ${showTicket ? 'open' : ''}`} onClick={() => setShowTicket((v) => !v)}><span>Конспект билета</span></button>
              {showTicket && <TicketView t={ticket} />}
            </>
          )}
        </section>
      )}

      <div className="row actions">
        {!finished ? (
          <>
            <button type="button" className="btn primary big" onClick={finish}>Сдать работу</button>
            <button type="button" className="btn" onClick={abandon}>Отказаться</button>
          </>
        ) : (
          <>
            <button type="button" className="btn primary" onClick={abandon}>Новая работа</button>
            <button type="button" className="btn" onClick={() => navigate('progress')}>К прогрессу</button>
          </>
        )}
      </div>
    </div>
  );
}

/** Корректирует баллы последней записи истории после самооценки теории. */
function fixLast<T extends { score: number }>(h: T[], delta: number): T[] {
  if (!h.length || !delta) return h;
  const last = h[h.length - 1];
  return [...h.slice(0, -1), { ...last, score: Math.round((last.score + delta) * 100) / 100 }];
}
