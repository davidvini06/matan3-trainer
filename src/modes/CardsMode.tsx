import { useCallback, useMemo, useState } from 'react';
import { CARDS, SECTIONS, ticketByN } from '../data/tickets';
import { boxHistogram, boxOf, countLearned, pickNext, review } from '../lib/leitner';
import type { SectionId } from '../lib/types';
import { BoxHistogram, Flashcard } from '../components/Flashcard';
import { RichText } from '../components/RichText';
import { useAppState } from '../state/AppStateContext';

/** Карточки (Лейтнер): формулы и вопросы из билетов. */
export function CardsMode() {
  const { state, update } = useAppState();
  const [sec, setSec] = useState<SectionId | 'all'>('all');
  const [kind, setKind] = useState<'all' | 'formula' | 'question'>('all');
  const ids = useMemo(() => CARDS.filter((c) => (sec === 'all' || ticketByN(c.ticket)?.section === sec) && (kind === 'all' || c.kind === kind)).map((c) => c.id), [sec, kind]);
  const [cur, setCur] = useState<string | undefined>(() => pickNext(ids, state.cards, Math.random));
  const [flipped, setFlipped] = useState(false);
  const card = CARDS.find((c) => c.id === cur && ids.includes(c.id));

  const nextCard = useCallback((deck = state.cards, last?: string) => {
    setCur(pickNext(ids, deck, Math.random, last));
    setFlipped(false);
  }, [ids, state.cards]);

  const answer = useCallback((knew: boolean) => {
    if (!card) return;
    const deck = review(state.cards, card.id, knew);
    update((s) => ({ ...s, cards: deck }));
    nextCard(deck, card.id);
  }, [card, state.cards, update, nextCard]);

  const onFlip = useCallback(() => setFlipped(true), []);

  return (
    <div className="page">
      <header className="page-head">
        <div className="eyebrow">Интервальное повторение · выучено {countLearned(ids, state.cards)} из {ids.length}</div>
        <h1>Карточки</h1>
        <div className="row wrap">
          <select value={sec} onChange={(e) => { setSec(e.target.value as SectionId | 'all'); setCur(undefined); }} aria-label="Раздел">
            <option value="all">Все разделы</option>
            {SECTIONS.map((s) => <option key={s.id} value={s.id}>{s.letter}. {s.short}</option>)}
          </select>
          <select value={kind} onChange={(e) => { setKind(e.target.value as typeof kind); setCur(undefined); }} aria-label="Тип">
            <option value="all">Формулы и вопросы</option>
            <option value="formula">Только формулы</option>
            <option value="question">Только вопросы</option>
          </select>
        </div>
      </header>
      {!card ? (
        <div className="panel center">
          <button type="button" className="btn primary big" onClick={() => nextCard()}>Начать</button>
        </div>
      ) : (
        <Flashcard
          front={<div><div className="muted tiny">билет {card.ticket}</div><RichText text={card.front} block className="card-q" /></div>}
          back={<RichText text={card.back} block />}
          flipped={flipped}
          onFlip={onFlip}
          onAnswer={answer}
          box={boxOf(state.cards, card.id)}
          revealLabel={card.kind === 'formula' ? 'Показать формулу' : 'Показать ответ'}
        />
      )}
      <BoxHistogram hist={boxHistogram(ids, state.cards)} />
    </div>
  );
}
