import { useMemo, type KeyboardEvent } from 'react';
import type { CheckResult } from '../lib/check';
import { previewTex } from '../lib/expr';
import type { Field, RegionField } from '../lib/types';
import { Formula, RichText } from './RichText';

const INPUT_PROPS = { type: 'text', autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'off', spellCheck: false } as const;

function cls(res?: CheckResult): string {
  if (!res) return '';
  return res.status === 'correct' ? 'ok' : res.status === 'wrong' || res.status === 'invalid' ? 'bad' : '';
}

/** Подсказка о синтаксисе под полем. */
function hintFor(f: Field): string {
  switch (f.kind) {
    case 'num': return 'Число: 3/2, -4pi/3, 2+3i, sqrt(2)/2, e^2, pi/(4e), ln2' + (f.special?.length ? ', ∞ или «нет»' : '');
    case 'expr': return `Выражение от ${f.vars.join(', ')}: x^2*y, sin(pi*n/2), (-1)^n, e^(i*z), ch z, ln|…| — как abs(…)`;
    case 'multi': return 'Серии через «;», целый параметр — k: ln(13)/2 + i(-arctg(3/2) + 2pi k); можно ±';
    case 'set': return 'Числа через «;» в любом порядке; пустой набор — «нет»';
    default: return '';
  }
}

function Preview({ raw, vars }: { raw: string; vars: string[] }) {
  const tex = useMemo(() => {
    if (!raw.trim()) return null;
    const parts = raw.split(';').map((s) => s.trim()).filter(Boolean);
    const out: string[] = [];
    for (const p of parts) {
      if (/^(нет|none|∞|inf|бесконечность)$/i.test(p)) { out.push(/нет|none/i.test(p) ? '\\text{нет}' : '\\infty'); continue; }
      const variants = p.includes('±') ? [p.replace('±', '+'), p.replace('±', '-')] : [p];
      const texs = variants.map((v) => previewTex(v, vars));
      if (texs.some((t) => t === null)) return { ok: false as const };
      out.push(...(texs as string[]));
    }
    return { ok: true as const, tex: out.join(';\\quad ') };
  }, [raw, vars]);
  if (!tex) return null;
  return (
    <div className={`preview ${tex.ok ? '' : 'bad-text'}`} aria-live="polite">
      {tex.ok ? <Formula tex={tex.tex} display={false} /> : <span className="small">не разобрал выражение</span>}
    </div>
  );
}

function TextField({ f, value, onChange, onSubmit, res, disabled, id, vars }: {
  f: Field; value: string; onChange: (v: string) => void; onSubmit?: () => void; res?: CheckResult; disabled?: boolean; id: string; vars: string[];
}) {
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.preventDefault(); onSubmit?.(); } };
  const prefix = f.kind === 'expr' ? f.prefix : undefined;
  return (
    <div className="field-input">
      <div className="input-row">
        {prefix && <span className="prefix"><Formula tex={prefix} display={false} /></span>}
        <input {...INPUT_PROPS} id={id} className={`answer ${cls(res)}`} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey} aria-describedby={`${id}-hint`} />
      </div>
      <Preview raw={value} vars={vars} />
      <div id={`${id}-hint`} className="muted tiny">{hintFor(f)}</div>
    </div>
  );
}

function RegionInput({ f, values, onChange, onSubmit, res, disabled, id }: {
  f: RegionField; values: string[]; onChange: (v: string[]) => void; onSubmit?: () => void; res?: CheckResult; disabled?: boolean; id: string;
}) {
  const n = Math.min(f.maxPieces, Math.max(1, Number(values[0]) || 1));
  const inner = f.outer === 'x' ? 'y' : 'x';
  const set = (i: number, v: string) => { const next = [...values]; next[i] = v; onChange(next); };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.preventDefault(); onSubmit?.(); } };
  const inp = (i: number, label: string, w = 'narrow') => (
    <input {...INPUT_PROPS} aria-label={label} className={`answer ${w} ${cls(res)}`} value={values[i] ?? ''} disabled={disabled} onChange={(e) => set(i, e.target.value)} onKeyDown={onKey} />
  );
  return (
    <div className="region-input" id={id}>
      {Array.from({ length: n }, (_, k) => (
        <div key={k} className="region-piece">
          {k > 0 && <span className="plus">+</span>}
          <span className="int-sign">∫</span>
          <span className="limits">
            {inp(2 + 4 * k, `верхний предел ${f.outer}, интеграл ${k + 1}`)}
            {inp(1 + 4 * k, `нижний предел ${f.outer}, интеграл ${k + 1}`)}
          </span>
          <span className="dvar">d{f.outer}</span>
          <span className="int-sign">∫</span>
          <span className="limits">
            {inp(4 + 4 * k, `верхний предел ${inner}, интеграл ${k + 1}`, 'mid')}
            {inp(3 + 4 * k, `нижний предел ${inner}, интеграл ${k + 1}`, 'mid')}
          </span>
          <span className="dvar">f d{inner}</span>
        </div>
      ))}
      {!disabled && (
        <div className="row small">
          {n < f.maxPieces && <button type="button" className="btn tiny-btn" onClick={() => set(0, String(n + 1))}>+ ещё интеграл</button>}
          {n > 1 && <button type="button" className="btn tiny-btn" onClick={() => set(0, String(n - 1))}>− убрать</button>}
        </div>
      )}
      <div className="muted tiny">Пределы — числа или функции от {f.outer}: sqrt({f.outer}), 2-{f.outer}^2. Сверху — верхний предел.</div>
    </div>
  );
}

export function AnswerFields({ fields, values, onChange, results, onSubmit, disabled, idPrefix }: {
  fields: Field[];
  values: string[][];
  onChange: (v: string[][]) => void;
  results?: CheckResult[] | null;
  onSubmit?: () => void;
  disabled?: boolean;
  idPrefix: string;
}) {
  const setField = (i: number, v: string[]) => onChange(values.map((x, j) => (j === i ? v : x)));
  return (
    <div className="fields">
      {fields.map((f, i) => {
        const res = results?.[i];
        const id = `${idPrefix}-f${i}`;
        const v = values[i] ?? [''];
        return (
          <div key={i} className={`field ${cls(res)}`}>
            <label className="field-label" htmlFor={id}><RichText text={f.label} /></label>
            {(f.kind === 'num' || f.kind === 'expr' || f.kind === 'multi' || f.kind === 'set') && (
              <TextField f={f} id={id} value={v[0] ?? ''} onChange={(s) => setField(i, [s])} onSubmit={onSubmit} res={res} disabled={disabled}
                vars={f.kind === 'expr' ? f.vars : f.kind === 'multi' ? ['k'] : []} />
            )}
            {f.kind === 'choice' && (
              <div className="choices" role="radiogroup" id={id}>
                {f.options.map((o) => (
                  <label key={o.id} className={`choice ${v[0] === o.id ? 'selected' : ''}`}>
                    <input type="radio" name={id} value={o.id} checked={v[0] === o.id} disabled={disabled} onChange={() => setField(i, [o.id])} />
                    <RichText text={o.label} />
                  </label>
                ))}
              </div>
            )}
            {f.kind === 'region' && <RegionInput f={f} id={id} values={v} onChange={(s) => setField(i, s)} onSubmit={onSubmit} res={res} disabled={disabled} />}
            {f.kind === 'self' && (
              <div className="row">
                <button type="button" className={`btn ${v[0] === 'yes' ? 'ok' : ''}`} disabled={disabled} onClick={() => setField(i, ['yes'])}>✓ Справился</button>
                <button type="button" className={`btn ${v[0] === 'no' ? 'bad' : ''}`} disabled={disabled} onClick={() => setField(i, ['no'])}>✗ Не справился</button>
              </div>
            )}
            {res && (res.status === 'invalid' || (res.status === 'empty' && res.message)) && <div className="field-msg bad-text small">{res.message ?? 'Не разобрал ответ'}</div>}
            {res && res.status === 'wrong' && <div className="field-msg bad-text small">Неверно</div>}
            {res && res.status === 'correct' && <div className="field-msg ok-text small">Верно</div>}
          </div>
        );
      })}
    </div>
  );
}

/** Эталонные ответы (после проверки или в решении). */
export function ReferenceAnswers({ fields }: { fields: Field[] }) {
  return (
    <div className="final-answer">
      <div className="muted">Ответ:</div>
      {fields.map((f, i) => f.kind !== 'self' && (
        <div key={i} className="answer-line">
          <span className="muted small"><RichText text={f.label} />: </span>
          {f.kind === 'region' ? <Formula tex={regionTex(f)} display={false} /> : f.kind === 'choice' ? <RichText text={f.options.find((o) => o.id === f.value)?.label ?? ''} /> : <Formula tex={f.tex} display={false} />}
        </div>
      ))}
    </div>
  );
}

function regionTex(f: RegionField): string {
  if (f.tex) return f.tex;
  const inner = f.outer === 'x' ? 'y' : 'x';
  return f.answer.map((p) => `\\int_{${p.from}}^{${p.to}}d${f.outer}\\int_{${p.lo}}^{${p.hi}}f\\,d${inner}`).join('+');
}
