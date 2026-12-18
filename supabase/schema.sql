-- ============================================================================
-- MatchPulse AI — Supabase PostgreSQL Schema
-- 請於 Supabase 網頁後台 -> SQL Editor -> New Query 貼上並按 Run 執行一次即可
-- ============================================================================

-- 1. 每日球賽賽程表 (fixtures)
CREATE TABLE IF NOT EXISTS public.fixtures (
  id TEXT PRIMARY KEY,                          -- 來源唯一 ID (如 fd_501234 或 espn_701234)
  source TEXT NOT NULL DEFAULT 'espn',          -- 資料來源: football-data | espn
  match_date DATE NOT NULL,                     -- 比賽日期 (依香港時間 UTC+8 切分, YYYY-MM-DD)
  kickoff_utc TIMESTAMPTZ NOT NULL,             -- 準確開波 UTC 時間
  league_code TEXT NOT NULL,                    -- PL / SA / PD / BL1 / FL1 / CL / EL
  league_name TEXT NOT NULL,                    -- 聯賽中文名稱 (如 英格蘭超級聯賽)
  matchday TEXT DEFAULT '',                     -- 輪次 (如 第 15 輪 / 聯賽階段)
  home_team TEXT NOT NULL,                      -- 主隊繁體中文／標準名
  away_team TEXT NOT NULL,                      -- 客隊繁體中文／標準名
  home_en TEXT NOT NULL DEFAULT '',             -- 主隊英文原名
  away_en TEXT NOT NULL DEFAULT '',             -- 客隊英文原名
  status TEXT NOT NULL DEFAULT 'SCHEDULED',     -- SCHEDULED / LIVE / FINISHED / POSTPONED
  home_score INTEGER,                           -- 完場／即時主隊入球
  away_score INTEGER,                           -- 完場／即時客隊入球
  basic_meta JSONB NOT NULL DEFAULT '{}'::jsonb,-- 積分榜排名、球場、外圍初盤參考等
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fixtures_date_league
  ON public.fixtures (match_date, league_code);

CREATE INDEX IF NOT EXISTS idx_fixtures_kickoff
  ON public.fixtures (kickoff_utc);

-- 2. 球賽 AI 分析快取與馬會實盤覆寫表 (match_analyses)
CREATE TABLE IF NOT EXISTS public.match_analyses (
  fixture_id TEXT PRIMARY KEY REFERENCES public.fixtures(id) ON DELETE CASCADE,
  analysis_json JSONB NOT NULL,                 -- 完整 v3.8 標準分析 JSON
  hkjc_odds JSONB,                              -- 用戶自填並同步儲存嘅香港馬會實盤賠率
  predicted_score TEXT DEFAULT '',              -- 最熱預測波膽 (如 1-1)
  confidence_score INTEGER,                     -- 系統計算信心指數 (0-100)
  verdict_headline TEXT DEFAULT '',             -- 首選買法摘要 (如 ✅ 首選推薦：全場大 2.5 球)
  model_used TEXT DEFAULT 'gemini-2.5-flash',   -- 模型來源 (gemini-2.5-flash / manual-json)
  analyzed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analyses_analyzed_at
  ON public.match_analyses (analyzed_at DESC);

-- 3. 啟用 Row Level Security (RLS)
-- 因本系統為私人自用網站，全部讀寫統一經由 Vercel 後端以 SERVICE_ROLE_KEY 驗證 ACCESS_PIN 後存取，
-- 不對匿名公眾開放任何直接資料庫讀寫權限，確保 100% 私隱安全。
ALTER TABLE public.fixtures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_analyses ENABLE ROW LEVEL SECURITY;

-- 撤銷匿名與未授權角色嘅預設存取，並明確授權 service_role（供 Vercel 後端存取）
REVOKE ALL ON public.fixtures FROM anon, authenticated;
REVOKE ALL ON public.match_analyses FROM anon, authenticated;
GRANT ALL ON public.fixtures TO service_role;
GRANT ALL ON public.match_analyses TO service_role;
