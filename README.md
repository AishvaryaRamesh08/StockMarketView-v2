# StockMarketView v2

Free live stock charts for India (NSE, BSE) and the US (NYSE, NASDAQ). No sign-up, no ads, no paywall.

**Live site: https://stockmarketview.aishvaryaramesh.workers.dev**

This is a rebuild of [StockMarketView v1](https://github.com/AishvaryaRamesh08/StockMarketView) (2021, Python Dash + Plotly + TA-Lib),
which I wrote by hand during my undergrad degree. v2 was built with AI-assisted development; the
[comparison below](#v1-vs-v2) shows what changed.

## About the developer

Built by **Aishvarya Ramesh**: MS MIS at Texas A&M, previously Senior Software Engineer, Data Engineering at Wells Fargo.

- Portfolio: https://aishvaryaramesh08.github.io/
- LinkedIn: https://www.linkedin.com/in/aishvarya-ramesh/
- Project code: https://github.com/AishvaryaRamesh08/StockMarketView-v2

On the site, the GitHub button in the top bar opens "Meet the developer" with the same links.

## Highlights

- **Chart first.** One toolbar above the chart, the drawing tools down its left edge, and everything else in one
  side panel (Details | Trade | Ask AI) that is the same on every page and can be resized or closed.
- **Explains itself.** A plain-English summary of every chart, and hover explanations written for beginners on
  every indicator, pattern and number.
- **Tests patterns against history.** Every candlestick pattern on a stock is checked against 10 years of its daily
  candles and compared with how the stock usually behaves.
- **Practice without risk.** Paper trading in ₹ and $, and Replay, which hides the future and lets you trade
  candle by candle.
- **AI that drives the site.** Ask AI (Gemini, your own key) opens charts, adds indicators and reviews your paper
  portfolio from typed or spoken requests. It never gives buy/sell advice and cannot place trades.
- **Free to run.** One Cloudflare Worker on the free plan with an edge cache, so each stock is fetched from the
  data source at most once every 20 seconds however many people are watching it.

## Status

| Phase | Scope | State |
|---|---|---|
| 1 | Data proxy, ticker search (India + US), live chart with period/interval chips, market status, deploy pipeline | **Done** |
| 2 | Indicators, candlestick patterns, plain-English summary, tooltips, key levels, fundamentals, compare, multi-timeframe, watchlists | **Done** |
| 3 | Market pulse landing page, scheduled data job, "patterns today" feed, similar stocks | **Done** |
| 4 | Drawing tools, PNG export, shareable URLs | **Done** |
| 5 | Paper trading | **Done** |
| 6 | Gemini chatbot (bring your own key), text then voice | **Done** |
| 7 | Visual polish, mobile and performance passes, v1-vs-v2 write-up | **Done** |
| 8 | Usability pass: chart-first toolbar, labelled drawing tools, guided tour, colour and contrast, market ticker | **Done** |

## v1 vs v2

| v1 (2021) | v2 (2026) |
|---|---|
| ![v1: NIFTY 50 daily chart in Dash and Plotly](media/v1-chart.png) | ![v2: Reliance daily chart with moving averages, engulfing markers, RSI, the drawing rail and the side panel with the watchlist](media/v2-chart.png) |

| v2 Markets page | Pattern track record | What if you had invested | Replay | Phone |
|---|---|---|---|---|
| ![Markets](media/v2-markets.png) | ![Track record](media/v2-track-record.png) | ![What if](media/v2-whatif.png) | ![Replay](media/v2-replay.png) | ![Phone](media/v2-phone.png) |

### Measured

Both versions measured on the same laptop on 17 Nov 2026: v1 running locally (its code unchanged, on current Dash),
v2's production build running locally in Cloudflare's own runtime (`wrangler dev`). Lighthouse 12, cold load;
"mobile" is Lighthouse's simulated mid-range phone on slow 4G. The Markets page's mobile score varied between 84 and 96
across runs, depending on which data arrived first. v1's original Heroku address no longer exists
(Heroku ended its free plan in 2022), so it could not be measured online. The live site's current numbers, measured
after the Phase 8 changes, are under [Performance](#performance-and-optimization).

| | v1 | v2 Markets page | v2 Chart page |
|---|---:|---:|---:|
| Lighthouse performance, mobile | 38 | 96 | 91 |
| Lighthouse performance, desktop | 59 | 99 | 99 |
| Accessibility / Best practices / SEO | 86 / 100 / 82 | 100 / 100 / 100 | 100 / 100 / 100 |
| First contentful paint, mobile | 8.6 s | 1.9 s | 2.5 s |
| Largest contentful paint, mobile | 40.0 s | 2.5 s | 2.9 s |
| Page weight (cold load) | 7.3 MB | 0.2 MB | 0.2–0.3 MB |
| Requests every minute while a market is open | 2 full re-renders of each chart (about 25 KB each for one year of daily candles); the server re-downloads the whole history from Yahoo for every visitor | about 2.5 small requests (one batched quote request every 30 s, gainers and losers every 2 minutes), shared through an edge cache | about 4 small requests (the newest candles and one batched quote request, every 30 s), shared through a 20-second edge cache |
| Hosting | Heroku (paid since 2022) | Cloudflare Workers free plan | |
| Code | 1,085 lines of Python in two files | 20,788 lines of TypeScript and CSS, plus 1,857 lines of tests (219 tests) | |

### Features

| | v1 | v2 |
|---|---|---|
| Markets | NSE and BSE | NSE, BSE, NYSE and NASDAQ |
| Live updates | Re-downloads everything every 30 s | Only the newest candles every 30 s, while the market is open |
| Indicators | 4 SMAs, EMA 9, Bollinger Bands, Parabolic SAR | 12 indicators incl. Ichimoku, VWAP, RSI and MACD in their own panels |
| Candlestick patterns | Engulfing | 9 patterns, each with its 10-year track record on the stock |
| Compare, multi-timeframe | Yes | Yes, with synced crosshairs |
| Explanations | No | Plain-English summary, hover explanations everywhere, welcome guide |
| Market overview | No | Markets page: indices, breadth, gainers and losers, market news, daily pattern scan |
| Drawing, image export, share links | No | Yes |
| Watchlists | No | Yes |
| Paper trading | No | Virtual ₹ and $ accounts, P&L by stock and day, replay practice |
| Investing calculator | No | SIP and lump-sum "what if", against the index and a fixed deposit |
| Chatbot | Separate Rasa bot with fixed answers | Ask AI (Gemini, your own key): draws charts from text or voice, explains, reviews your paper portfolio |
| Machine learning | A random-forest experiment (`ml_randForest.py`) | Not carried over: the site describes the past, it doesn't predict |
| Phones | Desktop layout only | Designed for phones too, including touch drawing |

### What AI did and what I decided

**What the AI did:** proposed the plan and the hosting setup, wrote all of the code, tests and documentation, tested
every phase in a browser at desktop and phone sizes, measured performance, and found and fixed bugs before I saw them,
for example: Yahoo sending today's NSE candle empty (which made "previous close" wrong), a cancelled request that could
blank the page, queued paper orders that didn't set cash aside, a replay mode that let you trade with hindsight, and
headline matching that mistook "Nasdaq" the index for Nasdaq the company. It also cross-checked the pattern rules
against TA-Lib ([results](scripts/talib-check/README.md)).

**What I decided:**
- That it had to be free to run and free to use, live within 30 seconds, for both India and the US, in English.
- Which features to build from the AI's suggestions: plain-English summaries and explanations, key levels and
  fundamentals, the Markets page, daily pattern scans, similar stocks, paper trading, a bring-your-own-key Gemini
  chatbot with voice, and later the pattern track record, replay mode and the SIP calculator.
- Layout and product calls after using each phase: making the chart the focus of the page, a maximize mode, a
  prominent Paper trade button, a first-visit guide that stays up to date, replacing the heatmap with gainers, losers
  and market news (fewer requests and more useful), a faster default Gemini model after slow replies, P&L views for
  the paper portfolio, and an AI portfolio review that describes but never recommends.
- What reached the live site: every phase was reviewed locally before I approved deploying it.

## Performance and optimization

### Measured on the live site

Lighthouse 12.8 against https://stockmarketview.aishvaryaramesh.workers.dev on 6 Dec 2026, two cold-load runs of
each page from a home connection in the US, with both markets closed. "Mobile" is Lighthouse's simulated mid-range
phone on slow 4G; ranges show the spread between the two runs.

| | Markets page | Chart page (Reliance, 6 months) |
|---|---:|---:|
| Performance, mobile | 77–82 | 87–89 |
| Performance, desktop | 97–98 | 99 |
| Accessibility / Best practices / SEO (desktop) | 89 / 100 / 100 | 88 / 100 / 100 |
| First contentful paint, mobile / desktop | 2.2 s / 0.5 s | 2.6 s / 0.6 s |
| Largest contentful paint, mobile / desktop | 2.3–3.1 s / 0.7–0.8 s | 3.2–3.5 s / 0.8 s |
| Total blocking time | 0 ms | 0 ms |
| Page weight (cold load, compressed) | 221 KB | 266 KB desktop, 343 KB mobile |

Scores were lower than the 17 Nov local measurement above, for causes since fixed (not yet re-measured on the
live site):
- **Markets page on phones:** the loading placeholders in the gainers, losers and news lists had no height, so the
  page jumped when the data arrived (cumulative layout shift 0.27). They now take the height of the real rows;
  a local check measures no layout shift.
- **Accessibility 88–89:** the side panel's close button sat inside its tab list, some buttons' accessible names
  didn't contain their visible text, the footer's link icons were smaller than the 24 px touch-target guideline,
  one heading level was skipped, and two small labels were slightly under the AA contrast ratio. All fixed;
  Lighthouse on the local build now scores accessibility 100 on both pages, phone and desktop.

### What keeps it fast

- **Small first load.** The JavaScript the browser needs first is about 185 KB compressed: the app (126 KB) and the
  charting library, [Lightweight Charts](https://github.com/tradingview/lightweight-charts) (58 KB), plus 18 KB of
  CSS. No web fonts are downloaded; the site uses the system's own fonts.
- **Code splitting.** The chart, multi-timeframe grid, Portfolio, Ask AI, Replay, pattern track record, what-if
  calculator and welcome guide each load only when first shown (`React.lazy`), each 1–10 KB compressed.
- **Search index on demand.** The list of about 18,000 stocks (220 KB compressed) downloads only the first time
  search is opened.
- **Edge cache.** The Worker caches every data response at the Cloudflare location nearest the visitor: 20 seconds
  for live prices, 2 minutes for gainers and losers, 5 minutes for long history and an hour for news, so a popular
  stock costs one call to the data source per 20 seconds in total, not one per visitor.
- **Only what changed.** After the first load the chart asks for just the newest candles and updates them in place,
  instead of downloading the whole history again as v1 did.
- **Batched and paused.** Prices for lists (watchlist, ticker, compared stocks) come in one request per 20 stocks;
  polling slows to every 5 minutes while a market is closed and stops while the tab is hidden. One open tab stays
  under about 6 requests a minute ([details](#how-it-works)).
- **Static files never touch the Worker.** Cloudflare serves the built site directly; the Worker runs only for
  `/api/*`, which keeps it inside the free plan's 100,000 requests a day.
- **Heavy work done ahead of time.** Scanning 1,000 stocks for patterns needs one request per stock, so it runs in
  GitHub Actions after each market close and the site reads the finished result.
- **Smooth resizing.** The chart is drawn on a canvas, and dragging the side panel's edge only updates a CSS
  variable until you let go, so React doesn't re-render the page on every pointer move.

## Features so far

- **Live charts** for NSE, BSE, NYSE and NASDAQ stocks and indices, refreshed every 30 seconds while the market is open.
- **Indicators** (unlimited): SMA 20/50/100/200, EMA 9/21, Bollinger Bands, Ichimoku, Parabolic SAR, VWAP, plus RSI and MACD in their own panels.
- **Candlestick patterns** marked on the chart: engulfing, hammer, shooting star, doji, morning/evening star, harami.
- **At a glance**: a plain-English summary of trend, RSI, MACD crossovers and recent patterns. Rule-based, no API key.
- **Hover explanations** for every indicator, pattern and stat, written for beginners.
- **Key levels**: 52-week high/low, previous day high/low, automatic support and resistance.
- **Fundamentals**: market cap, P/E, sector and industry; dividends and splits marked on the chart.
- **Compare** up to 4 stocks or indices on one chart (e.g. Reliance against the NIFTY 50), either as % change from
  the first candle or as **% of each one's high** in the period, so every line peaks at 100% and the shapes line up.
- **Multi-timeframe** (optional; the single chart is the default): four charts of the same stock in a 2×2 grid,
  15-minute, hourly, daily and weekly by default, each changeable, with synced crosshairs.
- **Chart-first layout** (like TradingView): when the chart area is at least 960 px wide, one toolbar above the chart
  (stock search box, period, candle interval, Indicators, Compare, Replay, 1 / 4 charts, Image, Share, Paper trade,
  full screen); narrower, two bars, each with one job; on phones the drawing tools become a row above the chart. The toolbar never wraps: buttons keep their size and a long company
  name shortens with "…". The stock's name, code, exchange, price, change and market status are drawn on the chart
  itself, top left, above the OHLC legend.
- **Details tab**: on the Chart page, below the watchlist come the stock's name and price, the plain-English
  summary, day range, volume, 52-week range, market cap, P/E, similar stocks, the pattern track record and the
  what-if calculator, so the chart itself keeps the rest of the window. On Markets and Portfolio, Details is just
  the watchlist. (See **One side panel** below for how the panel opens, closes and resizes.)
- **Watchlists**: multiple named lists with live prices, sparklines and pattern badges, at the top of the right-hand
  panel's Details tab (never a left sidebar). Picking a stock opens its chart.
- **Markets page**: index cards, market breadth, and the NIFTY 500 / S&P 500
  top gainers and losers, refreshed every 2 minutes while the market is open.
- **Market news**: the latest headlines beside the movers, each with a short snippet and a link to the full
  article on the publisher's site (nothing is copied or stored). India: The Economic Times and Mint; US: Yahoo
  Finance. Headlines that name an index stock show it with today's move ("NVDA −0.96%"), one click from its chart.
  Fetched from the publishers' RSS feeds at most once an hour per Cloudflare location.
- **Patterns today**: every NIFTY 500 and S&P 500 stock scanned for candlestick patterns after each close,
  ranked by unusual volume, with RSI; one click opens the chart with the pattern marked.
- **Similar stocks**: same-industry peers (in the Details column, or below the chart), with one-click compare.
- **Drawing tools**: trendline, horizontal level, rectangle, Fibonacci retracement and text notes, in a tinted,
  labelled rail down the chart's left edge (a row above the chart on phones), with shortcuts Alt/Option+T, H, R, F
  and N. Select, drag to
  move, undo/redo (Cmd/Ctrl+Z), Delete to remove. Drawings are anchored to price and time, so they stay put when
  you change period or interval, and are saved per stock in this browser.
- **Replay**: step through a stock's past candles one at a time (or play them at 1–10 candles a second) from any
  start date, with the future hidden and indicators computed only from what has happened so far. A separate
  practice account (₹1,00,000 / $10,000) trades at each candle's close, and your result is shown against buy and
  hold. You can step back to look, but trades only happen on the furthest candle reached.
- **Pattern track record**: in the Details tab (below the chart whenever the Details column isn't open), every candlestick pattern's history on that stock over 10 years of
  daily candles: how many times it formed, how often the price went the expected way 5, 10 or 20 days later, the
  average, best and worst move, and whether that beats the stock's normal behaviour (its base rate).
- **What if you had invested**: a monthly SIP or a one-time investment in the stock from 1, 3 or 5 years ago, or from the
  earliest price available (Max: up to 10 years, or since the stock listed),
  on real split-adjusted closes, against the NIFTY 50 / S&P 500 and a fixed deposit, with XIRR or CAGR and a value
  chart. Dividends, taxes and fees are not included.
- **Scroll back for older data**: drag (or zoom out) to the first candle and the chart loads the next longer
  period (1D → 5D → 1M → 3M → 6M → 1Y → 5Y → 10Y → Max), staying on the same dates. The interval only changes when the
  data source requires it (5-minute candles stop at about 60 days, hourly at about 2 years), giving 5m → 1h → daily →
  weekly. Each step is one ordinary, edge-cached chart request, at most one every 3 seconds, and only while you scroll.
  The chart never scrolls into blank space before the first candle; at Max or a stock's listing date it simply stops.
  **Reset view** (on the chart once you have scrolled or zoomed) brings back the starting view.
- **Resizable chart**: drag the grip under the chart (or focus it and use the arrow keys) to make it taller or
  shorter; the height is remembered. Double-click the grip or press Fit to window to go back to filling the screen.
- **Image export**: download or copy the chart as a PNG with a caption (stock, timeframe, date) and no watermark.
- **Shareable links**: the address bar always describes the chart on screen (stock, period, interval, indicators,
  compare and its scale, layout), and Share copies it. Drawings are saved in the browser for each stock and survive closing it; the Share button also puts them in the link, so they open on any device or browser.
- **Paper trading**: virtual INR and USD wallets (₹10,00,000 and $100,000 by default), market, limit and stop
  orders, long-only and whole shares. Market orders placed while a market is closed fill at the first price after
  the open. Fills, working orders and average cost are drawn on the chart. A Portfolio page shows account value,
  cash, holdings, realised and unrealised P&L, an equity curve and full order history, with JSON export/import and
  reset. Click either P&L card to see which stocks made or lost money. **Trades & P&L** shows, for today, the last
  7 or 30 days or all time, what was invested, what sales brought in and the realised P&L, by stock or by day
  (in the exchange's own calendar), plus win rate and best/worst sale. Order history shows each sale's P&L. Every Portfolio table sorts by any column (click a heading). Orders are only checked while the site is open in a tab; fills ignore slippage, fees, dividends and splits.
- **Ask AI** (Gemini, bring your own key): type or say “show Reliance for a year with RSI”, “compare TCS with
  Infosys” or “what is a demat account?”. It drives the site through function calling (open charts, add or remove
  indicators, compare, multi-timeframe, quotes, chart summaries, Markets page, watchlist) and answers beginner
  questions carried over from the v1 Rasa bot. It can also review the paper portfolio ("how is my portfolio doing?", or
  **Analyse with AI** on the Portfolio page): overall return, what is up and down, concentration by stock and sector,
  today's movers and realised results, described from the account's own numbers. It never gives buy/sell
  recommendations and cannot place trades.
  The key is stored only in the visitor's browser and sent only to Google (in a request header, never a URL); it
  never reaches this site's Worker. The model is a setting (default `gemini-3.5-flash-lite`, the fastest); if it is overloaded, slow or out of
  quota the chat falls back to another Gemini model and says so. Voice input uses the
  browser's built-in speech recognition and is hidden where the browser lacks it.
- **Welcome guide**: on the first visit, a compact guide to the three pages and four main features (a bottom sheet
  on phones); choosing Markets or Portfolio goes there, closing it stays on the chart. Reopened from **?**.
- **Market ticker**: the strip under the top bar scrolls through 16 markets (Indian and US indices, India VIX and VIX,
  the US 10-year yield, USD/INR, gold, crude oil and Bitcoin); it pauses on hover and stands still for reduced motion.
  Click any of them to open its chart.
- **Show me around**: a short tour from the welcome guide (or search: "tour") that spotlights the drawing tools,
  the chart tools, the period bar, the Details column and the IN / US switch, skipping any not on screen.
- **IN / US switch**: the Market switch in the top bar (with each market's open or closed status) chooses the market for the whole site: the chart goes back
  to the stock you last viewed in that market (the first time, the top of that market's watchlist), and Markets and
  Portfolio show that market. Opening a stock from the
  other market switches with it.
- **Full screen** (F, or the button at the end of the toolbar): hides the site's top bar, the market ticker and the
  side panel, leaving the chart toolbar and the chart. Esc or F brings them back.
- **Appearance**: dark and light themes, plus a colour-blind-friendly blue/orange palette for up/down. Colour carries
  meaning: one solid blue button per page (the main action), blue tints for tools, amber for Replay, violet for
  Ask AI, green and red for gains and losses; text meets WCAG AA contrast in both themes.
- **Meet the developer**: the GitHub button in the top bar opens a dialog with the developer's name and role and
  links to the portfolio, LinkedIn and this project's code; the footer has the same three links as icons.
- **One side panel, the same on every page**: Markets, Chart and Portfolio all have the right-hand panel with
  **Details | Trade | Ask AI**. Details is the watchlist; on the Chart tab it also has the selected stock's price,
  key numbers, similar stocks, pattern track record and what-if calculator. Trade is a paper trade on the selected
  stock. The watchlist button at the right of the top bar opens and closes the panel, Ask AI opens its tab, and on
  the Chart tab Paper trade opens the Trade tab. On screens 1280 px and wider it is a column beside the chart: drag
  its left edge to make it 280–640 px wide (never more than half the window; double-click to reset), and the width
  is remembered. Below 1280 px it slides over the page (a bottom sheet on phones) and closes after you pick a stock.
- **Command palette** (Cmd/Ctrl+K): search stocks, or type a command such as "light theme", "show RSI" or "go to markets".
- **Starts on the chart, remembers your setup**: every visit opens the Chart tab with your last stock, timeframe,
  indicators, layout and appearance. A first-time visitor can choose Markets or Portfolio from the welcome guide instead.

Upcoming earnings dates are not shown: Yahoo only serves them to logged-in sessions.

## How it works

```
Browser (React + Lightweight Charts)
   │  full history once, then the latest candles every 30s
   ▼
/api/*  Cloudflare Worker (worker/index.ts → server/api.ts)
   │  edge cache: 20s for live ranges, 5 min for long history
   ▼
Yahoo Finance chart + spark endpoints
```

- **One upstream call per ticker per 20 seconds**, however many people are watching it, thanks to the edge cache.
- **Incremental refresh:** the chart downloads full history once, then polls a short range (1 day for intraday, 5 days for daily)
  and updates only the last candles in place. v1 re-downloaded everything every 30 seconds.
- **Batched quotes:** the index strip and the current stock's day change come from one `/api/quotes` request.
- **Market ticker:** the strip under the top bar scrolls (pauses on hover or focus; still for reduced motion) through 16 markets: NIFTY 50, SENSEX, BANK NIFTY, NIFTY IT, NIFTY Midcap 50, India VIX, S&P 500, NASDAQ, Dow, Russell 2000, VIX, US 10-year yield, USD/INR, gold, crude oil and Bitcoin. The ten extras are one batched request every 2 minutes.
- **Polls only when useful:** every 30s while the stock's market is open, every 5 minutes when closed, and not at all while the tab is hidden.
- **Request budget:** one open tab stays under about 6 requests a minute while a market is open. Lists are always
  batched (quotes 20 per request, comparisons in one request), never one request per stock.

  | Page | Requests a minute (market open) |
  |---|---|
  | Chart | 4: newest candles every 30 s, one batched quote request every 30 s |
  | Chart with comparisons | 5: plus one batched request for all compared stocks every minute |
  | Multi-timeframe | about 4: each of the four panes refreshes every 80 seconds (daily and weekly panes every 5 minutes), and the batched quotes keep each pane's last candle current in between |
  | Markets | about 2.5: batched quotes every 30 s, gainers and losers every 2 minutes, news hourly |
  | Watchlist badges | read from the daily pattern scan, one cached request per market every 15 minutes |

  A very long watchlist (more than about 13 stocks alongside the indices and similar stocks) needs a second quote
  batch, adding 2 a minute.
- **Search index** (`public/symbols.json`, about 18,000 symbols, about 220 KB gzipped) loads only when search is first opened.
- **No accounts or database.** Preferences are kept in the visitor's browser.
- **Market-wide data**: `/api/pulse` prices all ~500 stocks of a market in 25 batched calls, cached for 2 minutes.
  Work that needs one request per stock runs in GitHub Actions instead (`.github/workflows/market-data.yml`):
  the pattern scan after each close and the constituent list weekly. Results are published as assets of the
  `data` release, which the API reads and caches.
- **Long history**: the pattern track record and the what-if calculator share one 10-year daily request per stock
  (plus one for the index), made only when those cards scroll into view and kept for the rest of the visit. Replay
  loads one longer history for the chosen interval when it starts.
- **News**: `/api/news` reads the publishers' RSS feeds and caches the headlines for an hour, so each visitor costs one
  request an hour for news. The movers snapshot is cached for 2 minutes and polled every 2 minutes.

Prices are labelled "refreshed every 30s", never "real-time": Yahoo's feed is unofficial and some listings are exchange-delayed.

## Project layout

```
server/api.ts             Data API: routes, validation, edge caching
server/yahoo.ts           Everything Yahoo-specific (URLs, response shapes, quirk fixes), shared with scripts/
worker/index.ts           Cloudflare Worker entry: /api/* to the data API, everything else to dist/
src/lib/                  Indicators, patterns, key levels, summary, market hours, period/interval rules,
                          candle merging, search, formatting (all with tests)
src/data/holidays.ts      NSE/BSE and NYSE/NASDAQ holiday calendars; update yearly
src/hooks/                Live chart, batched quotes, visibility-aware polling, watchlists, paper trading, chat
src/components/           Chart (PriceChart, DrawingTools, RangeControls), side panel (StockDetails,
                          TradePanel, ChatPanel, WatchlistPanel, SideResizer), Markets, Portfolio, market
                          ticker (IndexStrip), search palette, welcome guide and tour, DeveloperCard
src/styles.css            All styles; colours are tokens at the top, with light and colour-blind variants
scripts/build-symbols.mjs Rebuilds the search index from NSE's and NASDAQ Trader's official lists
```

## Running locally

```bash
npm install
npm run dev      # http://localhost:5173, /api is served by the same handler as production
npm test
npm run build
```

Refresh the ticker list (NSE official list + v1's BSE list + NASDAQ Trader directories) with `npm run symbols`.

Build the market data locally with `npm run data:universe` then `npm run data:patterns` (files go to `data-out/`,
which the dev server uses before falling back to the published release).

## Deploying (free)

The site runs as one **Cloudflare Worker** on the free plan: static files in `dist/` are served by
Cloudflare's asset hosting (free, unmetered) and only `/api/*` runs the Worker (100,000 requests per day).
Cloudflare rebuilds and redeploys on every push to `main`.

One-time setup in the Cloudflare dashboard:

1. **Workers & Pages → Create → Import a repository**, and pick this repository.
2. Project name `stockmarketview` (must match `name` in `wrangler.toml`), build command `npm run build`,
   deploy command `npx wrangler deploy`.
3. Deploy. The site goes live at `https://stockmarketview.<your-subdomain>.workers.dev`.

`wrangler.toml` configures the Worker (`worker/index.ts`) and asset serving; `.node-version` pins Node 22 for the build.
GitHub Actions (`.github/workflows/ci.yml`) runs the tests on every push.

To run the production Worker locally: `npm run build && npx wrangler dev`.

## Keeping data accurate

- Update `src/data/holidays.ts` each year when NSE and NYSE publish their calendars. India's 2027 dates are marked provisional.
- NSE's Diwali Muhurat session is not modelled yet.
- Yahoo sends the current day's daily candle empty for NSE/BSE stocks; the API and the scan rebuild it from 5-minute bars.

## Disclaimer

Data may be delayed and comes from an unofficial source. Nothing on this site is investment advice.
