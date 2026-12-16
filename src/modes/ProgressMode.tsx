import { GEN_BY_ID, gensOf } from '../gen';
import { SECTIONS, TICKETS } from '../data/tickets';
import { WORKS } from '../data/works';
import { boxOf } from '../lib/leitner';
import { navigate } from '../lib/router';
import { RichText } from '../components/RichText';
import { useAppState } from '../state/AppStateContext';
import { genMastery, pct, readiness, sectionMastery, ticketsLearned, weakGens } from '../state/progress';
import { Bar } from './HomeMode';

export function ProgressMode() {
  const { state, reset, saveFailed } = useAppState();
  const weak = weakGens(state, 8);
  const trainWeak = () => {
    const id = weak[0];
    if (id) navigate('sec', `${GEN_BY_ID[id].section}/tasks/${id}`);
  };
  const attempts = Object.values(state.stats).reduce((a, s) => a + s.attempts, 0);
  const correct = Object.values(state.stats).reduce((a, s) => a + s.correct, 0);

  return (
    <div className="page">
      <header className="page-head">
        <h1>Прогресс</h1>
        <p className="muted">Решено задач: {attempts}, верно с первой попытки: {correct}. Билетов выучено: {ticketsLearned(state)} из {TICKETS.length}.</p>
        {saveFailed && <div className="verdict bad">Браузер не даёт сохранить прогресс (приватный режим?) — он пропадёт после закрытия вкладки.</div>}
      </header>

      <section>
        <h2>Готовность</h2>
        <div className="ready-grid">
          {[...WORKS.map((w) => ({ id: w.id, title: w.title })), { id: 'exam' as const, title: 'Экзамен' }].map((w) => {
            const last = [...state.history].reverse().find((h) => h.work === w.id);
            return (
              <div key={w.id} className="ready-card static">
                <div className="ready-top"><b>{w.title}</b><span className="big-num">{pct(readiness(state, w.id))}</span></div>
                <Bar value={readiness(state, w.id)} />
                <div className="muted tiny">{last ? `последняя пробная: ${last.score}/${last.total}` : 'пробных ещё не было'}</div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2>Слабые места</h2>
        {weak.length ? (
          <>
            <ul className="weak-list">
              {weak.map((id) => {
                const g = GEN_BY_ID[id];
                const st = state.stats[id];
                return (
                  <li key={id}>
                    <button type="button" className="link-btn inline" onClick={() => navigate('sec', `${g.section}/tasks/${id}`)}><RichText text={g.title} /></button>
                    <span className="muted small"> — {st ? `${st.correct}/${st.attempts} верно` : 'не решали'}</span>
                  </li>
                );
              })}
            </ul>
            <button type="button" className="btn primary" onClick={trainWeak}>Потренировать слабое</button>
          </>
        ) : <p className="ok-text">Слабых мест нет — всё решается уверенно.</p>}
      </section>

      <section>
        <h2>По разделам и типам задач</h2>
        {SECTIONS.map((s) => (
          <details key={s.id} className="theory-item">
            <summary>
              <span className="sec-letter">{s.letter}</span> {s.title}
              <span className="summary-bar"><Bar value={sectionMastery(state, s.id)} /></span>
            </summary>
            <table className="table">
              <thead><tr><th>Тип задачи</th><th>Верно / попыток</th><th>Освоено</th></tr></thead>
              <tbody>
                {gensOf(s.id).map((g) => {
                  const st = state.stats[g.id];
                  return (
                    <tr key={g.id}>
                      <td><button type="button" className="link-btn inline" onClick={() => navigate('sec', `${s.id}/tasks/${g.id}`)}><RichText text={g.title} /></button></td>
                      <td>{st ? `${st.correct} / ${st.attempts}` : '—'}</td>
                      <td style={{ minWidth: 120 }}><Bar value={genMastery(state, g.id)} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </details>
        ))}
      </section>

      <section>
        <h2>Билеты</h2>
        <div className="ticket-grid">
          {TICKETS.map((t) => {
            const b = boxOf(state.tickets, String(t.n));
            return <button key={t.n} type="button" className={`ticket-cell b${b}`} title={`Билет ${t.n}: коробка ${b}`} onClick={() => navigate('tickets', String(t.n))}>{t.n}</button>;
          })}
        </div>
        <div className="muted tiny">Цвет — коробка Лейтнера: чем зеленее, тем увереннее.</div>
      </section>

      <section>
        <button type="button" className="btn bad" onClick={() => { if (window.confirm('Сбросить весь прогресс?')) reset(); }}>Сбросить прогресс</button>
      </section>
    </div>
  );
}
