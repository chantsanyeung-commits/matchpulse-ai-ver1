/* ==========================================================================
   api/_lib/engine.js — Server-Side Quantitative Summary Helper (Node 20 ESM)
   Computes exact MatchPulse summary fields (predicted_score, confidence_score,
   verdict_headline) matching public/js/engine.js when saving analyses to DB.
   ========================================================================== */

function safeNum(v, fallback) {
  if (v === "" || v == null) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function poissonPmf(k, lam) {
  let res = Math.exp(-lam);
  for (let i = 1; i <= k; i++) res *= lam / i;
  return res;
}

function buildScoreMatrix(lamH, lamA, rho = -0.05, maxG = 8) {
  const mat = [];
  let sum = 0;
  for (let i = 0; i <= maxG; i++) {
    mat[i] = [];
    const pH = poissonPmf(i, lamH);
    for (let j = 0; j <= maxG; j++) {
      let p = pH * poissonPmf(j, lamA);
      let tau = 1;
      if (i === 0 && j === 0) tau = 1 - lamH * lamA * rho;
      else if (i === 0 && j === 1) tau = 1 + lamH * rho;
      else if (i === 1 && j === 0) tau = 1 + lamA * rho;
      else if (i === 1 && j === 1) tau = 1 - rho;
      p = Math.max(0, p * tau);
      mat[i][j] = p;
      sum += p;
    }
  }
  if (sum > 0) {
    for (let i = 0; i <= maxG; i++) {
      for (let j = 0; j <= maxG; j++) mat[i][j] /= sum;
    }
  }
  return mat;
}

function calcDevig1x2(h, d, a) {
  if (!h || !d || !a || h <= 1 || d <= 1 || a <= 1) return null;
  const ih = 1 / h, id = 1 / d, ia = 1 / a;
  const s = ih + id + ia;
  return { pH: ih / s, pD: id / s, pA: ia / s };
}

function evalMarket(matrix, type, line, side, odds) {
  const N = matrix.length - 1;
  const frac = Math.round((Math.abs(line) % 1) * 100);
  const subLines = (frac === 25 || frac === 75) ? [line - 0.25, line + 0.25] : [line];
  let pFW = 0, pHW = 0, pFL = 0, pHL = 0;
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      const prob = matrix[i][j];
      if (prob <= 0) continue;
      let res = 0;
      for (const sl of subLines) {
        const margin = type === "ah"
          ? (side === "home" ? ((i + sl) - j) : ((j - sl) - i))
          : (side === "over" ? ((i + j) - sl) : (sl - (i + j)));
        if (margin > 1e-6) res += 1;
        else if (margin < -1e-6) res -= 1;
      }
      const avg = res / subLines.length;
      if (avg > 0.75) pFW += prob;
      else if (avg > 0.25) pHW += prob;
      else if (avg < -0.75) pFL += prob;
      else if (avg < -0.25) pHL += prob;
    }
  }
  const cashWinMass = pFW + 0.5 * pHW;
  const cashLossMass = pFL + 0.5 * pHL;
  const isAh75 = (type === "ah" && frac === 75);
  let winMass = cashWinMass;
  let lossMass = cashLossMass;
  if (isAh75 && pHW > 0 && pHL === 0) {
    winMass = pFW + pHW;
    lossMass = pFL;
  } else if (isAh75 && pHL > 0 && pHW === 0) {
    winMass = pFW;
    lossMass = pFL + pHL;
  }
  const effWinRate = (winMass + lossMass) > 0 ? winMass / (winMass + lossMass) : 0.5;
  const ev = (odds && odds > 1.01) ? (winMass * (odds - 1) - lossMass) : null;
  return { type, line, side, pFullWin: pFW, pHalfWin: pHW, pHalfLoss: pHL, pFullLoss: pFL, effWinRate, odds: (odds && odds > 1.01) ? odds : null, ev };
}

function detectPlayerRole(p) {
  if (!p) return "out";
  if (p.roleType === "bench" || p.roleType === "gk" || p.roleType === "out") return p.roleType;
  const st = String(p.status || "") + " " + String(p.reason || "");
  const nm = String(p.name || "");
  if (/門將|龍門|\bGK\b/i.test(nm) && !/後備|替補/.test(String(p.status || ""))) return "gk";
  if (/後備|替補|bench|先坐|跌出正選|未任正選/i.test(st)) return "bench";
  return "out";
}

function detectReplacementGrade(p) {
  if (!p) return "moderate";
  if (p.replacementGrade === "equal" || p.replacementGrade === "moderate" || p.replacementGrade === "cliff") {
    return p.replacementGrade;
  }
  const txt = String(p.reason || "") + " " + String(p.replacementStats || "") + " " + String(p.replacementName || "");
  if (/平替|無縫|實力相若|5\s*撲|零封|梅開二度|前冠軍|經驗豐富|頂級替補/i.test(txt)) return "equal";
  if (/客串|斷崖|18歲|19歲|20歲小將|無經驗|青年軍|被迫|真空|0\s*撲/i.test(txt)) return "cliff";
  return "moderate";
}

function normalizeGkValue(val) {
  if (val === "super") return "super";
  if (val === "backup_proven") return "backup_proven";
  if (val === "backup_weak" || val === "backup") return "backup_weak";
  return "normal";
}

function normalizeWeather(val) {
  const s = String(val == null ? "" : val).trim();
  if (!s || s === "normal") return "normal";
  if (s === "cold_snow" || /cold|snow|freeze|frost|雪|嚴寒|冰凍/i.test(s)) return "cold_snow";
  if (s === "heavy_rain" || /rain|wet|shower|storm|drizzle|雨|濕滑|濕熱/i.test(s)) return "heavy_rain";
  return "normal";
}

function inferPeerTactical(m) {
  const hta = (m && m.handicapTierAnalysis) || {};
  const fav = hta.favoriteVsUnderdogTier || {};
  const dog = hta.underdogVsFavoriteTier || {};
  let favBusBreak = fav.busBreakingAbility;
  if (favBusBreak !== "strong" && favBusBreak !== "medium" && favBusBreak !== "weak") {
    const cov = safeNum(fav.coverPct, 50);
    const txt = String(fav.rating || "") + " " + String(fav.note || "");
    if (cov >= 65 || /破大巴強|穿盤強|大炒/.test(txt)) favBusBreak = "strong";
    else if (cov <= 42 || /破密集弱|偏低|收油|難穿/.test(txt)) favBusBreak = "weak";
    else favBusBreak = "medium";
  }
  let dogStance = dog.tacticalStance;
  if (dogStance !== "park_bus" && dogStance !== "counter_threat" && dogStance !== "open_fight") {
    const hold = safeNum(dog.holdPct, 50);
    const dTxt = String(dog.rating || "") + " " + String(dog.note || "");
    if (/死守|鐵桶|泊大巴|密集防守/.test(dTxt)) dogStance = "park_bus";
    else if (hold <= 25 || /0%守盤|崩盤|對攻|大敗/.test(dTxt)) dogStance = "open_fight";
    else dogStance = "counter_threat";
  }
  return {
    favBusBreak,
    dogStance,
    normalVerified: hta.normalLineupFilterVerified !== false
  };
}

function calcDecayedH2HShift(m) {
  const list = (m && m.h2h && Array.isArray(m.h2h.matches)) ? m.h2h.matches.slice() : [];
  if (!list.length) return 0;
  const refDate = new Date((m && m.matchDate) || Date.now());
  const refMs = Number.isFinite(refDate.getTime()) ? refDate.getTime() : Date.now();
  list.sort((a, b) => {
    const da = new Date(a.date || "2020-01-01").getTime();
    const db = new Date(b.date || "2020-01-01").getTime();
    return (Number.isFinite(db) ? db : 0) - (Number.isFinite(da) ? da : 0);
  });
  const homeName = String((m && m.homeTeam) || "").trim();
  const awayName = String((m && m.awayTeam) || "").trim();
  let sumW = 0, sumGd = 0;
  list.forEach((item, idx) => {
    const sm = String(item.score || "").match(/(\d+)\s*[-:]\s*(\d+)/);
    if (!sm) return;
    const g1 = Number(sm[1]), g2 = Number(sm[2]);
    const d = new Date(item.date || "");
    const ageYears = Number.isFinite(d.getTime()) ? Math.max(0, (refMs - d.getTime()) / (365.25 * 24 * 3600 * 1000)) : (idx * 0.7 + 0.5);
    let timeFactor = 0.08;
    if (ageYears <= 0.5) timeFactor = 1.00;
    else if (ageYears <= 1.0) timeFactor = 0.75;
    else if (ageYears <= 2.0) timeFactor = 0.45;
    else if (ageYears <= 3.0) timeFactor = 0.20;
    const rawWeight = timeFactor * Math.pow(0.88, idx);
    const hStr = String(item.home || "").trim();
    const aStr = String(item.away || "").trim();
    let curHomeGd = g1 - g2;
    if (homeName && hStr && (hStr.includes(homeName) || homeName.includes(hStr))) curHomeGd = g1 - g2;
    else if (homeName && aStr && (aStr.includes(homeName) || homeName.includes(aStr))) curHomeGd = g2 - g1;
    else if (awayName && hStr && (hStr.includes(awayName) || awayName.includes(hStr))) curHomeGd = g2 - g1;
    sumW += rawWeight;
    sumGd += curHomeGd * rawWeight;
  });
  if (sumW <= 0) return 0;
  const weightedHomeGd = sumGd / sumW;
  const wH2h = 0.10 * Math.min(1, sumW / 1.5);
  return Math.max(-0.10, Math.min(0.10, weightedHomeGd * 0.14 * wH2h));
}

export function computeAnalysisSummary(m, hkjcOverride = null) {
  const lp = m.leagueProfile || {};
  const avgH = Math.max(0.6, safeNum(lp.avgHomeXg, 1.48));
  const avgA = Math.max(0.6, safeNum(lp.avgAwayXg, 1.25));

  const hNp = (m.home && m.home.npxgLast10) || {};
  const aNp = (m.away && m.away.npxgLast10) || {};
  const hAtk = safeNum(hNp.npxgFor, safeNum(m.home && m.home.xgFor, 1.40));
  const hDef = safeNum(hNp.npxgAgainst, safeNum(m.home && m.home.xgAgainst, 1.25));
  const aAtk = safeNum(aNp.npxgFor, safeNum(m.away && m.away.xgFor, 1.25));
  const aDef = safeNum(aNp.npxgAgainst, safeNum(m.away && m.away.xgAgainst, 1.30));

  // Half-weight penalty xG calibration (0.50 xG per penalty over L10 sample)
  const PEN_XG_WEIGHT = 0.5;
  const hMatches = Math.max(5, safeNum(hNp.matches, 10));
  const aMatches = Math.max(5, safeNum(aNp.matches, 10));
  const hPenAddF = Math.min(0.40, (Math.max(0, safeNum(hNp.penaltiesFor, 0)) * PEN_XG_WEIGHT) / hMatches);
  const hPenAddA = Math.min(0.40, (Math.max(0, safeNum(hNp.penaltiesAgainst, 0)) * PEN_XG_WEIGHT) / hMatches);
  const aPenAddF = Math.min(0.40, (Math.max(0, safeNum(aNp.penaltiesFor, 0)) * PEN_XG_WEIGHT) / aMatches);
  const aPenAddA = Math.min(0.40, (Math.max(0, safeNum(aNp.penaltiesAgainst, 0)) * PEN_XG_WEIGHT) / aMatches);

  const hvs = (m.home && m.home.venueSplit) || {};
  const avs = (m.away && m.away.venueSplit) || {};
  const hasRealHv = hvs.matches == null || safeNum(hvs.matches, 1) > 0;
  const hasRealAv = avs.matches == null || safeNum(avs.matches, 1) > 0;
  const hVenueF = hasRealHv ? (hvs.npxgFor != null ? safeNum(hvs.npxgFor, hAtk) : (hvs.xgFor != null ? safeNum(hvs.xgFor, hAtk) : null)) : null;
  const hVenueA = hasRealHv ? (hvs.npxgAgainst != null ? safeNum(hvs.npxgAgainst, hDef) : (hvs.xgAgainst != null ? safeNum(hvs.xgAgainst, hDef) : null)) : null;
  const aVenueF = hasRealAv ? (avs.npxgFor != null ? safeNum(avs.npxgFor, aAtk) : (avs.xgFor != null ? safeNum(avs.xgFor, aAtk) : null)) : null;
  const aVenueA = hasRealAv ? (avs.npxgAgainst != null ? safeNum(avs.npxgAgainst, aDef) : (avs.xgAgainst != null ? safeNum(avs.xgAgainst, aDef) : null)) : null;

  const hvAtk = (hVenueF !== null ? (0.65 * hAtk + 0.35 * hVenueF) : hAtk) + hPenAddF;
  const hvDef = (hVenueA !== null ? (0.65 * hDef + 0.35 * hVenueA) : hDef) + hPenAddA;
  const avAtk = (aVenueF !== null ? (0.65 * aAtk + 0.35 * aVenueF) : aAtk) + aPenAddF;
  const avDef = (aVenueA !== null ? (0.65 * aDef + 0.35 * aVenueA) : aDef) + aPenAddA;

  // Baseline-normalized Dixon-Coles attack/defense strengths (matches public/js/engine.js)
  const leagueAvg = (avgH + avgA) / 2;
  const baseHAtk = hVenueF !== null ? (0.65 * leagueAvg + 0.35 * avgH) : leagueAvg;
  const baseADef = aVenueA !== null ? (0.65 * leagueAvg + 0.35 * avgH) : leagueAvg;
  const baseAAtk = aVenueF !== null ? (0.65 * leagueAvg + 0.35 * avgA) : leagueAvg;
  const baseHDef = hVenueA !== null ? (0.65 * leagueAvg + 0.35 * avgA) : leagueAvg;

  let lamH = (hvAtk / baseHAtk) * (avDef / baseADef) * avgH;
  let lamA = (avAtk / baseAAtk) * (hvDef / baseHDef) * avgA;

  const ha = m.homeAdvantageAnalysis || {};
  const openAdj = safeNum(m.tacticalOpennessAdj, 0);
  const ctx = m.contextFactors || {};
  const hFatRaw = safeNum(m.home?.schedule?.fatigueAdj, 0);
  const aFatRaw = safeNum(m.away?.schedule?.fatigueAdj, 0);
  const hFat = (ctx.homeHeavyLegs && hFatRaw < 0) ? 0 : hFatRaw;
  const aFat = (ctx.awayHeavyLegs && aFatRaw < 0) ? 0 : aFatRaw;

  // Prevent double-penalizing injuries between absentPlayers and homeAdvantageAnalysis
  let activeAbsAtkDropH = 0, activeAbsAtkDropA = 0;
  for (const p of (m.absentPlayers || [])) {
    if (!p || !p.active) continue;
    const role = detectPlayerRole(p);
    if (role === "gk") continue;
    const grade = detectReplacementGrade(p);
    const mult = grade === "equal" ? 0.25 : (grade === "cliff" ? 1.35 : 0.80);
    const factor = role === "bench" ? 0.35 : 1.0;
    const effAtkD = safeNum(p.atkDelta, 0) * mult * factor;
    if (effAtkD < 0) {
      if (p.side === "home") activeAbsAtkDropH += effAtkD;
      else activeAbsAtkDropA += effAtkD;
    }
  }
  const haMentionsInjury = /傷|缺陣|缺席|停賽|殘陣|傷兵|少咗|核心缺/.test(String(ha.summary || ""));
  const rawHomeAtkAdj = Math.max(-0.18, Math.min(0.18, safeNum(ha.homeAtkAdj, 0)));
  const rawAwayAtkAdj = Math.max(-0.18, Math.min(0.18, safeNum(ha.awayAtkAdj, 0)));
  const effHomeAtkAdj = (activeAbsAtkDropH <= -0.06 && rawHomeAtkAdj < 0)
    ? (haMentionsInjury ? Math.max(-0.02, rawHomeAtkAdj * 0.25) : Math.max(-0.04, rawHomeAtkAdj * 0.5))
    : rawHomeAtkAdj;
  const effAwayAtkAdj = (activeAbsAtkDropA <= -0.06 && rawAwayAtkAdj < 0)
    ? (haMentionsInjury ? Math.max(-0.02, rawAwayAtkAdj * 0.25) : Math.max(-0.04, rawAwayAtkAdj * 0.5))
    : rawAwayAtkAdj;

  lamH *= (1 + effHomeAtkAdj + openAdj + hFat);
  lamA *= (1 + effAwayAtkAdj + openAdj + aFat);

  // Peer-Tier adjustment (matches default 35% weight in public/js/engine.js)
  const hta = m.handicapTierAnalysis || {};
  const pt = inferPeerTactical(m);
  const effPeerScale = pt.normalVerified ? 1.0 : 0.5;
  const favIsHome = hta.favoriteSide !== "away";
  const favCov = safeNum(hta.favoriteVsUnderdogTier?.coverPct, 50);
  const dogHold = safeNum(hta.underdogVsFavoriteTier?.holdPct, 50);
  let favAdj = ((favCov - 50) / 100) * 0.16;
  let dogAdj = ((dogHold - 50) / 100) * 0.12;
  if (pt.favBusBreak === "strong") favAdj += 0.06;
  else if (pt.favBusBreak === "weak") favAdj -= 0.07;
  if (pt.dogStance === "park_bus") { favAdj -= 0.07; dogAdj -= 0.05; }
  else if (pt.dogStance === "counter_threat") { favAdj -= 0.03; dogAdj += 0.06; }
  else if (pt.dogStance === "open_fight") { favAdj += 0.08; dogAdj += 0.04; }
  const clampedFavMult = Math.max(0.84, Math.min(1.18, 1 + favAdj * effPeerScale));
  const clampedDogMult = Math.max(0.84, Math.min(1.18, 1 + dogAdj * effPeerScale));
  if (favIsHome) { lamH *= clampedFavMult; lamA *= clampedDogMult; }
  else { lamA *= clampedFavMult; lamH *= clampedDogMult; }

  // Time-Decayed H2H (max 10% weight)
  const h2hShift = calcDecayedH2HShift(m);
  if (h2hShift !== 0) {
    lamH *= (1 + h2hShift);
    lamA *= (1 - h2hShift);
  }

  // Absent Players & Replacement VORP (full parity with public/js/engine.js)
  let hasActiveWeakGkH = false, hasActiveWeakGkA = false;
  for (const p of (m.absentPlayers || [])) {
    if (!p || !p.active) continue;
    const role = detectPlayerRole(p);
    const grade = detectReplacementGrade(p);
    const mult = grade === "equal" ? 0.25 : (grade === "cliff" ? 1.35 : 0.80);
    const atkD = safeNum(p.atkDelta, 0) * mult;
    const defD = safeNum(p.defDelta, 0) * mult;
    if (role === "gk") {
      const gkPen = grade === "equal" ? 0.01 : (grade === "cliff" ? Math.max(0.14, defD) : Math.max(0.08, defD));
      if (grade !== "equal") {
        if (p.side === "home") hasActiveWeakGkH = true;
        else hasActiveWeakGkA = true;
      }
      if (p.side === "home") lamA *= (1 + gkPen);
      else lamH *= (1 + gkPen);
    } else {
      const factor = role === "bench" ? 0.35 : 1.0;
      if (p.side === "home") { lamH *= (1 + atkD * factor); lamA *= (1 + defD * factor); }
      else { lamA *= (1 + atkD * factor); lamH *= (1 + defD * factor); }
    }
  }

  const homeGk = normalizeGkValue(ctx.homeGk);
  const awayGk = normalizeGkValue(ctx.awayGk);
  if (homeGk === "backup_weak" && !hasActiveWeakGkH) lamA *= 1.12;
  else if (homeGk === "super") lamA *= 0.90;
  if (awayGk === "backup_weak" && !hasActiveWeakGkA) lamH *= 1.12;
  else if (awayGk === "super") lamH *= 0.90;

  if (ctx.homeLookahead) lamH *= 0.95;
  if (ctx.awayLookahead) lamA *= 0.95;
  if (ctx.homeHeavyLegs) { lamH *= 0.96; lamA *= 1.05; }
  if (ctx.awayHeavyLegs) { lamA *= 0.96; lamH *= 1.05; }
  if (ctx.relocatedHome) { lamH *= 0.94; lamA *= 1.04; }
  if (ctx.homeZeroDm) lamA *= 1.14;
  if (ctx.awayZeroDm) lamH *= 1.14;

  const weatherNorm = normalizeWeather(ctx.weather);
  if (weatherNorm === "cold_snow") { lamH *= 0.88; lamA *= 0.88; }
  else if (weatherNorm === "heavy_rain") { lamH *= 0.96; lamA *= 0.96; }

  const ext = m.externalOdds || {};
  const devig = calcDevig1x2(ext.homeWin, ext.draw, ext.awayWin);
  if (devig) {
    const tot = lamH + lamA;
    const extShareH = devig.pH + 0.5 * devig.pD;
    const blendedH = (lamH / Math.max(0.01, tot)) * 0.70 + extShareH * 0.30;
    lamH = tot * Math.max(0.12, Math.min(0.88, blendedH));
    lamA = tot * Math.max(0.12, Math.min(0.88, 1 - blendedH));
  }

  lamH = Math.max(0.15, Math.min(5.5, lamH));
  lamA = Math.max(0.15, Math.min(5.5, lamA));
  const mat = buildScoreMatrix(lamH, lamA, safeNum(lp.rho, -0.05), 8);

  let bestScore = { label: "1-1", p: 0 };
  for (let i = 0; i <= 5; i++) {
    for (let j = 0; j <= 5; j++) {
      if (mat[i][j] > bestScore.p) {
        bestScore = { label: `${i}-${j}`, p: mat[i][j] };
      }
    }
  }

  const odds = hkjcOverride || m.hkjcOdds || ext || {};
  const ahLine = odds.ahLine != null ? safeNum(odds.ahLine, 0) : safeNum(ext.ahLine, 0);
  const ouLine = odds.ouLine != null ? safeNum(odds.ouLine, 2.5) : safeNum(ext.ouLine, 2.5);

  const cands = [
    evalMarket(mat, "ah", ahLine, "home", safeNum(odds.ahHome, safeNum(ext.ahHome, null))),
    evalMarket(mat, "ah", ahLine, "away", safeNum(odds.ahAway, safeNum(ext.ahAway, null))),
    evalMarket(mat, "ou", ouLine, "over", safeNum(odds.ouOver, safeNum(ext.ouOver, null))),
    evalMarket(mat, "ou", ouLine, "under", safeNum(odds.ouUnder, safeNum(ext.ouUnder, null)))
  ];

  cands.sort((a, b) => {
    const sa = (a.ev !== null ? a.ev * 100 : 0) + (a.effWinRate - 0.5) * 80;
    const sb = (b.ev !== null ? b.ev * 100 : 0) + (b.effWinRate - 0.5) * 80;
    return sb - sa;
  });

  const top = cands[0];
  let headline = "⚖️ 盤口均衡・審慎觀望";
  let conf = Math.round(Math.max(35, Math.min(92, 55 + (top.effWinRate - 0.5) * 140 + (top.ev ? top.ev * 120 : 0))));

  if (top.ev !== null && top.ev <= 0 && top.effWinRate < 0.56) {
    headline = "🚫 建議唔下注 (NO BET)";
    conf = Math.min(44, conf);
  } else if (top.type === "ah") {
    const team = top.side === "home" ? m.homeTeam : m.awayTeam;
    const ln = top.side === "home" ? ahLine : -ahLine;
    headline = `🎯 全場讓球：${team} (${ln > 0 ? "+" + ln : ln})`;
  } else {
    headline = `⚽ 全場大小球：${top.side === "over" ? "大" : "細"} ${ouLine} 球`;
  }

  return {
    predicted_score: bestScore.label,
    confidence_score: conf,
    verdict_headline: headline
  };
}
