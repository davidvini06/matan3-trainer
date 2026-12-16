import { useState } from 'react';
import { sectionMeta, TICKETS } from '../data/tickets';
import { boxOf, BOX_COUNT, LEARNED_BOX, pickNext, review } from '../lib/leitner';
import { navigate } from '../lib/router';
import { RichText } from '../components/RichText';
import { TicketView } from '../components/TicketView';
import { useAppState } from '../state/AppStateContext';
import { ticketsLearned } from '../state/progress';

/** Билеты: список, просмотр, «случайный билет» с самооценкой (Лейтнер). */
export function TicketsMode({ arg }: { arg: string | null }) {
  const { state, update } = useAppState();
  const [quiz, setQuiz] = useState<{ n: number; shown: boolean } | null>(null);
  const n = arg ? Number(arg) : NaN;
  const ticket = TICKETS.find((t) => t.n === n);

  const random = () => {
    const id = pickNext(TICKETS.map((t) => String(t.n)), state.tickets, Math.random, quiz ? String(quiz.n) : undefined);
    if (id) { setQuiz({ n: Number(id), shown: false }); navigate('tickets'); }
  };
  const rate = (knew: boolean) => {
    if (!quiz) return;
    update((s) => ({ ...s, tickets: review(s.tickets, String(quiz.n), knew) }));
    random();
  };

  if (ticket && !quiz) {
    const box = boxOf(state.tickets, String(ticket.n));
    return (
      <div className="page">
        <button type="button" className="btn link-btn" onClick={() => navigate('tickets')}>← все билеты</button>
        <header className="page-head">
          <div className="eyebrow">Билет {ticket.n} · раздел {sectionMeta(ticket.section).letter} · коробка {box}/{BOX_COUNT}</div>
          <h1><RichText text={ticket.title} /></h1>
        </header>
        <TicketView t={ticket} />
        <div className="row actions">
          {ticket.n > 1 && <button type="button" className="btn" onClick={() => navigate('tickets', String(ticket.n - 1))}>← билет {ticket.n - 1}</button>}
          {ticket.n < TICKETS.length && <button type="button" className="btn" onClick={() => navigate('tickets', String(ticket.n + 1))}>билет {ticket.n + 1} →</button>}
        </div>
      </div>
    );
  }

  if (quiz) {
    const t = TICKETS.find((x) => x.n === quiz.n)!;
    return (
      <div className="page">
        <button type="button" className="btn link-btn" onClick={() => setQuiz(null)}>← все билеты</button>
        <header className="page-head">
          <div className="eyebrow">Случайный билет · коробка {boxOf(state.tickets, String(t.n))}/{BOX_COUNT}</div>
          <h1>№{t.n}. <RichText text={t.title} /></h1>
        </header>
        {!quiz.shown ? (
          <div className="panel">
            <p>Расскажите билет вслух или на бумаге: определения, формулировки, формулы, доказательство. Затем откройте конспект и честно оцените себя.</p>
            <ul className="muted">{t.know.map((k, i) => <li key={i}><RichText text={k} /></li>)}</ul>
            <button type="button" className="btn primary" onClick={() => setQuiz({ ...quiz, shown: true })}>Открыть конспект</button>
          </div>
        ) : (
          <>
            <TicketView t={t} />
            <div className="row actions center sticky-actions">
              <button type="button" className="btn bad big" onClick={() => rate(false)}>✗ Плаваю</button>
              <button type="button" className="btn ok big" onClick={() => rate(true)}>✓ Знаю</button>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="page">
      <header className="page-head">
        <div className="eyebrow">Экзаменационная программа · выучено {ticketsLearned(state)} из {TICKETS.length}</div>
        <h1>Билеты</h1>
        <p className="muted">Билет считается выученным, когда вы {LEARNED_BOX - 1} раза подряд оценили его как «знаю» (коробка {LEARNED_BOX - 1}+). Случайный билет чаще выдаёт то, что вы знаете хуже.</p>
        <button type="button" className="btn primary" onClick={random}>🎲 Случайный билет</button>
      </header>
      <ol className="ticket-list">
        {TICKETS.map((t) => {
          const box = boxOf(state.tickets, String(t.n));
          return (
            <li key={t.n}>
              <button type="button" className="ticket-row" onClick={() => navigate('tickets', String(t.n))}>
                <span className="ticket-n">{t.n}</span>
                <span className="ticket-title"><RichText text={t.title} /></span>
                <span className={`box-pill b${box}`} title={`Коробка ${box}`}>{sectionMeta(t.section).letter} · {box}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
