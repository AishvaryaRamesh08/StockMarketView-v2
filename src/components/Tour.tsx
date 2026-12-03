import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface TourStep {
  /** CSS selector of the element to point at; steps whose element isn't on screen are skipped. */
  target: string;
  title: string;
  text: string;
}

const visible = (sel: string) => {
  const el = document.querySelector<HTMLElement>(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? el : null;
};

/**
 * "Show me around": a short guided tour that spotlights one control at a time with a sentence
 * about it. Skips anything not on screen at this width (e.g. the Details column on a phone).
 */
export function Tour({ steps, onDone }: { steps: TourStep[]; onDone: () => void }) {
  // Only the steps whose target exists when the tour starts, so "2 of 4" stays honest.
  const [shown] = useState(() => steps.filter((s) => visible(s.target)));
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const step = shown[i];

  const measure = useCallback(() => {
    const el = step && visible(step.target);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [step]);

  useLayoutEffect(() => {
    if (!step) return;
    const el = visible(step.target);
    el?.scrollIntoView({ block: 'nearest' });
    measure();
  }, [step, measure]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [measure]);

  useEffect(() => {
    bubble.current?.focus({ preventScroll: true });
  }, [i]);

  const next = useCallback(() => (i + 1 < shown.length ? setI(i + 1) : onDone()), [i, shown.length, onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDone();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft' && i > 0) setI(i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, i, onDone]);

  useEffect(() => {
    if (shown.length === 0) onDone();
  }, [shown.length, onDone]);

  if (!step || !rect) return null;

  // Tall, narrow targets (the drawing rail) get the bubble beside them; everything else below or above.
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(300, vw - 24);
  const pad = 6;
  let left: number;
  let top: number;
  let side: 'right' | 'left' | 'below' | 'above';
  const tall = rect.height > rect.width * 1.5;
  if (tall && rect.right + 14 + w < vw) {
    side = 'right';
    left = rect.right + 14;
    top = Math.min(Math.max(12, rect.top + 24), vh - 200);
  } else if (tall && rect.left - 14 - w > 0) {
    side = 'left';
    left = rect.left - 14 - w;
    top = Math.min(Math.max(12, rect.top + 24), vh - 200);
  } else if (rect.bottom + 180 < vh) {
    side = 'below';
    left = rect.left + rect.width / 2 - w / 2;
    top = rect.bottom + 14;
  } else {
    side = 'above';
    left = rect.left + rect.width / 2 - w / 2;
    top = Math.max(12, rect.top - 14 - 170);
  }
  left = Math.min(Math.max(12, left), vw - w - 12);

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <div className="tour-backdrop" onMouseDown={onDone} />
      <div
        className="tour-spot"
        style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
        aria-hidden
      />
      <div className={`tour-bubble side-${side}`} style={{ left, top, width: w }} ref={bubble} tabIndex={-1}>
        <p className="tour-count">
          {i + 1} of {shown.length}
        </p>
        <h2 id="tour-title">{step.title}</h2>
        <p>{step.text}</p>
        <div className="tour-actions">
          <button className="btn ghost" onClick={onDone}>
            {i + 1 < shown.length ? 'Skip tour' : 'Close'}
          </button>
          <span className="tour-spacer" />
          {i > 0 && (
            <button className="btn" onClick={() => setI(i - 1)}>
              Back
            </button>
          )}
          <button className="btn primary" onClick={next}>
            {i + 1 < shown.length ? 'Next' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
}
