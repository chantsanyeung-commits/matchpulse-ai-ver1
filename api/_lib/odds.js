/* ==========================================================================
   api/_lib/odds.js — Live External Asian Handicap (Spreads) & O/U (Totals)
   Shared parser & fetcher for The Odds API v4 (Pinnacle-first sharp priority).
   ========================================================================== */
import { TARGET_LEAGUES, LEAGUE_MAP, translateTeamName } from "./leagues.js";

const SHARP_BOOK_PRIORITY = [
  "pinnacle",
  "betfair_ex_eu",
  "marathonbet",
  "bet365",
  "onexbet",
  "williamhill",
  "unibet_eu",
  "betsson",
  "nordicbet"
];

const BIG_BOOK_KEYS = new Set([
  "pinnacle", "bet365", "williamhill", "betfair_ex_eu", "unibet_eu", "unibet", "bwin", "ladbrokes_uk", "coral"
]);

export function normTeamTokens(name) {
  const cleaned = String(name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, " ")
    .trim();
  const stop = new Set(["fc", "cf", "sc", "ac", "as", "ss", "us", "rc", "cd", "ud", "sv", "vfl", "vfb", "tsg", "rb", "fk", "sk", "afc", "bc", "1", "1899", "1901", "1904", "1907", "1909", "1963", "de", "la", "el", "club", "calcio", "sport", "united", "city"]);
  const tokens = cleaned.split(/\s+/).filter((t) => t && !stop.has(t));
  return { raw: cleaned.replace(/\s+/g, ""), tokens };
}

export function teamMatchScore(candidateEn, targetEn, targetZh) {
  const c = normTeamTokens(candidateEn);
  const cZh = translateTeamName(candidateEn);
  const tEn = normTeamTokens(targetEn);
  const tZh = String(targetZh || "").trim();

  if (tZh && cZh && (cZh === tZh || cZh.includes(tZh) || tZh.includes(cZh))) return 100;
  if (!c.raw || !tEn.raw) return 0;
  if (c.raw === tEn.raw) return 100;
  if (c.raw.includes(tEn.raw) || tEn.raw.includes(c.raw)) return 85;

  if (c.tokens.length && tEn.tokens.length) {
    let hits = 0;
    for (const tk of tEn.tokens) {
      if (c.tokens.some((ck) => ck === tk || (tk.length >= 4 && (ck.includes(tk) || tk.includes(ck))))) {
        hits++;
      }
    }
    if (hits > 0) return Math.round((hits / Math.max(c.tokens.length, tEn.tokens.length)) * 80);
  }
  return 0;
}

export function findMatchingOddsEvent(events, homeEn, awayEn, homeZh = "", awayZh = "") {
  if (!Array.isArray(events) || !events.length) return null;
  let best = null;
  let bestScore = 0;
  for (const ev of events) {
    const sh = teamMatchScore(ev.home_team, homeEn || homeZh, homeZh);
    const sa = teamMatchScore(ev.away_team, awayEn || awayZh, awayZh);
    if (sh >= 40 && sa >= 40) {
      const total = sh + sa;
      if (total > bestScore) {
        bestScore = total;
        best = ev;
      }
    }
  }
  return best;
}

export function resolveOddsKey(leagueCode, leagueName) {
  const code = String(leagueCode || "").trim().toUpperCase();
  if (code && LEAGUE_MAP[code] && LEAGUE_MAP[code].oddsKey) {
    return { league: LEAGUE_MAP[code], oddsKey: LEAGUE_MAP[code].oddsKey };
  }
  const ln = String(leagueName || "").toLowerCase();
  if (ln) {
    for (const lg of TARGET_LEAGUES) {
      if (!lg.oddsKey) continue;
      if (ln.includes(lg.name.toLowerCase()) || ln.includes(lg.shortName.toLowerCase()) || ln.includes(lg.code.toLowerCase())) {
        return { league: lg, oddsKey: lg.oddsKey };
      }
    }
    if (/英超|premier league/i.test(ln)) return { league: LEAGUE_MAP.PL, oddsKey: "soccer_epl" };
    if (/意甲|serie a/i.test(ln)) return { league: LEAGUE_MAP.SA, oddsKey: "soccer_italy_serie_a" };
    if (/西甲|la liga/i.test(ln)) return { league: LEAGUE_MAP.PD, oddsKey: "soccer_spain_la_liga" };
    if (/德甲|bundesliga(?!\s*2)/i.test(ln)) return { league: LEAGUE_MAP.BL1, oddsKey: "soccer_germany_bundesliga" };
    if (/德乙|2\.\s*bundesliga|bundesliga\s*2/i.test(ln)) return { league: LEAGUE_MAP.BL2, oddsKey: "soccer_germany_bundesliga2" };
    if (/法甲|ligue 1/i.test(ln)) return { league: LEAGUE_MAP.FL1, oddsKey: "soccer_france_ligue_one" };
    if (/荷甲|eredivisie/i.test(ln)) return { league: LEAGUE_MAP.DED, oddsKey: "soccer_netherlands_eredivisie" };
    if (/歐聯|champions league/i.test(ln)) return { league: LEAGUE_MAP.CL, oddsKey: "soccer_uefa_champs_league" };
    if (/歐霸|europa league/i.test(ln)) return { league: LEAGUE_MAP.EL, oddsKey: "soccer_uefa_europa_league" };
    if (/歐協|conference league/i.test(ln)) return { league: LEAGUE_MAP.UECL, oddsKey: "soccer_uefa_europa_conference_league" };
    if (/英冠|championship/i.test(ln)) return { league: LEAGUE_MAP.ELC, oddsKey: "soccer_efl_champ" };
  }
  return { league: null, oddsKey: null };
}

function pickBalancedPair(outcomes, isOverUnder, homeTeamName) {
  if (!Array.isArray(outcomes) || outcomes.length < 2) return null;
  if (isOverUnder) {
    const byPoint = new Map();
    for (const o of outcomes) {
      if (o.point == null || !Number.isFinite(Number(o.point)) || !Number.isFinite(Number(o.price))) continue;
      const pt = Number(o.point);
      const entry = byPoint.get(pt) || { line: pt, over: null, under: null };
      if (String(o.name).toLowerCase() === "over") entry.over = Number(o.price);
      else if (String(o.name).toLowerCase() === "under") entry.under = Number(o.price);
      byPoint.set(pt, entry);
    }
    const complete = Array.from(byPoint.values()).filter((x) => x.over > 1 && x.under > 1);
    if (!complete.length) return null;
    complete.sort((a, b) => Math.abs(a.over - a.under) - Math.abs(b.over - b.under));
    return complete[0];
  } else {
    // Asian Handicap (spreads): match home point = -away point, choose most balanced water pair
    const homes = [];
    const aways = [];
    for (const o of outcomes) {
      if (o.point == null || !Number.isFinite(Number(o.point)) || !Number.isFinite(Number(o.price))) continue;
      if (o.name === homeTeamName) homes.push({ line: Number(o.point), price: Number(o.price) });
      else aways.push({ line: Number(o.point), price: Number(o.price) });
    }
    const pairs = [];
    for (const h of homes) {
      const a = aways.find((x) => Math.abs(x.line + h.line) < 0.01);
      if (a && h.price > 1 && a.price > 1) {
        pairs.push({ line: h.line, home: h.price, away: a.price });
      }
    }
    if (!pairs.length) return null;
    pairs.sort((a, b) => Math.abs(a.home - a.away) - Math.abs(b.home - b.away));
    return pairs[0];
  }
}

function parseBookmakerMarkets(book, homeTeamName, awayTeamName) {
  const markets = Array.isArray(book.markets) ? book.markets : [];
  const h2h = markets.find((m) => m.key === "h2h");
  const spreads = markets.find((m) => m.key === "spreads");
  const totals = markets.find((m) => m.key === "totals");

  let homeWin = null, draw = null, awayWin = null;
  if (h2h && Array.isArray(h2h.outcomes)) {
    for (const o of h2h.outcomes) {
      const pr = Number(o.price);
      if (!Number.isFinite(pr) || pr <= 1) continue;
      if (o.name === homeTeamName) homeWin = pr;
      else if (o.name === awayTeamName) awayWin = pr;
      else if (String(o.name).toLowerCase() === "draw") draw = pr;
    }
  }

  const ah = spreads ? pickBalancedPair(spreads.outcomes, false, homeTeamName) : null;
  const ou = totals ? pickBalancedPair(totals.outcomes, true, homeTeamName) : null;

  const rr = (homeWin && draw && awayWin)
    ? Math.round((100 / (1 / homeWin + 1 / draw + 1 / awayWin)) * 10) / 10
    : null;

  return {
    key: book.key,
    title: book.title || book.key,
    bookType: BIG_BOOK_KEYS.has(book.key) ? "big" : "small",
    lastUpdate: book.last_update || null,
    returnRate: rr,
    homeWin,
    draw,
    awayWin,
    ahLine: ah ? ah.line : null,
    ahHome: ah ? ah.home : null,
    ahAway: ah ? ah.away : null,
    ouLine: ou ? ou.line : null,
    ouOver: ou ? ou.over : null,
    ouUnder: ou ? ou.under : null
  };
}

export function parseOddsApiEvent(item) {
  const books = Array.isArray(item.bookmakers) ? item.bookmakers : [];
  if (!books.length) return null;

  const parsed = books.map((b) => parseBookmakerMarkets(b, item.home_team, item.away_team));

  // Rank bookmakers by sharp priority, then completeness (having spreads + totals + h2h)
  parsed.sort((a, b) => {
    const pa = SHARP_BOOK_PRIORITY.indexOf(a.key);
    const pb = SHARP_BOOK_PRIORITY.indexOf(b.key);
    const ra = pa === -1 ? 99 : pa;
    const rb = pb === -1 ? 99 : pb;
    if (ra !== rb) return ra - rb;
    const ca = (a.homeWin ? 1 : 0) + (a.ahLine != null ? 2 : 0) + (a.ouLine != null ? 2 : 0);
    const cb = (b.homeWin ? 1 : 0) + (b.ahLine != null ? 2 : 0) + (b.ouLine != null ? 2 : 0);
    return cb - ca;
  });

  const best1x2 = parsed.find((b) => b.homeWin && b.draw && b.awayWin) || parsed[0];
  const bestAh = parsed.find((b) => b.ahLine != null && b.ahHome && b.ahAway) || null;
  const bestOu = parsed.find((b) => b.ouLine != null && b.ouOver && b.ouUnder) || null;

  const primaryTitle = (bestAh && bestAh.key === "pinnacle")
    ? "Pinnacle 實時外圍"
    : (best1x2 ? `${best1x2.title} 實時外圍` : "The Odds API 實時外圍");

  const odds = {
    source: primaryTitle,
    homeWin: best1x2 ? best1x2.homeWin : null,
    draw: best1x2 ? best1x2.draw : null,
    awayWin: best1x2 ? best1x2.awayWin : null,
    ahLine: bestAh ? bestAh.ahLine : null,
    ahHome: bestAh ? bestAh.ahHome : null,
    ahAway: bestAh ? bestAh.ahAway : null,
    ouLine: bestOu ? bestOu.ouLine : null,
    ouOver: bestOu ? bestOu.ouOver : null,
    ouUnder: bestOu ? bestOu.ouUnder : null,
    fetchedAt: new Date().toISOString()
  };

  const bookmakers = parsed.slice(0, 6).map((b) => {
    const close1x2 = (b.homeWin && b.draw && b.awayWin)
      ? `${b.homeWin.toFixed(2)} / ${b.draw.toFixed(2)} / ${b.awayWin.toFixed(2)}`
      : null;
    const closeAh = (b.ahLine != null && b.ahHome && b.ahAway)
      ? `${b.ahLine > 0 ? "+" + b.ahLine : b.ahLine} (${b.ahHome.toFixed(2)}/${b.ahAway.toFixed(2)})`
      : null;
    const closeOu = (b.ouLine != null && b.ouOver && b.ouUnder)
      ? `${b.ouLine} (${b.ouOver.toFixed(2)}/${b.ouUnder.toFixed(2)})`
      : null;
    let lean = "實時外圍";
    if (b.homeWin && b.awayWin) {
      if (b.homeWin < b.awayWin - 0.35) lean = "偏主";
      else if (b.awayWin < b.homeWin - 0.35) lean = "偏客";
      else lean = "均勢";
    }
    return {
      name: b.title,
      bookType: b.bookType,
      returnRate: b.returnRate,
      open1x2: null,
      close1x2,
      openAh: null,
      closeAh,
      openOu: null,
      closeOu,
      lean
    };
  });

  return {
    homeTeamEn: item.home_team,
    awayTeamEn: item.away_team,
    commenceTime: item.commence_time || null,
    odds,
    bookmakers
  };
}

export async function fetchLeagueLiveOdds(oddsKey, oddsApiKey) {
  const key = String(oddsApiKey || "").trim();
  if (!key || !oddsKey) return { ok: false, events: [], remainingRequests: null, error: "MISSING_KEY" };

  async function requestMarkets(marketsStr) {
    const url = `https://api.the-odds-api.com/v4/sports/${encodeURIComponent(oddsKey)}/odds/?apiKey=${encodeURIComponent(key)}&regions=eu,uk&markets=${marketsStr}&oddsFormat=decimal`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      const rem = res.headers.get("x-requests-remaining");
      const remainingRequests = rem != null && rem !== "" ? Number(rem) : null;
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        return { ok: false, status: res.status, message: errBody.message || `HTTP ${res.status}`, events: [], remainingRequests };
      }
      const data = await res.json();
      return { ok: true, status: 200, events: Array.isArray(data) ? data : [], remainingRequests };
    } finally {
      clearTimeout(timer);
    }
  }

  let r = await requestMarkets("h2h,spreads,totals");
  if (!r.ok && (r.status === 422 || r.status === 400)) {
    // Some minor leagues/cups may not support spreads on The Odds API -> fallback cleanly to h2h,totals
    r = await requestMarkets("h2h,totals");
  }
  return r;
}
