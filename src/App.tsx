import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { AppearanceMenu } from './components/AppearanceMenu.tsx';
import { DrawingTools, ChartShare, TOOL_KEYS, TextNoteInput } from './components/DrawingTools.tsx';
import { Tour, type TourStep } from './components/Tour.tsx';
import { DeveloperCard, GithubIcon, GlobeIcon, LINKEDIN_URL, LinkedInIcon, PORTFOLIO_URL, REPO_URL } from './components/DeveloperCard.tsx';
import { SIDE_DEFAULT, SIDE_MAX, SIDE_MIN, SideResizer } from './components/SideResizer.tsx';
import { summarize } from './lib/summary.ts';
import { StockDetails } from './components/StockDetails.tsx';
import { WIDE_QUERY, useMediaQuery } from './hooks/useMediaQuery.ts';
import type { TextRequest } from './components/drawingController.ts';
import { INTERVAL_NAMES, IntervalSelect, PeriodChips } from './components/RangeControls.tsx';
import { Freshness } from './components/QuoteHeader.tsx';
import { IndexStrip, STRIP_EXTRAS, STRIP_INDICES } from './components/IndexStrip.tsx';
import { InfoTip } from './components/InfoTip.tsx';
import { MarketPulse } from './components/MarketPulse.tsx';
import { TradePanel } from './components/TradePanel.tsx';
import { useChat } from './hooks/useChat.ts';
import { useChatTools } from './hooks/useChatTools.ts';
import type { CompareScale, TradeLine, TradeMark } from './components/PriceChart.tsx';
import { MarketStatusPill } from './components/MarketStatusPill.tsx';
import { DEFAULT_FRAMES, upgradeFrames, type Frame } from './lib/frames.ts';

// Loaded on demand, so the Markets landing page doesn't download the chart library or panels it doesn't show.
const PriceChart = lazy(() => import('./components/PriceChart.tsx').then((m) => ({ default: m.PriceChart })));
const MultiTimeframe = lazy(() => import('./components/MultiTimeframe.tsx').then((m) => ({ default: m.MultiTimeframe })));
const Portfolio = lazy(() => import('./components/Portfolio.tsx').then((m) => ({ default: m.Portfolio })));
const ChatPanel = lazy(() => import('./components/ChatPanel.tsx').then((m) => ({ default: m.ChatPanel })));
const PatternTrackRecord = lazy(() => import('./components/PatternTrackRecord.tsx').then((m) => ({ default: m.PatternTrackRecord })));
const WhatIf = lazy(() => import('./components/WhatIf.tsx').then((m) => ({ default: m.WhatIf })));
const ReplayBar = lazy(() => import('./components/ReplayBar.tsx').then((m) => ({ default: m.ReplayBar })));
const Welcome = lazy(() => import('./components/Welcome.tsx').then((m) => ({ default: m.Welcome })));
import { OverlayMenu } from './components/OverlayMenu.tsx';
import { SearchPalette, rememberRecent, type PaletteAction, type SearchMode } from './components/SearchPalette.tsx';
import { POPULAR } from './lib/search.ts';
import { SimilarStocks } from './components/SimilarStocks.tsx';
import { useReplay } from './hooks/useReplay.ts';
import { WatchlistPanel } from './components/WatchlistPanel.tsx';
import { useFillHeight } from './hooks/useFillHeight.ts';
import { CHART_MAX, CHART_MIN, ChartResizer } from './components/ChartResizer.tsx';
import { useStickyPanels } from './hooks/useStickyPanels.ts';
import { MAX_COMPARE, useCompare } from './hooks/useCompare.ts';
import { useWatchlistBadges } from './hooks/useWatchlistBadges.ts';
import { createSiteActions } from './lib/siteActions.ts';
import { addDrawingsFromLink, useDrawings } from './hooks/useDrawings.ts';
import { usePaper } from './hooks/usePaper.ts';
import { openOrders, positionOf, type Order } from './lib/paper.ts';
import { useLiveChart } from './hooks/useLiveChart.ts';
import { useUniverse } from './hooks/useMarketData.ts';
import { useProfile } from './hooks/useProfile.ts';
import { useQuotes } from './hooks/useQuotes.ts';
import { useWatchlists } from './hooks/useWatchlists.ts';
import { chartPng, copyImage, downloadBlob } from './lib/chartImage.ts';
import { encodeDrawings, newId, type DrawTool } from './lib/drawings.ts';
import { digitsFor, formatChange, formatPct, formatPrice } from './lib/format.ts';
import { decodeLink, encodeLink, type LinkState } from './lib/shareUrl.ts';
import { previousSession, supportResistance, type Level } from './lib/levels.ts';
import { marketOf, sessionKeyFn } from './lib/markets.ts';
import { DEFAULT_OVERLAYS, OVERLAYS, isOverlayId, type OverlayId } from './lib/overlays.ts';
import { setAppearance, useAppearance } from './lib/theme.ts';
import type { PatternId } from './lib/patterns.ts';
import { findPeers } from './lib/pulse.ts';
import type { MarketId } from './lib/types.ts';
import { INTERVALS, PERIODS, intervalForPeriod, isIntervalId, isIntraday, isPeriodId, periodForInterval, reachedListing, stepBack, unsupportedReason, type IntervalId, type PeriodId } from './lib/ranges.ts';
import { load, save } from './lib/storage.ts';

type Layout = 'single' | 'multi';
type View = 'markets' | 'chart' | 'portfolio';

interface Prefs {
  symbol: string;
  period: PeriodId;
  interval: IntervalId;
  overlays: OverlayId[];
  compare: string[];
  /** Compared lines as % change from the first candle, or as % of each one's own high. */
  compareScale: CompareScale;
  layout: Layout;
  frames: Frame[];
  sidebar: boolean;
  view: View;
  /** The market chosen with the IN / US pills: it drives the chart, Markets and Portfolio together. */
  market: MarketId;
  /** The last stock opened in each market, reopened by the IN / US switch. */
  lastSymbol: Partial<Record<MarketId, string>>;
  /** Trade panel beside the chart. */
  tradeOpen: boolean;
  /** Which tab the side panel shows. */
  sideTab: 'trade' | 'chat';
  /** On wide screens, keep the stock's numbers in a Details column on the right of the chart. */
  details: boolean;
  /** Chart height the user dragged to; null fills the window. */
  chartHeight: number | null;
  /** Side panel width the user dragged to (wide screens); null is the default. */
  sideWidth: number | null;
}

const PREFS_KEY = 'smv.chart';
const NO_COMPARE: never[] = [];
const STRIP_SYMBOLS_EXTRA = STRIP_EXTRAS.map((x) => x.symbol);

function inIndia(): boolean {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta';
}

function defaultSymbol(): string {
  return inIndia() ? 'RELIANCE.NS' : 'AAPL';
}

const DEFAULT_PREFS: Prefs = {
  symbol: defaultSymbol(),
  period: '6mo',
  interval: '1d',
  overlays: DEFAULT_OVERLAYS,
  compare: [],
  compareScale: 'change',
  layout: 'single',
  frames: DEFAULT_FRAMES,
  sidebar: true,
  // Every visit starts on the chart. A first-time visitor can pick Markets or Portfolio from the
  // welcome guide instead; a link that names a page (?v=markets) opens that page.
  view: 'chart',
  market: inIndia() ? 'IN' : 'US',
  lastSymbol: {},
  tradeOpen: false,
  sideTab: 'trade',
  details: true,
  chartHeight: null,
  sideWidth: null,
};

/** Accepts prefs saved by older versions (Phase 1 saved only symbol/period/interval). */
function loadPrefs(): Prefs {
  const raw = load<Record<string, unknown>>(PREFS_KEY, {}, (v): v is Record<string, unknown> => !!v && typeof v === 'object');
  const p: Prefs = { ...DEFAULT_PREFS };
  if (typeof raw.symbol === 'string') p.symbol = raw.symbol;
  if (isPeriodId(raw.period)) p.period = raw.period;
  if (isIntervalId(raw.interval)) p.interval = raw.interval;
  if (Array.isArray(raw.overlays)) p.overlays = raw.overlays.filter(isOverlayId);
  if (Array.isArray(raw.compare)) p.compare = raw.compare.filter((s): s is string => typeof s === 'string').slice(0, MAX_COMPARE);
  if (raw.layout === 'single' || raw.layout === 'multi') p.layout = raw.layout;
  if (Array.isArray(raw.frames) && raw.frames.length >= 1 && raw.frames.every((f) => isPeriodId(f?.period) && isIntervalId(f?.interval))) p.frames = upgradeFrames(raw.frames as Frame[]);
  if (typeof raw.sidebar === 'boolean') p.sidebar = raw.sidebar;
  // The last-used tab is deliberately not restored: returning visitors also start on the chart.
  if (typeof raw.tradeOpen === 'boolean') p.tradeOpen = raw.tradeOpen;
  if (typeof raw.details === 'boolean') p.details = raw.details;
  if (raw.compareScale === 'max' || raw.compareScale === 'change') p.compareScale = raw.compareScale;
  if (typeof raw.chartHeight === 'number' && Number.isFinite(raw.chartHeight)) p.chartHeight = Math.min(CHART_MAX, Math.max(CHART_MIN, Math.round(raw.chartHeight)));
  if (typeof raw.sideWidth === 'number' && Number.isFinite(raw.sideWidth)) p.sideWidth = Math.min(SIDE_MAX, Math.max(SIDE_MIN, Math.round(raw.sideWidth)));
  if (raw.sideTab === 'trade' || raw.sideTab === 'chat') p.sideTab = raw.sideTab;
  if (raw.lastSymbol && typeof raw.lastSymbol === 'object') {
    const ls = raw.lastSymbol as Record<string, unknown>;
    for (const m of ['IN', 'US'] as const) if (typeof ls[m] === 'string' && marketOf(ls[m] as string) === m) p.lastSymbol = { ...p.lastSymbol, [m]: ls[m] as string };
  }
  // The chart opens first, so the chosen market starts as the open stock's market.
  p.market = marketOf(p.symbol);
  return p;
}

/** A shared link overrides the saved session for what it specifies; everything else is kept. */
function applyLink(p: Prefs, link: LinkState | null): Prefs {
  if (!link) return p;
  if (link.view === 'markets') return { ...p, view: 'markets', market: link.market ?? p.market };
  if (link.view === 'portfolio') return { ...p, view: 'portfolio', market: link.market ?? p.market };
  const next: Prefs = { ...p, view: 'chart', symbol: link.symbol ?? p.symbol };
  next.market = marketOf(next.symbol);
  if (link.period) next.period = link.period;
  if (link.interval) next.interval = link.interval;
  // A link may pair a period and interval that can't be served together; fix rather than fail.
  if (unsupportedReason(next.period, next.interval)) next.interval = intervalForPeriod(next.period, next.interval);
  if (link.overlays) next.overlays = link.overlays;
  if (link.compare) next.compare = link.compare;
  if (link.compareScale) next.compareScale = link.compareScale;
  if (link.layout) next.layout = link.layout;
  return next;
}

function linkFor(p: Prefs): string {
  return encodeLink(
    p.view === 'markets'
      ? { view: 'markets', market: p.market }
      : p.view === 'portfolio'
        ? { view: 'portfolio', market: p.market }
      : { view: 'chart', symbol: p.symbol, period: p.period, interval: p.interval, overlays: p.overlays, compare: p.compare, compareScale: p.compareScale, layout: p.layout },
  );
}

const isNarrow = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches;

export function App() {
  const [prefs, setPrefs] = useState<Prefs>(() => {
    const link = decodeLink(window.location.search);
    // A shared chart's drawings are added to this browser's drawings for that stock.
    if (link?.drawings && link.symbol) addDrawingsFromLink(link.symbol, link.drawings);
    return applyLink(loadPrefs(), link);
  });
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const [search, setSearch] = useState<SearchMode | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const { symbol, period, interval, layout } = prefs;
  const overlays = useMemo(() => new Set(prefs.overlays), [prefs.overlays]);
  const intraday = isIntraday(interval);

  useEffect(() => save(PREFS_KEY, prefs), [prefs]);
  // The address bar always describes the current view, so it can be copied and shared as is.
  useEffect(() => {
    const qs = linkFor(prefs);
    if (window.location.search !== `?${qs}`) window.history.replaceState(null, '', `${window.location.pathname}?${qs}`);
  }, [prefs]);

  const [toast, setToast] = useState<string | null>(null);
  // First visit: introduce the site, then briefly highlight the view tabs and the trade button.
  // The welcome guide opens on the first visit, and from the ? button later.
  const [welcome, setWelcome] = useState(() => !load('smv.welcomed', false, (v): v is boolean => typeof v === 'boolean'));
  const [attention, setAttention] = useState(false);
  const [touring, setTouring] = useState(false);
  // Below 1280px there is no Details column; Details opens over the page like Trade does.
  const [detailsSheet, setDetailsSheet] = useState(false);
  const startTourRef = useRef<() => void>(() => {});
  const closeWelcome = useCallback(() => {
    setWelcome(false);
    save('smv.welcomed', true);
    setAttention(true);
  }, []);
  useEffect(() => {
    if (!attention) return;
    const t = setTimeout(() => setAttention(false), 4200);
    return () => clearTimeout(t);
  }, [attention]);
  const chartPanel = useRef<HTMLElement>(null);
  // Maximized chart: only the top bar, the chart controls and the chart. Not remembered across visits.
  const [focus, setFocus] = useState(false);
  // Replay mode: past candles one at a time with a practice account. Not remembered.
  const [replayOn, setReplayOn] = useState(false);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Drawings for the open stock, the active tool, the selected drawing and a pending text note.
  // Paper trading. Fills are announced in a toast.
  const paper = usePaper((orders: Order[]) => {
    const f = orders.filter((o) => o.status === 'filled');
    const r = orders.filter((o) => o.status === 'rejected');
    if (f.length) setToast(`${f.map((o) => `${o.side === 'buy' ? 'Bought' : 'Sold'} ${o.qty} ${o.symbol.replace(/\.(NS|BO)$/, '')} at ${o.fillPrice?.toFixed(2)}`).join(', ')} (simulated)`);
    else if (r.length) setToast(`Order rejected: ${r[0].note ?? ''}`);
  });

  const draw = useDrawings(prefs.symbol);
  const [tool, setTool] = useState<DrawTool | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [textReq, setTextReq] = useState<TextRequest | null>(null);
  const [capture, setCapture] = useState<(() => HTMLCanvasElement) | null>(null);
  useEffect(() => {
    setTool(null);
    setSelectedId(null);
    setTextReq(null);
  }, [prefs.symbol, prefs.layout, prefs.view]);
  const onScreenshotReady = useCallback((fn: (() => HTMLCanvasElement) | null) => setCapture(() => fn), []);

  const wl = useWatchlists();
  const chart = useLiveChart(symbol, period, interval);
  const profile = useProfile(symbol);
  const { lines: compareLines, failed: compareFailed } = useCompare(prefs.compare, period, interval);

  // One batched quotes call (in chunks of 20) covers the index strip, the open stock and the watchlist.
  // Peers: same industry within the NIFTY 500 / S&P 500, or Yahoo's related symbols for anything else.
  const universe = useUniverse(marketOf(symbol));
  const { peers, peerBasis } = useMemo(() => {
    const fromIndex = universe ? findPeers(symbol, universe).map((e) => e.s) : [];
    if (fromIndex.length) return { peers: fromIndex, peerBasis: 'industry' as const };
    const related = (profile?.related ?? []).filter((s) => s !== symbol && marketOf(s) === marketOf(symbol)).slice(0, 6);
    return { peers: related, peerBasis: 'related' as const };
  }, [universe, profile?.related, symbol]);

  // One batched quotes call (20 per request) covers the index strip, the open stock, the
  // watchlist, similar stocks and every paper-trading holding or working order.
  const quoteSymbols = useMemo(
    () => [...STRIP_INDICES.map((i) => i.symbol), symbol, ...wl.active.symbols, ...peers, ...paper.watchSymbols],
    [symbol, wl.active.symbols, peers, paper.watchSymbols],
  );
  const { quotes: liveQuotes } = useQuotes(quoteSymbols);
  // The ticker's extra markets (rates, currencies, commodities): one batch every 2 minutes.
  const { quotes: extraQuotes } = useQuotes(STRIP_SYMBOLS_EXTRA, { liveMs: 120_000 });
  const quotes = useMemo(() => ({ ...extraQuotes, ...liveQuotes }), [extraQuotes, liveQuotes]);
  useEffect(() => paper.feed(quotes), [quotes, paper.feed]);

  // This stock's fills, working orders and average cost, for the chart.
  const trades: TradeMark[] = useMemo(
    () => paper.state.orders.filter((o) => o.symbol === symbol && o.status === 'filled').map((o) => ({ t: Math.floor((o.filledAt ?? o.createdAt) / 1000), side: o.side, qty: o.qty })),
    [paper.state.orders, symbol],
  );
  const tradeLines: TradeLine[] = useMemo(() => {
    const lines: TradeLine[] = openOrders(paper.state, symbol)
      .filter((o) => o.price != null)
      .map((o) => ({ price: o.price!, kind: o.side, title: `${o.side === 'buy' ? 'Buy' : 'Sell'} ${o.type} ${o.qty}` }));
    const pos = positionOf(paper.state, symbol);
    if (pos) lines.push({ price: pos.avgCost, kind: 'avg', title: `Avg cost (${pos.qty})` });
    return lines;
  }, [paper.state, symbol]);
  const badges = useWatchlistBadges(wl.active.symbols);

  // Prefer the batched quote for day change (always against yesterday's close).
  const live = quotes[symbol];
  const quote = useMemo(() => {
    const c = chart.quote;
    if (!c) return live ?? null;
    if (!live) return c;
    const newer = (c.marketTime ?? 0) >= (live.marketTime ?? 0) ? c : live;
    const prevClose = live.prevClose ?? c.prevClose;
    const change = newer.price != null && prevClose != null ? newer.price - prevClose : null;
    return { ...c, ...newer, name: c.name, exchange: c.exchange || live.exchange, prevClose, change, changePct: change != null && prevClose ? (change / prevClose) * 100 : null };
  }, [chart.quote, live]);

  // Screen changes shared by the command palette and Ask AI.
  const siteActions = useMemo(() => createSiteActions((patch) => setPrefs((p) => ({ ...p, ...patch })), rememberRecent, MAX_COMPARE), []);
  const chatTools = useChatTools({
    prefs,
    name: quote?.name,
    actions: siteActions,
    watchlist: { name: wl.active.name, symbols: wl.active.symbols, toggle: wl.toggle },
    maxCompare: MAX_COMPARE,
    portfolio: { state: paper.state, prices: paper.prices, quotes },
  });
  const chat = useChat(chatTools.execute, chatTools.system);

  const timezone = quote?.timezone ?? (marketOf(symbol) === 'IN' ? 'Asia/Kolkata' : 'America/New_York');

  const levels = useMemo(() => {
    const out: Level[] = [];
    if (overlays.has('lvl52w') && quote?.high52 != null && quote.low52 != null) {
      out.push({ kind: 'high52', price: quote.high52, label: '52-week high' }, { kind: 'low52', price: quote.low52, label: '52-week low' });
    }
    if (overlays.has('lvlPrev')) {
      const prev = previousSession(chart.candles, intraday, sessionKeyFn(timezone));
      if (prev) out.push({ kind: 'prevHigh', price: prev.high, label: 'Previous high' }, { kind: 'prevLow', price: prev.low, label: 'Previous low' });
    }
    if (overlays.has('lvlSR')) out.push(...supportResistance(chart.candles));
    return out;
  }, [overlays, quote?.high52, quote?.low52, chart.candles, intraday, timezone]);

  const update = useCallback((patch: Partial<Prefs> | ((p: Prefs) => Partial<Prefs>)) => setPrefs((p) => ({ ...p, ...(typeof patch === 'function' ? patch(p) : patch) })), []);
  const selectSymbol = useCallback(
    (s: string) => {
      siteActions.openChart(prefsRef.current, s);
      setSheetOpen(false);
    },
    [siteActions],
  );
  // Remember the stock on screen as the last one seen in its market.
  useEffect(() => {
    const m = marketOf(prefs.symbol);
    if (prefs.lastSymbol[m] !== prefs.symbol) setPrefs((p) => ({ ...p, lastSymbol: { ...p.lastSymbol, [m]: p.symbol } }));
  }, [prefs.symbol, prefs.lastSymbol]);

  /**
   * The IN / US pills: one market for the whole site. Markets and Portfolio show that market,
   * the watchlist switches to that market's list, and the chart goes back to the stock last
   * viewed in that market (or, the first time, the first stock in that market's watchlist).
   */
  const chooseMarket = useCallback(
    (m: MarketId) => {
      const ofMarket = (s: string) => marketOf(s) === m && !s.startsWith('^');
      const list = wl.lists.find((l) => l.id === (m === 'IN' ? 'in' : 'us') && l.symbols.some(ofMarket)) ?? wl.lists.find((l) => l.symbols.some(ofMarket));
      if (list) wl.setActive(list.id);
      setPrefs((p) => {
        // Already showing a stock from this market: keep it.
        const target = marketOf(p.symbol) === m ? p.symbol : (p.lastSymbol[m] ?? list?.symbols.find(ofMarket) ?? POPULAR[m][0]);
        return { ...p, market: m, symbol: target, compare: p.compare.filter((c) => c !== target) };
      });
    },
    [wl],
  );
  const setPeriod = useCallback((p: PeriodId) => update((x) => ({ period: p, interval: intervalForPeriod(p, x.interval) })), [update]);
  // Scrolling back past the first candle steps to the next longer period (and a coarser interval
  // when the data source needs one): one ordinary chart request per step, at most one per 3 s.
  const lastStepAt = useRef(0);
  const onReachStart = (): boolean | null => {
    if (chart.status !== 'ready' || !chart.candles.length || Date.now() - lastStepAt.current < 3000) return null;
    if (reachedListing(period, chart.candles[0].t)) return false;
    const next = stepBack(period, interval);
    if (!next) return false;
    lastStepAt.current = Date.now();
    update(next);
    return true;
  };
  const setInterval = useCallback((i: IntervalId) => update((x) => ({ interval: i, period: periodForInterval(i, x.period) })), [update]);
  const toggleOverlay = useCallback((id: OverlayId) => update((p) => ({ overlays: p.overlays.includes(id) ? p.overlays.filter((o) => o !== id) : [...p.overlays, id] })), [update]);

  // From the pulse page; a pattern from the feed opens the daily chart with that pattern marked.
  const openFromPulse = useCallback(
    (s: string, pattern?: PatternId) => {
      selectSymbol(s);
      if (pattern) {
        update((p) => ({
          overlays: p.overlays.includes(pattern) ? p.overlays : [...p.overlays, pattern],
          ...(p.interval === '1d' ? {} : { period: '3mo' as PeriodId, interval: '1d' as IntervalId }),
          layout: 'single',
        }));
      }
    },
    [selectSymbol, update],
  );

  const onSearchSelect = (s: string) => {
    if (search === 'compare') siteActions.setCompare(prefs, [...prefs.compare, s]);
    else if (search === 'watchlist') {
      if (!wl.active.symbols.includes(s)) wl.toggle(s);
    } else selectSymbol(s);
  };

  // Drawing shortcuts: Esc cancels/deselects, Delete removes, Cmd/Ctrl+Z undoes, Shift+Cmd/Ctrl+Z or Ctrl+Y redoes.
  useEffect(() => {
    if (prefs.view !== 'chart' || prefs.layout !== 'single') return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable) return;
      if (document.querySelector('.palette-backdrop')) return;
      const mod = e.metaKey || e.ctrlKey;
      const shortcut = e.altKey && !mod && !replayOn ? TOOL_KEYS[e.code] : undefined;
      if (shortcut) {
        e.preventDefault();
        setTool((cur) => (cur === shortcut ? null : shortcut));
        setSelectedId(null);
      } else if (e.key === 'Escape') {
        if (tool) setTool(null);
        else setSelectedId(null);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        draw.remove(selectedId);
        setSelectedId(null);
      } else if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) draw.redo();
        else draw.undo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        draw.redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prefs.view, prefs.layout, tool, selectedId, draw, replayOn]);

  // F toggles the maximized chart; Esc leaves it once nothing else (a drawing tool, a selection) wants Esc.
  useEffect(() => {
    if (prefs.view !== 'chart') return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable) return;
      if (document.querySelector('.palette-backdrop, .welcome-backdrop')) return;
      if (e.key === 'Escape' && focus && !tool && !selectedId) setFocus(false);
      else if (e.key.toLowerCase() === 'f' && !e.metaKey && !e.ctrlKey && !e.altKey) setFocus((f) => !f);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prefs.view, focus, tool, selectedId]);

  // Cmd/Ctrl+K or "/" opens search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || e.target.isContentEditable);
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        setSearch('chart');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const m = prefs.market === 'IN' ? 'India' : 'US';
    document.title =
      prefs.view === 'markets'
        ? `${m} markets · StockMarketView`
        : prefs.view === 'portfolio'
          ? `${m} portfolio · StockMarketView`
          : quote?.price != null
            ? `${symbol.replace(/\.(NS|BO)$/, '')} ${quote.price.toFixed(2)} · StockMarketView`
            : 'StockMarketView';
  }, [symbol, quote?.price, prefs.view, prefs.market]);

  const watched = wl.active.symbols.includes(symbol);
  const appearance = useAppearance();
  const actions: PaletteAction[] = useMemo(
    () => [
      { id: 'view-markets', label: 'Go to Markets', keywords: 'pulse movers gainers losers news headlines home overview', run: () => siteActions.openMarkets() },
      { id: 'view-chart', label: 'Go to Chart', keywords: 'candles', run: () => update({ view: 'chart' }) },
      { id: 'view-portfolio', label: 'Go to Portfolio', keywords: 'paper trading holdings positions p&l account', run: () => update({ view: 'portfolio' }) },
      { id: 'replay', label: replayOn ? 'Exit replay' : `Replay ${symbol.replace(/\.(NS|BO)$/, '')} candle by candle`, keywords: 'replay practice backtest history past step', run: () => { update({ view: 'chart', layout: 'single' }); setReplayOn((v) => !v); } },
      { id: 'help', label: 'What can this site do?', keywords: 'help about welcome guide tour features', run: () => setWelcome(true) },
      { id: 'tour', label: 'Show me around (quick tour)', keywords: 'tour guide help walkthrough where', run: () => startTourRef.current() },
      { id: 'focus', label: focus ? 'Exit full-screen chart' : 'Maximize chart', keywords: 'full screen fullscreen focus expand zoom', run: () => { update({ view: 'chart' }); setFocus((f) => !f); } },
      { id: 'trade', label: prefs.tradeOpen && prefs.sideTab === 'trade' ? 'Close trade panel' : `Paper trade ${symbol}`, keywords: 'buy sell order ticket paper', run: () => update((p) => ({ view: 'chart', tradeOpen: !(p.tradeOpen && p.sideTab === 'trade'), sideTab: 'trade' })) },
      { id: 'chat', label: 'Ask AI (chat with your charts)', keywords: 'chat gemini ai assistant bot voice question help', run: () => update({ tradeOpen: true, sideTab: 'chat' }) },
      { id: 'market-in', label: 'Switch to India', keywords: 'nifty nse bse indian market', run: () => chooseMarket('IN') },
      { id: 'market-us', label: 'Switch to US', keywords: 's&p nasdaq nyse american market', run: () => chooseMarket('US') },
      appearance.theme === 'dark'
        ? { id: 'theme', label: 'Switch to light theme', keywords: 'appearance mode white', run: () => setAppearance({ theme: 'light' }) }
        : { id: 'theme', label: 'Switch to dark theme', keywords: 'appearance mode black night', run: () => setAppearance({ theme: 'dark' }) },
      appearance.palette === 'classic'
        ? { id: 'palette', label: 'Use blue / orange colours (colour-blind friendly)', keywords: 'color blind accessibility palette', run: () => setAppearance({ palette: 'cb' }) }
        : { id: 'palette', label: 'Use green / red colours', keywords: 'color palette classic', run: () => setAppearance({ palette: 'classic' }) },
      prefs.layout === 'single'
        ? { id: 'layout', label: 'Multi-timeframe view (four charts)', keywords: 'layout mtf split', run: () => update({ view: 'chart', layout: 'multi' }) }
        : { id: 'layout', label: 'Single chart view', keywords: 'layout one', run: () => update({ view: 'chart', layout: 'single' }) },
      { id: 'sidebar', label: prefs.sidebar ? 'Hide watchlist' : 'Show watchlist', keywords: 'sidebar panel', run: () => update((p) => ({ sidebar: !p.sidebar })) },
      { id: 'compare', label: 'Compare with another stock…', keywords: 'overlay versus vs', run: () => setTimeout(() => setSearch('compare'), 0) },
      { id: 'watch', label: watched ? `Remove ${symbol} from watchlist` : `Add ${symbol} to watchlist`, keywords: 'star save follow', run: () => wl.toggle(symbol) },
      { id: 'clear', label: 'Remove all indicators', keywords: 'clear overlays reset', run: () => update({ overlays: [] }) },
      ...OVERLAYS.map((o) => ({
        id: `ov-${o.id}`,
        label: `${prefs.overlays.includes(o.id) ? 'Hide' : 'Show'} ${o.label}`,
        keywords: `${o.group} indicator pattern toggle add remove`,
        run: () => siteActions.setOverlay(prefs, o.id, !prefs.overlays.includes(o.id)),
      })),
    ],
    [appearance, prefs, focus, replayOn, symbol, watched, wl, update, siteActions, chooseMarket],
  );

  /* ------------------------------ image + share ------------------------------ */
  const imageBlob = useCallback(async () => {
    if (!capture) throw new Error('Chart not ready');
    const name = quote?.name ?? symbol;
    const ticker = symbol.replace(/\.(NS|BO)$/, '').replace(/^\^/, '');
    const periodLabel = PERIODS.find((x) => x.id === period)?.label ?? period;
    const intervalLabel = INTERVALS.find((x) => x.id === interval)?.label ?? interval;
    const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    const price = quote?.price != null ? ` · last ${quote.price.toFixed(2)} ${quote.currency}` : '';
    return chartPng(capture(), { title: `${name} (${ticker})`, detail: `${quote?.exchange ?? ''} · ${periodLabel}, ${intervalLabel} candles · ${date}${price}` });
  }, [capture, quote, symbol, period, interval]);

  const fileName = () => `${symbol.replace(/[^A-Za-z0-9.-]/g, '')}-${period}-${interval}-${new Date().toISOString().slice(0, 10)}.png`;
  const onDownload = async () => {
    try {
      downloadBlob(await imageBlob(), fileName());
      setToast('Image downloaded');
    } catch {
      setToast("Couldn't create the image");
    }
  };
  const onCopyImage = async () => {
    try {
      setToast((await copyImage(await imageBlob())) ? 'Image copied to clipboard' : "This browser doesn't allow copying images; use Download instead");
    } catch {
      setToast("Couldn't create the image");
    }
  };
  const onShare = async () => {
    const withDrawings = prefs.view === 'chart' && draw.drawings.length > 0;
    const url = `${window.location.origin}${window.location.pathname}?${linkFor(prefs)}${withDrawings ? `&d=${encodeDrawings(draw.drawings)}` : ''}`;
    try {
      await navigator.clipboard.writeText(url);
      setToast(withDrawings ? `Link copied with your ${draw.drawings.length} drawing${draw.drawings.length === 1 ? '' : 's'}. It opens them on any device.` : 'Link copied.');
    } catch {
      window.prompt('Copy this link:', url);
    }
  };

  const saveNote = (text: string) => {
    if (!textReq) return;
    if (textReq.id) draw.commit(draw.drawings.map((d) => (d.id === textReq.id ? { ...d, text } : d)));
    else {
      const id = newId();
      draw.commit([...draw.drawings, { id, tool: 'text', a: textReq.point, text }]);
      setSelectedId(id);
    }
    setTextReq(null);
    setTool(null);
  };

  const drawingProps = useMemo(
    () => ({
      drawings: draw.drawings,
      tool,
      selectedId,
      onCommit: draw.commit,
      onSelect: setSelectedId,
      onToolDone: () => setTool(null),
      onTextRequest: setTextReq,
    }),
    [draw.drawings, draw.commit, tool, selectedId],
  );

  // The side panel: Trade needs a stock on screen; Chat works from any page.
  const tradeVisible = prefs.tradeOpen && (prefs.view === 'chart' || prefs.sideTab === 'chat');
  const sideTab = prefs.view === 'chart' ? prefs.sideTab : 'chat';
  const openSide = (tab: 'trade' | 'chat') => update((p) => ({ tradeOpen: !(p.tradeOpen && p.sideTab === tab), sideTab: tab }));
  const focusMode = focus && prefs.view === 'chart';
  const replaying = replayOn && prefs.view === 'chart' && layout === 'single';
  const replay = useReplay(symbol, interval, marketOf(symbol), replaying);
  // Wide screens: the stock's numbers live in a Details column on the right, keeping the space
  // above the chart to the name and price. Trade and Ask AI share that column as tabs.
  const wide = useMediaQuery(WIDE_QUERY);
  const detailsOn = wide && prefs.view === 'chart' && prefs.details && !focusMode && !replay;
  const sheetOn = !wide && detailsSheet && prefs.view === 'chart' && !replay;
  const detailsShown = (detailsOn || sheetOn) && !tradeVisible;
  // Details is always offered beside Trade and Ask AI on the chart page, even after its column was closed.
  const detailsTab = prefs.view === 'chart' && !replay && !focusMode;
  const closeSide = () => {
    setDetailsSheet(false);
    update({ tradeOpen: false });
  };
  const sideVisible = tradeVisible || detailsShown;
  // Wide chart page with the Details column: the watchlist moves into that column (as on
  // TradingView), so the chart gets the left sidebar's 300px.
  const showLeftWatchlist = prefs.sidebar && !focusMode && !detailsOn;
  const sideActive: 'details' | 'trade' | 'chat' = tradeVisible ? sideTab : 'details';
  const replayTrades = useMemo<TradeMark[]>(() => (replay ? replay.account.trades.map((t) => ({ t: t.t, side: t.side, qty: t.qty })) : []), [replay?.account.trades]);
  const replayLines = useMemo<TradeLine[]>(() => (replay && replay.account.qty ? [{ price: replay.account.avg, title: `Avg cost (${replay.account.qty})`, kind: 'avg' }] : []), [replay?.account.qty, replay?.account.avg]);
  // Replay: → next candle, ← back, space play/pause, Esc leaves replay.
  const replayKeys = useRef(replay);
  replayKeys.current = replay;
  useEffect(() => {
    if (!replaying) return;
    const onKey = (e: KeyboardEvent) => {
      const r = replayKeys.current;
      const t = e.target as HTMLElement;
      if (!r || r.status !== 'ready' || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable) return;
      if (document.querySelector('.palette-backdrop, .welcome-backdrop')) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        r.step(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        r.step(-1);
      } else if (e.key === ' ' && !(t instanceof HTMLButtonElement)) {
        e.preventDefault();
        r.togglePlay();
      } else if (e.key === 'Escape' && !focus) setReplayOn(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [replaying, focus]);

  const glanceParts = useMemo(() => (chart.status === 'ready' ? summarize(chart.candles, interval, quote?.high52) : []), [chart.status, chart.candles, interval, quote?.high52]);
  useStickyPanels();
  // Room below the chart: the resize grip, then the page gap.
  useFillHeight(chartPanel, CHART_MIN, (focusMode ? 8 : 6) + 12, [prefs.view, layout, chart.status === 'error', focusMode, prefs.compare.length > 0, detailsOn], prefs.chartHeight);

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

  const panel = (onClose?: () => void, onPicked?: () => void) => (
    <WatchlistPanel
      wl={wl}
      quotes={quotes}
      patterns={badges}
      current={symbol}
      onSelect={(s) => {
        selectSymbol(s);
        onPicked?.();
      }}
      onAdd={() => setSearch('watchlist')}
      onClose={onClose}
    />
  );

  // Drawing tools: a slim rail down the chart's left edge (a row above it on phones, via CSS).
  const showDrawTools = layout === 'single' && chart.status !== 'error' && !replay;
  const drawTools = (variant: 'row' | 'rail') => (
              <DrawingTools
                variant={variant}
                tool={tool}
                onTool={(t) => {
                  setTool(t);
                  setSelectedId(null);
                }}
                hasSelection={!!selectedId}
                drawingCount={draw.drawings.length}
                canUndo={draw.canUndo}
                canRedo={draw.canRedo}
                onUndo={draw.undo}
                onRedo={draw.redo}
                onDelete={() => {
                  if (selectedId) draw.remove(selectedId);
                  setSelectedId(null);
                }}
                onClear={() => {
                  draw.clear();
                  setSelectedId(null);
                }}
              />
  );

  // Name, price and status drawn on the chart (top left), as on TradingView: no row of their own.
  const quoteDigits = quote ? digitsFor(quote.priceHint, quote.price) : 2;
  const chartHeading = quote ? (
    <>
      <span className="ch-name">{quote.name}</span>
      <span className="ch-meta">
        {symbol.replace(/\.(NS|BO)$/, '').replace(/^\^/, '')} · {quote.exchange || (marketOf(symbol) === 'IN' ? 'India' : 'US')} · {INTERVAL_NAMES[interval]}
      </span>
      <b className="ch-price num">{formatPrice(quote.price, quote.currency, quoteDigits)}</b>
      <span className={`ch-change num ${quote.change == null ? '' : quote.change >= 0 ? 'up' : 'down'}`}>
        {formatChange(quote.change, quote.currency, quoteDigits)} ({formatPct(quote.changePct)})
      </span>
      <Freshness symbol={symbol} lastUpdated={chart.lastUpdated} refreshError={chart.error && chart.status === 'ready' ? chart.error : null} quote={quote} />
    </>
  ) : null;

  // "Show me around": each step points at a control; ones not on screen at this width are skipped.
  const tourSteps: TourStep[] = [
    { target: '[data-tour="draw"]', title: 'Draw on the chart', text: 'Trend lines, price levels, boxes, Fibonacci and notes. They stay in this browser, and Share sends them with the link.' },
    { target: '[data-tour="draw-row"]', title: 'Draw on the chart', text: 'Trend lines, price levels, boxes, Fibonacci and notes. They stay in this browser, and Share sends them with the link.' },
    { target: '[data-tour="tools"]', title: 'Chart tools', text: 'Add indicators, compare with other stocks or the NIFTY 50, replay past candles to practise, or see four timeframes at once.' },
    { target: '[data-tour="footbar"]', title: 'Period and candle size', text: 'Pick how far back to look (1 day to Max) and how long each candle is.' },
    { target: '[data-tour="side"]', title: 'Details, Trade and Ask AI', text: 'Key numbers in plain English, how patterns did on this stock, similar stocks and a SIP calculator. Practise trading or ask the AI from the tabs.' },
    { target: '[data-tour="market"]', title: 'India or US', text: 'Switch the whole site between Indian and US stocks.' },
  ];
  const startTour = () => {
    setWelcome(false);
    save('smv.welcomed', true);
    update({ view: 'chart', layout: 'single' });
    setFocus(false);
    setReplayOn(false);
    // After the chart page has rendered, so every target is in place.
    setTimeout(() => setTouring(true), 350);
  };
  startTourRef.current = startTour;

  const below = layout === 'single' && !focusMode && (
    <>
      <SimilarStocks
        peers={peers}
        basis={peerBasis}
        quotes={quotes}
        comparing={prefs.compare}
        canCompare={prefs.compare.length < MAX_COMPARE}
        onOpen={selectSymbol}
        onCompare={(s) => update((p) => ({ compare: p.compare.includes(s) ? p.compare.filter((c) => c !== s) : [...p.compare, s].slice(0, MAX_COMPARE) }))}
      />
      <Suspense fallback={null}>
        <PatternTrackRecord symbol={symbol} active={overlays} onShow={toggleOverlay} />
        <WhatIf key={symbol} symbol={symbol} currency={quote?.currency ?? (marketOf(symbol) === 'IN' ? 'INR' : 'USD')} />
      </Suspense>
    </>
  );

  return (
    <div className={`app ${focusMode ? 'focus-mode' : ''}`}>
      <a className="skip-link" href="#content">
        Skip to {prefs.view === 'chart' ? 'chart' : 'content'}
      </a>
      <header className="topbar">
        <a className="brand" href="/" onClick={(e) => e.preventDefault()} aria-label="StockMarketView">
          <svg viewBox="0 0 32 32" aria-hidden>
            <rect x="5" y="12" width="4" height="12" rx="1" />
            <rect x="14" y="6" width="4" height="18" rx="1" />
            <rect x="23" y="15" width="4" height="9" rx="1" />
            <path d="M7 10v2M7 24v3M16 3v3M16 24v2M25 12v3M25 24v3" />
          </svg>
          <span>StockMarketView</span>
        </a>

        <nav className={`view-tabs ${attention ? 'attention' : ''}`} aria-label="Views">
          <button className={prefs.view === 'markets' ? 'active' : ''} aria-current={prefs.view === 'markets' ? 'page' : undefined} onClick={() => update({ view: 'markets' })} title="Today's market overview">
            <svg viewBox="0 0 20 20" aria-hidden>
              <path d="M3 3h6v8H3zM11 3h6v5h-6zM11 10h6v7h-6zM3 13h6v4H3z" />
            </svg>
            Markets
          </button>
          <button className={prefs.view === 'chart' ? 'active' : ''} aria-current={prefs.view === 'chart' ? 'page' : undefined} onClick={() => update({ view: 'chart' })} title="Live chart of the selected stock">
            <svg viewBox="0 0 20 20" aria-hidden>
              <path d="M3 15l4-5 3 3 7-8M3 18h14" />
            </svg>
            Chart<span className="view-sym"> · {symbol.replace(/\.(NS|BO)$/, '').replace(/^\^/, '')}</span>
          </button>
          <button className={prefs.view === 'portfolio' ? 'active' : ''} aria-current={prefs.view === 'portfolio' ? 'page' : undefined} onClick={() => update({ view: 'portfolio' })} title="Your paper trading account">
            <svg viewBox="0 0 20 20" aria-hidden>
              <path d="M3 7h14v10H3zM7 7V4h6v3M3 11h14" />
            </svg>
            Portfolio
          </button>
        </nav>

        <button className="search-trigger" data-tour="search" onClick={() => setSearch('chart')} aria-label="Search India &amp; US stocks" title="Search ('/')">
          <svg viewBox="0 0 24 24" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <span>Search India &amp; US stocks</span>
          <kbd>{isMac ? '⌘' : 'Ctrl'} K</kbd>
        </button>

        <div className="topbar-status">
          <button
            className={`ask-ai-btn ${tradeVisible && sideTab === 'chat' ? 'pressed' : ''} ${attention ? 'attention' : ''}`}
            onClick={() => (prefs.view !== 'chart' && prefs.tradeOpen && prefs.sideTab === 'chat' ? update({ tradeOpen: false }) : openSide('chat'))}
            aria-pressed={tradeVisible && sideTab === 'chat'}
            title="Ask AI: draw charts and explain them from plain English or voice (uses your own Gemini key)"
          >
            <svg viewBox="0 0 20 20" aria-hidden>
              <path d="M10 2.5l1.6 4.4 4.4 1.6-4.4 1.6L10 14.5l-1.6-4.4L4 8.5l4.4-1.6zM15.5 13l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
            </svg>
            <span className="btn-label">Ask AI</span>
          </button>
          <button className="icon-btn help-btn" onClick={() => setWelcome(true)} aria-label="What can this site do?" title="What can this site do?">
            ?
          </button>
          <DeveloperCard />
          <AppearanceMenu />
          <div className="market-switch-group" role="group" aria-label="Market: switch the whole site" data-tour="market">
            <span className="market-switch-label" aria-hidden>
              Market
            </span>
            <MarketStatusPill market="IN" selected={prefs.market === 'IN'} onSelect={() => chooseMarket('IN')} />
            <MarketStatusPill market="US" selected={prefs.market === 'US'} onSelect={() => chooseMarket('US')} />
          </div>
          <button
            className="icon-btn sidebar-toggle"
            onClick={() => {
              // The one button for the side panel. On the chart page it opens Details, with the
              // watchlist at the top (a column on wide screens, a panel over the page otherwise);
              // on Markets and Portfolio it shows or hides the watchlist.
              if (prefs.view === 'chart' && !focusMode && !replay) {
                if (detailsShown) {
                  if (wide) update({ details: false });
                  else closeSide();
                } else if (wide) update({ details: true, tradeOpen: false });
                else {
                  setDetailsSheet(true);
                  update({ tradeOpen: false });
                }
              } else if (isNarrow()) setSheetOpen((o) => !o);
              else update((p) => ({ sidebar: !p.sidebar }));
            }}
            aria-pressed={detailsShown}
            aria-label="Watchlist and details"
            title="Watchlist and details"
          >
            <svg viewBox="0 0 16 16" aria-hidden>
              <path d="M2.5 4h7M2.5 8h7M2.5 12h5M12.5 3.2l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2L9.6 5.3l2-.3z" />
            </svg>
          </button>
        </div>
      </header>

      {!focusMode && <IndexStrip quotes={quotes} active={symbol} onSelect={selectSymbol} />}

      <div className={`body ${showLeftWatchlist ? 'with-sidebar' : ''} ${sideVisible ? 'with-trade' : ''}`} style={{ '--side-w': `${prefs.sideWidth ?? SIDE_DEFAULT}px` } as CSSProperties}>
        {showLeftWatchlist && <div className="sidebar-desktop">{panel()}</div>}

        {prefs.view === 'markets' ? (
          <main className="workspace" id="content" tabIndex={-1}>
            <MarketPulse market={prefs.market} onOpen={openFromPulse} />
          </main>
        ) : prefs.view === 'portfolio' ? (
          <main className="workspace" id="content" tabIndex={-1}>
            <Suspense fallback={<div className="skeleton" style={{ height: 320 }} />}>
            <Portfolio
              market={prefs.market}
              paper={paper}
              quotes={quotes}
              onOpen={selectSymbol}
              onToast={setToast}
              onSearch={() => setSearch('chart')}
              onAnalyse={(m) => {
                update({ tradeOpen: true, sideTab: 'chat' });
                if (chat.hasKey && !chat.busy) chat.send(`Analyse my ${m === 'IN' ? 'India (₹)' : 'US ($)'} paper portfolio: what's doing well and what isn't?`);
              }}
            />
            </Suspense>
          </main>
        ) : (
        <main className="workspace chart-view" id="content" tabIndex={-1}>
          {replay && (
            <Suspense fallback={null}>
            <ReplayBar
              r={replay}
              name={quote?.name ?? symbol}
              intervalLabel={({ '1d': 'Daily', '1wk': 'Weekly', '1mo': 'Monthly' } as Record<string, string>)[interval] ?? `${INTERVALS.find((i) => i.id === interval)!.label} candles`}
              intraday={intraday}
              currency={quote?.currency ?? (marketOf(symbol) === 'IN' ? 'INR' : 'USD')}
              onExit={() => setReplayOn(false)}
            />
            </Suspense>
          )}
          {/* The toolbar above the chart (TradingView-style). The stock's name, price and status are
              drawn on the chart itself, top left, so they cost no row here. Wide: one bar. Narrower:
              bar 1 = stock, period, interval, Trade; bar 2 = tools, Image, Share, Details. */}
          <div className={`actions-row ${replay ? 'replaying' : ''}`}>
            {!replay && (
              <button className="symbol-box" onClick={() => setSearch('chart')} title="Search for another stock ('/')">
                <svg viewBox="0 0 24 24" aria-hidden>
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <b>{symbol.replace(/\.(NS|BO)$/, '').replace(/^\^/, '')}</b>
                {quote && <span className="sb-name">{quote.name}</span>}
              </button>
            )}
            {layout === 'single' && (
              <span className="range-group" data-tour="footbar">
                {!replay && <PeriodChips period={period} onPeriod={setPeriod} />}
                <IntervalSelect period={period} interval={interval} onInterval={setInterval} />
              </span>
            )}
            <span className="tb-spacer a" />
            {!replay && (
              <button
                className={`tool-btn trade-btn ${prefs.tradeOpen && prefs.sideTab === 'trade' ? 'pressed' : ''} ${attention ? 'attention' : ''}`}
                onClick={() => openSide('trade')}
                aria-pressed={prefs.tradeOpen && prefs.sideTab === 'trade'}
                title={prefs.tradeOpen && prefs.sideTab === 'trade' ? 'Hide the trade panel' : 'Practise buying and selling this stock with virtual money'}
              >
                <svg viewBox="0 0 20 20" aria-hidden>
                  <path d="M4 14l4-4 3 3 5-6M13 7h3v3" />
                </svg>
                <span className="label-long">Paper trade</span>
                <span className="label-short">Trade</span>
              </button>
            )}
            <button
              className={`tool-btn focus-btn ${focusMode ? 'pressed' : ''}`}
              onClick={() => setFocus((f) => !f)}
              aria-pressed={focusMode}
              aria-label={focusMode ? 'Exit full-screen chart' : 'Maximize chart'}
              title={focusMode ? 'Exit full-screen chart (Esc or F)' : 'Maximize chart (F)'}
            >
              <svg viewBox="0 0 20 20" aria-hidden>
                {focusMode ? <path d="M8 3v5H3M12 3v5h5M8 17v-5H3M12 17v-5h5" /> : <path d="M3 8V3h5M17 8V3h-5M3 12v5h5M17 12v5h-5" />}
              </svg>
            </button>
            <span className="row-break" aria-hidden />
            <div className="tools" data-tour="tools">
              <OverlayMenu active={overlays} intraday={intraday} barCount={chart.candles.length} onToggle={toggleOverlay} onClear={() => update({ overlays: [] })} />
              {layout === 'single' && !replay && (
                <button className="tool-btn compare-btn" aria-label="Compare with other stocks" onClick={() => setSearch('compare')} disabled={prefs.compare.length >= MAX_COMPARE} title={prefs.compare.length >= MAX_COMPARE ? `Up to ${MAX_COMPARE} comparisons` : 'Overlay other stocks or indices (e.g. NIFTY 50) on this chart'}>
                  <svg viewBox="0 0 20 20" aria-hidden>
                    <path d="M3 14l4-5 3 3 6-7M3 17h14" />
                    <path d="M12 5h4v4" />
                  </svg>
                  <span className="btn-label">Compare</span>
                </button>
              )}
              {layout === 'single' && (
                <button
                  className={`tool-btn replay-btn ${replay ? 'pressed' : ''}`}
                  onClick={() => {
                    if (!replayOn) update((p) => (p.sideTab === 'trade' ? { tradeOpen: false } : {}));
                    setReplayOn((v) => !v);
                  }}
                  aria-pressed={!!replay}
                  aria-label={replay ? 'Exit replay' : 'Replay past candles'}
                  title="Replay: step through past candles one at a time and practise trading without seeing the future"
                >
                  <svg viewBox="0 0 20 20" aria-hidden>
                    <path d="M10 5.5L4 10l6 4.5zM16.5 5.5L10.5 10l6 4.5z" />
                  </svg>
                  <span className="btn-label">{replay ? 'Exit replay' : 'Replay'}</span>
                </button>
              )}
              <div className="segmented layout-toggle" role="radiogroup" aria-label="Layout">
                <button role="radio" aria-checked={layout === 'single'} className={layout === 'single' ? 'active' : ''} onClick={() => update({ layout: 'single' })} title="One chart">
                  <svg viewBox="0 0 20 20" aria-hidden>
                    <rect x="3" y="4" width="14" height="12" rx="1.5" />
                  </svg>
                  <span className="btn-label">1 chart</span>
                </button>
                <button role="radio" aria-checked={layout === 'multi'} className={layout === 'multi' ? 'active' : ''} onClick={() => update({ layout: 'multi' })} title="Four timeframes: 15-minute, hourly, daily and weekly charts together. Each chart has its own period and interval; move the crosshair on one to line up all four.">
                  <svg viewBox="0 0 20 20" aria-hidden>
                    <rect x="3" y="3.5" width="6.25" height="5.75" rx="1" />
                    <rect x="10.75" y="3.5" width="6.25" height="5.75" rx="1" />
                    <rect x="3" y="10.75" width="6.25" height="5.75" rx="1" />
                    <rect x="10.75" y="10.75" width="6.25" height="5.75" rx="1" />
                  </svg>
                  <span className="btn-label">4 charts</span>
                </button>
              </div>
              {layout === 'multi' && (
                <InfoTip text="Each chart has its own period and interval. Move the crosshair on one to line up all four.">
                  <span className="mtf-help" tabIndex={0} aria-label="How the four charts work">
                    ?
                  </span>
                </InfoTip>
              )}
            </div>
            {showDrawTools && drawTools('row')}
            <span className="tb-spacer b" />
            {layout === 'single' && !replay && chart.status !== 'error' && <ChartShare onDownload={onDownload} onCopyImage={onCopyImage} onShare={onShare} />}
          </div>


          {layout === 'single' && prefs.compare.length > 0 && (
            <div className="chip-rows">
              {layout === 'single' && prefs.compare.length > 0 && (
                <div className="active-overlays">
                  <span className="row-label">Comparing</span>
                  <div className="segmented text compare-scale" role="radiogroup" aria-label="Compare scale">
                    <InfoTip text="Each line as % change from the first candle in view: who gained or lost more.">
                      <button role="radio" aria-checked={prefs.compareScale === 'change'} className={prefs.compareScale === 'change' ? 'active' : ''} onClick={() => update({ compareScale: 'change' })}>
                        % change
                      </button>
                    </InfoTip>
                    <InfoTip text="Each line divided by its own highest close in this period, so every line tops out at 100%. Good for comparing the shape of the moves, e.g. Reliance against the NIFTY 50.">
                      <button role="radio" aria-checked={prefs.compareScale === 'max'} className={prefs.compareScale === 'max' ? 'active' : ''} onClick={() => update({ compareScale: 'max' })}>
                        % of high
                      </button>
                    </InfoTip>
                  </div>
                  {prefs.compare.map((s) => {
                    const line = compareLines.find((l) => l.symbol === s);
                    const bad = compareFailed.includes(s);
                    return (
                      <InfoTip key={s} text={bad ? "Couldn't load this symbol." : prefs.compareScale === 'max' ? 'Shown as % of its own high in this period, so every line peaks at 100%.' : 'Shown as % change from the first visible candle, so stocks at very different prices line up.'}>
                        <span className={`overlay-chip ${bad ? 'muted' : ''}`} tabIndex={0}>
                          <span className="swatch" style={{ background: line?.color ?? 'var(--text-3)' }} />
                          {line?.label ?? s.replace(/\.(NS|BO)$/, '').replace(/^\^/, '')}
                          <button className="chip-x" onClick={() => update((p) => ({ compare: p.compare.filter((c) => c !== s) }))} aria-label={`Stop comparing ${s}`}>
                            ×
                          </button>
                        </span>
                      </InfoTip>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {layout === 'multi' ? (
            <Suspense fallback={<div className="chart-skeleton skeleton" style={{ height: 420, position: 'relative' }} />}>
              <MultiTimeframe symbol={symbol} frames={prefs.frames} overlays={overlays} quote={quotes[symbol] ?? null} onFramesChange={(frames) => update({ frames })} />
            </Suspense>
          ) : (
            <section className={`chart-panel ${showDrawTools ? 'has-rail' : ''}`} aria-label="Price chart" ref={chartPanel}>
              {showDrawTools && drawTools('rail')}
              <div className="chart-stage">
              <Suspense fallback={<div className="chart-skeleton skeleton" aria-label="Loading chart" />}>
              {replay ? (
                replay.status === 'ready' ? (
                  <PriceChart
                    key="replay"
                    candles={replay.visible}
                    version={`replay:${symbol}:${interval}:${replay.session}`}
                    timezone={timezone}
                    currency={quote?.currency ?? 'USD'}
                    digits={digitsFor(quote?.priceHint, quote?.price ?? null)}
                    intraday={intraday}
                    overlays={overlays}
                    compare={NO_COMPARE}
                    lastBarLive={false}
                    onScreenshotReady={onScreenshotReady}
                    trades={replayTrades}
                    tradeLines={replayLines}
                    initialBars={intraday ? 120 : 160}
                  />
                ) : replay.status === 'error' ? (
                  <div className="chart-message">
                    <h2>Replay history didn't load</h2>
                    <p>{replay.error}</p>
                  </div>
                ) : (
                  <div className="chart-skeleton skeleton" aria-label="Loading replay" />
                )
              ) : chart.status === 'error' ? (
                <div className="chart-message">
                  {chart.notFound ? (
                    <>
                      <h2>We couldn't find “{symbol}”</h2>
                      <p>It may be delisted or spelled differently. Search by company name instead.</p>
                      <button className="btn primary" onClick={() => setSearch('chart')}>
                        Search stocks
                      </button>
                    </>
                  ) : (
                    <>
                      <h2>Chart data didn't load</h2>
                      <p>{chart.error}</p>
                      <button className="btn primary" onClick={chart.retry}>
                        Try again
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <>
                  {chart.status === 'loading' && <div className="chart-skeleton skeleton" aria-label="Loading chart" />}
                  {chart.status === 'ready' && chart.candles.length === 0 && (
                    <div className="chart-message">
                      <h2>No trades in this period yet</h2>
                      <p>Pick a longer period to see recent candles.</p>
                    </div>
                  )}
                  <PriceChart
                    key="live"
                    heading={chartHeading}
                    candles={chart.candles}
                    version={chart.version}
                    timezone={timezone}
                    currency={quote?.currency ?? 'USD'}
                    digits={digitsFor(quote?.priceHint, quote?.price ?? null)}
                    intraday={intraday}
                    overlays={overlays}
                    events={chart.events}
                    levels={levels}
                    compare={compareLines}
                    compareScale={prefs.compareScale}
                    lastBarLive={chart.marketOpen}
                    drawing={drawingProps}
                    onScreenshotReady={onScreenshotReady}
                    trades={trades}
                    tradeLines={tradeLines}
                    onReachStart={onReachStart}
                  />
                  {textReq && <TextNoteInput key={`${textReq.x},${textReq.y}`} x={textReq.x} y={textReq.y} initial={textReq.initial} onSave={saveNote} onCancel={() => setTextReq(null)} />}
                </>
              )}
              </Suspense>
              </div>
            </section>
          )}
          {layout === 'single' && <ChartResizer target={chartPanel} height={prefs.chartHeight} onChange={(chartHeight) => update({ chartHeight })} />}

          {/* With the Details column open these live in it, so the chart gets the whole page. */}
          {!detailsOn && below}
        </main>
        )}

        {sideVisible && (
          <div className="trade-dock" onMouseDown={(e) => e.target === e.currentTarget && closeSide()}>
            {wide && <SideResizer width={prefs.sideWidth} onChange={(sideWidth) => update({ sideWidth })} />}
            <div className="side-panel" data-tour="side">
              <div className="side-tabs" role="tablist" aria-label="Side panel">
                {detailsTab && (
                  <button
                    role="tab"
                    aria-selected={sideActive === 'details'}
                    className={sideActive === 'details' ? 'active' : ''}
                    onClick={() => {
                      if (!wide) setDetailsSheet(true);
                      update(wide ? { tradeOpen: false, details: true } : { tradeOpen: false });
                    }}
                  >
                    Details
                  </button>
                )}
                {prefs.view === 'chart' && (
                  <button role="tab" aria-selected={sideActive === 'trade'} className={sideActive === 'trade' ? 'active' : ''} onClick={() => update({ tradeOpen: true, sideTab: 'trade' })}>
                    Trade
                  </button>
                )}
                <button role="tab" aria-selected={sideActive === 'chat'} className={sideActive === 'chat' ? 'active' : ''} onClick={() => update({ tradeOpen: true, sideTab: 'chat' })}>
                  Ask AI
                </button>
                <button
                  className="icon-btn side-close"
                  onClick={() => (!wide ? closeSide() : update(sideActive === 'details' ? { details: false } : { tradeOpen: false }))}
                  aria-label={sideActive === 'details' ? 'Close details column' : 'Close panel'}
                  title={sideActive === 'details' ? 'Close: the numbers go back above the chart' : detailsOn ? 'Close (back to Details)' : 'Close'}
                >
                  <svg viewBox="0 0 16 16" aria-hidden>
                    <path d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </button>
              </div>
              {sideActive === 'details' ? (
                <div className="details-split">
                {(detailsOn || sheetOn) && <div className="details-watchlist">{panel(undefined, wide ? undefined : closeSide)}</div>}
                <StockDetails
                  symbol={symbol}
                  quote={quote}
                  profile={profile}
                  glance={glanceParts}
                  watched={watched}
                  watchlistName={wl.active.name}
                  onToggleWatch={() => wl.toggle(symbol)}
                  lastUpdated={chart.lastUpdated}
                  refreshError={chart.error && chart.status === 'ready' ? chart.error : null}
                >
                  {detailsOn ? below : null}
                </StockDetails>
                </div>
              ) : sideActive === 'trade' ? (
                <TradePanel
                  symbol={symbol}
                  market={marketOf(symbol)}
                  quote={quote}
                  paper={paper}
                  onToast={setToast}
                  onOpenPortfolio={() => update({ view: 'portfolio', market: marketOf(symbol) })}
                />
              ) : (
                <Suspense fallback={null}>
                  <ChatPanel chat={chat} />
                </Suspense>
              )}
            </div>
          </div>
        )}
      </div>

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}

      {!focusMode && (
        <footer className="footer">
          <p className="credit">
            Developed by{' '}
            <a href={PORTFOLIO_URL} target="_blank" rel="noopener">
              Aishvarya Ramesh
            </a>
            <span className="credit-links">
              <a href={PORTFOLIO_URL} target="_blank" rel="noopener" aria-label="Portfolio" title="Portfolio">
                <GlobeIcon />
              </a>
              <a href={LINKEDIN_URL} target="_blank" rel="noopener" aria-label="LinkedIn" title="LinkedIn">
                <LinkedInIcon />
              </a>
              <a href={REPO_URL} target="_blank" rel="noopener" aria-label="Project code on GitHub" title="Project code on GitHub">
                <GithubIcon />
              </a>
            </span>
          </p>
          Prices refresh every 30 seconds and may be delayed by the exchange. Nothing on this site is investment advice. Data: Yahoo Finance (unofficial). Chart times are exchange time.
        </footer>
      )}

      {sheetOpen && (
        <div className="sheet-backdrop" onMouseDown={() => setSheetOpen(false)}>
          <div className="sheet" onMouseDown={(e) => e.stopPropagation()}>
            {panel(() => setSheetOpen(false))}
          </div>
        </div>
      )}

      {welcome && (
        <Suspense fallback={null}>
          <Welcome
            searchKey={`${isMac ? '⌘' : 'Ctrl'} K`}
            onClose={closeWelcome}
            onTour={startTour}
            onGo={(view) => {
              closeWelcome();
              update({ view });
            }}
          />
        </Suspense>
      )}

      {touring && <Tour steps={tourSteps} onDone={() => setTouring(false)} />}

      <SearchPalette open={search != null} actions={actions} mode={search ?? 'chart'} exclude={search === 'compare' ? [symbol, ...prefs.compare] : search === 'watchlist' ? wl.active.symbols : undefined} context={search === 'watchlist' ? wl.active.name : undefined} onClose={() => setSearch(null)} onSelect={onSearchSelect} />
    </div>
  );
}
