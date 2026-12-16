import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createStage, type Stage, type StageOptions } from './stage';

export interface SimLoop {
  /** Вызывается каждый кадр; dt — секунды реального времени (уже умноженные на скорость). */
  frame: (dt: number) => void;
  dispose?: () => void;
}

/**
 * Обёртка 3D-модели: холст, кнопки «пауза / скорость / вернуть вид», панель ползунков и графики.
 * setup вызывается один раз; параметры модель читает из ref, поэтому ползунки не пересоздают сцену.
 */
export function SimFrame({ title, stage: stageOpts, setup, controls, below, readouts, height = 360, animated = false }: {
  title: string;
  stage: StageOptions;
  setup: (stage: Stage) => SimLoop;
  controls: ReactNode;
  readouts?: ReactNode;
  below?: ReactNode;
  height?: number;
  /** Есть ли в модели движение во времени (тогда показываем «пауза / скорость»). */
  animated?: boolean;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [failed, setFailed] = useState(false);
  const pausedRef = useRef(paused);
  const speedRef = useRef(speed);
  pausedRef.current = paused;
  speedRef.current = speed;
  const setupRef = useRef(setup);

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    let stage: Stage;
    try {
      stage = createStage(el, stageOpts);
    } catch {
      setFailed(true);
      return;
    }
    stageRef.current = stage;
    const loop = setupRef.current(stage);
    let raf = 0;
    let last = performance.now();
    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(el);
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      if (!pausedRef.current) loop.frame(dt * speedRef.current);
      stage.controls.update();
      stage.renderer.render(stage.scene, stage.camera);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      loop.dispose?.();
      stage.dispose();
      stageRef.current = null;
    };
    // сцена создаётся один раз на модель
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <figure className="sim">
      <figcaption className="sim-title">
        <span className="sim-badge">3D</span> {title}
      </figcaption>
      <div className="sim-body">
        <div className="sim-canvas-wrap">
          {failed ? (
            <div className="sim-fallback">Браузер не дал включить WebGL — 3D-модель не запустится. Формулы и графики ниже работают.</div>
          ) : (
            <div ref={holder} className="sim-canvas" style={{ height }} />
          )}
          <div className="sim-toolbar">
            {animated && (
              <>
                <button type="button" className="btn small-btn" onClick={() => setPaused((p) => !p)}>{paused ? '▶ Пуск' : '❚❚ Пауза'}</button>
                <button type="button" className="btn small-btn" onClick={() => setSpeed((s) => (s === 1 ? 0.25 : s === 0.25 ? 0.5 : 1))} title="Скорость времени">
                  ×{speed}
                </button>
              </>
            )}
            <button type="button" className="btn small-btn" onClick={() => stageRef.current?.resetView()}>⟲ Вид</button>
            <span className="muted small sim-hint">тяни мышью или трекпадом — вращение, щипок / колесо — зум</span>
          </div>
          {readouts && <div className="sim-readouts">{readouts}</div>}
        </div>
        <div className="sim-controls">{controls}</div>
      </div>
      {below}
    </figure>
  );
}

/** Ползунок с подписью и значением. */
export function Slider({ label, value, min, max, step, onChange, unit, format }: {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  unit?: string;
  format?: (v: number) => string;
}) {
  return (
    <label className="slider">
      <span className="slider-top">
        <span className="slider-label">{label}</span>
        <span className="slider-value">{format ? format(value) : fmt(value)}{unit ? ` ${unit}` : ''}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function Toggle({ options, value, onChange }: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={value === o.value ? 'seg-btn active' : 'seg-btn'} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Readout({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="readout">
      <span className="readout-label">{label}</span>
      <span className="readout-value">{value}</span>
    </div>
  );
}

/** Короткая запись числа с запятой. */
export function fmt(v: number, digits = 3): string {
  if (!Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  const s = abs !== 0 && (abs >= 1e4 || abs < 1e-2) ? v.toExponential(digits - 1).replace('e', '·10^') : Number(v.toPrecision(digits)).toString();
  return s.replace('.', ',');
}

/** ref, который всегда содержит последнее значение (модель читает параметры из него каждый кадр). */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}
