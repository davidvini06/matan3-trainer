import { useState } from 'react';
import { MODELS } from '../three/registry';

/**
 * 3D-модели к билету. Запускаются по кнопке: у браузера ограничено число WebGL-холстов,
 * поэтому сразу все модели на странице не создаём.
 */
export function TicketModels({ tickets, title = '3D-модели: физический и геометрический смысл' }: { tickets: number[]; title?: string }) {
  const models = MODELS.filter((m) => m.tickets.some((t) => tickets.includes(t)));
  const [open, setOpen] = useState<Record<string, boolean>>({});
  if (!models.length) return null;
  return (
    <div className="models">
      <div className="panel-title">{title}</div>
      {models.map((m) => (open[m.id] ? (
        <div key={m.id}>
          {m.render()}
          <button type="button" className="btn tiny-btn" onClick={() => setOpen((o) => ({ ...o, [m.id]: false }))}>Свернуть модель</button>
        </div>
      ) : (
        <button key={m.id} type="button" className="model-launch" onClick={() => setOpen((o) => ({ ...o, [m.id]: true }))}>
          <span className="sim-badge">3D</span>
          <span><b>{m.title}</b><br /><span className="muted small">{m.about}</span></span>
        </button>
      )))}
    </div>
  );
}
