import { useEffect, useRef } from 'react';
import { INTERVALS, PERIODS, unsupportedReason, type IntervalId, type PeriodId } from '../lib/ranges.ts';

export const INTERVAL_NAMES: Record<IntervalId, string> = {
  '1m': '1 min',
  '2m': '2 min',
  '5m': '5 min',
  '15m': '15 min',
  '30m': '30 min',
  '60m': '1 hour',
  '1d': 'Daily',
  '1wk': 'Weekly',
  '1mo': 'Monthly',
};

/** The period chips (1D … Max), in the bar under the chart. */
export function PeriodChips({ period, onPeriod }: { period: PeriodId; onPeriod: (p: PeriodId) => void }) {
  const row = useRef<HTMLDivElement>(null);
  // On narrow screens the chips scroll sideways; keep the selected one in view.
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>('.chip.active');
    const r = row.current;
    if (!el || !r) return;
    const left = el.offsetLeft - r.offsetLeft;
    if (left < r.scrollLeft || left + el.offsetWidth > r.scrollLeft + r.clientWidth) r.scrollTo({ left: left - r.clientWidth / 2 + el.offsetWidth / 2 });
  }, [period]);

  return (
    <div className="chip-group period-chips" role="radiogroup" aria-label="Time period" ref={row}>
      {PERIODS.map((p) => (
        <button key={p.id} role="radio" aria-checked={p.id === period} className={`chip ${p.id === period ? 'active' : ''}`} onClick={() => onPeriod(p.id)}>
          {p.label}
        </button>
      ))}
    </div>
  );
}

/** Candle interval: a dropdown rather than nine more chips. */
export function IntervalSelect({ period, interval, onInterval }: { period: PeriodId; interval: IntervalId; onInterval: (i: IntervalId) => void }) {
  return (
    <label className="chip-group interval-select" title="Candle interval: how much time each candle covers">
      <span className="visually-hidden">Candle interval</span>
      <select value={interval} onChange={(e) => onInterval(e.target.value as IntervalId)}>
        {INTERVALS.map((i) => {
          const reason = unsupportedReason(period, i.id);
          return (
            <option key={i.id} value={i.id} disabled={reason != null}>
              {INTERVAL_NAMES[i.id]}
              {reason ? ' (n/a)' : ''}
            </option>
          );
        })}
      </select>
    </label>
  );
}
