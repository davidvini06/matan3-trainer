import { SECTIONS, TICKETS } from '../data/tickets';
import { WORKS } from '../data/works';
import { navigate } from '../lib/router';
import { useAppState } from '../state/AppStateContext';
import { pct, readiness, sectionMastery, ticketsLearned, weakGens } from '../state/progress';
import { GEN_BY_ID } from '../gen';
import { RichText } from '../components/RichText';

export function Bar({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(1, value));
  const tone = v >= 0.75 ? 'ok' : v >= 0.4 ? 'warn' : 'bad';
  return (
    <div className="bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)} aria-label={label ?? 'Освоено'}>
      <div className={`bar-fill ${tone}`} style={{ width: `${v * 100}%` }} />
    </div>
  );
}

export function HomeMode() {
  const { state } = useAppState();
  const weak = weakGens(state, 4);
  return (
    <div className="page">
      <header className="page-head">
        <div className="eyebrow">РГУ нефти и газа им. Губкина · 2 курс</div>
        <h1>Кратные и криволинейные интегралы, ТФКП, ряды Фурье</h1>
        <RichText className="muted lead" block text={'Задачи генерируются заново при каждом нажатии, и у каждого варианта есть пошаговое решение. Ответ проверяется численно: годится любая верная запись — `-4/3` или `-1.3333333`, `3pi/2` или `3π/2`, потенциал с любой константой.'} />
      </header>

      <section>
        <h2>Готовность</h2>
        <div className="ready-grid">
          {[...WORKS.map((w) => ({ id: w.id, title: w.title, sub: w.topics })), { id: 'exam' as const, title: 'Экзамен', sub: `5–6 задач + теория · билетов выучено ${ticketsLearned(state)}/${TICKETS.length}` }].map((w) => (
            <button key={w.id} type="button" className="ready-card" onClick={() => (w.id === 'exam' ? navigate('exam') : navigate('mock', w.id))}>
              <div className="ready-top"><b>{w.title}</b><span className="big-num">{pct(readiness(state, w.id))}</span></div>
              <Bar value={readiness(state, w.id)} />
              <div className="muted tiny">{w.sub}</div>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>Разделы</h2>
        <div className="gen-grid">
          {SECTIONS.map((s) => (
            <button key={s.id} type="button" className="gen-card" onClick={() => navigate('sec', s.id)}>
              <div className="gen-title"><span className="sec-letter">{s.letter}</span> {s.title}</div>
              <Bar value={sectionMastery(state, s.id)} />
            </button>
          ))}
        </div>
      </section>

      {weak.length > 0 && (
        <section>
          <h2>Что потренировать</h2>
          <div className="row wrap">
            {weak.map((id) => {
              const g = GEN_BY_ID[id];
              return <button key={id} type="button" className="btn" onClick={() => navigate('sec', `${g.section}/tasks/${id}`)}><RichText text={g.title} /></button>;
            })}
          </div>
        </section>
      )}

      <section className="muted small">
        <h2>Как вводить ответы</h2>
        <RichText block text={'Дроби — `3/2`, корни — `sqrt(13)` или `√13`, $\\pi$ — `pi` или `π`, $i$ — `i`, степени — `e^2`, `(z-1)^3`. Функции: `sin`, `cos`, `tg`, `ctg`, `arctg`, `ln`, `sh`, `ch`, `abs`. Многозначные ответы — с целым `k`: `pi/2 + 2pi k ± i ln(2+sqrt3)`, несколько серий через `;`. Под полем показывается, как программа поняла запись.'} />
      </section>
    </div>
  );
}
