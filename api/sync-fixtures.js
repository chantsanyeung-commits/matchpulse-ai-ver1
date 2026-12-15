/* ==========================================================================
   GET/POST /api/sync-fixtures — Daily Fixture Sync (Top 5 Leagues + UCL/UEL)
   Primary: football-data.org v4 (PL, SA, PD, BL1, FL1, CL) + ESPN (EL / Fallback)
   Optional: The Odds API enrichment for external 1X2 & Over/Under baseline
   ========================================================================== */
import { sendJson, requirePrivateAccess } from "./_lib/auth.js";
import { isSupabaseConfigured, sbUpsert } from "./_lib/supabase.js";
import { TARGET_LEAGUES, LEAGUE_MAP, translateTeamName, toHktDateStr, getTodayHktStr, shiftDateStr } from "./_lib/leagues.js";

function mapFdStatus(st) {
  if (st === "FINISHED") return "FINISHED";
  if (st === "IN_PLAY" || st === "PAUSED") return "LIVE";
  if (st === "POSTPONED" || st === "CANCELLED" || st === "SUSPENDED") return "POSTPONED";
  return "SCHEDULED";
}

function mapEspnStatus(state) {
  if (state === "post") return "FINISHED";
  if (state === "in") return "LIVE";
  return "SCHEDULED";
}

async function fetchFootballDataFixtures(dateFrom, dateTo) {
  const key = (process.env.FOOTBALL_DATA_API_KEY || "").trim();
  if (!key) return null;

  const codes = TARGET_LEAGUES.filter((l) => l.fdCode).map((l) => l.fdCode).join(",");
  const url = `https://api.football-data.org/v4/matches?competitions=${codes}&dateFrom=${dateFrom}&dateTo=${dateTo}`;
  const res = await fetch(url, {
    headers: { "X-Auth-Token": key }
  });
  if (!res.ok) {
    throw new Error(`football-data.org HTTP ${res.status}`);
  }
  const json = await res.json();
  const matches = Array.isArray(json.matches) ? json.matches : [];

  return matches.map((m) => {
    const code = m.competition?.code || "PL";
    const meta = LEAGUE_MAP[code] || { code, name: m.competition?.name || code };
    const homeEn = m.homeTeam?.name || m.homeTeam?.shortName || "Home";
    const awayEn = m.awayTeam?.name || m.awayTeam?.shortName || "Away";
    const kickoff = m.utcDate || new Date().toISOString();

    return {
      id: `fd_${m.id}`,
      source: "football-data",
      match_date: toHktDateStr(kickoff),
      kickoff_utc: kickoff,
      league_code: meta.code,
      league_name: meta.name,
      matchday: m.matchday ? `第 ${m.matchday} 輪` : (m.stage || ""),
      home_team: translateTeamName(homeEn),
      away_team: translateTeamName(awayEn),
      home_en: homeEn,
      away_en: awayEn,
      status: mapFdStatus(m.status),
      home_score: m.score?.fullTime?.home ?? null,
      away_score: m.score?.fullTime?.away ?? null,
      basic_meta: {
        stage: m.stage || "",
        venue: m.venue || ""
      },
      updated_at: new Date().toISOString()
    };
  });
}

function mapEspnEvent(leagueObj, ev) {
  const comp = (ev.competitions && ev.competitions[0]) || {};
  const teams = Array.isArray(comp.competitors) ? comp.competitors : [];
  const hObj = teams.find((t) => t.homeAway === "home") || teams[0] || {};
  const aObj = teams.find((t) => t.homeAway === "away") || teams[1] || {};
  const homeEn = hObj.team?.displayName || hObj.team?.name || "Home";
  const awayEn = aObj.team?.displayName || aObj.team?.name || "Away";
  const kickoff = ev.date || new Date().toISOString();
  const stState = ev.status?.type?.state || "pre";
  const isFinishedOrLive = stState === "post" || stState === "in";

  return {
    id: `espn_${leagueObj.code}_${ev.id}`,
    source: "espn",
    match_date: toHktDateStr(kickoff),
    kickoff_utc: kickoff,
    league_code: leagueObj.code,
    league_name: leagueObj.name,
    matchday: comp.notes?.[0]?.headline || "",
    home_team: translateTeamName(homeEn),
    away_team: translateTeamName(awayEn),
    home_en: homeEn,
    away_en: awayEn,
    status: mapEspnStatus(stState),
    home_score: isFinishedOrLive && hObj.score != null ? Number(hObj.score) : null,
    away_score: isFinishedOrLive && aObj.score != null ? Number(aObj.score) : null,
    basic_meta: {
      venue: comp.venue?.fullName || "",
      homeRecord: hObj.records?.[0]?.summary || "",
      awayRecord: aObj.records?.[0]?.summary || ""
    },
    updated_at: new Date().toISOString()
  };
}

async function fetchEspnScoreboardParam(slug, dateParam) {
  const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard?dates=${dateParam}&limit=200`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; MatchPulseAI/4.2)" },
      signal: controller.signal
    });
    if (!res.ok) return { ok: false, events: [] };
    const json = await res.json();
    return { ok: true, events: Array.isArray(json.events) ? json.events : [] };
  } catch {
    return { ok: false, events: [] };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchEspnLeagueFixtures(leagueObj, dateFrom, dateTo) {
  // Fetch reliable monthly YYYYMM first (1 call per month).
  // Only fall back to day-by-day YYYYMMDD if monthly HTTP request actually failed (not if league is cleanly in off-season).
  const months = Array.from(new Set([
    dateFrom.slice(0, 7).replace("-", ""),
    dateTo.slice(0, 7).replace("-", "")
  ]));

  let rawEvents = [];
  let hadMonthlyError = false;
  for (const ym of months) {
    const r = await fetchEspnScoreboardParam(leagueObj.espnSlug, ym);
    if (r.ok) rawEvents.push(...r.events);
    else hadMonthlyError = true;
  }

  let mapped = rawEvents
    .map((ev) => mapEspnEvent(leagueObj, ev))
    .filter((r) => r.match_date >= dateFrom && r.match_date <= dateTo);

  if (mapped.length === 0 && hadMonthlyError) {
    const days = [];
    for (let d = 0; d <= 8; d++) {
      const ds = shiftDateStr(dateFrom, d);
      if (ds > dateTo) break;
      days.push(ds.replace(/-/g, ""));
    }
    const dayResults = await Promise.allSettled(
      days.map((ymd) => fetchEspnScoreboardParam(leagueObj.espnSlug, ymd))
    );
    const seen = new Set();
    for (const r of dayResults) {
      if (r.status === "fulfilled" && r.value && r.value.ok) {
        for (const ev of r.value.events) {
          if (seen.has(ev.id)) continue;
          seen.add(ev.id);
          const row = mapEspnEvent(leagueObj, ev);
          if (row.match_date >= dateFrom && row.match_date <= dateTo) {
            mapped.push(row);
          }
        }
      }
    }
  }

  return mapped;
}

async function runInBatches(items, batchSize, worker) {
  const out = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const slice = items.slice(i, i + batchSize);
    const settled = await Promise.allSettled(slice.map(worker));
    out.push(...settled);
  }
  return out;
}

async function fetchExternalOddsMap(leaguesToFetch) {
  const oddsKey = (process.env.ODDS_API_KEY || "").trim();
  if (!oddsKey) return {};
  const map = {};
  for (const lg of leaguesToFetch) {
    if (!lg.oddsKey) continue;
    try {
      const url = `https://api.the-odds-api.com/v4/sports/${lg.oddsKey}/odds/?apiKey=${encodeURIComponent(oddsKey)}&regions=eu&markets=h2h,totals&oddsFormat=decimal`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const arr = await res.json();
      if (!Array.isArray(arr)) continue;
      for (const item of arr) {
        const key = `${lg.code}:${String(item.home_team || "").toLowerCase().slice(0, 6)}`;
        const books = item.bookmakers || [];
        const pin = books.find((b) => b.key === "pinnacle") || books[0];
        if (!pin) continue;
        const h2h = (pin.markets || []).find((mk) => mk.key === "h2h");
        const totals = (pin.markets || []).find((mk) => mk.key === "totals");
        const out = { source: pin.title || "External" };
        if (h2h && Array.isArray(h2h.outcomes)) {
          for (const o of h2h.outcomes) {
            if (o.name === item.home_team) out.homeWin = o.price;
            else if (o.name === item.away_team) out.awayWin = o.price;
            else if (o.name === "Draw") out.draw = o.price;
          }
        }
        if (totals && Array.isArray(totals.outcomes)) {
          const ov = totals.outcomes.find((o) => o.name === "Over");
          const un = totals.outcomes.find((o) => o.name === "Under");
          if (ov) { out.ouLine = ov.point; out.ouOver = ov.price; }
          if (un) { out.ouUnder = un.price; }
        }
        map[key] = out;
      }
    } catch {
      // Optional enrichment; skip errors gracefully
    }
  }
  return map;
}

export default async function handler(req, res) {
  if (!requirePrivateAccess(req, res, { allowCron: true })) return;

  if (!isSupabaseConfigured()) {
    return sendJson(res, 503, {
      ok: false,
      error: "SUPABASE_NOT_CONFIGURED",
      message: "尚未於 Vercel 設定 SUPABASE_URL 與 SUPABASE_SERVICE_ROLE_KEY。"
    });
  }

  try {
    const todayHkt = getTodayHktStr();
    const dateFrom = shiftDateStr(todayHkt, -1);
    const dateTo = shiftDateStr(todayHkt, 7);

    const sourcesUsed = [];
    let allRows = [];

    // 1. Primary: football-data.org v4 (PL, SA, PD, BL1, FL1, CL)
    let fdRows = null;
    if ((process.env.FOOTBALL_DATA_API_KEY || "").trim()) {
      try {
        fdRows = await fetchFootballDataFixtures(dateFrom, dateTo);
        if (fdRows) {
          allRows.push(...fdRows);
          sourcesUsed.push("football-data.org");
        }
      } catch (err) {
        sourcesUsed.push(`football-data-fallback(${err.message})`);
      }
    }

    // 2. ESPN Public Scoreboard: Fetch all 30 HKJC competitions in controlled batches of 10
    const espnTargets = fdRows
      ? TARGET_LEAGUES.filter((l) => !l.fdCode)
      : TARGET_LEAGUES;

    const espnResults = await runInBatches(espnTargets, 10, (lg) => fetchEspnLeagueFixtures(lg, dateFrom, dateTo));
    let espnCount = 0;
    for (const r of espnResults) {
      if (r.status === "fulfilled" && Array.isArray(r.value)) {
        allRows.push(...r.value);
        espnCount += r.value.length;
      }
    }
    if (espnCount > 0 || !fdRows) sourcesUsed.push("espn-public");

    // 3. Optional Odds API enrichment (limit to top-tier + active leagues if key is configured)
    const oddsMap = await fetchExternalOddsMap(TARGET_LEAGUES.slice(0, 12));
    if (Object.keys(oddsMap).length > 0) {
      sourcesUsed.push("the-odds-api");
      for (const row of allRows) {
        const k = `${row.league_code}:${String(row.home_en || "").toLowerCase().slice(0, 6)}`;
        if (oddsMap[k]) {
          row.basic_meta = { ...(row.basic_meta || {}), preOdds: oddsMap[k] };
        }
      }
    }

    // Deduplicate by id before chunked upserting
    const dedup = new Map();
    for (const r of allRows) dedup.set(r.id, r);
    const uniqueRows = Array.from(dedup.values());

    if (uniqueRows.length > 0) {
      for (let i = 0; i < uniqueRows.length; i += 150) {
        await sbUpsert("fixtures", uniqueRows.slice(i, i + 150), "id");
      }
    }

    const byLeague = {};
    for (const r of uniqueRows) {
      byLeague[r.league_code] = (byLeague[r.league_code] || 0) + 1;
    }

    sendJson(res, 200, {
      ok: true,
      dateRange: { dateFrom, dateTo },
      syncedCount: uniqueRows.length,
      byLeague,
      sourcesUsed
    });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: "SYNC_FAILED",
      message: err.message || "賽程同步失敗"
    });
  }
}
