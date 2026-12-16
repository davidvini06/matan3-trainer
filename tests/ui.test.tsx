// @vitest-environment happy-dom
/** Дымовой тест интерфейса: каждый экран монтируется без ошибок и показывает ожидаемое. */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { GENERATORS } from '../src/gen';
import { navigate } from '../src/lib/router';
import { MODELS } from '../src/three/registry';
import { AppStateProvider } from '../src/state/AppStateContext';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let el: HTMLDivElement;

beforeEach(() => {
  localStorage.clear();
  el = document.createElement('div');
  document.body.appendChild(el);
  root = createRoot(el);
});
afterEach(() => {
  act(() => root.unmount());
  mounted = false;
  el.remove();
});

let mounted = false;
async function open(hash: string) {
  const [mode, ...rest] = hash.replace(/^#/, '').split('/');
  if (!mounted) {
    navigate(mode, rest.length ? rest.join('/') : null);
    await act(async () => { root.render(<AppStateProvider><App /></AppStateProvider>); });
    mounted = true;
  } else {
    await act(async () => { navigate(mode, rest.length ? rest.join('/') : null); });
  }
}

function click(text: string | RegExp) {
  const btn = [...el.querySelectorAll('button')].find((b) => (typeof text === 'string' ? b.textContent?.includes(text) : text.test(b.textContent ?? '')));
  if (!btn) throw new Error(`нет кнопки ${text}`);
  act(() => btn.click());
}

describe('экраны', () => {
  it('главная', async () => {
    await open('#home');
    expect(el.textContent).toContain('Готовность');
    expect(el.textContent).toContain('КР №4');
  });

  for (const s of ['A', 'B', 'V', 'G', 'D', 'E']) {
    it(`раздел ${s}: задачи, теория, справочник`, async () => {
      await open(`#sec/${s}`);
      expect(el.querySelectorAll('.gen-card').length).toBeGreaterThan(2);
      await open(`#sec/${s}/theory`);
      expect(el.querySelectorAll('.theory-item').length).toBeGreaterThan(0);
      await open(`#sec/${s}/ref`);
      expect(el.querySelectorAll('.boxed .katex').length).toBeGreaterThan(0);
    });
  }

  for (const g of GENERATORS) {
    it(`практика ${g.id}`, async () => {
      await open(`#sec/${g.section}/tasks/${g.id}`);
      expect(el.querySelector('.statement')).not.toBeNull();
      expect(el.querySelector('.katex-error')).toBeNull();
      click('Показать');
      expect(el.querySelectorAll('.panel.hint').length).toBe(1);
      click('Пошаговое решение');
      expect(el.querySelector('.solution')).not.toBeNull();
      expect(el.querySelector('.katex-error')).toBeNull();
    });
  }

  it('ввод ответа и проверка', async () => {
    await open('#sec/A/tasks/a-region');
    const input = el.querySelector('input.answer') as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => { setter.call(input, '12345'); input.dispatchEvent(new Event('input', { bubbles: true })); });
    expect(el.querySelector('.preview .katex')).not.toBeNull();
    click('Проверить');
    expect(el.textContent).toMatch(/Есть ошибки|Верно|Заполните/);
  });

  it('билеты, случайный билет', async () => {
    await open('#tickets');
    expect(el.querySelectorAll('.ticket-row').length).toBe(35);
    await open('#tickets/22');
    expect(el.textContent).toContain('Вычисление вычетов');
    await open('#tickets');
    click('Случайный билет');
    click('Открыть конспект');
    click('Знаю');
    expect(localStorage.getItem('matan3-trainer:v1')).toContain('tickets');
  });

  it('карточки', async () => {
    await open('#cards');
    click('Показать');
    click('Знал');
    expect(el.querySelector('.flashcard')).not.toBeNull();
  });

  for (const kr of ['КР №1', 'КР №2', 'КР №3', 'КР №4']) {
    it(`пробная ${kr}: старт, сдача, разбор`, async () => {
      await open('#mock');
      click(kr);
      expect(el.querySelector('.timer')).not.toBeNull();
      expect(el.querySelector('.solution')).toBeNull();
      click('Сдать работу');
      expect(el.querySelector('.score')).not.toBeNull();
      expect(el.querySelectorAll('.review').length).toBeGreaterThan(0);
      expect(el.querySelector('.katex-error')).toBeNull();
      click('Новая работа');
    });
  }

  it('пробный экзамен', async () => {
    await open('#exam');
    click('Начать экзамен');
    expect(el.querySelectorAll('.mock-task').length).toBe(7);
    click('Сдать работу');
    click('✓ Да');
    expect(el.textContent).toContain('Конспект билета');
  });

  for (const m of MODELS) {
    it(`3D-модель ${m.id}`, async () => {
      await open(`#model/${m.id}`);
      expect(el.querySelector('.sim')).not.toBeNull();
      expect(el.querySelector('.katex-error')).toBeNull();
    });
  }

  it('3D-модели запускаются из теории раздела и из билета', async () => {
    await open('#sec/D/theory');
    expect(el.querySelectorAll('.model-launch').length).toBeGreaterThanOrEqual(3);
    act(() => (el.querySelector('.model-launch') as HTMLButtonElement).click());
    expect(el.querySelector('.sim')).not.toBeNull();
    await open('#tickets/6');
    click('Формула Грина');
    expect(el.querySelector('.sim')).not.toBeNull();
  });

  it('прогресс и смена темы', async () => {
    await open('#progress');
    expect(el.textContent).toContain('Слабые места');
    click('Светлая тема');
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
