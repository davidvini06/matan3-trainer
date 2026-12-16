import { useState } from 'react';
import { gensOfTicket, type Ticket } from '../data/tickets';
import { navigate } from '../lib/router';
import { TicketModels } from './ModelLauncher';
import { Formula, RichText } from './RichText';

/** Содержимое билета: теория, формулы в рамке, доказательство, знать/уметь, вопросы, задачи. */
export function TicketView({ t, compact = false }: { t: Ticket; compact?: boolean }) {
  const [proof, setProof] = useState(!compact);
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const gens = gensOfTicket(t.n);
  return (
    <article className="ticket">
      <RichText className="theory" text={t.theory} block />
      <div className="boxed-list">
        {t.formulas.map((f, i) => (
          <div key={i} className="boxed">
            <div className="boxed-name">{f.name}</div>
            <Formula tex={f.tex} />
          </div>
        ))}
      </div>
      <TicketModels tickets={[t.n]} />
      {t.proof && (
        <div className="proof">
          <button type="button" className={`side-toggle ${proof ? 'open' : ''}`} aria-expanded={proof} onClick={() => setProof((v) => !v)}>
            <span>Доказательство / вывод</span>
          </button>
          {proof && <div className="panel"><RichText text={t.proof} block /></div>}
        </div>
      )}
      <div className="know-can">
        <div>
          <div className="panel-title">Знать</div>
          <ul>{t.know.map((k, i) => <li key={i}><RichText text={k} /></li>)}</ul>
        </div>
        <div>
          <div className="panel-title">Уметь</div>
          <ul>{t.can.map((k, i) => <li key={i}><RichText text={k} /></li>)}</ul>
        </div>
      </div>
      <div className="panel-title">Вопросы для самопроверки</div>
      <ol className="questions">
        {t.questions.map((q, i) => (
          <li key={i}>
            <RichText text={q.q} />{' '}
            <button type="button" className="btn tiny-btn" onClick={() => setOpen((o) => ({ ...o, [i]: !o[i] }))}>{open[i] ? 'скрыть' : 'ответ'}</button>
            {open[i] && <div className="answer-reveal"><RichText text={q.a} block /></div>}
          </li>
        ))}
      </ol>
      {gens.length > 0 && (
        <div className="row wrap">
          <span className="muted small">Задачи по билету:</span>
          {gens.map((g) => (
            <button key={g.id} type="button" className="btn tiny-btn" onClick={() => navigate('sec', `${g.section}/tasks/${g.id}`)}><RichText text={g.title} /></button>
          ))}
        </div>
      )}
    </article>
  );
}
