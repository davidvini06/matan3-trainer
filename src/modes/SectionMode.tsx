import { gensOf } from '../gen';
import { sectionMeta, TICKETS } from '../data/tickets';
import { navigate } from '../lib/router';
import type { SectionId } from '../lib/types';
import { Practice } from '../components/Practice';
import { Formula, RichText } from '../components/RichText';
import { TicketView } from '../components/TicketView';
import { TicketModels } from '../components/ModelLauncher';
import { useAppState } from '../state/AppStateContext';
import { genMastery, pct, sectionMastery } from '../state/progress';
import { Bar } from './HomeMode';

const TABS = [
  { id: 'tasks', label: 'Задачи' },
  { id: 'theory', label: 'Теория' },
  { id: 'ref', label: 'Справочник' },
] as const;

export function SectionMode({ section, arg }: { section: SectionId; arg: string[] }) {
  const { state } = useAppState();
  const meta = sectionMeta(section);
  const tab = (TABS.find((t) => t.id === arg[0])?.id ?? 'tasks') as (typeof TABS)[number]['id'];
  const genId = tab === 'tasks' ? arg[1] : undefined;
  const gens = gensOf(section);
  const tickets = TICKETS.filter((t) => t.section === section);

  return (
    <div className="page">
      <header className="page-head">
        <div className="eyebrow">Раздел {meta.letter} · освоено {pct(sectionMastery(state, section))}</div>
        <h1>{meta.title}</h1>
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => navigate('sec', `${section}/${t.id}`)}>{t.label}</button>
          ))}
        </div>
      </header>

      {tab === 'tasks' && genId && <Practice key={genId} genId={genId} onBack={() => navigate('sec', `${section}/tasks`)} />}
      {tab === 'tasks' && !genId && (
        <div className="gen-grid">
          {gens.map((g) => {
            const st = state.stats[g.id];
            return (
              <button key={g.id} type="button" className="gen-card" onClick={() => navigate('sec', `${section}/tasks/${g.id}`)}>
                <div className="gen-title"><RichText text={g.title} /></div>
                <div className="muted small"><RichText text={g.blurb} /></div>
                <Bar value={genMastery(state, g.id)} />
                <div className="muted tiny">{st ? `верно ${st.correct} из ${st.attempts}` : 'не начато'} · билеты {g.tickets.join(', ')}</div>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'theory' && (
        <div className="theory-list">
          <TicketModels tickets={tickets.map((t) => t.n)} title="3D-модели раздела — покрутите мышью" />
          {tickets.map((t) => (
            <details key={t.n} className="theory-item">
              <summary><span className="ticket-n">№{t.n}</span> <RichText text={t.title} /></summary>
              <TicketView t={t} compact />
            </details>
          ))}
        </div>
      )}

      {tab === 'ref' && (
        <div className="ref-grid">
          {tickets.flatMap((t) => t.formulas.map((f, i) => (
            <div key={`${t.n}-${i}`} className="boxed">
              <div className="boxed-name">{f.name} <span className="muted tiny">· билет {t.n}</span></div>
              <Formula tex={f.tex} />
            </div>
          )))}
        </div>
      )}
    </div>
  );
}
