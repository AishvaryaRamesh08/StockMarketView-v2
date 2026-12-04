import type { CSSProperties } from 'react';
import { formatPct, formatPrice } from '../lib/format.ts';
import type { Quote } from '../lib/types.ts';

/** The main indices: refreshed with everything else on screen (every 30 seconds while open). */
export const STRIP_INDICES: Array<{ symbol: string; label: string }> = [
  { symbol: '^NSEI', label: 'NIFTY 50' },
  { symbol: '^BSESN', label: 'SENSEX' },
  { symbol: '^NSEBANK', label: 'BANK NIFTY' },
  { symbol: '^GSPC', label: 'S&P 500' },
  { symbol: '^IXIC', label: 'NASDAQ' },
  { symbol: '^DJI', label: 'DOW' },
];

/** More of the market at a glance. Fetched in one batch and refreshed every 2 minutes, so the
 * longer ticker costs about one extra request every two minutes. */
export const STRIP_EXTRAS: Array<{ symbol: string; label: string; suffix?: string }> = [
  { symbol: '^CNXIT', label: 'NIFTY IT' },
  { symbol: '^NSEMDCP50', label: 'NIFTY MIDCAP 50' },
  { symbol: '^INDIAVIX', label: 'INDIA VIX' },
  { symbol: '^RUT', label: 'RUSSELL 2000' },
  { symbol: '^VIX', label: 'VIX' },
  { symbol: '^TNX', label: 'US 10Y', suffix: '%' },
  { symbol: 'USDINR=X', label: 'USD/INR' },
  { symbol: 'GC=F', label: 'GOLD' },
  { symbol: 'CL=F', label: 'CRUDE OIL' },
  { symbol: 'BTC-USD', label: 'BITCOIN' },
];

// India first, then the US, then the rest of the world.
const ORDER = ['^NSEI', '^BSESN', '^NSEBANK', '^CNXIT', '^NSEMDCP50', '^INDIAVIX', '^GSPC', '^IXIC', '^DJI', '^RUT', '^VIX', '^TNX', 'USDINR=X', 'GC=F', 'CL=F', 'BTC-USD'];
const ALL: Array<{ symbol: string; label: string; suffix?: string }> = [...STRIP_INDICES, ...STRIP_EXTRAS].sort((a, b) => ORDER.indexOf(a.symbol) - ORDER.indexOf(b.symbol));

/**
 * The ticker under the top bar: indices, rates, currencies and commodities scrolling right to
 * left. It pauses while the pointer is over it or a chip has keyboard focus, and stands still
 * (scrollable by hand) for people who ask their system for reduced motion. Click a chip to
 * open its chart.
 */
export function IndexStrip({ quotes, active, onSelect }: { quotes: Record<string, Quote>; active: string; onSelect: (s: string) => void }) {
  const chips = (copy: boolean) =>
    ALL.map(({ symbol, label, suffix }) => {
      const q = quotes[symbol];
      const dir = q?.change == null || q.change === 0 ? '' : q.change > 0 ? 'up' : 'down';
      return (
        <button
          key={symbol}
          className={`index-chip ${symbol === active ? 'active' : ''}`}
          onClick={() => onSelect(symbol)}
          tabIndex={copy ? -1 : undefined}
          title={q?.name ?? label}
        >
          <span className="index-name">{label}</span>
          {q ? (
            <>
              <span className="index-price num">
                {formatPrice(q.price, q.currency, 2, false)}
                {suffix}
              </span>
              <span className={`index-change num ${dir}`}>{formatPct(q.changePct)}</span>
            </>
          ) : (
            <span className="skeleton skeleton-text" style={{ width: 90 }} />
          )}
        </button>
      );
    });

  return (
    <nav className="index-strip marquee" aria-label="Market indices">
      <div className="marquee-track" style={{ '--marquee-s': `${ALL.length * 4.5}s` } as CSSProperties}>
        <div className="marquee-group">{chips(false)}</div>
        {/* A second copy makes the loop seamless; screen readers and Tab skip it. */}
        <div className="marquee-group" aria-hidden>
          {chips(true)}
        </div>
      </div>
    </nav>
  );
}
