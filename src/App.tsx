import { useEffect, useState } from 'react';
import { SECTIONS } from './data/tickets';
import { navigate, useRoute } from './lib/router';
import type { SectionId } from './lib/types';
import { CardsMode } from './modes/CardsMode';
import { HomeMode } from './modes/HomeMode';
import { MockMode } from './modes/MockMode';
import { ProgressMode } from './modes/ProgressMode';
import { SectionMode } from './modes/SectionMode';
import { TicketsMode } from './modes/TicketsMode';
import { MODELS } from './three/registry';
import { useAppState } from './state/AppStateContext';

const EXTRA = [
  { id: 'tickets', label: 'Билеты', icon: '§' },
  { id: 'cards', label: 'Карточки', icon: '⧉' },
  { id: 'mock', label: 'Пробные КР', icon: '⏱' },
  { id: 'exam', label: 'Пробный экзамен', icon: '✦' },
  { id: 'progress', label: 'Прогресс', icon: '▤' },
] as const;

export function App() {
  const route = useRoute();
  const { state, update } = useAppState();
  const [menuOpen, setMenuOpen] = useState(false);
  const theme = state.settings.theme;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const go = (mode: string, arg?: string) => { setMenuOpen(false); navigate(mode, arg); };
  const mode = route.mode || 'home';
  const sec = mode === 'sec' ? (route.arg?.split('/')[0] as SectionId | undefined) : undefined;
  const running = state.mock && state.mock.finishedAt === null ? state.mock.work : null;

  return (
    <div className={`app ${menuOpen ? 'menu-open' : ''}`}>
      <header className="mobile-bar">
        <button type="button" className="btn menu-btn" aria-label="Меню" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>☰</button>
        <span className="brand-title">Матан, 3 семестр</span>
      </header>
      <nav className="sidebar" aria-label="Разделы">
        <button type="button" className="brand" onClick={() => go('home')}>
          <span className="brand-mark">∮</span>
          <span>
            <span className="brand-title">Матан, 3 семестр</span>
            <span className="brand-sub">кратные интегралы · ТФКП · Фурье</span>
          </span>
        </button>
        <div className="nav-group">Разделы</div>
        {SECTIONS.map((s) => (
          <button key={s.id} type="button" className={`nav-item ${sec === s.id ? 'active' : ''}`} aria-current={sec === s.id ? 'page' : undefined} onClick={() => go('sec', s.id)}>
            <span className="nav-letter">{s.letter}</span>
            <span className="nav-label">{s.short}</span>
          </button>
        ))}
        <div className="nav-group">Подготовка</div>
        {EXTRA.map((m) => (
          <button key={m.id} type="button" className={`nav-item ${mode === m.id ? 'active' : ''}`} aria-current={mode === m.id ? 'page' : undefined} onClick={() => go(m.id)}>
            <span className="nav-letter">{m.icon}</span>
            <span className="nav-label">{m.label}</span>
            {((m.id === 'mock' && running && running !== 'exam') || (m.id === 'exam' && running === 'exam')) && <span className="dot" title="Идёт работа" />}
          </button>
        ))}
        <div className="sidebar-foot">
          <button type="button" className="btn theme-btn" onClick={() => update((s) => ({ ...s, settings: { ...s.settings, theme: theme === 'dark' ? 'light' : 'dark' } }))}>
            {theme === 'dark' ? '☀ Светлая тема' : '☾ Тёмная тема'}
          </button>
        </div>
      </nav>
      {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} />}
      <main className="content">
        {mode === 'home' && <HomeMode />}
        {mode === 'sec' && sec && SECTIONS.some((s) => s.id === sec) && <SectionMode key={sec} section={sec} arg={route.arg!.split('/').slice(1)} />}
        {mode === 'tickets' && <TicketsMode arg={route.arg} />}
        {mode === 'cards' && <CardsMode />}
        {mode === 'mock' && <MockMode exam={false} arg={route.arg} />}
        {mode === 'exam' && <MockMode exam arg={null} />}
        {mode === 'progress' && <ProgressMode />}
        {mode === 'model' && (() => {
          const m = MODELS.find((x) => x.id === route.arg);
          return m ? <div className="page"><button type="button" className="btn link-btn" onClick={() => go('tickets', String(m.tickets[0]))}>← к билету {m.tickets[0]}</button><h1>{m.title}</h1>{m.render()}</div> : <HomeMode />;
        })()}
        {!['home', 'sec', 'tickets', 'cards', 'mock', 'exam', 'progress', 'model'].includes(mode) && <HomeMode />}
      </main>
    </div>
  );
}
