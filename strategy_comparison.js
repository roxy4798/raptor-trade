/* Raptor Trade — Strategy Comparison page.
   Renders ten comparative paper-trading portfolios (paper_trading_*.json,
   shipped by build.py from the engine's state dirs) plus research.json
   (TP2 + regime) and klines-4h.json (per-position 4H mini charts).
   Read-only: never touches the scanner, the engine, or publication.
   Missing data is shown as — / PREPARATION ONLY / INSUFFICIENT DATA,
   never estimated, never a placeholder number. Ranking is descriptive
   only — no BEST STRATEGY label anywhere. Bilingual (EN/ID) via the
   same localStorage key (raptorLang) as the other pages. */
(function () {
  "use strict";

  /* Portfolio metadata — static definitions from the approved design /
     the ten-strategy evaluation proposal. Status is read from the live
     file (experiment_status) and from meta.json six_status: a file
     existing does NOT mean live — only experiment_status === "ACTIVE"
     counts (AUD-C2). A portfolio with no file renders its recorded
     status (PREPARATION ONLY, or ACTIVE — awaiting first data). */
  var PORTFOLIOS = [
    { key: "a0cap5", name: "A0-CAP5", dir: "LONG", rsi: null,
      rsiLabel: "Baseline — no RSI filter", file: "paper_trading_a0cap5.json" },
    { key: "c8cap5", name: "C8-CAP5", dir: "LONG", rsi: ">=70",
      rsiLabel: "RSI 4H ≥ 70", file: "paper_trading_c8cap5.json" },
    { key: "r80longcap5", name: "R80-LONG-CAP5", dir: "LONG", rsi: ">=80",
      rsiLabel: "RSI 4H ≥ 80", file: "paper_trading_r80longcap5.json" },
    { key: "a0shortcap5", name: "A0-SHORT-CAP5", dir: "SHORT", rsi: null,
      rsiLabel: "Baseline SHORT — mirror first-4H-dump",
      file: "paper_trading_a0shortcap5.json" },
    { key: "c8shortcap5", name: "C8-SHORT-CAP5", dir: "SHORT", rsi: "<=30",
      rsiLabel: "RSI 4H ≤ 30", file: "paper_trading_c8shortcap5.json" },
    { key: "r20shortcap5", name: "R20-SHORT-CAP5", dir: "SHORT", rsi: "<=20",
      rsiLabel: "RSI 4H ≤ 20", file: "paper_trading_r20shortcap5.json" },
    { key: "rev30longcap5", name: "REV30-LONG-CAP5", dir: "LONG", rsi: "<30",
      rsiLabel: "RSI 4H < 30 (Reversal)", file: "paper_trading_rev30longcap5.json" },
    { key: "rev20longcap5", name: "REV20-LONG-CAP5", dir: "LONG", rsi: "<20",
      rsiLabel: "RSI 4H < 20 (Reversal)", file: "paper_trading_rev20longcap5.json" },
    { key: "rev70shortcap5", name: "REV70-SHORT-CAP5", dir: "SHORT", rsi: ">70",
      rsiLabel: "RSI 4H > 70 (Reversal)", file: "paper_trading_rev70shortcap5.json" },
    { key: "rev80shortcap5", name: "REV80-SHORT-CAP5", dir: "SHORT", rsi: ">80",
      rsiLabel: "RSI 4H > 80 (Reversal)", file: "paper_trading_rev80shortcap5.json" }
  ];
  var TP_BUCKETS = [300, 900, 1800, 3600, 7200, 14400, 43200, 86400];
  var TP_BUCKET_LABELS = ["≤5m", "≤15m", "≤30m", "≤1h", "≤2h", "≤4h", "≤12h", "≤24h"];
  var UNIVERSE_N = 516; // fallback only — overridden by meta.json universe_n (AUD-H8)
  var META = null;     // meta.json: universe_n, six_status, checkpoints

  var DATA = {};       // key -> portfolio JSON or null (404 = not started)
  var RESEARCH = null; // research.json or null
  var KLINES = {};     // symbol -> bars or {}
  var REGIME_BY_SIGNAL = {}; // signal_id -> BTC regime
  var CHART_MODE = "lifetime";
  var CHART_HIDDEN = {}; // key -> true when toggled off
  var BOARD_SORT = { key: "netReturn", dir: -1 };

  /* ---------------------------------------------------------- language */
  var T = {
    en: {
      "rail.overview": "Overview", "rail.strategies": "Strategies",
      "rail.equity": "Equity", "rail.leaderboard": "Leaderboard",
      "rail.longshort": "LONG vs SHORT", "rail.rsi": "RSI",
      "rail.tp2": "TP 2%", "rail.positions": "Positions",
      "rail.risk": "Risk", "rail.regime": "Regime",
      "rail.checkpoints": "Checkpoints", "rail.explorer": "Explorer",
      "rail.paper": "Paper Trading", "rail.research": "Research",
      "rail.home": "Home", "rail.homeAria": "Back to Signal Observatory",
      "banner.title": "STRATEGY COMPARISON — PAPER TRADING · SIMULATION",
      "banner.sub": "Ten virtual $100 portfolios. No real orders, no real funds. Ranking is descriptive only — no BEST STRATEGY is declared before validation.",
      "loading": "Loading strategy comparison data…",
      "loadError.title": "Strategy comparison data could not be loaded.",
      "loadError.sub": "None of the ten portfolio files could be read. The signal dashboard and the paper trading page are unaffected.",
      "retry": "Retry", "refresh": "Refresh data",
      "hero.eyebrow": "STRATEGY COMPARISON · 10 PORTFOLIOS · CRYPTO USDT-M ONLY",
      "hero.title": "Ten strategies, <span>one honest scoreboard</span>",
      "hero.sub": "Five LONG portfolios (baseline A0, RSI ≥ 70 C8, RSI ≥ 80 R80, RSI < 30 REV30, RSI < 20 REV20) and five SHORT portfolios (baseline A0-SHORT, RSI ≤ 30 C8-SHORT, RSI ≤ 20 R20-SHORT, RSI > 70 REV70, RSI > 80 REV80), each $100 virtual, fixed 20x, $2 per position, max 5 open, TP ±2% price, no stop loss, live-equity gate. Portfolios that have not started show empty states, never placeholder numbers.",
      "hero.meta": "Updated {t} · {live} of 10 portfolios live · Universe {u} Crypto USDT-M symbols · {w0}",
      "data.freshness": "Data as of {t} WIB · {age} min old · Snapshot — valuations refresh every 60s while positions are open, and on every event; synced to this site about every 5 min. This page does not auto-refresh — use Refresh data or reload. A “new data” toast appears when a newer snapshot is published.",
      "valuation.stale": "STALE — at least one portfolio's valuation is not live; showing the last known values, not live prices.",
      "valuation.staleAge": "STALE — newest portfolio data is older than 15 minutes; showing the last known values, not live prices.",
      "motion.on": "MOTION ON", "motion.off": "MOTION OFF",
      "sec.overview.kicker": "A — Executive overview",
      "sec.overview.title": "Executive Overview",
      "sec.overview.sub": "Totals across the ten portfolios. Each portfolio is an independent $100 — totals are sums for orientation only, never a single combined account (no netting across portfolios).",
      "sec.strat.kicker": "B — Ten strategy dashboard",
      "sec.strat.title": "Ten Strategies",
      "sec.strat.sub": "LONG cards are green, SHORT cards are red. Portfolios that have not started show a clear not-started state — no numbers are invented for them.",
      "sec.equity.kicker": "C — Comparative equity chart",
      "sec.equity.title": "Comparative Equity",
      "sec.equity.sub": "Ten curves. Lifetime and normalized modes start from each portfolio's own first point — start times differ (A0/C8 started 2 Dec 19:54 WIB; the four Dec-3 portfolios started later; the four Reversal portfolios have not started), so never read them as identical starting conditions. The common-window mode plots the W0 window (set at the 19:00 close on 3 Dec 2026); before that close there is no common-window curve.",
      "sec.board.kicker": "D — Performance leaderboard",
      "sec.board.title": "Performance Leaderboard",
      "sec.board.sub": "Click a column header to sort. Ranking is DESCRIPTIVE only — no strategy is labelled BEST STRATEGY before the frozen validation criteria are met (E1–E6 are FROZEN v1.0.0, approved by Raka 3 Dec 2026 15:02 WIB; CP3 has not been reached). Portfolios with no data sort last and show —.",
      "sec.ls.kicker": "E — LONG vs SHORT intelligence",
      "sec.ls.title": "LONG vs SHORT Intelligence",
      "sec.ls.sub": "Descriptive reading only. LONG and SHORT answer different questions (ride vs fade) — they are never ranked as winner vs loser against each other. The SHORT side has live data since the 19:00 close on 3 Dec 2026; every SHORT cell with no data yet is INSUFFICIENT DATA. Dry-run replay limitation: only 162/462 SHORT signals (35.1%) were attemptable in the pre-activation dry run (missing 1m data) — a replay limitation, never live coverage; R20-SHORT dry run was n=1 (INSUFFICIENT DATA).",
      "sec.rsi.kicker": "F — RSI threshold intelligence",
      "sec.rsi.title": "RSI Threshold Intelligence",
      "sec.rsi.sub": "Does extreme momentum increase continuation or reversal risk? The honest answer today is: not answerable yet — live samples are still tiny (see the live counts below, computed from portfolio data) and the SHORT ladder has live data only since the 19:00 close on 3 Dec 2026 (small sample).",
      "sec.tp2.kicker": "G — Optimal 2% TP intelligence",
      "sec.tp2.title": "Optimal 2% Take Profit",
      "sec.tp2.sub": "Research-all-signals (historical MFE proxy, NOT executable) is kept strictly separate from actually-opened paper positions. The research proxy has no liquidation concept; paper liquidations are counted separately, per position.",
      "sec.pos.kicker": "H — Open positions & capital lock",
      "sec.pos.title": "Open Positions & Capital Lock",
      "sec.pos.sub": "Every open position across the ten portfolios. Distance to TP is measured from the current mark. The mini 4H chart shows the last 24 closed bars for that symbol (from the dashboard's own klines snapshot); when no bars exist for a symbol the chart says so — it is never drawn from another symbol's data.",
      "sec.risk.kicker": "I — Risk intelligence",
      "sec.risk.title": "Risk Intelligence",
      "sec.risk.sub": "CAP5 is NOT liquidation-free: max 5 concurrent positions at 20x cross margin can still liquidate a sub-wallet, as the original A0 experiment proved on 2 Dec 2026 (venue-wide liquidation). Risk is judged per sub-wallet, never on combined equity.",
      "sec.regime.kicker": "J — Market regime comparison",
      "sec.regime.title": "Market Regime Comparison",
      "sec.regime.sub": "Context only — regime is never an entry filter. Regime buckets below come from the existing Market Regime Intelligence (BTC regime per signal, research.json). Per-portfolio regime splits are joined by signal_id where possible; trades that cannot be joined are counted as Unknown, never assigned a regime by guess.",
      "sec.cp.kicker": "K — Checkpoint & validation",
      "sec.cp.title": "Checkpoint & Validation",
      "sec.cp.sub": "CP1 10 / CP2 30 / CP3 60 eligible closes. Two windows are tracked separately below: Phase 2 (Crypto USDT-M, from the verified 15:00 WIB 3 Dec 2026 boundary) and the common window W0 (set at the 19:00 close on 3 Dec 2026, once all six portfolios ran on the same universe). The E1–E6 win criteria are FROZEN v1.0.0 (approved by Raka 3 Dec 2026 15:02 WIB). No verdict can be declared from them until CP3 is reached in the common window.",
      "sec.explorer.kicker": "L — Data explorer",
      "sec.explorer.title": "Data Explorer",
      "sec.explorer.sub": "Every transaction (closed + open) across the ten portfolios. Filters apply together. CSV export downloads exactly the filtered rows shown — nothing else, no server call.",
      "ov.healthTitle": "Service health",
      "ov.healthSub": "Per-portfolio feed and valuation state. A STALE valuation is shown as stale, never as live.",
      "ov.note": "Live portfolios: {live}. Totals sum only the {n} live portfolios — portfolios that have not started contribute $0 because they have not started, not because they are at zero. Funding is UNAVAILABLE (never zero) in all net figures. Checkpoint progress (Phase 2): {cp} — see §K for the common window (W0).",
      "stat.active": "Active strategies", "stat.longCount": "LONG strategies",
      "stat.shortCount": "SHORT strategies", "stat.initCap": "Total initial capital",
      "stat.equity": "Total current equity", "stat.realized": "Total realized PnL",
      "stat.unrealized": "Total unrealized PnL", "stat.open": "Total open positions",
      "stat.tp": "Total TP", "stat.liq": "Total liquidations",
      "stat.universe": "Eligible universe", "stat.cp": "Checkpoint progress",
      "th.portfolio": "Portfolio", "th.status": "Status",
      "th.valuation": "Valuation", "th.updated": "Updated (WIB)",
      "th.gaps": "Monitoring gaps", "th.netReturn": "Net return",
      "th.equity": "Equity", "th.tpRate": "TP completion", "th.tpRateShort": "TP rate", "th.tpHitRate": "TP hit rate",
      "th.tp30": "TP30 hit rate", "th.tp30Short": "TP30", "th.ttp": "Median time-to-TP", "th.ttpAlt": "Time-to-TP (median)",
      "th.maxdd": "Max drawdown", "th.mae": "Median MAE", "th.maeShort": "MAE",
      "th.extreme": "Extreme excursion", "th.extremeMae": "Extreme MAE", "th.liq": "Liquidations", "th.liquidated": "Liquidated",
      "th.capeff": "Capital efficiency", "th.slots": "Slot use",
      "th.txns": "Transactions", "th.signalFreq": "Signal frequency", "th.trades": "Trades", "th.pair": "Pair",
      "th.reading": "Reading", "th.rung": "RSI rung",
      "th.mfe": "Median MFE", "th.mfeShort": "MFE", "th.group": "Group",
      "th.tp4h": "TP 4H", "th.tp24h": "TP 24H",
      "th.notYet": "Not-yet-TP", "th.censored": "Censored >24h",
      "th.symbol": "Symbol", "th.side": "Side", "th.entry": "Entry",
      "th.mark": "Mark", "th.tp": "TP", "th.distTp": "Distance to TP",
      "th.margin": "Margin", "th.unrl": "Unreal. PnL",
      "th.roi": "ROI", "th.holding": "Holding",
      "th.entryTime": "Entry (WIB)", "th.chart": "4H chart",
      "th.curdd": "Current drawdown", "th.ratio": "Margin ratio (worst)",
      "th.available": "Available margin", "th.headroom": "Liquidation headroom",
      "th.exposure": "Total exposure", "th.worstFloat": "Worst floating loss",
      "th.caplock": "Capital lock", "th.recovery": "Equity recovery",
      "th.time": "Time (WIB)", "th.wallet": "Wallet",
      "th.posClosed": "Positions closed", "th.loss": "Loss",
      "th.regime": "BTC regime", "th.regimeShort": "Regime", "th.winRate": "Win rate (+30m)",
      "th.meanNet30": "Mean net +30m", "th.meanR4h": "Mean +4H",
      "th.meanR8h": "Mean +8H", "th.closedWindow": "Closed in window (E5: ≥20)",
      "th.verdict": "Verdict", "th.reason": "Reason",
      "th.exit": "Exit", "th.exitReason": "Exit", "th.net": "Net PnL",
      "th.netPnl": "Net PnL",
      "tp2.researchTitle": "Research — all signals (MFE proxy)",
      "tp2.researchEmpty": "Research TP2 data is unavailable — INSUFFICIENT DATA, nothing estimated.",
      "tp2.paperTitle": "Paper positions — actually opened (CAP5 portfolios)",
      "tp2.paperSub": "Time from entry to TP exit, per closed TP position. Not-yet-TP = still open (neither a win nor excluded). Censored = open longer than 24h without TP. Liquidated = closed by liquidation.",
      "tp2.origTitle": "Reference — original A0 experiment (PAUSED, not CAP5)",
      "risk.liqTitle": "Liquidation history (all portfolios)",
      "risk.liqSub": "Counted per POSITION, deduped per signal_id — never per event. A wallet-stop event that closes several positions counts each position separately.",
      "liq.empty": "No liquidations in any comparative portfolio so far. (The original A0 experiment's 2 Dec 2026 venue liquidation is recorded on the paper trading page, not here.)",
      "regime.paperTitle": "Closed paper trades by regime at entry",
      "regime.paperSub": "Joined from research.json by signal_id. Unknown = the trade's signal_id has no regime record in research.json.",
      "regime.empty": "Regime data is unavailable — INSUFFICIENT DATA, nothing estimated.",
      "regime.paperEmpty": "No closed trades can be joined to a regime yet — INSUFFICIENT DATA.",
      "cp.criteriaTitle": "Evaluation criteria E1–E6 (FROZEN v1.0.0 — approved 3 Dec 2026 15:02 WIB)",
      "cp.criteriaSub": "A strategy beats its same-direction baseline only if ALL six hold in the common window. One failure = no win.",
      "flt.strategy": "Strategy", "flt.direction": "Direction",
      "flt.symbol": "Symbol", "flt.rsi": "RSI threshold",
      "flt.from": "From", "flt.to": "To", "flt.exit": "Exit",
      "flt.regime": "Regime", "flt.holding": "Holding",
      "flt.clear": "Clear filters", "flt.csv": "Export CSV",
      "explorer.empty": "No transactions match these filters.",
      "pos.empty": "No open positions in any portfolio right now.",
      "foot.1": "Strategy comparison data is computed on the Raptor Trade VM from production 4H signals and official Binance data. Nothing here is a trading recommendation, and no virtual result predicts real trading. Funding is UNAVAILABLE (never zero) in all net figures.",
      "foot.2": "← Back to Signal Observatory",
      "foot.3": "Paper Trading →", "foot.4": "AI Research →",
      "foot.5": "SHORT signals are paper + research only and are never published to the production Telegram channel. The E1–E6 criteria are FROZEN v1.0.0 (approved by Raka 3 Dec 2026 15:02 WIB). SHORT paper portfolios went live at the 19:00 close on 3 Dec 2026 (activation approved by Raka 3 Dec 2026 15:02 WIB).",
      "foot.snapshot": "Snapshot {id} · data as of {t} · same snapshot as the main page.",
      "status.prep": "PREPARATION ONLY", "status.active": "ACTIVE",
      "status.activeMismatch": "ACTIVE* — record: PREPARATION ONLY",
      "ov.statusMismatch": "Note: {names} show ledger activity (positions/TPs) but their recorded status is still PREPARATION ONLY — the status record is pending correction; the figures shown are live ledger values.",
      "status.paused": "PAUSED", "status.stopped": "STOPPED",
      "prep.title": "Not started — PREPARATION ONLY",
      "prep.sub": "This portfolio has not been activated. No positions, no trades, no equity curve — nothing is simulated yet. Numbers appear only after Raka approves activation.",
      "prep.awaiting": "Awaiting activation — no data file published yet.",
      "card.equity": "Current equity", "card.netReturn": "Net return",
      "card.realized": "Realized PnL", "card.floating": "Floating PnL",
      "card.open": "Open positions", "card.tp": "Total TP",
      "card.liq": "Total liquidations", "card.tpRate": "TP completion rate",
      "card.ttp": "Median time-to-TP", "card.maxdd": "Max drawdown",
      "card.caplock": "Capital lock", "card.cp": "Checkpoint progress",
      "card.rsi": "RSI filter", "card.direction": "Direction",
      "card.ofMax": "of max 5", "card.closed": "closed",
      "card.tpRateNote": "TP / (TP + liquidated), closed only",
      "card.noClosed": "No closed positions yet — rate undefined, not 0%.",
      "card.cpNote": "Phase 2 progress — see §K for the common window (W0)",
      "chart.modeLifetime": "Lifetime equity",
      "chart.modeCommon": "Common-window equity",
      "chart.modeNormalized": "Normalized return",
      "chart.modeRealized": "Realized PnL",
      "chart.modeUnrealized": "Unrealized PnL",
      "chart.modeDrawdown": "Drawdown",
      "chart.commonEmpty": "Common window not started — W0 is set once all six portfolios run on the same universe. No common-window curve exists yet; nothing is plotted.",
      "chart.commonNoPoints": "Common window is set, but no portfolio has published equity points at/after the W0 close yet.",
      "chart.unrealizedEmpty": "No historical unrealized-PnL series is published — only the current floating PnL per portfolio (see §A and §H). Nothing is plotted.",
      "chart.noData": "No portfolio has published an equity curve yet.",
      "chart.normalizedNote": "Indexed to 100 at each portfolio's own first point. Start times differ — this normalizes scale, not starting conditions.",
      "chart.realizedNote": "Cumulative realized net PnL from closed positions only (fees included, funding unavailable). Starts at $0 at each portfolio's first close.",
      "chart.ddNote": "Running drawdown from each portfolio's own peak, in %. A flat 0% line means the portfolio never fell below its own peak.",
      "chart.points": "{n} points",
      "board.note": "Definitions: TP completion = TP / (TP + liquidated) over closed positions; TP30 = TP exits within 30 min of entry / all closed positions; capital efficiency = realized net PnL / margin deployed (opened × $2); slot use = open now / 5. A 100% TP rate on so few closed positions is a small-sample artifact of the no-stop-loss design (losers float open instead of closing) — never read it as proof of edge.",
      "ls.readingInsuff": "INSUFFICIENT DATA — SHORT side not started.",
      "ls.readingLive": "Descriptive only — {n} closed per side is too small for any conclusion.",
      "ls.aggregate": "Aggregate {dir} (mean of live portfolios, n={n})",
      "rsi.answer": "Verdict: UNANSWERED. No live portfolio data is available on this page right now, so no TP / liquidation counts can be stated — nothing is estimated. (Static fallback, shown only when no portfolio file loads; the live text is computed from the portfolio data on this page; see rsiAnswerText.) With this few closed positions the ≥70 vs baseline difference is noise, not evidence. Extreme momentum (RSI ≥ 80 / ≤ 20) cannot be judged to raise continuation or reversal risk until CP1 (10 eligible closes) at the earliest.",
      "tp2.researchNote": "Historical MFE proxy from research.json (tp2_research, {label}). TP = price reaching +2% after the signal close; NOT an executable bid. The proxy has no liquidation concept (0 liquidations by construction).",
      "tp2.origNote": "Original A0 experiment (PAUSED 2 Dec 2026 after the venue liquidation), as of {t}: {n} closed TP, median holding {h}, median net {m} per TP. Buckets below are its time-to-TP distribution — shown for reference only, NOT part of the ten CAP5 portfolios.",
      "tp2.origEmpty": "Original-experiment TP2 reference is unavailable in research.json — INSUFFICIENT DATA.",
      "pos.count": "{n} open position(s) across {p} live portfolios · {m} margin in use",
      "pos.longest": "Longest slot-locking positions: {s}",
      "pos.longestNone": "No open positions, so no slot is locked.",
      "pos.chartEmpty": "No 4H bars for this symbol in the dashboard snapshot.",
      "pos.distTp": "{v} to TP",
      "cp.notePhase2": "Phase 2 (Crypto USDT-M, boundary {b}): {e} eligible closes \u2014 CP1 {cp1} \u00b7 CP2 {cp2} \u00b7 CP3 {cp3}. Baselines: {bl}.",
      "cp.noteW0set": "Common window W0: SET at close {c} \u2014 {e} eligible closes in the window.",
      "cp.noteW0unset": "Common window W0: NOT SET \u2014 no baseline snapshot exists yet.",
      "cp.reasonAwaiting": "Portfolio ACTIVE but no data file published yet.",
      "status.awaiting": "ACTIVE \u2014 awaiting data",
      "cp.note": "Checkpoint data unavailable — the Phase 2 boundary and common-window status could not be read from this snapshot.",
      "cp.verdictPrep": "PREPARATION ONLY",
      "cp.verdictInsuff": "INSUFFICIENT DATA",
      "cp.reasonPrep": "Portfolio not activated — no window positions, no closes.",
      "cp.reasonInsuff": "Common window not started (W0 unset); 0 eligible closes counted.",
      "cp.reasonW0set": "Common window running — {e} eligible close(s) counted; CP3 needs 60. No verdict until CP3.",
      "cp.crit1": "E1 Profitability — winner's common-window return ≥ baseline + 5.00pp AND winner's equity above its baseline.",
      "cp.crit2": "E2 Drawdown — winner's max drawdown (common window) ≤ baseline's.",
      "cp.crit3": "E3 TP completion — winner's TP / (TP + liquidated) ≥ baseline's, over closed window positions.",
      "cp.crit4": "E4 Liquidations — ZERO liquidated positions opened in the window for the winner; any liquidation disqualifies that portfolio.",
      "cp.crit5": "E5 Sample — ≥ 20 closed positions opened in the window in EACH of the six portfolios.",
      "cp.crit6": "E6 Equity above start — winner's lifetime equity > $100 AND above its window baseline.",
      "explorer.count": "{n} transaction(s) shown of {t} total",
      "explorer.csvName": "strategy_comparison_transactions.csv",
      "regime.unknown": "Unknown",
      "dir.long": "LONG", "dir.short": "SHORT",
      "yes": "Yes", "no": "No"
    },
    id: {
      "rail.overview": "Ringkasan", "rail.strategies": "Strategi",
      "rail.equity": "Equity", "rail.leaderboard": "Peringkat",
      "rail.longshort": "LONG vs SHORT", "rail.rsi": "RSI",
      "rail.tp2": "TP 2%", "rail.positions": "Posisi",
      "rail.risk": "Risiko", "rail.regime": "Rezim",
      "rail.checkpoints": "Checkpoint", "rail.explorer": "Explorer",
      "rail.paper": "Paper Trading", "rail.research": "Riset",
      "rail.home": "Beranda", "rail.homeAria": "Kembali ke Signal Observatory",
      "banner.title": "PERBANDINGAN STRATEGI — PAPER TRADING · SIMULASI",
      "banner.sub": "Sepuluh portfolio virtual $100. Tanpa order nyata, tanpa dana nyata. Peringkat hanya deskriptif — tidak ada BEST STRATEGY sebelum validasi.",
      "loading": "Memuat data perbandingan strategi…",
      "loadError.title": "Data perbandingan strategi tidak bisa dimuat.",
      "loadError.sub": "Tidak satu pun dari sepuluh file portfolio bisa dibaca. Dashboard sinyal dan halaman paper trading tidak terpengaruh.",
      "retry": "Coba lagi", "refresh": "Muat ulang data",
      "hero.eyebrow": "PERBANDINGAN STRATEGI · 10 PORTFOLIO · CRYPTO USDT-M SAJA",
      "hero.title": "Sepuluh strategi, <span>satu papan skor yang jujur</span>",
      "hero.sub": "Lima portfolio LONG (baseline A0, RSI ≥ 70 C8, RSI ≥ 80 R80, RSI < 30 REV30, RSI < 20 REV20) dan lima portfolio SHORT (baseline A0-SHORT, RSI ≤ 30 C8-SHORT, RSI ≤ 20 R20-SHORT, RSI > 70 REV70, RSI > 80 REV80), masing-masing $100 virtual, fixed 20x, $2 per posisi, maks 5 posisi terbuka, TP ±2% harga, tanpa stop loss, live-equity gate. Portfolio yang belum mulai menampilkan status kosong, bukan angka placeholder.",
      "hero.meta": "Diperbarui {t} · {live} dari 10 portfolio aktif · Universe {u} simbol Crypto USDT-M · {w0}",
      "data.freshness": "Data per {t} WIB · {age} menit lalu · Snapshot — valuasi diperbarui tiap 60 detik selama ada posisi terbuka, dan setiap ada event; disinkronkan ke situs ini sekitar tiap 5 menit. Halaman ini tidak auto-refresh — pakai Refresh data atau muat ulang. Toast “new data” muncul saat snapshot baru terbit.",
      "valuation.stale": "STALE — valuasi setidaknya satu portfolio tidak live; menampilkan nilai terakhir yang diketahui, bukan harga live.",
      "valuation.staleAge": "STALE — data portfolio terbaru sudah lebih dari 15 menit; menampilkan nilai terakhir yang diketahui, bukan harga live.",
      "motion.on": "MOTION ON", "motion.off": "MOTION OFF",
      "sec.overview.kicker": "A — Ringkasan eksekutif",
      "sec.overview.title": "Ringkasan Eksekutif",
      "sec.overview.sub": "Total dari kesepuluh portfolio. Tiap portfolio adalah $100 yang independen — total di sini hanya penjumlahan untuk orientasi, bukan satu akun gabungan (tidak ada netting antar portfolio).",
      "sec.strat.kicker": "B — Dashboard sepuluh strategi",
      "sec.strat.title": "Sepuluh Strategi",
      "sec.strat.sub": "Kartu LONG hijau, kartu SHORT merah. Portfolio yang belum mulai menampilkan status belum dimulai yang jelas — tidak ada angka yang dikarang untuk mereka.",
      "sec.equity.kicker": "C — Grafik equity komparatif",
      "sec.equity.title": "Equity Komparatif",
      "sec.equity.sub": "Sepuluh kurva. Mode lifetime dan normalized mulai dari titik pertama tiap portfolio — waktu mulai berbeda (A0/C8 mulai 2 Des 19:54 WIB; empat portfolio 3 Des mulai belakangan; empat portfolio Reversal belum mulai), jadi jangan dibaca sebagai kondisi awal yang sama. Mode common-window memplot window W0 (ditetapkan pada close 19:00 3 Des 2026); sebelum close itu belum ada kurva common-window.",
      "sec.board.kicker": "D — Peringkat performa",
      "sec.board.title": "Peringkat Performa",
      "sec.board.sub": "Klik header kolom untuk mengurutkan. Peringkat hanya DESKRIPTIF — tidak ada strategi yang dilabeli BEST STRATEGY sebelum kriteria validasi yang dibekukan terpenuhi (E1–E6 sudah FROZEN v1.0.0, disetujui Raka 3 Des 2026 15:02 WIB; CP3 belum tercapai). Portfolio tanpa data terurut terakhir dan menampilkan —.",
      "sec.ls.kicker": "E — Intelijen LONG vs SHORT",
      "sec.ls.title": "Intelijen LONG vs SHORT",
      "sec.ls.sub": "Bacaan deskriptif saja. LONG dan SHORT menjawab pertanyaan berbeda (ride vs fade) — tidak pernah diperingkat sebagai pemenang vs pecundang. Sisi SHORT sudah punya data live sejak close 19:00 3 Des 2026; setiap sel SHORT yang belum ada datanya adalah INSUFFICIENT DATA. Batasan replay dry-run: hanya 162/462 sinyal SHORT (35,1%) yang bisa dicoba di dry-run pra-aktivasi (data 1m hilang) — itu keterbatasan replay, bukan cakupan live; dry-run R20-SHORT n=1 (INSUFFICIENT DATA).",
      "sec.rsi.kicker": "F — Intelijen ambang RSI",
      "sec.rsi.title": "Intelijen Ambang RSI",
      "sec.rsi.sub": "Apakah momentum ekstrem meningkatkan continuation atau risiko reversal? Jawaban jujur hari ini: belum bisa dijawab — sampel live masih sangat kecil (lihat hitungan live di bawah, dihitung dari data portfolio) dan tangga SHORT baru punya data live sejak close 19:00 3 Des 2026 (sampel kecil).",
      "sec.tp2.kicker": "G — Intelijen Optimal 2% TP",
      "sec.tp2.title": "Take Profit Optimal 2%",
      "sec.tp2.sub": "Riset semua sinyal (proxy MFE historis, BUKAN executable) dipisah tegas dari posisi paper yang benar-benar dibuka. Proxy riset tidak punya konsep likuidasi; likuidasi paper dihitung terpisah, per posisi.",
      "sec.pos.kicker": "H — Posisi terbuka & capital lock",
      "sec.pos.title": "Posisi Terbuka & Capital Lock",
      "sec.pos.sub": "Semua posisi terbuka di kesepuluh portfolio. Jarak ke TP diukur dari mark saat ini. Grafik mini 4H menampilkan 24 bar tertutup terakhir untuk simbol itu (dari snapshot klines dashboard sendiri); bila tidak ada bar untuk simbol itu, grafik menyatakan demikian — tidak pernah digambar dari data simbol lain.",
      "sec.risk.kicker": "I — Intelijen risiko",
      "sec.risk.title": "Intelijen Risiko",
      "sec.risk.sub": "CAP5 TIDAK bebas likuidasi: maks 5 posisi bersamaan di 20x cross margin tetap bisa melikuidasi sub-wallet, seperti yang dibuktikan eksperimen A0 original pada 2 Des 2026 (likuidasi venue). Risiko dinilai per sub-wallet, bukan dari equity gabungan.",
      "sec.regime.kicker": "J — Perbandingan rezim pasar",
      "sec.regime.title": "Perbandingan Rezim Pasar",
      "sec.regime.sub": "Konteks saja — rezim tidak pernah jadi filter entry. Bucket rezim di bawah berasal dari Market Regime Intelligence yang sudah ada (rezim BTC per sinyal, research.json). Split rezim per portfolio digabung via signal_id bila memungkinkan; trade yang tidak bisa digabung dihitung sebagai Unknown, tidak pernah ditebak rezimnya.",
      "sec.cp.kicker": "K — Checkpoint & validasi",
      "sec.cp.title": "Checkpoint & Validasi",
      "sec.cp.sub": "CP1 10 / CP2 30 / CP3 60 eligible closes. Dua window dilacak terpisah di bawah: Fase 2 (Crypto USDT-M, dari batas 15:00 WIB 3 Des 2026 yang terverifikasi) dan common window W0 (ditetapkan pada close 19:00 3 Des 2026, begitu keenam portfolio berjalan di universe yang sama). Kriteria menang E1–E6 sudah FROZEN v1.0.0 (disetujui Raka 3 Des 2026 15:02 WIB). Tidak ada verdict yang bisa dinyatakan dari kriteria itu sampai CP3 tercapai di common window.",
      "sec.explorer.kicker": "L — Data explorer",
      "sec.explorer.title": "Data Explorer",
      "sec.explorer.sub": "Semua transaksi (tertutup + terbuka) di kesepuluh portfolio. Filter berlaku bersamaan. Ekspor CSV mengunduh tepat baris terfilter yang ditampilkan — tidak ada yang lain, tanpa server call.",
      "ov.healthTitle": "Kesehatan service",
      "ov.healthSub": "Status feed dan valuasi per portfolio. Valuasi STALE ditampilkan sebagai stale, tidak pernah sebagai live.",
      "ov.note": "Portfolio live: {live}. Total hanya menjumlah {n} portfolio live — portfolio yang belum mulai berkontribusi $0 karena belum mulai, bukan karena nilainya nol. Funding UNAVAILABLE (bukan nol) di semua angka net. Progres checkpoint (Fase 2): {cp} — lihat §K untuk common window (W0).",
      "stat.active": "Strategi aktif", "stat.longCount": "Strategi LONG",
      "stat.shortCount": "Strategi SHORT", "stat.initCap": "Total modal awal",
      "stat.equity": "Total equity saat ini", "stat.realized": "Total PnL terealisasi",
      "stat.unrealized": "Total PnL belum terealisasi", "stat.open": "Total posisi terbuka",
      "stat.tp": "Total TP", "stat.liq": "Total likuidasi",
      "stat.universe": "Universe eligible", "stat.cp": "Progres checkpoint",
      "th.portfolio": "Portfolio", "th.status": "Status",
      "th.valuation": "Valuasi", "th.updated": "Diperbarui (WIB)",
      "th.gaps": "Gap monitoring", "th.netReturn": "Net return",
      "th.equity": "Equity", "th.tpRate": "TP completion", "th.tpRateShort": "TP rate", "th.tpHitRate": "TP hit rate",
      "th.tp30": "TP30 hit rate", "th.tp30Short": "TP30", "th.ttp": "Median time-to-TP", "th.ttpAlt": "Time-to-TP (median)",
      "th.maxdd": "Max drawdown", "th.mae": "Median MAE", "th.maeShort": "MAE",
      "th.extreme": "Ekskursi ekstrem", "th.extremeMae": "MAE ekstrem", "th.liq": "Likuidasi", "th.liquidated": "Terlikuidasi",
      "th.capeff": "Efisiensi modal", "th.slots": "Pemakaian slot",
      "th.txns": "Transaksi", "th.signalFreq": "Frekuensi sinyal", "th.trades": "Transaksi", "th.pair": "Pasangan",
      "th.reading": "Bacaan", "th.rung": "Anak tangga RSI",
      "th.mfe": "Median MFE", "th.mfeShort": "MFE", "th.group": "Grup",
      "th.tp4h": "TP 4H", "th.tp24h": "TP 24H",
      "th.notYet": "Belum TP", "th.censored": "Censored >24j",
      "th.symbol": "Simbol", "th.side": "Sisi", "th.entry": "Entry",
      "th.mark": "Mark", "th.tp": "TP", "th.distTp": "Jarak ke TP",
      "th.margin": "Margin", "th.unrl": "PnL belum real.",
      "th.roi": "ROI", "th.holding": "Durasi",
      "th.entryTime": "Entry (WIB)", "th.chart": "Grafik 4H",
      "th.curdd": "Drawdown saat ini", "th.ratio": "Margin ratio (terburuk)",
      "th.available": "Margin tersedia", "th.headroom": "Headroom likuidasi",
      "th.exposure": "Eksposur total", "th.worstFloat": "Floating loss terburuk",
      "th.caplock": "Capital lock", "th.recovery": "Pemulihan equity",
      "th.time": "Waktu (WIB)", "th.wallet": "Wallet",
      "th.posClosed": "Posisi tertutup", "th.loss": "Rugi",
      "th.regime": "Rezim BTC", "th.regimeShort": "Rezim", "th.winRate": "Win rate (+30m)",
      "th.meanNet30": "Mean net +30m", "th.meanR4h": "Mean +4H",
      "th.meanR8h": "Mean +8H", "th.closedWindow": "Tertutup di window (E5: ≥20)",
      "th.verdict": "Verdict", "th.reason": "Alasan",
      "th.exit": "Exit", "th.exitReason": "Exit", "th.net": "PnL bersih",
      "th.netPnl": "PnL bersih",
      "tp2.researchTitle": "Riset — semua sinyal (proxy MFE)",
      "tp2.researchEmpty": "Data riset TP2 tidak tersedia — INSUFFICIENT DATA, tidak ada yang diestimasi.",
      "tp2.paperTitle": "Posisi paper — benar-benar dibuka (portfolio CAP5)",
      "tp2.paperSub": "Waktu dari entry sampai exit TP, per posisi TP tertutup. Belum-TP = masih terbuka (bukan kemenangan dan tidak dikecualikan). Censored = terbuka lebih dari 24 jam tanpa TP. Liquidated = tertutup karena likuidasi.",
      "tp2.origTitle": "Referensi — eksperimen A0 original (PAUSED, bukan CAP5)",
      "risk.liqTitle": "Riwayat likuidasi (semua portfolio)",
      "risk.liqSub": "Dihitung per POSISI, dedup per signal_id — tidak pernah per event. Event wallet-stop yang menutup beberapa posisi menghitung tiap posisi secara terpisah.",
      "liq.empty": "Belum ada likuidasi di portfolio komparatif mana pun. (Likuidasi venue eksperimen A0 original 2 Des 2026 tercatat di halaman paper trading, bukan di sini.)",
      "regime.paperTitle": "Trade paper tertutup per rezim saat entry",
      "regime.paperSub": "Digabung dari research.json via signal_id. Unknown = signal_id trade tidak punya catatan rezim di research.json.",
      "regime.empty": "Data rezim tidak tersedia — INSUFFICIENT DATA, tidak ada yang diestimasi.",
      "regime.paperEmpty": "Belum ada trade tertutup yang bisa digabung ke rezim — INSUFFICIENT DATA.",
      "cp.criteriaTitle": "Kriteria evaluasi E1–E6 (FROZEN v1.0.0 — disetujui 3 Des 2026 15:02 WIB)",
      "cp.criteriaSub": "Sebuah strategi mengalahkan baseline searahnya hanya bila KEENAM kriteria terpenuhi di common window. Satu gagal = tidak menang.",
      "flt.strategy": "Strategi", "flt.direction": "Arah",
      "flt.symbol": "Simbol", "flt.rsi": "Ambangan RSI",
      "flt.from": "Dari", "flt.to": "Sampai", "flt.exit": "Exit",
      "flt.regime": "Rezim", "flt.holding": "Durasi",
      "flt.clear": "Bersihkan filter", "flt.csv": "Ekspor CSV",
      "explorer.empty": "Tidak ada transaksi yang cocok dengan filter ini.",
      "pos.empty": "Tidak ada posisi terbuka di portfolio mana pun saat ini.",
      "foot.1": "Data perbandingan strategi dihitung di VM Raptor Trade dari sinyal 4H produksi dan data resmi Binance. Tidak ada di sini yang merupakan rekomendasi trading, dan tidak ada hasil virtual yang memprediksi trading nyata. Funding UNAVAILABLE (bukan nol) di semua angka net.",
      "foot.2": "← Kembali ke Signal Observatory",
      "foot.3": "Paper Trading →", "foot.4": "Riset AI →",
      "foot.5": "Sinyal SHORT hanya paper + riset dan tidak pernah dipublikasi ke channel Telegram produksi. Kriteria E1–E6 sudah FROZEN v1.0.0 (disetujui Raka 3 Des 2026 15:02 WIB). Portfolio paper SHORT mulai live pada close 19:00 3 Des 2026 (aktivasi disetujui Raka 3 Des 2026 15:02 WIB).",
      "foot.snapshot": "Snapshot {id} · data per {t} · snapshot yang sama dengan halaman utama.",
      "status.prep": "PREPARATION ONLY", "status.active": "AKTIF",
      "status.activeMismatch": "AKTIF* — catatan: PREPARATION ONLY",
      "ov.statusMismatch": "Catatan: {names} menunjukkan aktivitas ledger (posisi/TP) tapi status tercatatnya masih PREPARATION ONLY — catatan status menunggu koreksi; angka yang ditampilkan adalah nilai ledger live.",
      "status.paused": "PAUSED", "status.stopped": "STOPPED",
      "prep.title": "Belum dimulai — PREPARATION ONLY",
      "prep.sub": "Portfolio ini belum diaktivasi. Tanpa posisi, tanpa trade, tanpa kurva equity — belum ada yang disimulasikan. Angka muncul hanya setelah Raka menyetujui aktivasi.",
      "prep.awaiting": "Menunggu aktivasi — file data belum diterbitkan.",
      "card.equity": "Equity saat ini", "card.netReturn": "Net return",
      "card.realized": "PnL terealisasi", "card.floating": "PnL floating",
      "card.open": "Posisi terbuka", "card.tp": "Total TP",
      "card.liq": "Total likuidasi", "card.tpRate": "TP completion rate",
      "card.ttp": "Median time-to-TP", "card.maxdd": "Max drawdown",
      "card.caplock": "Capital lock", "card.cp": "Progres checkpoint",
      "card.rsi": "Filter RSI", "card.direction": "Arah",
      "card.ofMax": "dari maks 5", "card.closed": "tertutup",
      "card.tpRateNote": "TP / (TP + likuidasi), hanya posisi tertutup",
      "card.noClosed": "Belum ada posisi tertutup — rate undefined, bukan 0%.",
      "card.cpNote": "Progres Fase 2 — lihat §K untuk common window (W0)",
      "chart.modeLifetime": "Equity lifetime",
      "chart.modeCommon": "Equity common-window",
      "chart.modeNormalized": "Return ternormalisasi",
      "chart.modeRealized": "PnL terealisasi",
      "chart.modeUnrealized": "PnL belum terealisasi",
      "chart.modeDrawdown": "Drawdown",
      "chart.commonEmpty": "Common window belum dimulai — W0 ditetapkan begitu keenam portfolio berjalan di universe yang sama. Belum ada kurva common-window; tidak ada yang diplot.",
      "chart.commonNoPoints": "Common window sudah ditetapkan, tapi belum ada portfolio yang menerbitkan titik ekuitas pada/setelah close W0.",
      "chart.unrealizedEmpty": "Tidak ada seri historis PnL belum terealisasi yang diterbitkan — hanya floating PnL saat ini per portfolio (lihat §A dan §H). Tidak ada yang diplot.",
      "chart.noData": "Belum ada portfolio yang menerbitkan kurva equity.",
      "chart.normalizedNote": "Diindeks ke 100 pada titik pertama tiap portfolio. Waktu mulai berbeda — ini menormalisasi skala, bukan kondisi awal.",
      "chart.realizedNote": "PnL bersih terealisasi kumulatif dari posisi tertutup saja (fee termasuk, funding unavailable). Mulai dari $0 pada close pertama tiap portfolio.",
      "chart.ddNote": "Drawdown berjalan dari peak tiap portfolio sendiri, dalam %. Garis datar 0% berarti portfolio tidak pernah jatuh di bawah peak-nya sendiri.",
      "chart.points": "{n} titik",
      "board.note": "Definisi: TP completion = TP / (TP + likuidasi) atas posisi tertutup; TP30 = exit TP dalam 30 menit setelah entry / semua posisi tertutup; efisiensi modal = PnL bersih terealisasi / margin yang dipakai (dibuka × $2); pemakaian slot = terbuka sekarang / 5. TP rate 100% dari posisi tertutup yang sesedikit ini adalah artefak sampel kecil dari desain tanpa stop loss (posisi rugi mengambang terbuka, bukan tertutup) — jangan dibaca sebagai bukti edge.",
      "ls.readingInsuff": "INSUFFICIENT DATA — sisi SHORT belum dimulai.",
      "ls.readingLive": "Deskriptif saja — {n} posisi tertutup per sisi terlalu kecil untuk kesimpulan apa pun.",
      "ls.aggregate": "Agregat {dir} (rata-rata portfolio live, n={n})",
      "rsi.answer": "Verdict: BELUM TERJAWAB. Tidak ada data portfolio live di halaman ini saat ini, jadi tidak ada hitungan TP / likuidasi yang bisa dinyatakan — tidak ada yang diestimasi. (Teks statis cadangan, hanya tampil saat tidak ada file portfolio yang termuat; teks live dihitung dari data portfolio di halaman ini; lihat rsiAnswerText.) Dengan posisi tertutup sesedikit ini, perbedaan ≥70 vs baseline adalah noise, bukan bukti. Momentum ekstrem (RSI ≥ 80 / ≤ 20) tidak bisa dinilai menaikkan continuation atau reversal sampai CP1 (10 eligible closes) paling cepat.",
      "tp2.researchNote": "Proxy MFE historis dari research.json (tp2_research, {label}). TP = harga mencapai +2% setelah close sinyal; BUKAN bid yang bisa dieksekusi. Proxy tidak punya konsep likuidasi (0 likuidasi by construction).",
      "tp2.origNote": "Eksperimen A0 original (PAUSED 2 Des 2026 setelah likuidasi venue), per {t}: {n} TP tertutup, median holding {h}, median net {m} per TP. Bucket di bawah adalah distribusi time-to-TP-nya — hanya untuk referensi, BUKAN bagian dari enam portfolio CAP5.",
      "tp2.origEmpty": "Referensi TP2 eksperimen original tidak tersedia di research.json — INSUFFICIENT DATA.",
      "pos.count": "{n} posisi terbuka di {p} portfolio live · margin terpakai {m}",
      "pos.longest": "Posisi pengunci slot terlama: {s}",
      "pos.longestNone": "Tidak ada posisi terbuka, jadi tidak ada slot yang terkunci.",
      "pos.chartEmpty": "Tidak ada bar 4H untuk simbol ini di snapshot dashboard.",
      "pos.distTp": "{v} ke TP",
      "cp.notePhase2": "Fase 2 (Crypto USDT-M, batas {b}): {e} eligible closes \u2014 CP1 {cp1} \u00b7 CP2 {cp2} \u00b7 CP3 {cp3}. Baseline: {bl}.",
      "cp.noteW0set": "Common window W0: DITETAPKAN pada close {c} \u2014 {e} eligible closes di window.",
      "cp.noteW0unset": "Common window W0: BELUM DITETAPKAN \u2014 belum ada snapshot baseline.",
      "cp.reasonAwaiting": "Portfolio AKTIF tapi file data belum diterbitkan.",
      "status.awaiting": "AKTIF \u2014 menunggu data",
      "cp.note": "Data checkpoint tidak tersedia — batas Fase 2 dan status common window tidak bisa dibaca dari snapshot ini.",
      "cp.verdictPrep": "PREPARATION ONLY",
      "cp.verdictInsuff": "INSUFFICIENT DATA",
      "cp.reasonPrep": "Portfolio belum diaktivasi — tidak ada posisi window, tidak ada close.",
      "cp.reasonInsuff": "Common window belum dimulai (W0 belum ditetapkan); 0 eligible closes terhitung.",
      "cp.reasonW0set": "Common window berjalan — {e} eligible close terhitung; CP3 butuh 60. Belum ada verdict sampai CP3.",
      "cp.crit1": "E1 Profitabilitas — return common-window pemenang ≥ baseline + 5,00pp DAN equity pemenang di atas baseline-nya.",
      "cp.crit2": "E2 Drawdown — max drawdown pemenang (common window) ≤ baseline.",
      "cp.crit3": "E3 TP completion — TP / (TP + likuidasi) pemenang ≥ baseline, atas posisi window yang tertutup.",
      "cp.crit4": "E4 Likuidasi — NOL posisi likuidasi yang dibuka di window bagi pemenang; likuidasi apa pun mendiskualifikasi portfolio itu.",
      "cp.crit5": "E5 Sampel — ≥ 20 posisi tertutup yang dibuka di window di MASING-MASING keenam portfolio.",
      "cp.crit6": "E6 Equity di atas modal awal — equity lifetime pemenang > $100 DAN di atas baseline window-nya.",
      "explorer.count": "{n} transaksi ditampilkan dari {t} total",
      "explorer.csvName": "strategy_comparison_transactions.csv",
      "regime.unknown": "Unknown",
      "dir.long": "LONG", "dir.short": "SHORT",
      "yes": "Ya", "no": "Tidak"
    }
  };

  /* ---------------------------------------------------------- helpers */
  function lang() {
    try {
      var l = localStorage.getItem("raptorLang");
      if (l === "id" || l === "en") return l;
    } catch (e) {}
    return "en";
  }
  function t(key, vars) {
    var dict = T[lang()] || T.en;
    var s = dict[key];
    if (s == null) s = T.en[key];
    if (s == null) return key;
    return String(s).replace(/\{(\w+)\}/g, function (_, k) {
      return vars && vars[k] != null ? vars[k] : "";
    });
  }
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function num(v, d) {
    if (v == null || v === "" || isNaN(Number(v))) return "—";
    return Number(v).toLocaleString(lang() === "id" ? "id-ID" : "en-US",
      { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d });
  }
  function money(v) { return v == null || isNaN(Number(v)) ? "—" : "$" + num(v, 2); }
  function moneySigned(v) {
    if (v == null || isNaN(Number(v))) return "—";
    return (Number(v) >= 0 ? "+$" : "−$") + num(Math.abs(v), 2);
  }
  function usdVal(v, fallback) {
    if (v != null && !isNaN(Number(v))) return Number(v);
    return fallback;
  }
  function pct(v, d) {
    if (v == null || isNaN(Number(v))) return "—";
    var s = num(v, d == null ? 1 : d);
    return (Number(v) >= 0 ? "+" : "−") + s.replace(/^[−-]/, "") + "%";
  }
  function pctPlain(v, d) {
    if (v == null || isNaN(Number(v))) return "—";
    return num(v, d == null ? 1 : d) + "%";
  }
  function price(p) {
    if (p == null || isNaN(Number(p))) return "—";
    var v = Number(p);
    if (v >= 1000) return num(v, 2);
    if (v >= 100) return num(v, 3);
    if (v >= 1) return num(v, 4);
    return num(v, 6);
  }
  function cls(v) { return v == null ? "" : (Number(v) > 0 ? "pos" : (Number(v) < 0 ? "neg" : "")); }
  function fmtWib(ts) {
    if (!ts) return "—";
    try {
      return new Intl.DateTimeFormat(lang() === "id" ? "id-ID" : "en-GB", {
        timeZone: "Asia/Jakarta", day: "numeric", month: "short",
        hour: "2-digit", minute: "2-digit", hour12: false
      }).format(new Date(Number(ts) * 1000));
    } catch (e) { return "—"; }
  }
  function fmtWibDate(ts) {
    if (!ts) return "—";
    try {
      return new Intl.DateTimeFormat(lang() === "id" ? "id-ID" : "en-GB", {
        timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric",
        hour: "2-digit", minute: "2-digit", hour12: false
      }).format(new Date(Number(ts) * 1000));
    } catch (e) { return "—"; }
  }
  function fmtHolding(sec) {
    if (sec == null || isNaN(Number(sec))) return "—";
    var s = Math.round(Number(sec));
    var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600),
        m = Math.floor(s % 3600 / 60);
    if (d > 0) return d + "d " + h + "h";
    if (h > 0) return h + "h " + m + "m";
    if (m > 0) return m + "m";
    return s + "s";
  }
  function median(arr) {
    if (!arr.length) return null;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var mid = Math.floor(a.length / 2);
    return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
  }
  function statCard(label, value, note, valueCls) {
    return '<div class="stat-card"><p class="stat-label">' + esc(label) +
      '</p><p class="stat-value ' + (valueCls || "") + '">' + esc(value) +
      '</p><p class="stat-note">' + esc(note || "") + "</p></div>";
  }
  function dash(v) { return v == null ? "—" : v; }

  /* ---------------------------------------------------------- derived metrics */
  /* One derived record per portfolio; null data stays null (prep-only)
     and every consumer renders — / empty states from it. */
  /* Live = experiment_status === "ACTIVE" OR ledger activity (S5,
     3 Des 2026). The recorded status alone is NOT the truth: the
     four new portfolios' state files still read "PREPARATION ONLY"
     while their ledgers hold real positions (a0short/c8short 5 opened
     / 5 TP, r20short 4 opened / 3 TP at the 19:00 close). A portfolio
     with ledger activity IS live — hiding it would hide live equity.
     The mismatch is surfaced as statusMismatch instead of silently
     trusting the stale field. A portfolio with no file consults
     meta.json six_status: ACTIVE without a file means the service
     runs but has not published yet. */
  function cpOf(cp) { return cp ? (cp.count + " / " + cp.target) : "\u2014"; }
  function cpText() {
    var ph = META && META.checkpoints && META.checkpoints.phase2;
    if (!ph) return "0 / 10 \u00b7 0 / 30 \u00b7 0 / 60";
    return cpOf(ph.cp1) + " \u00b7 " + cpOf(ph.cp2) + " \u00b7 " + cpOf(ph.cp3);
  }
  function w0Text() {
    var w0 = META && META.checkpoints && META.checkpoints.common_window;
    if (w0 && w0.status === "SET" && w0.close_ts) return "Common window set " + fmtWibDate(w0.close_ts);
    return "Common window not started";
  }
  function ageMin(ts) {
    if (!ts) return null;
    return Math.max(0, Math.round((Date.now() / 1000 - Number(ts)) / 60));
  }
  function derive(meta, d) {
    if (!d) {
      var st = META && META.six_status && META.six_status[meta.key];
      if (st && st.experiment_status === "ACTIVE") {
        return { meta: meta, live: false, data: null, awaitingData: true, status: "ACTIVE" };
      }
      return { meta: meta, live: false, data: null };
    }
    var _st0 = d.stats || {};
    var _hasActivity = (_st0.positions_opened || 0) > 0 ||
      (d.open_positions || []).length > 0 ||
      (d.closed_positions || []).length > 0;
    var _statusMismatch = false;
    if (d.experiment_status && d.experiment_status !== "ACTIVE" && !_hasActivity) {
      return { meta: meta, live: false, data: d, prep: true, status: d.experiment_status };
    }
    if (d.experiment_status && d.experiment_status !== "ACTIVE" && _hasActivity) {
      _statusMismatch = true;
    }
    var tot = d.totals || {}, st = d.stats || {};
    var open = d.open_positions || [], closed = d.closed_positions || [];
    var tp = closed.filter(function (c) { return c.exit_reason === "TP"; });
    var liqSeen = {};
    var liq = closed.filter(function (c) {
      if (c.exit_reason === "TP") return false;
      // Fase 3 Track E (keputusan Raka 12): kunci baris dengan id
      // kanonis "<portfolio>:<signal_id>" bila ada — satu sinyal
      // yang sama di dua portfolio adalah dua posisi berbeda.
      var id = c.canonical_position_id || c.position_id || c.signal_id || (c.symbol + ":" + c.entry_ts);
      if (liqSeen[id]) return false;
      liqSeen[id] = true;
      return true;
    });
    var realized = closed.reduce(function (a, c) {
      return a + (Number(usdVal(c.net_pnl_usd, c.net_pnl)) || 0);
    }, 0);
    var unreal = open.reduce(function (a, p) {
      return a + (Number(usdVal(p.unrealized_pnl_usd, p.unrealized_pnl)) || 0);
    }, 0);
    var opened = st.positions_opened != null ? st.positions_opened : open.length + closed.length;
    var tpRate = (tp.length + liq.length) > 0 ? tp.length / (tp.length + liq.length) * 100 : null;
    var tp30n = tp.filter(function (c) {
      var h = c.holding_sec != null ? c.holding_sec : (c.exit_ts - c.entry_ts);
      return h != null && h <= 1800;
    }).length;
    var tp30 = closed.length > 0 ? tp30n / closed.length * 100 : null;
    var ttp = median(tp.map(function (c) {
      return c.holding_sec != null ? Number(c.holding_sec) : (Number(c.exit_ts) - Number(c.entry_ts));
    }).filter(function (v) { return !isNaN(v); }));
    var maeMed = median(closed.map(function (c) { return Number(c.mae_pct); }).filter(function (v) { return !isNaN(v); }));
    var mfeMed = median(closed.map(function (c) { return Number(c.mfe_pct); }).filter(function (v) { return !isNaN(v); }));
    var allMae = closed.concat(open).map(function (c) { return Number(c.mae_pct); })
      .filter(function (v) { return !isNaN(v); });
    var extreme = allMae.length ? Math.min.apply(null, allMae) : null;
    var capEff = opened > 0 ? realized / (opened * 2) * 100 : null; // % return on deployed margin
    var usedMargin = open.reduce(function (a, p) {
      return a + (Number(usdVal(p.margin_used_usd, p.margin_used)) || 0);
    }, 0);
    var exposure = open.reduce(function (a, p) {
      return a + (Number(usdVal(p.notional_usd, p.notional)) || 0);
    }, 0);
    var worstFloat = open.length ? Math.min.apply(null, open.map(function (p) {
      return Number(usdVal(p.unrealized_pnl_usd, p.unrealized_pnl)) || 0;
    })) : null;
    var ratios = [], avail = 0;
    Object.keys(d.accounts || {}).forEach(function (k) {
      var a = d.accounts[k] || {};
      avail += Number(a.available) || 0;
      if (a.margin_ratio_pct != null && !isNaN(Number(a.margin_ratio_pct))) ratios.push(Number(a.margin_ratio_pct));
      Object.keys(a.sub_wallets || {}).forEach(function (sk) {
        var w = a.sub_wallets[sk] || {};
        if (w.margin_ratio_pct != null && !isNaN(Number(w.margin_ratio_pct))) ratios.push(Number(w.margin_ratio_pct));
      });
    });
    var worstRatio = ratios.length ? Math.max.apply(null, ratios) : null;
    // Current drawdown + recovery from the equity curve (live points only).
    var curve = d.equity_curve || [];
    var peak = null, troughAfterPeak = null, curDD = null, recovery = null;
    if (curve.length) {
      var vals = curve.map(function (p) { return Number(p.equity_total); }).filter(function (v) { return !isNaN(v); });
      if (vals.length) {
        peak = Math.max.apply(null, vals);
        var last = vals[vals.length - 1];
        curDD = peak > 0 ? (peak - last) / peak * 100 : 0;
        var peakIdx = vals.indexOf(peak);
        var tail = vals.slice(peakIdx);
        var trough = Math.min.apply(null, tail);
        troughAfterPeak = trough;
        recovery = (peak - trough) > 0 ? (last - trough) / (peak - trough) * 100 : null;
      }
    }
    var capSkips = (d.skipped || []).filter(function (s) {
      return (s.reason || s.skip_reason) === "POSITION_CAP_REACHED";
    }).length;
    var opened0 = st.positions_opened != null ? st.positions_opened : open.length + closed.length;
    return {
      meta: meta, live: true, data: d,
      hasActivity: opened0 > 0 || open.length > 0 || closed.length > 0,
      equity: tot.equity, ret: tot.total_return_pct, initial: tot.initial,
      open: open, closed: closed, tp: tp, liq: liq, realized: realized,
      unreal: unreal, opened: opened, tpRate: tpRate, tp30: tp30, tp30n: tp30n,
      ttp: ttp, maeMed: maeMed, mfeMed: mfeMed, extreme: extreme,
      capEff: capEff, usedMargin: usedMargin, exposure: exposure,
      worstFloat: worstFloat, worstRatio: worstRatio, avail: avail,
      maxDD: st.max_drawdown_pct, maxDDStatus: st.max_drawdown_status,
      peak: st.peak_equity_usd != null ? st.peak_equity_usd : peak,
      curDD: curDD, recovery: recovery, troughAfterPeak: troughAfterPeak,
      avgHolding: st.avg_holding_sec, fees: st.total_fees,
      skipped: (d.skipped || []).length, capSkips: capSkips,
      gaps: (d.monitoring_gaps || []).length,
      status: d.experiment_status || "ACTIVE",
      statusMismatch: _statusMismatch,
      recordedStatus: d.experiment_status || "ACTIVE",
      valuation: d.valuation_status || null,
      generatedTs: d.generated_ts || null
    };
  }
  function allDerived() { return PORTFOLIOS.map(function (m) { return derive(m, DATA[m.key]); }); }
  function liveDerived() { return allDerived().filter(function (r) { return r.live; }); }

  /* ---------------------------------------------------------- section A */
  function renderOverview() {
    var rows = allDerived(), live = rows.filter(function (r) { return r.live; });
    var initCap = live.reduce(function (a, r) { return a + (Number(r.initial) || 0); }, 0);
    var equity = live.reduce(function (a, r) { return a + (Number(r.equity) || 0); }, 0);
    var realized = live.reduce(function (a, r) { return a + (Number(r.realized) || 0); }, 0);
    var unreal = live.reduce(function (a, r) { return a + (Number(r.unreal) || 0); }, 0);
    var openN = live.reduce(function (a, r) { return a + r.open.length; }, 0);
    var tpN = live.reduce(function (a, r) { return a + r.tp.length; }, 0);
    var liqN = live.reduce(function (a, r) { return a + r.liq.length; }, 0);
    var longLive = live.filter(function (r) { return r.meta.dir === "LONG"; }).length;
    var shortLive = live.filter(function (r) { return r.meta.dir === "SHORT"; }).length;
    $("ov-stats").innerHTML =
      statCard(t("stat.active"), live.length + " / " + PORTFOLIOS.length, t("stat.longCount") + ": " + longLive + " · " + t("stat.shortCount") + ": " + shortLive) +
      statCard(t("stat.longCount"), String(PORTFOLIOS.filter(function (m) { return m.dir === "LONG"; }).length), PORTFOLIOS.filter(function (m) { return m.dir === "LONG"; }).map(function (m) { return m.name.replace(/-CAP5$/, "").replace(/-LONG$/, ""); }).join(" · ")) +
      statCard(t("stat.shortCount"), String(PORTFOLIOS.filter(function (m) { return m.dir === "SHORT"; }).length), PORTFOLIOS.filter(function (m) { return m.dir === "SHORT"; }).map(function (m) { return m.name.replace(/-CAP5$/, ""); }).join(" · ")) +
      statCard(t("stat.initCap"), money(initCap), live.length + " × $100 virtual (live only)") +
      statCard(t("stat.equity"), live.length ? money(equity) : "—", live.length ? t("stat.realized") + ": " + moneySigned(realized) : t("status.prep"), cls(equity - initCap)) +
      statCard(t("stat.realized"), live.length ? moneySigned(realized) : "—", "", cls(realized)) +
      statCard(t("stat.unrealized"), live.length ? moneySigned(unreal) : "—", "", cls(unreal)) +
      statCard(t("stat.open"), String(openN), live.length ? "of " + (live.length * 5) + " slots" : "—") +
      statCard(t("stat.tp"), String(tpN), live.length ? t("card.closed") + ": " + live.reduce(function (a, r) { return a + r.closed.length; }, 0) : "—") +
      statCard(t("stat.liq"), String(liqN), liqN === 0 && live.length ? "0 — CAP5 is still NOT liquidation-free" : "") +
      statCard(t("stat.universe"), String(UNIVERSE_N), "Crypto USDT-M only") +
      statCard(t("stat.cp"), cpText(), "CP1 · CP2 · CP3 — Phase 2");
    $("health-body").innerHTML = rows.map(function (r) {
      var st = r.live ? (r.statusMismatch ? t("status.activeMismatch") : (r.status === "ACTIVE" ? t("status.active") : r.status)) : (r.awaitingData ? t("status.awaiting") : t("status.prep"));
      var val = r.live ? (r.valuation || "—") : "—";
      var age = r.live ? ageMin(r.generatedTs) : null;
      // AUD-M11: valuation older than 15 min with open positions is
      // STALE even when the engine still reports LIVE.
      if (r.live && r.valuation === "LIVE" && age != null && age > 15 && r.open.length > 0) val = "LIVE · STALE";
      var upd = r.live ? fmtWib(r.generatedTs) : "—";
      if (age != null) upd += " · " + age + " min old";
      return "<tr><td class=\"sym\">" + esc(r.meta.name) + "</td><td>" + esc(st) + "</td><td>" +
        esc(val) + "</td><td class=\"num\">" + esc(upd) +
        "</td><td class=\"num\">" + (r.live ? String(r.gaps) : "—") + "</td></tr>";
    }).join("");
    $("ov-note").textContent = t("ov.note", { live: live.length, n: live.length, cp: cpText() });
    var mm = rows.filter(function (r) { return r.live && r.statusMismatch; })
      .map(function (r) { return r.meta.name; });
    if (mm.length) $("ov-note").textContent += " " + t("ov.statusMismatch", { names: mm.join(", ") });
    var newest = live.reduce(function (a, r) { return Math.max(a, Number(r.generatedTs) || 0); }, 0);
    var anyStale = live.some(function (r) {
      return r.valuation === "STALE" ||
        (r.valuation === "LIVE" && ageMin(r.generatedTs) != null && ageMin(r.generatedTs) > 15 && r.open.length > 0);
    });
    var staleAge = newest > 0 && (Date.now() / 1000 - newest) > 900;
    var badge = $("valuation-badge");
    if (badge) {
      badge.hidden = !(anyStale || staleAge);
      if (anyStale) badge.textContent = t("valuation.stale");
      else if (staleAge) badge.textContent = t("valuation.staleAge");
    }
    if (newest > 0) {
      $("hero-meta").textContent = t("hero.meta", { t: fmtWib(newest), live: live.length, u: UNIVERSE_N, w0: w0Text() });
      $("data-freshness").textContent = t("data.freshness", { t: fmtWib(newest), age: ageMin(newest) });
    } else {
      $("hero-meta").textContent = t("hero.meta", { t: "—", live: 0, u: UNIVERSE_N, w0: w0Text() });
      $("data-freshness").textContent = t("prep.awaiting");
    }
  }

  /* ---------------------------------------------------------- section B */
  function renderStrategies() {
    $("strat-grid").innerHTML = allDerived().map(function (r) {
      var dirCls = r.meta.dir === "LONG" ? "long" : "short";
      var head = '<div class="strat-head"><p class="strat-name">' + esc(r.meta.name) +
        '</p><span class="side-badge side-' + dirCls + '">' + esc(t(r.meta.dir === "LONG" ? "dir.long" : "dir.short")) +
        '</span></div><p class="strat-rsi">' + esc(r.meta.rsiLabel) + "</p>";
      if (!r.live) {
        if (r.awaitingData) {
          return '<article class="strat-card ' + dirCls + ' prep"><div class="strat-status prep">' +
            esc(t("status.awaiting")) + "</div>" + head +
            '<p class="strat-prep-title">' + esc(t("prep.title")) + "</p>" +
            '<p class="strat-prep-sub">' + esc(t("prep.awaiting")) + "</p></article>";
        }
        return '<article class="strat-card ' + dirCls + ' prep"><div class="strat-status prep">' +
          esc(t("status.prep")) + "</div>" + head +
          '<p class="strat-prep-title">' + esc(t("prep.title")) + "</p>" +
          '<p class="strat-prep-sub">' + esc(t("prep.sub")) + "</p>" +
          '<p class="strat-prep-sub">' + esc(t("prep.awaiting")) + "</p></article>";
      }
      function row(label, value, valueCls, note) {
        return '<div class="strat-row"><span>' + esc(label) + "</span><span class=\"" + (valueCls || "") + "\">" +
          esc(value) + (note ? ' <small>' + esc(note) + "</small>" : "") + "</span></div>";
      }
      var tpRateTxt = r.tpRate == null ? "—" : pctPlain(r.tpRate);
      var tpRateNote = r.closed.length === 0 ? t("card.noClosed") : t("card.tpRateNote");
      return '<article class="strat-card ' + dirCls + '"><div class="strat-status">' +
        esc(r.statusMismatch ? t("status.activeMismatch") : (r.status === "ACTIVE" ? t("status.active") : r.status)) + "</div>" + head +
        (r.statusMismatch ? '<p class="strat-prep-sub">' + esc(t("ov.statusMismatch", { names: r.meta.name })) + "</p>" : "") +
        '<div class="strat-equity"><p class="strat-label">' + esc(t("card.equity")) + "</p>" +
        '<p class="strat-value ' + cls(r.ret) + '">' + esc(money(r.equity)) + "</p>" +
        '<p class="strat-note">' + esc(t("card.netReturn")) + ": " + esc(pct(r.ret)) + "</p></div>" +
        '<div class="strat-rows">' +
        row(t("card.realized"), moneySigned(r.realized), cls(r.realized)) +
        row(t("card.floating"), moneySigned(r.unreal), cls(r.unreal)) +
        row(t("card.open"), r.open.length + " " + t("card.ofMax"), "") +
        row(t("card.tp"), String(r.tp.length), "") +
        row(t("card.liq"), String(r.liq.length), r.liq.length ? "neg" : "") +
        row(t("card.tpRate"), tpRateTxt, "", tpRateNote) +
        row(t("card.ttp"), fmtHolding(r.ttp), "") +
        row(t("card.maxdd"), r.maxDD == null ? "—" : pctPlain(r.maxDD), "") +
        row(t("card.caplock"), money(r.usedMargin), "") +
        row(t("card.cp"), cpText(), "", t("card.cpNote")) +
        "</div></article>";
    }).join("");
  }

  /* ---------------------------------------------------------- section C */
  function chartSeries(r) {
    // Returns [{x: ts, y: number}] for the active mode, or null.
    if (!r.live) return null;
    var d = r.data;
    if (CHART_MODE === "lifetime") {
      var c = d.equity_curve || [];
      if (!c.length) return null;
      return c.map(function (p) { return { x: Number(p.ts), y: Number(p.equity_total) }; })
        .filter(function (p) { return !isNaN(p.y) && !isNaN(p.x); });
    }
    if (CHART_MODE === "common") {
      // Common window: only points at/after the W0 close; empty until W0 is set.
      var w0c = META && META.checkpoints && META.checkpoints.common_window;
      if (!w0c || w0c.status !== "SET" || !w0c.close_ts) return null;
      var cc = d.equity_curve || [];
      var pts = cc.map(function (p) { return { x: Number(p.ts), y: Number(p.equity_total) }; })
        .filter(function (p) { return !isNaN(p.y) && !isNaN(p.x) && p.x >= Number(w0c.close_ts); });
      return pts.length ? pts : null;
    }
    if (CHART_MODE === "normalized") {
      var c2 = d.equity_curve || [];
      if (!c2.length) return null;
      var first = Number(c2[0].equity_total);
      if (!first) return null;
      return c2.map(function (p) { return { x: Number(p.ts), y: Number(p.equity_total) / first * 100 }; })
        .filter(function (p) { return !isNaN(p.y) && !isNaN(p.x); });
    }
    if (CHART_MODE === "realized") {
      var closed = (d.closed_positions || []).slice().sort(function (a, b) { return a.exit_ts - b.exit_ts; });
      if (!closed.length) return [{ x: 0, y: 0 }];
      var run = 0, out = [{ x: Number(closed[0].entry_ts) || 0, y: 0 }];
      closed.forEach(function (cc) {
        run += Number(usdVal(cc.net_pnl_usd, cc.net_pnl)) || 0;
        out.push({ x: Number(cc.exit_ts), y: run });
      });
      return out;
    }
    if (CHART_MODE === "unrealized") return null; // no historical series published
    if (CHART_MODE === "drawdown") {
      var c3 = d.equity_curve || [];
      if (!c3.length) return null;
      var peak = -Infinity;
      return c3.map(function (p) {
        var v = Number(p.equity_total);
        if (v > peak) peak = v;
        return { x: Number(p.ts), y: peak > 0 ? (peak - v) / peak * 100 : 0 };
      }).filter(function (p) { return !isNaN(p.y) && !isNaN(p.x); });
    }
    return null;
  }
  var CHART_COLORS = { a0cap5: "#abed77", c8cap5: "#f2c578", r80longcap5: "#7dd3fc", a0shortcap5: "#ff758a", c8shortcap5: "#c084fc", r20shortcap5: "#fb923c" };
  function renderChart() {
    var modes = $("chart-modes");
    if (!modes.children.length) {
      ["lifetime", "common", "normalized", "realized", "unrealized", "drawdown"].forEach(function (m) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "mode-btn"; b.dataset.mode = m;
        b.textContent = t("chart.mode" + m.charAt(0).toUpperCase() + m.slice(1));
        b.addEventListener("click", function () { CHART_MODE = m; renderChart(); });
        modes.appendChild(b);
      });
    }
    Array.prototype.forEach.call(modes.children, function (b) {
      b.classList.toggle("active", b.dataset.mode === CHART_MODE);
      b.textContent = t("chart.mode" + b.dataset.mode.charAt(0).toUpperCase() + b.dataset.mode.slice(1));
    });
    var tog = $("chart-toggles");
    tog.innerHTML = allDerived().map(function (r) {
      var dis = r.live ? "" : " disabled";
      var chk = r.live && !CHART_HIDDEN[r.meta.key] ? " checked" : "";
      return '<label class="chart-toggle ' + r.meta.dir.toLowerCase() + '"' + (r.live ? "" : ' title="' + esc(t("prep.awaiting")) + '"') +
        '><input type="checkbox" data-key="' + esc(r.meta.key) + '"' + chk + dis + "> " +
        '<span class="swatch" style="background:' + CHART_COLORS[r.meta.key] + '"></span>' +
        esc(r.meta.name) + (r.live ? "" : " · " + esc(t("status.prep"))) + "</label>";
    }).join("");
    Array.prototype.forEach.call(tog.querySelectorAll("input"), function (cb) {
      cb.addEventListener("change", function () {
        CHART_HIDDEN[cb.dataset.key] = !cb.checked;
        renderChart();
      });
    });
    var box = $("equity-chart"), meta = $("equity-meta"), empty = $("equity-empty");
    empty.hidden = true; box.innerHTML = ""; meta.textContent = "";
    // S5 (3 Des 2026): the "common" mode used to early-return the
    // empty text unconditionally, so it could never plot even after
    // W0 was set. Now it falls through to chartSeries() like every
    // other mode; the empty text only shows when there really are no
    // common-window points.
    if (CHART_MODE === "unrealized") {
      empty.hidden = false; empty.textContent = t("chart.unrealizedEmpty"); return;
    }
    var series = [];
    allDerived().forEach(function (r) {
      if (!r.live || CHART_HIDDEN[r.meta.key]) return;
      var s = chartSeries(r);
      if (s && s.length) series.push({ name: r.meta.name, color: CHART_COLORS[r.meta.key], pts: s });
    });
    if (!series.length) {
      empty.hidden = false;
      if (CHART_MODE === "common") {
        var w0e = META && META.checkpoints && META.checkpoints.common_window;
        empty.textContent = t(w0e && w0e.status === "SET" ? "chart.commonNoPoints" : "chart.commonEmpty");
      } else {
        empty.textContent = t("chart.noData");
      }
      return;
    }
    var W = 760, H = 300, PL = 56, PR = 12, PT = 16, PB = 28;
    var allX = [], allY = [];
    series.forEach(function (s) { s.pts.forEach(function (p) { allX.push(p.x); allY.push(p.y); }); });
    var x0 = Math.min.apply(null, allX), x1 = Math.max.apply(null, allX);
    var y0 = Math.min.apply(null, allY), y1 = Math.max.apply(null, allY);
    if (y1 - y0 < 0.01) { y1 = y0 + 1; }
    var ypad = (y1 - y0) * 0.1; y0 -= ypad; y1 += ypad;
    function X(v) { return PL + (x1 === x0 ? W / 2 : (v - x0) / (x1 - x0) * (W - PL - PR)); }
    function Y(v) { return PT + (1 - (v - y0) / (y1 - y0)) * (H - PT - PB); }
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Comparative equity chart">';
    if (CHART_MODE === "lifetime" || CHART_MODE === "normalized") {
      var base = CHART_MODE === "lifetime" ? 100 : 100;
      svg += '<line x1="' + PL + '" y1="' + Y(base).toFixed(1) + '" x2="' + (W - PR) + '" y2="' + Y(base).toFixed(1) +
        '" stroke="rgba(242,197,120,.6)" stroke-dasharray="5 4" stroke-width="1"/>';
    }
    if (CHART_MODE === "realized") {
      svg += '<line x1="' + PL + '" y1="' + Y(0).toFixed(1) + '" x2="' + (W - PR) + '" y2="' + Y(0).toFixed(1) +
        '" stroke="rgba(242,197,120,.6)" stroke-dasharray="5 4" stroke-width="1"/>';
    }
    series.forEach(function (s) {
      var pts = s.pts.map(function (p) { return X(p.x).toFixed(1) + "," + Y(p.y).toFixed(1); }).join(" ");
      svg += '<polyline points="' + pts + '" fill="none" stroke="' + s.color +
        '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><title>' + esc(s.name) + "</title></polyline>";
      var last = s.pts[s.pts.length - 1];
      svg += '<circle cx="' + X(last.x).toFixed(1) + '" cy="' + Y(last.y).toFixed(1) + '" r="3.5" fill="' + s.color + '"/>';
    });
    svg += '<text x="' + PL + '" y="' + (H - 8) + '" fill="#819495" font-size="11" font-family="JetBrains Mono, monospace">' +
      esc(fmtWib(x0)) + '</text><text x="' + (W - PR) + '" y="' + (H - 8) +
      '" fill="#819495" font-size="11" font-family="JetBrains Mono, monospace" text-anchor="end">' +
      esc(fmtWib(x1)) + '</text></svg>';
    box.innerHTML = svg;
    var notes = series.map(function (s) {
      var last = s.pts[s.pts.length - 1];
      return s.name + ": " + (CHART_MODE === "normalized" ? num(last.y, 1) : CHART_MODE === "drawdown" ? pctPlain(last.y, 1) : money(last.y)) +
        " (" + t("chart.points", { n: s.pts.length }) + ")";
    }).join(" · ");
    meta.textContent = notes;
    if (CHART_MODE === "normalized") meta.textContent += " — " + t("chart.normalizedNote");
    if (CHART_MODE === "realized") meta.textContent += " — " + t("chart.realizedNote");
    if (CHART_MODE === "drawdown") meta.textContent += " — " + t("chart.ddNote");
  }

  /* ---------------------------------------------------------- section D */
  function boardValue(r, key) {
    if (!r.live) return null;
    if (!r.hasActivity) {
      // No-activity portfolio: counts/equity are factual, but
      // performance rates are the absence of data — sort last.
      if (key === "equity") return r.equity;
      if (key === "liq") return r.liq.length;
      if (key === "slots") return r.open.length;
      if (key === "txns") return r.opened;
      return null;
    }
    switch (key) {
      case "name": return r.meta.name;
      case "netReturn": return r.ret;
      case "equity": return r.equity;
      case "tpRate": return r.tpRate;
      case "tp30": return r.tp30;
      case "ttp": return r.ttp;
      case "maxdd": return r.maxDD;
      case "mae": return r.maeMed;
      case "extreme": return r.extreme;
      case "liq": return r.liq.length;
      case "capeff": return r.capEff;
      case "slots": return r.open.length;
      case "txns": return r.opened;
      default: return null;
    }
  }
  function renderBoard() {
    var rows = allDerived().slice();
    var k = BOARD_SORT.key, dir = BOARD_SORT.dir;
    rows.sort(function (a, b) {
      var va = boardValue(a, k), vb = boardValue(b, k);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === "string") return dir * va.localeCompare(vb);
      return dir * (va - vb);
    });
    $("board-body").innerHTML = rows.map(function (r) {
      function cell(v, fmt) { return '<td class="num">' + (v == null ? "—" : esc(fmt(v))) + "</td>"; }
      var dirBadge = '<span class="side-badge side-' + r.meta.dir.toLowerCase() + '">' + esc(t(r.meta.dir === "LONG" ? "dir.long" : "dir.short")) + "</span>";
      var perf = r.live && r.hasActivity;
      var tag = "";
      if (!r.live) tag = ' <span class="prep-tag">' + esc(r.awaitingData ? t("status.awaiting") : t("status.prep")) + "</span>";
      else if (r.statusMismatch) tag = ' <span class="prep-tag">' + esc(t("status.activeMismatch")) + "</span>";
      return "<tr><td class=\"sym\">" + esc(r.meta.name) + " " + dirBadge + tag + "</td>" +
        cell(perf ? r.ret : null, function (v) { return pct(v); }) +
        cell(r.live ? r.equity : null, function (v) { return money(v); }) +
        cell(perf ? r.tpRate : null, function (v) { return pctPlain(v) + " (" + r.tp.length + "/" + (r.tp.length + r.liq.length) + ")"; }) +
        cell(perf ? r.tp30 : null, function (v) { return pctPlain(v); }) +
        cell(perf ? r.ttp : null, function (v) { return fmtHolding(v); }) +
        cell(perf ? r.maxDD : null, function (v) { return pctPlain(v); }) +
        cell(perf ? r.maeMed : null, function (v) { return pctPlain(v, 2); }) +
        cell(perf ? r.extreme : null, function (v) { return pctPlain(v, 2); }) +
        cell(r.live ? r.liq.length : null, function (v) { return String(v); }) +
        cell(perf ? r.capEff : null, function (v) { return pctPlain(v); }) +
        cell(r.live ? r.open.length : null, function (v) { return v + " / 5"; }) +
        cell(r.live ? r.opened : null, function (v) { return String(v); }) + "</tr>";
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("#board-table th[data-sort]"), function (th) {
      th.classList.toggle("sorted", th.dataset.sort === BOARD_SORT.key);
      th.textContent = th.textContent.replace(/ [▲▼]$/, "") +
        (th.dataset.sort === BOARD_SORT.key ? (BOARD_SORT.dir === -1 ? " ▼" : " ▲") : "");
    });
    $("board-note").textContent = t("board.note");
  }

  /* ---------------------------------------------------------- section E */
  function aggSide(dir) {
    var live = liveDerived().filter(function (r) { return r.meta.dir === dir && r.hasActivity; });
    if (!live.length) return null;
    function mean(fn) {
      var vs = live.map(fn).filter(function (v) { return v != null; });
      return vs.length ? vs.reduce(function (a, b) { return a + b; }, 0) / vs.length : null;
    }
    return {
      n: live.length,
      ret: mean(function (r) { return r.ret; }),
      tpRate: mean(function (r) { return r.tpRate; }),
      maxDD: mean(function (r) { return r.maxDD; }),
      ttp: mean(function (r) { return r.ttp; }),
      liq: live.reduce(function (a, r) { return a + r.liq.length; }, 0),
      txns: live.reduce(function (a, r) { return a + r.opened; }, 0),
      slots: live.reduce(function (a, r) { return a + r.open.length; }, 0) + " / " + (live.length * 5)
    };
  }
  function renderLongShort() {
    var pairs = [
      { label: "A0-CAP5 (LONG baseline) vs A0-SHORT-CAP5 (SHORT baseline)", a: "a0cap5", b: "a0shortcap5" },
      { label: "C8-CAP5 (RSI ≥ 70 LONG) vs C8-SHORT-CAP5 (RSI ≤ 30 SHORT)", a: "c8cap5", b: "c8shortcap5" },
      { label: "R80-LONG-CAP5 (RSI ≥ 80 LONG) vs R20-SHORT-CAP5 (RSI ≤ 20 SHORT)", a: "r80longcap5", b: "r20shortcap5" }
    ];
    var byKey = {};
    allDerived().forEach(function (r) { byKey[r.meta.key] = r; });
    function sideCells(r) {
      function c(v, fmt) { return '<td class="num">' + (v == null ? "—" : esc(fmt(v))) + "</td>"; }
      if (!r || !r.live) return '<td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">—</td>';
      return c(r.ret, function (v) { return pct(v); }) +
        c(r.tpRate, function (v) { return pctPlain(v); }) +
        c(r.maxDD, function (v) { return pctPlain(v); }) +
        c(r.ttp, function (v) { return fmtHolding(v); }) +
        c(r.liq.length, function (v) { return String(v); }) +
        c(r.opened, function (v) { return String(v); }) +
        c(r.open.length + " / 5", function (v) { return v; });
    }
    var html = "";
    pairs.forEach(function (p) {
      var a = byKey[p.a], b = byKey[p.b];
      var reading = (a.live && b.live) ? t("ls.readingLive", { n: Math.min(a.opened, b.opened) }) : t("ls.readingInsuff");
      html += "<tr><td class=\"sym\">" + esc(p.a === "a0cap5" ? "A0-CAP5 · LONG" : p.a === "c8cap5" ? "C8-CAP5 · LONG" : "R80-LONG-CAP5 · LONG") + "</td>" + sideCells(a) + '<td rowspan="2">' + esc(reading) + "</td></tr>";
      html += "<tr><td class=\"sym\">" + esc(p.b === "a0shortcap5" ? "A0-SHORT-CAP5 · SHORT" : p.b === "c8shortcap5" ? "C8-SHORT-CAP5 · SHORT" : "R20-SHORT-CAP5 · SHORT") + "</td>" + sideCells(b) + "</tr>";
    });
    var aggL = aggSide("LONG"), aggS = aggSide("SHORT");
    function aggCells(a) {
      function c(v, fmt) { return '<td class="num">' + (v == null ? "—" : esc(fmt(v))) + "</td>"; }
      if (!a) return '<td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">—</td>';
      return c(a.ret, function (v) { return pct(v); }) + c(a.tpRate, function (v) { return pctPlain(v); }) +
        c(a.maxDD, function (v) { return pctPlain(v); }) + c(a.ttp, function (v) { return fmtHolding(v); }) +
        c(a.liq, function (v) { return String(v); }) + c(a.txns, function (v) { return String(v); }) +
        c(a.slots, function (v) { return v; });
    }
    var aggReading = (aggL && aggS) ? t("ls.readingLive", { n: Math.min(aggL.txns, aggS.txns) }) : t("ls.readingInsuff");
    html += "<tr><td class=\"sym\">" + esc(t("ls.aggregate", { dir: "LONG", n: aggL ? aggL.n : 0 })) + "</td>" + aggCells(aggL) + '<td rowspan="2">' + esc(aggReading) + "</td></tr>";
    html += "<tr><td class=\"sym\">" + esc(t("ls.aggregate", { dir: "SHORT", n: aggS ? aggS.n : 0 })) + "</td>" + aggCells(aggS) + "</tr>";
    $("ls-body").innerHTML = html;
  }

  /* ---------------------------------------------------------- section F */
  /* rsi.answer is COMPUTED from the live derived records, not read
     from the static T strings (which went stale twice when they
     carried hardcoded counts: "SHORT: no data at all" after SHORT
     opened 5/5/3 TP, "only 6 TP" after A0/C8 reached 8 TP). The
     static rsi.answer strings are now COUNT-FREE and only show when
     no portfolio file loads at all. */
  function rsiAnswerText(byKey) {
    function counts(key) {
      var r = byKey[key];
      if (!r || !r.live) return null;
      return { tp: (r.tp || []).length, liq: (r.liq || []).length };
    }
    function fmt(c, label) {
      return c ? label + " " + c.tp + " / " + c.liq : label + " —";
    }
    var a0 = counts("a0cap5"), c8 = counts("c8cap5"), r80 = counts("r80longcap5");
    var a0s = counts("a0shortcap5"), c8s = counts("c8shortcap5"), r20s = counts("r20shortcap5");
    var anyLive = a0 || c8 || r80 || a0s || c8s || r20s;
    if (!anyLive) return t("rsi.answer");
    if (lang() === "id") {
      return "Verdict: BELUM TERJAWAB. Tangga LONG (TP tertutup / likuidasi): " +
        fmt(a0, "baseline A0") + ", " + fmt(c8, "RSI ≥ 70 C8") + ", " + fmt(r80, "RSI ≥ 80 R80") +
        ". Tangga SHORT: " + fmt(a0s, "baseline A0-SHORT") + ", " + fmt(c8s, "RSI ≤ 30 C8-SHORT") +
        ", " + fmt(r20s, "RSI ≤ 20 R20-SHORT") +
        ". Dengan posisi tertutup sesedikit ini, perbedaan ≥70 vs baseline adalah noise, bukan bukti. " +
        "Momentum ekstrem (RSI ≥ 80 / ≤ 20) tidak bisa dinilai menaikkan continuation atau reversal " +
        "sampai CP1 (10 eligible closes) paling cepat.";
    }
    return "Verdict: UNANSWERED. LONG ladder (closed TP / liquidations): " +
      fmt(a0, "baseline A0") + ", " + fmt(c8, "RSI ≥ 70 C8") + ", " + fmt(r80, "RSI ≥ 80 R80") +
      ". SHORT ladder: " + fmt(a0s, "baseline A0-SHORT") + ", " + fmt(c8s, "RSI ≤ 30 C8-SHORT") +
      ", " + fmt(r20s, "RSI ≤ 20 R20-SHORT") +
      ". With this few closed positions the ≥70 vs baseline difference is noise, not evidence. " +
      "Extreme momentum (RSI ≥ 80 / ≤ 20) cannot be judged to raise continuation or reversal risk " +
      "until CP1 (10 eligible closes) at the earliest.";
  }
  function renderRsi() {
    var order = ["a0cap5", "c8cap5", "r80longcap5", "a0shortcap5", "c8shortcap5", "r20shortcap5"];
    var byKey = {};
    allDerived().forEach(function (r) { byKey[r.meta.key] = r; });
    $("rsi-body").innerHTML = order.map(function (k) {
      var r = byKey[k];
      function c(v, fmt) { return '<td class="num">' + (v == null ? "—" : esc(fmt(v))) + "</td>"; }
      var freq = r.live ? r.opened : null;
      return "<tr><td class=\"sym\">" + esc(r.meta.name) + " <small>" + esc(r.meta.rsiLabel) + "</small></td>" +
        c(r.live ? r.ret : null, function (v) { return pct(v); }) +
        c(r.live ? r.tpRate : null, function (v) { return pctPlain(v); }) +
        c(r.live ? r.ttp : null, function (v) { return fmtHolding(v); }) +
        c(r.live ? r.maeMed : null, function (v) { return pctPlain(v, 2); }) +
        c(r.live ? r.mfeMed : null, function (v) { return pctPlain(v, 2); }) +
        c(r.live ? r.extreme : null, function (v) { return pctPlain(v, 2); }) +
        c(freq, function (v) { return String(v); }) + "</tr>";
    }).join("");
    $("rsi-answer").textContent = rsiAnswerText(byKey);
  }

  /* ---------------------------------------------------------- section G */
  function tpBucketCounts(closed, open, nowTs) {
    var buckets = TP_BUCKETS.map(function () { return 0; });
    var tpClosed = closed.filter(function (c) { return c.exit_reason === "TP"; });
    tpClosed.forEach(function (c) {
      var h = c.holding_sec != null ? Number(c.holding_sec) : (Number(c.exit_ts) - Number(c.entry_ts));
      if (isNaN(h)) return;
      for (var i = 0; i < TP_BUCKETS.length; i++) {
        if (h <= TP_BUCKETS[i]) { buckets[i]++; break; }
      }
    });
    var notYet = open.length;
    var liq = closed.filter(function (c) { return c.exit_reason !== "TP"; }).length;
    var censored = open.filter(function (p) {
      return nowTs && (nowTs - Number(p.entry_ts)) > 86400;
    }).length;
    return { buckets: buckets, tpN: tpClosed.length, notYet: notYet, liq: liq, censored: censored };
  }
  function renderTp2() {
    var nowTs = Date.now() / 1000;
    $("tp2-paper-body").innerHTML = allDerived().map(function (r) {
      if (!r.live) {
        return "<tr><td class=\"sym\">" + esc(r.meta.name) + "</td>" +
          '<td class="num" colspan="11">— ' + esc(t("status.prep")) + "</td></tr>";
      }
      var b = tpBucketCounts(r.closed, r.open, nowTs);
      var cells = b.buckets.map(function (v) { return '<td class="num">' + v + "</td>"; }).join("");
      return "<tr><td class=\"sym\">" + esc(r.meta.name) + "</td>" + cells +
        '<td class="num">' + b.notYet + '</td><td class="num">' + b.liq +
        '</td><td class="num">' + b.censored + "</td></tr>";
    }).join("");
    // Research panel (research.json tp2_research.baseline.by_group).
    var tp2 = RESEARCH && RESEARCH.learnings && RESEARCH.learnings.tp2_research;
    var base = tp2 && tp2.baseline;
    var body = $("tp2-research-body"), empty = $("tp2-research-empty");
    if (!base || !base.by_group) {
      body.innerHTML = ""; empty.hidden = false;
      $("tp2-research-note").textContent = "";
    } else {
      empty.hidden = true;
      $("tp2-research-note").textContent = t("tp2.researchNote", { label: tp2.label || "" });
      var groups = [["CRYPTO", base.by_group.CRYPTO], ["SAHAM", base.by_group.SAHAM]];
      body.innerHTML = groups.map(function (g) {
        var v = g[1] || {};
        function c(x, fmt) { return '<td class="num">' + (x == null || isNaN(Number(x)) ? "—" : esc(fmt(x))) + "</td>"; }
        return "<tr><td class=\"sym\">" + esc(g[0]) + "</td>" +
          c(v.n, function (x) { return String(x); }) +
          c(v.tp_hit_30m_gross_pct, function (x) { return pctPlain(x); }) +
          c(v.tp_hit_4h_pct, function (x) { return pctPlain(x); }) +
          c(v.tp_hit_24h_pct, function (x) { return pctPlain(x); }) +
          c(v.median_mae_before_tp_4h_pct, function (x) { return pctPlain(x, 2); }) +
          c(v.median_mfe_pct != null ? v.median_mfe_pct : v.median_mfe_30m_pct, function (x) { return pctPlain(x, 2); }) + "</tr>";
      }).join("");
    }
    // Reference: original A0 experiment paper TP2 (NOT CAP5).
    var paper = tp2 && tp2.paper && tp2.paper.closed_tp;
    if (paper) {
      $("tp2-orig-note").textContent = t("tp2.origNote", {
        t: paper.as_of_wib || (tp2.paper.as_of_wib || "—"),
        n: paper.n, h: fmtHolding(paper.holding_sec_median),
        m: moneySigned(paper.net_pnl_median_usd)
      });
      var bk = paper.time_to_tp_buckets || {};
      $("tp2-orig-buckets").textContent = "≤5m " + (bk["<=5m"] || 0) + " · ≤15m " + (bk["<=15m"] || 0) +
        " · ≤30m " + (bk["<=30m"] || 0) + " · ≤1h " + (bk["<=1h"] || 0) + " · ≤2h " + (bk["<=2h"] || 0) +
        " · ≤4h " + (bk["<=4h"] || 0) + " · >4h " + (bk[">4h"] || 0) + " · n=" + paper.n;
    } else {
      $("tp2-orig-note").textContent = t("tp2.origEmpty");
      $("tp2-orig-buckets").textContent = "";
    }
  }

  /* ---------------------------------------------------------- section H */
  function distToTp(p, dir) {
    var mark = Number(p.mark_price), tp = Number(p.tp_price);
    if (isNaN(mark) || isNaN(tp) || mark <= 0) return null;
    if (dir === "LONG") return (tp - mark) / mark * 100;
    return (mark - tp) / mark * 100; // SHORT: distance still to fall to TP
  }
  function miniCandles(symbol, entry, tpPrice) {
    var bars = (KLINES[symbol] || []).slice(-24);
    if (!bars.length) return '<span class="chart-na">' + esc(t("pos.chartEmpty")) + "</span>";
    var W = 220, H = 64, PL = 2, PR = 2, PT = 6, PB = 6;
    var hi = -Infinity, lo = Infinity;
    bars.forEach(function (b) { hi = Math.max(hi, b[2]); lo = Math.min(lo, b[3]); });
    hi = Math.max(hi, entry || 0, tpPrice || 0); lo = Math.min(lo, entry || 0, tpPrice || 0);
    if (hi - lo < 1e-12) { hi = lo + 1; }
    var bw = (W - PL - PR) / bars.length;
    function Y(v) { return PT + (1 - (v - lo) / (hi - lo)) * (H - PT - PB); }
    var out = '<svg viewBox="0 0 ' + W + " " + H + '" class="mini-candles" role="img" aria-label="4H chart ' + esc(symbol) + '">';
    bars.forEach(function (b, i) {
      var x = PL + i * bw + bw / 2;
      var up = b[4] >= b[1];
      var col = up ? "#abed77" : "#ff758a";
      out += '<line x1="' + x.toFixed(1) + '" y1="' + Y(b[2]).toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + Y(b[3]).toFixed(1) + '" stroke="' + col + '" stroke-width="1"/>' +
        '<rect x="' + (x - Math.max(1.5, bw * 0.3)).toFixed(1) + '" y="' + Y(Math.max(b[1], b[4])).toFixed(1) +
        '" width="' + Math.max(2, bw * 0.6).toFixed(1) + '" height="' + Math.max(1, Math.abs(Y(b[1]) - Y(b[4]))).toFixed(1) +
        '" fill="' + col + '"/>';
    });
    if (entry) out += '<line x1="' + PL + '" y1="' + Y(entry).toFixed(1) + '" x2="' + (W - PR) + '" y2="' + Y(entry).toFixed(1) + '" stroke="#819495" stroke-dasharray="3 3" stroke-width="1"/>';
    if (tpPrice) out += '<line x1="' + PL + '" y1="' + Y(tpPrice).toFixed(1) + '" x2="' + (W - PR) + '" y2="' + Y(tpPrice).toFixed(1) + '" stroke="#f2c578" stroke-dasharray="3 3" stroke-width="1"/>';
    out += "</svg>";
    return out;
  }
  function renderPositions() {
    var rows = [];
    allDerived().forEach(function (r) {
      if (!r.live) return;
      r.open.forEach(function (p) { rows.push({ r: r, p: p }); });
    });
    rows.sort(function (a, b) { return a.p.entry_ts - b.p.entry_ts; });
    var used = rows.reduce(function (a, x) { return a + (Number(usdVal(x.p.margin_used_usd, x.p.margin_used)) || 0); }, 0);
    var liveN = liveDerived().length;
    var posNewest = liveDerived().reduce(function (a, r) { return Math.max(a, Number(r.generatedTs) || 0); }, 0);
    var posAgeTxt = posNewest > 0 ? " · Data as of " + fmtWib(posNewest) + " · " + ageMin(posNewest) + " min old" : "";
    $("pos-count").textContent = t("pos.count", { n: rows.length, p: liveN, m: money(used) }) + posAgeTxt;
    $("pos-empty").hidden = rows.length > 0;
    // Five-slot visual per portfolio.
    $("slot-visual").innerHTML = allDerived().map(function (r) {
      var slots = "";
      for (var i = 0; i < 5; i++) {
        var p = r.live ? r.open[i] : null;
        slots += '<span class="slot' + (p ? " filled" : "") + '" title="' + esc(p ? p.symbol : "—") + '">' + esc(p ? p.symbol.replace("USDT", "").replace("USD_PERP", "") : "·") + "</span>";
      }
      return '<div class="slot-row"><span class="slot-name">' + esc(r.meta.name) + "</span><span class=\"slots\">" + slots + "</span><span class=\"slot-count\">" +
        (r.live ? r.open.length + " / 5" : "— · " + esc(t("status.prep"))) + "</span></div>";
    }).join("");
    if (rows.length) {
      var top = rows.slice(0, 3).map(function (x) {
        return x.p.symbol + " (" + x.r.meta.name + ", " + fmtHolding(Date.now() / 1000 - Number(x.p.entry_ts)) + ")";
      }).join(" · ");
      $("longest-lock").textContent = t("pos.longest", { s: top });
    } else {
      $("longest-lock").textContent = t("pos.longestNone");
    }
    var nowTs = Date.now() / 1000;
    $("pos-body").innerHTML = rows.map(function (x) {
      var p = x.p, r = x.r;
      var dist = distToTp(p, r.meta.dir);
      var tv = "https://www.tradingview.com/symbol/BINANCE:" + encodeURIComponent(p.symbol);
      return "<tr><td class=\"sym\">" + esc(p.symbol) + "<small>" + esc(p.market || "") + "</small></td>" +
        "<td>" + esc(r.meta.name) + "</td>" +
        '<td><span class="side-badge side-' + r.meta.dir.toLowerCase() + '">' + esc(t(r.meta.dir === "LONG" ? "dir.long" : "dir.short")) + "</span></td>" +
        '<td class="num">' + esc(price(p.entry_price)) + "</td>" +
        '<td class="num">' + esc(price(p.mark_price)) + (p.mark_stale ? ' <span class="mark-stale">STALE</span>' : "") + "</td>" +
        '<td class="num">' + esc(price(p.tp_price)) + "</td>" +
        '<td class="num">' + (dist == null ? "—" : esc(pctPlain(dist, 2))) + "</td>" +
        '<td class="num">' + esc(money(usdVal(p.margin_used_usd, p.margin_used))) + "</td>" +
        '<td class="num">' + esc(moneySigned(usdVal(p.unrealized_pnl_usd, p.unrealized_pnl))) + "</td>" +
        '<td class="num">' + (p.roi_pct == null ? "—" : esc(pctPlain(p.roi_pct))) + "</td>" +
        '<td class="num">' + esc(fmtHolding(nowTs - Number(p.entry_ts))) + "</td>" +
        '<td class="num">' + (p.mae_pct == null ? "—" : esc(pctPlain(p.mae_pct, 2))) + "</td>" +
        '<td class="num">' + (p.mfe_pct == null ? "—" : esc(pctPlain(p.mfe_pct, 2))) + "</td>" +
        "<td>" + esc(fmtWib(p.entry_ts)) + "</td>" +
        '<td>' + miniCandles(p.symbol, Number(p.entry_price), Number(p.tp_price)) +
        ' <a class="tv-link" href="' + esc(tv) + '" target="_blank" rel="noopener">TradingView ↗</a></td></tr>';
    }).join("");
  }

  /* ---------------------------------------------------------- section I */
  function renderRisk() {
    $("risk-body").innerHTML = allDerived().map(function (r) {
      function c(v, fmt) { return '<td class="num">' + (v == null ? "—" : esc(fmt(v))) + "</td>"; }
      if (!r.live) {
        return "<tr><td class=\"sym\">" + esc(r.meta.name) + "</td>" + '<td class="num" colspan="11">— ' + esc(t("status.prep")) + "</td></tr>";
      }
      return "<tr><td class=\"sym\">" + esc(r.meta.name) + "</td>" +
        c(r.maxDD, function (v) { return pctPlain(v); }) +
        c(r.curDD, function (v) { return pctPlain(v, 2); }) +
        c(r.worstRatio, function (v) { return pctPlain(v); }) +
        c(r.avail, function (v) { return money(v); }) +
        c(r.worstRatio == null ? null : 100 - r.worstRatio, function (v) { return pctPlain(v); }) +
        c(r.exposure, function (v) { return money(v); }) +
        c(r.worstFloat, function (v) { return moneySigned(v); }) +
        c(r.extreme, function (v) { return pctPlain(v, 2); }) +
        c(r.usedMargin, function (v) { return money(v); }) +
        c(r.liq.length, function (v) { return String(v); }) +
        c(r.recovery, function (v) { return pctPlain(v); }) + "</tr>";
    }).join("");
    var liqRows = [];
    allDerived().forEach(function (r) {
      if (!r.live) return;
      (r.data.liquidations || []).forEach(function (lq) {
        liqRows.push({ r: r, lq: lq });
      });
    });
    $("liq-empty").hidden = liqRows.length > 0;
    $("liq-body").innerHTML = liqRows.map(function (x) {
      var lq = x.lq;
      return "<tr><td class=\"sym\">" + esc(x.r.meta.name) + "</td><td>" + esc(fmtWib(lq.ts || lq.time || lq.stopped_ts)) +
        "</td><td>" + esc((lq.market || "") + " · " + (lq.asset || lq.wallet || "—")) + "</td>" +
        '<td class="num">' + esc(String(lq.positions_closed != null ? lq.positions_closed : (lq.n_positions || "—"))) + "</td>" +
        '<td class="num">' + esc(lq.loss_usd != null ? money(lq.loss_usd) : (lq.loss != null ? money(lq.loss) : "—")) + "</td></tr>";
    }).join("");
  }

  /* ---------------------------------------------------------- section J */
  function regimeOf(signalId) {
    if (!signalId) return null;
    var s = REGIME_BY_SIGNAL[signalId];
    return s || null;
  }
  function renderRegime() {
    var buckets = RESEARCH && RESEARCH.learnings && RESEARCH.learnings.buckets && RESEARCH.learnings.buckets.btc_regime;
    var body = $("regime-body"), empty = $("regime-empty");
    if (!buckets) {
      body.innerHTML = ""; empty.hidden = false;
    } else {
      empty.hidden = true;
      body.innerHTML = Object.keys(buckets).map(function (k) {
        var v = buckets[k] || {};
        function c(x, fmt) { return '<td class="num">' + (x == null || isNaN(Number(x)) ? "—" : esc(fmt(x))) + "</td>"; }
        return "<tr><td class=\"sym\">" + esc(k) + "</td>" +
          c(v.n, function (x) { return String(x); }) +
          c(v.win_rate_pct, function (x) { return pctPlain(x); }) +
          c(v.mean_net30_pct, function (x) { return pctPlain(x, 2); }) +
          c(v.mean_r4h_pct, function (x) { return pctPlain(x, 2); }) +
          c(v.mean_r8h_pct, function (x) { return pctPlain(x, 2); }) + "</tr>";
      }).join("");
    }
    // Closed paper trades by regime at entry (join on signal_id).
    var groups = {};
    var anyJoined = false;
    allDerived().forEach(function (r) {
      if (!r.live) return;
      r.closed.forEach(function (c) {
        var reg = regimeOf(c.signal_id) || "UNKNOWN";
        if (reg !== "UNKNOWN") anyJoined = true;
        var key = r.meta.name + "||" + reg;
        if (!groups[key]) groups[key] = { name: r.meta.name, reg: reg, n: 0, tp: 0, liq: 0, net: 0 };
        groups[key].n++;
        if (c.exit_reason === "TP") groups[key].tp++;
        else groups[key].liq++;
        groups[key].net += Number(usdVal(c.net_pnl_usd, c.net_pnl)) || 0;
      });
    });
    var keys = Object.keys(groups);
    $("regime-paper-empty").hidden = anyJoined && keys.length > 0;
    $("regime-paper-body").innerHTML = keys.map(function (k) {
      var g = groups[k];
      return "<tr><td class=\"sym\">" + esc(g.name) + "</td><td>" + esc(g.reg) + '</td><td class="num">' + g.n +
        '</td><td class="num">' + g.tp + '</td><td class="num">' + g.liq +
        '</td><td class="num">' + esc(moneySigned(g.net)) + "</td></tr>";
    }).join("");
  }

  /* ---------------------------------------------------------- section K */
  function renderCheckpoints() {
    // Phase 2 progress (real counts) and the common-window W0 status
    // are two separate windows (AUD-H10) — never one merged number.
    var ph = META && META.checkpoints && META.checkpoints.phase2;
    var w0 = META && META.checkpoints && META.checkpoints.common_window;
    var note = "";
    if (ph) {
      var bl = [];
      ["a0cap5", "c8cap5"].forEach(function (k) {
        var b = (ph.baselines || {})[k];
        if (b && b.equity_usd != null) bl.push((k === "a0cap5" ? "A0" : "C8") + " $" + Number(b.equity_usd).toFixed(2));
      });
      note = t("cp.notePhase2", { b: ph.boundary_close_wib || "—", e: ph.eligible_closes, cp1: cpOf(ph.cp1), cp2: cpOf(ph.cp2), cp3: cpOf(ph.cp3), bl: bl.length ? bl.join(" · ") : "—" }) + " ";
    }
    if (w0 && w0.status === "SET") {
      note += t("cp.noteW0set", { c: w0.close_wib || fmtWib(w0.close_ts), e: (w0.eligible_closes != null ? w0.eligible_closes : 0) });
    } else {
      note += t("cp.noteW0unset");
    }
    $("cp-note").textContent = note || t("cp.note");
    $("cp-body").innerHTML = allDerived().map(function (r) {
      // Common-window CP cells: 0 while W0 is unset (Phase 2 progress
      // lives in the note above, not in these cells).
      var w0set = w0 && w0.status === "SET";
      var w0e = w0set ? (w0.eligible_closes || 0) : 0;
      var verdict, reason;
      if (!r.live) {
        if (r.awaitingData) { verdict = t("cp.verdictInsuff"); reason = t("cp.reasonAwaiting"); }
        else { verdict = t("cp.verdictPrep"); reason = t("cp.reasonPrep"); }
      }
      // S5 (3 Des 2026): the old reasonInsuff ("W0 unset; 0 closes")
      // stayed on every live row after W0 was SET — now the reason
      // reflects the running window.
      else if (w0set) { verdict = t("cp.verdictInsuff"); reason = t("cp.reasonW0set", { e: w0e }); }
      else { verdict = t("cp.verdictInsuff"); reason = t("cp.reasonInsuff"); }
      var status = r.live ? (r.statusMismatch ? t("status.activeMismatch") : (r.status === "ACTIVE" ? t("status.active") : r.status)) : (r.awaitingData ? t("status.awaiting") : t("status.prep"));
      var cp1c = Math.min(w0e, 10) + " / 10", cp2c = Math.min(w0e, 30) + " / 30", cp3c = Math.min(w0e, 60) + " / 60";
      // Closed in window (E5): closed positions opened at/after W0;
      // "—" while there is no window (lifetime closed is NOT a window count).
      var closedW = "—";
      if (w0set && r.live) {
        closedW = r.closed.filter(function (c) { return Number(c.entry_ts) >= Number(w0.close_ts); }).length + " / 20";
      }
      return "<tr><td class=\"sym\">" + esc(r.meta.name) + "</td><td>" + esc(status) +
        '<td class="num">' + cp1c + '</td><td class="num">' + cp2c + '</td><td class="num">' + cp3c + '</td>' +
        '<td class="num">' + closedW + "</td>" +
        "<td>" + esc(verdict) + "</td><td>" + esc(reason) + "</td></tr>";
    }).join("");
    $("cp-criteria").innerHTML = ["cp.crit1", "cp.crit2", "cp.crit3", "cp.crit4", "cp.crit5", "cp.crit6"]
      .map(function (k) { return "<li>" + esc(t(k)) + "</li>"; }).join("");
  }

  /* ---------------------------------------------------------- section L */
  function explorerRows() {
    var rows = [];
    allDerived().forEach(function (r) {
      if (!r.live) return;
      r.closed.forEach(function (c) {
        rows.push({
          name: r.meta.name, dir: r.meta.dir, rsi: r.meta.rsi, symbol: c.symbol,
          entry: c.entry_price, exit: c.exit_price, exitReason: c.exit_reason === "TP" ? "TP" : "LIQ",
          holding: c.holding_sec != null ? Number(c.holding_sec) : (Number(c.exit_ts) - Number(c.entry_ts)),
          net: Number(usdVal(c.net_pnl_usd, c.net_pnl)), mae: c.mae_pct, mfe: c.mfe_pct,
          regime: regimeOf(c.signal_id) || "UNKNOWN", entryTs: Number(c.entry_ts)
        });
      });
      r.open.forEach(function (p) {
        rows.push({
          name: r.meta.name, dir: r.meta.dir, rsi: r.meta.rsi, symbol: p.symbol,
          entry: p.entry_price, exit: null, exitReason: "OPEN",
          holding: Date.now() / 1000 - Number(p.entry_ts),
          net: Number(usdVal(p.unrealized_pnl_usd, p.unrealized_pnl)), mae: p.mae_pct, mfe: p.mfe_pct,
          regime: regimeOf(p.signal_id) || "UNKNOWN", entryTs: Number(p.entry_ts)
        });
      });
    });
    rows.sort(function (a, b) { return b.entryTs - a.entryTs; });
    return rows;
  }
  function renderExplorer() {
    var sel = $("flt-strategy");
    if (!sel.options.length) {
      sel.innerHTML = '<option value="">—</option>' + PORTFOLIOS.map(function (m) {
        return '<option value="' + esc(m.name) + '">' + esc(m.name) + "</option>";
      }).join("");
      $("flt-rsi").innerHTML = '<option value="">—</option>' +
        '<option value="baseline">Baseline (no RSI)</option>' +
        '<option value=">=70">RSI ≥ 70</option><option value=">=80">RSI ≥ 80</option>' +
        '<option value="<=30">RSI ≤ 30</option><option value="<=20">RSI ≤ 20</option>';
    }
    var fStrat = sel.value, fDir = $("flt-direction").value,
        fSym = $("flt-symbol").value.trim().toUpperCase(),
        fRsi = $("flt-rsi").value,
        fFrom = $("flt-from").value ? new Date($("flt-from").value + "T00:00:00+07:00").getTime() / 1000 : null,
        fTo = $("flt-to").value ? new Date($("flt-to").value + "T23:59:59+07:00").getTime() / 1000 : null,
        fExit = $("flt-exit").value, fRegime = $("flt-regime").value,
        fHolding = $("flt-holding").value;
    var all = explorerRows();
    var rows = all.filter(function (x) {
      if (fStrat && x.name !== fStrat) return false;
      if (fDir && x.dir !== fDir) return false;
      if (fSym && x.symbol.toUpperCase().indexOf(fSym) < 0) return false;
      if (fRsi === "baseline" && x.rsi != null) return false;
      if (fRsi && fRsi !== "baseline" && x.rsi !== fRsi) return false;
      if (fFrom != null && x.entryTs < fFrom) return false;
      if (fTo != null && x.entryTs > fTo) return false;
      if (fExit && x.exitReason !== fExit) return false;
      if (fRegime && x.regime !== fRegime) return false;
      if (fHolding === "lt1h" && !(x.exitReason !== "OPEN" && x.holding < 3600)) return false;
      if (fHolding === "1-4h" && !(x.exitReason !== "OPEN" && x.holding >= 3600 && x.holding < 14400)) return false;
      if (fHolding === "4-12h" && !(x.exitReason !== "OPEN" && x.holding >= 14400 && x.holding < 43200)) return false;
      if (fHolding === "gt12h" && !(x.exitReason !== "OPEN" && x.holding >= 43200)) return false;
      if (fHolding === "open" && x.exitReason !== "OPEN") return false;
      return true;
    });
    $("explorer-count").textContent = t("explorer.count", { n: rows.length, t: all.length });
    $("explorer-empty").hidden = rows.length > 0;
    $("explorer-body").innerHTML = rows.map(function (x) {
      var exitBadge = x.exitReason === "TP" ? '<span class="exit-tp">TP</span>' :
        x.exitReason === "LIQ" ? '<span class="exit-liq">LIQ</span>' : "OPEN";
      return "<tr><td class=\"sym\">" + esc(x.name) + "</td><td class=\"sym\">" + esc(x.symbol) + "</td>" +
        '<td><span class="side-badge side-' + x.dir.toLowerCase() + '">' + esc(t(x.dir === "LONG" ? "dir.long" : "dir.short")) + "</span></td>" +
        '<td class="num">' + esc(price(x.entry)) + '</td><td class="num">' + esc(price(x.exit)) + "</td>" +
        "<td>" + exitBadge + '</td><td class="num">' + esc(fmtHolding(x.holding)) + "</td>" +
        '<td class="num">' + esc(x.exitReason === "OPEN" ? moneySigned(x.net) + " *" : moneySigned(x.net)) + "</td>" +
        '<td class="num">' + (x.mae == null ? "—" : esc(pctPlain(x.mae, 2))) + '</td><td class="num">' + (x.mfe == null ? "—" : esc(pctPlain(x.mfe, 2))) + "</td>" +
        "<td>" + esc(x.regime) + "</td><td>" + esc(fmtWib(x.entryTs)) + "</td></tr>";
    }).join("");
    return rows;
  }
  function exportCsv(rows) {
    var head = ["portfolio", "symbol", "direction", "rsi_filter", "entry_price", "exit_price", "exit_reason", "holding_sec", "net_pnl_usd", "mae_pct", "mfe_pct", "regime", "entry_ts_wib"];
    var lines = [head.join(",")];
    rows.forEach(function (x) {
      lines.push([x.name, x.symbol, x.dir, x.rsi == null ? "baseline" : x.rsi,
        x.entry, x.exit == null ? "" : x.exit, x.exitReason,
        Math.round(x.holding), x.net == null ? "" : Number(x.net).toFixed(4),
        x.mae == null ? "" : x.mae, x.mfe == null ? "" : x.mfe,
        x.regime, fmtWibDate(x.entryTs)].map(function (v) {
        v = String(v == null ? "" : v);
        return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(","));
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = t("explorer.csvName");
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------------------------------------------------------- chrome */
  function renderStatic() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-i18n]"), function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-i18n-html]"), function (el) {
      el.innerHTML = t(el.getAttribute("data-i18n-html"));
    });
    Array.prototype.forEach.call(document.querySelectorAll(".rail-link[data-section]"), function (a) {
      var sp = a.querySelector("span");
      var v = sp ? sp.textContent : t("rail." + a.getAttribute("data-section"));
      a.setAttribute("aria-label", v);
      a.title = v;
    });
    var home = document.querySelector('.rail-link[href="index.html"]');
    if (home) { home.setAttribute("aria-label", t("rail.homeAria")); home.title = t("rail.homeAria"); }
    updateLangButtons();
    refreshMotionToggle();
    renderFootSnapshot();
  }
  /* S5 (3 Des 2026): footer snapshot stamp (AUD-M10) — the same
     snapshot_id as data.json/meta.json, so any page can prove it
     shows the same dataset version as the main page. */
  function renderFootSnapshot() {
    var el = $("foot-snapshot");
    if (!el) return;
    if (META && META.snapshot_id) {
      el.textContent = t("foot.snapshot", { id: META.snapshot_id, t: META.generated_wib || "—" });
    } else {
      el.textContent = "";
    }
  }
  function updateLangButtons() {
    var l = lang();
    Array.prototype.forEach.call(document.querySelectorAll("#lang-switch [data-lang]"), function (btn) {
      var on = btn.getAttribute("data-lang") === l;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    var lbl = document.querySelector(".lang-switch-label");
    if (lbl) lbl.textContent = l === "id" ? "Bahasa" : "Language";
  }
  function setLang(next) {
    if (next !== "id" && next !== "en") return;
    try { localStorage.setItem("raptorLang", next); } catch (e) {}
    document.documentElement.setAttribute("lang", next);
    document.documentElement.dataset.lang = next;
    renderAll();
  }
  var refreshMotionToggle = function () {};
  function initMotionToggle() {
    var btn = $("motion-toggle");
    if (!btn) return;
    refreshMotionToggle = function () {
      var off = false;
      try { off = localStorage.getItem("raptorMotionOff") === "1"; } catch (e) {}
      document.documentElement.classList.toggle("motion-off", off);
      var txt = btn.querySelector(".motion-text");
      if (txt) txt.textContent = t(off ? "motion.off" : "motion.on");
      btn.setAttribute("aria-pressed", String(off));
    };
    btn.addEventListener("click", function () {
      var off = !document.documentElement.classList.contains("motion-off");
      try { localStorage.setItem("raptorMotionOff", off ? "1" : "0"); } catch (e) {}
      refreshMotionToggle();
    });
    refreshMotionToggle();
  }
  function renderAll() {
    renderStatic();
    renderOverview();
    renderStrategies();
    renderChart();
    renderBoard();
    renderLongShort();
    renderRsi();
    renderTp2();
    renderPositions();
    renderRisk();
    renderRegime();
    renderCheckpoints();
    renderExplorer();
  }

  /* ---------------------------------------------------------- load */
  function fetchJson(url) {
    return fetch(url, { cache: "no-store" }).then(function (r) {
      if (r.status === 404) return { missing: true };
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }
  function showError() {
    $("loading").hidden = true;
    $("load-error").hidden = false;
    $("app").hidden = true;
  }
  function load() {
    $("loading").hidden = false;
    $("load-error").hidden = true;
    $("app").hidden = true;
    var jobs = PORTFOLIOS.map(function (m) {
      return fetchJson(m.file).then(function (d) {
        if (d && d.missing) { DATA[m.key] = null; return "missing"; }
        if (d && typeof d === "object" && d.accounts && d.totals) { DATA[m.key] = d; return "live"; }
        DATA[m.key] = null; return "bad";
      }).catch(function () { DATA[m.key] = null; return "error"; });
    });
    var aux = [
      fetchJson("research.json").then(function (d) {
        RESEARCH = (d && !d.missing && typeof d === "object") ? d : null;
        if (RESEARCH && Array.isArray(RESEARCH.signals)) {
          RESEARCH.signals.forEach(function (s) {
            var reg = s && s.regime && s.regime.metrics && s.regime.metrics.btc_regime;
            if (s && s.signal_id && reg) REGIME_BY_SIGNAL[s.signal_id] = reg;
          });
        }
      }).catch(function () { RESEARCH = null; }),
      fetchJson("klines-4h.json").then(function (d) {
        KLINES = (d && !d.missing && typeof d === "object") ? d : {};
      }).catch(function () { KLINES = {}; }),
      fetchJson("meta.json").then(function (d) {
        META = (d && !d.missing && typeof d === "object") ? d : null;
        if (META && typeof META.universe_n === "number") UNIVERSE_N = META.universe_n;
      }).catch(function () { META = null; })
    ];
    Promise.all(jobs.concat(aux)).then(function (results) {
      var states = results.slice(0, PORTFOLIOS.length);
      var anyUsable = states.some(function (s) { return s === "live" || s === "missing"; });
      if (!anyUsable) { showError(); return; }
      $("loading").hidden = true;
      $("load-error").hidden = true;
      $("app").hidden = false;
      renderAll();
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initMotionToggle();
    renderStatic();
    var langBox = $("lang-switch");
    if (langBox) {
      langBox.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-lang]");
        if (btn) setLang(btn.getAttribute("data-lang"));
      });
    }
    $("retry-load").addEventListener("click", load);
    var refreshBtn = $("refresh-data");
    if (refreshBtn) refreshBtn.addEventListener("click", load);
    Array.prototype.forEach.call(document.querySelectorAll("#board-table th[data-sort]"), function (th) {
      th.addEventListener("click", function () {
        var k = th.dataset.sort;
        if (BOARD_SORT.key === k) BOARD_SORT.dir *= -1;
        else { BOARD_SORT.key = k; BOARD_SORT.dir = (k === "name") ? 1 : -1; }
        renderBoard();
      });
    });
    ["flt-strategy", "flt-direction", "flt-symbol", "flt-rsi", "flt-from", "flt-to", "flt-exit", "flt-regime", "flt-holding"].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener("change", renderExplorer);
    });
    var sym = $("flt-symbol");
    if (sym) sym.addEventListener("input", renderExplorer);
    var clear = $("flt-clear");
    if (clear) clear.addEventListener("click", function () {
      ["flt-strategy", "flt-direction", "flt-rsi", "flt-from", "flt-to", "flt-exit", "flt-regime", "flt-holding"].forEach(function (id) { $(id).value = ""; });
      $("flt-symbol").value = "";
      renderExplorer();
    });
    var csv = $("flt-csv");
    if (csv) csv.addEventListener("click", function () { exportCsv(renderExplorer()); });
    load();
  });
})();
