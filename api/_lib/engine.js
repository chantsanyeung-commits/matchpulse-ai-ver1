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
  const hvAtk = (hvs.npxgFor != null ? (0.65 * hAtk + 0.35 * safeNum(hvs.npxgFor, hAtk)) : hAtk) + hPenAddF;
  const hvDef = (hvs.npxgAgainst != null ? (0.65 * hDef + 0.35 * safeNum(hvs.npxgAgainst, hDef)) : hDef) + hPenAddA;
  const avAtk = (avs.npxgFor != null ? (0.65 * aAtk + 0.35 * safeNum(avs.npxgFor, aAtk)) : aAtk) + aPenAddF;
  const avDef = (avs.npxgAgainst != null ? (0.65 * aDef + 0.35 * safeNum(avs.npxgAgainst, aDef)) : aDef) + aPenAddA;

  let lamH = (hvAtk * avDef) / avgH;
  let lamA = (avAtk * hvDef) / avgA;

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
    if (!p || !p.active || p.roleType === "gk") continue;
    const mult = p.replacementGrade === "equal" ? 0.25 : (p.replacementGrade === "cliff" ? 1.35 : 0.80);
    const factor = p.roleType === "bench" ? 0.35 : 1.0;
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

  for (const p of (m.absentPlayers || [])) {
    if (!p || !p.active) continue;
    const mult = p.replacementGrade === "equal" ? 0.25 : (p.replacementGrade === "cliff" ? 1.35 : 0.80);
    const atkD = safeNum(p.atkDelta, 0) * mult;
    const defD = safeNum(p.defDelta, 0) * mult;
    const factor = p.roleType === "bench" ? 0.35 : 1.0;
    if (p.side === "home") { lamH *= (1 + atkD * factor); lamA *= (1 + defD * factor); }
    else { lamA *= (1 + atkD * factor); lamH *= (1 + defD * factor); }
  }

  if (ctx.homeHeavyLegs) { lamH *= 0.96; lamA *= 1.05; }
  if (ctx.awayHeavyLegs) { lamA *= 0.96; lamH *= 1.05; }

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
