import { useEffect, useRef, useState } from 'react';
import { AppearanceControls } from './AppearanceMenu.tsx';
import { AuthControl } from './AuthControl.tsx';
import { MarketStatusPill } from './MarketStatusPills.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import type { MarketId } from '../lib/types.ts';

export function TopbarMenu({ market, onMarket, onHelp }: { market: MarketId; onMarket(market: MarketId): void; onHelp(): void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const label = user?.displayName || user?.email;
  const initial = label?.trim().charAt(0).toUpperCase();

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => !root.current?.contains(event.target as Node) && setOpen(false);
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="topbar-menu-root" ref={root}>
      <button className="topbar-menu-trigger" onClick={() => setOpen((value) => !value)} aria-label="Account and settings" aria-expanded={open} aria-haspopup="dialog" title={label || 'Account and settings'}>
        {initial ? <span className="topbar-menu-avatar">{initial}</span> : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20c.7-4 3.2-6 7.5-6s6.8 2 7.5 6" /></svg>}
        <svg className="topbar-menu-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
      </button>
      {open && (
        <div className="menu topbar-menu" role="dialog" aria-label="Account and settings">
          <section className="topbar-menu-section" aria-label="Account">
            <h2>Account</h2>
            <AuthControl />
          </section>
          <button className="topbar-menu-action" onClick={() => { setOpen(false); onHelp(); }}>
            <span className="topbar-menu-help-icon" aria-hidden="true">?</span>
            <span>Help and getting started</span>
          </button>
          <section className="topbar-menu-section" aria-label="Appearance settings">
            <h2>Appearance</h2>
            <AppearanceControls />
          </section>
          <section className="topbar-menu-section" aria-label="Market selection">
            <h2>Market</h2>
            <div className="topbar-market-switches">
              <MarketStatusPill market="IN" compact selected={market === 'IN'} onSelect={() => onMarket('IN')} />
              <MarketStatusPill market="US" compact selected={market === 'US'} onSelect={() => onMarket('US')} />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
