import type { ReactNode } from 'react';
import type { SummaryPart } from '../lib/summary.ts';
import type { Profile, Quote } from '../lib/types.ts';
import { InfoTip } from './InfoTip.tsx';
import { QuoteHeader, QuoteStats } from './QuoteHeader.tsx';

interface Props {
  symbol: string;
  quote: Quote | null;
  profile: Profile | null;
  glance: SummaryPart[];
  watched: boolean;
  watchlistName: string;
  onToggleWatch: () => void;
  lastUpdated: number | null;
  refreshError: string | null;
  /** Similar stocks, the pattern track record and the what-if calculator. */
  children?: ReactNode;
}

/**
 * The Details column on the right of the chart: the numbers, the company and the plain-English
 * summary that would otherwise crowd the space above the chart.
 */
export function StockDetails({ symbol, quote, profile, glance, watched, watchlistName, onToggleWatch, lastUpdated, refreshError, children }: Props) {
  if (!quote) return <div className="details-panel"><p className="empty-note">Loading…</p></div>;
  return (
    <div className="details-panel">
      <QuoteHeader
        symbol={symbol}
        quote={quote}
        profile={profile}
        loading={false}
        lastUpdated={lastUpdated}
        refreshError={refreshError}
        watched={watched}
        watchlistName={watchlistName}
        onToggleWatch={onToggleWatch}
        compact
      />
      {glance.length > 0 && <GlanceList glance={glance} />}
      <section>
        <h2 className="dp-head">Key numbers</h2>
        <QuoteStats quote={quote} profile={profile} vertical />
      </section>
      {children && <div className="details-more">{children}</div>}
      {(profile?.sector || quote.exchange) && (
        <section>
          <h2 className="dp-head">Company</h2>
          <dl className="quote-stats vertical">
            {profile?.sector && (
              <div>
                <dt>Sector</dt>
                <dd>{profile.sector}</dd>
              </div>
            )}
            {profile?.industry && (
              <div>
                <dt>Industry</dt>
                <dd>{profile.industry}</dd>
              </div>
            )}
            {quote.exchange && (
              <div>
                <dt>Exchange</dt>
                <dd>
                  {quote.exchange} · {quote.currency}
                </dd>
              </div>
            )}
          </dl>
        </section>
      )}
    </div>
  );
}

function GlanceList({ glance }: { glance: SummaryPart[] }) {
  return (
    <section>
      <h2 className="dp-head">At a glance</h2>
      <ul className="details-glance" aria-label="Chart summary">
        {glance.map((p) => (
          <li key={p.text}>
            <span className={`glance-dot tone-${p.tone}`} aria-hidden />
            <InfoTip text={p.hint}>
              <span className={`summary-part tone-${p.tone} help`} tabIndex={0}>
                {p.text}
              </span>
            </InfoTip>
          </li>
        ))}
      </ul>
    </section>
  );
}
