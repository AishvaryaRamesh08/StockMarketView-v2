import { useEffect, useRef, useState } from 'react';

export const PORTFOLIO_URL = 'https://aishvaryaramesh08.github.io/';
export const LINKEDIN_URL = 'https://www.linkedin.com/in/aishvarya-ramesh/';
export const REPO_URL = 'https://github.com/AishvaryaRamesh08/StockMarketView-v2';

const GITHUB_PATH =
  'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z';

export const GithubIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="dev-ico fill">
    <path d={GITHUB_PATH} />
  </svg>
);

export const LinkedInIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="dev-ico fill">
    <path d="M13.6 0H2.4A2.4 2.4 0 000 2.4v11.2A2.4 2.4 0 002.4 16h11.2a2.4 2.4 0 002.4-2.4V2.4A2.4 2.4 0 0013.6 0zM4.9 13.4H2.6V6h2.3v7.4zM3.7 5a1.3 1.3 0 110-2.7 1.3 1.3 0 010 2.7zm9.7 8.4h-2.3V9.8c0-.9 0-2-1.2-2s-1.4.9-1.4 1.9v3.7H6.2V6h2.2v1h.1c.3-.6 1.1-1.2 2.2-1.2 2.4 0 2.8 1.6 2.8 3.6v4z" />
  </svg>
);

export const GlobeIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden className="dev-ico stroke">
    <circle cx="10" cy="10" r="7.5" />
    <path d="M2.5 10h15M10 2.5c2.2 2.1 3.2 4.6 3.2 7.5s-1 5.4-3.2 7.5c-2.2-2.1-3.2-4.6-3.2-7.5s1-5.4 3.2-7.5z" />
  </svg>
);

const LINKS = [
  { href: PORTFOLIO_URL, label: 'Portfolio', sub: 'aishvaryaramesh08.github.io', icon: <GlobeIcon /> },
  { href: LINKEDIN_URL, label: 'LinkedIn', sub: 'linkedin.com/in/aishvarya-ramesh', icon: <LinkedInIcon /> },
  { href: REPO_URL, label: 'GitHub', sub: "This project's code", icon: <GithubIcon /> },
];

/**
 * The GitHub icon in the top bar. Clicking it opens "Meet the developer": who built the site and
 * links to the portfolio, LinkedIn and this project's code. Esc, the × or a click outside closes it.
 */
export function DeveloperCard() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        ref={button}
        className={`icon-btn github-btn ${open ? 'pressed' : ''}`}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Meet the developer: portfolio, LinkedIn and source code"
        title="Meet the developer"
      >
        <svg viewBox="0 0 16 16" aria-hidden>
          <path d={GITHUB_PATH} />
        </svg>
      </button>
      {open && (
        <div className="dev-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}>
          <div className="dev-card" role="dialog" aria-modal="true" aria-labelledby="dev-title">
            <button ref={closeBtn} className="dev-close" onClick={close} aria-label="Close">
              <svg viewBox="0 0 16 16" aria-hidden>
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
            <h2 id="dev-title">Meet the developer</h2>
            <p className="dev-name">Aishvarya Ramesh</p>
            <p className="dev-role">MS MIS at Texas A&amp;M. Previously Senior Software Engineer, Data Engineering at Wells Fargo.</p>
            <ul className="dev-links">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noopener" onClick={() => setOpen(false)}>
                    <span className="dev-ico-wrap">{l.icon}</span>
                    <span className="dev-text">
                      <b>{l.label}</b>
                      <span>{l.sub}</span>
                    </span>
                    <svg viewBox="0 0 16 16" aria-hidden className="dev-out">
                      <path d="M9 2.5h4.5V7M13.5 2.5L7.5 8.5M11.5 9.5v3.5a.5.5 0 01-.5.5H3a.5.5 0 01-.5-.5V5a.5.5 0 01.5-.5h3.5" />
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
