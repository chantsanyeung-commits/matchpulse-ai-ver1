# MatchPulse AI — 免費雲端部署與私人使用教學（Vercel + Supabase）

呢份指引會一步步教你點樣喺 **完全唔洗自己電腦裝 Node.js / Git** 嘅情況下，大約 **10 分鐘內** 將套「每日球賽名單＋按需 AI 分析網站」擺上免費雲端，令你可以喺自己部電腦同手機隨時打開私人網址使用！

---

## 步驟 1：免費建立 Supabase 雲端資料庫（約 3 分鐘）

1. 去 [https://supabase.com](https://supabase.com) 免費註冊並登入。
2. 按 **New Project** 建立新專案（名稱隨意，例如 `matchpulse-ai`，地區建議揀 **Singapore** 連線香港最快，設好資料庫密碼並等約 1 分鐘建置完成）。
3. 進入專案後，喺左邊選單撳 **SQL Editor → New query**。
4. 打開本專案嘅 `supabase/schema.sql`，全選複製入去並撳 **Run**（見到 `Success. No rows returned` 就代表已建立 `fixtures` 同 `match_analyses` 兩張表，並已上鎖禁止公眾匿名存取）。
5. 去左邊選單 **Project Settings → API**，記低以下兩個數值：
   - **Project URL**（對應環境變數 `SUPABASE_URL`）
   - **`service_role` secret key**（按 Reveal 複製，對應環境變數 `SUPABASE_SERVICE_ROLE_KEY`——切勿外洩！）

---

## 步驟 2：免費申請 Google Gemini API Key（約 1 分鐘）

1. 去 [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey) 用 Google 帳號登入。
2. 按 **Create API key**，複製產生嘅 Key（以 `AIza...` 開頭，對應環境變數 `GEMINI_API_KEY`）。
3. 系統預設採用 `gemini-3.5-flash-lite` 並啟用按需點擊先分析＋6 小時資料庫快取，個人每日睇 5–10 場波完全慳水。

---

## 步驟 3（選填）：申請足球賽程與外圍賠率免費 Key

> 💡 **唔申請都可以即刻用到！** 就算你暫時留空以下兩條 Key，系統會自動用 ESPN 公開賽程介面幫你抓齊五大聯賽＋歐聯＋歐霸！

- **官方五大聯賽＋歐聯賽程與積分（建議選填）**：去 [https://www.football-data.org/client/register](https://www.football-data.org/client/register) 免費註冊，電郵收到 Token 後填落 `FOOTBALL_DATA_API_KEY`（免費版每日可用約 14,400 次，包當季英超、意甲、西甲、德甲、法甲、歐聯）。
- **外圍賠率自動預載（選填）**：去 [https://the-odds-api.com](https://the-odds-api.com) 免費拿 Key（每月 500 免費 credits），填落 `ODDS_API_KEY`。

---

## 步驟 4：上傳去 GitHub 並免費部署上 Vercel（約 5 分鐘）

1. 登入 [https://github.com](https://github.com)，按右上角 **+ → New repository**。
   - 名稱填 `matchpulse-ai`，**強烈建議揀 Private（私人倉庫）**！
   - 建立後，喺新倉庫頁面撳 **uploading an existing file**，直接將整個 `football-match-predictor` 資料夾裡面嘅檔案及子資料夾（`api/`、`public/`、`supabase/`、`vercel.json`、`package.json`）拖拉上去按 **Commit changes**。
2. 去 [https://vercel.com](https://vercel.com) 用 GitHub 帳號登入。
3. 按 **Add New... → Project**，揀選啱啱建立嘅 `matchpulse-ai` 倉庫按 **Import**。
4. 喺 **Environment Variables** 區塊逐一加入以下環境變數：

| 變數名稱 | 填入內容 | 必填？ |
| :--- | :--- | :--- |
| `SUPABASE_URL` | 步驟 1 嘅 Supabase Project URL | ✅ 必填 |
| `SUPABASE_SERVICE_ROLE_KEY` | 步驟 1 嘅 Supabase `service_role` key | ✅ 必填 |
| `GEMINI_API_KEY` | 步驟 2 嘅 Google AI Studio Key | ✅ 必填 |
| `ACCESS_PIN` | 自訂一組你嘅私人密碼（例如 `882026`） | ⭐ 強烈建議 |
| `FOOTBALL_DATA_API_KEY` | 步驟 3 嘅 football-data.org Token | 選填 |
| `ODDS_API_KEY` | 步驟 3 嘅 The Odds API Key | 選填 |

5. 按 **Deploy**，大約 15–30 秒後就會出現你專屬嘅網址（例如 `https://matchpulse-ai-xxx.vercel.app`）！

---

## 步驟 5：電腦與手機私人日常用法

1. **首次解鎖**：喺你部電腦同手機分別打開你嘅 Vercel 網址，輸入一次你設嘅 `ACCESS_PIN` 並按「🔓 解鎖並記住此裝置」，之後每次打開即直接進入，唔洗重打！
2. **首次同步賽程**：進入首頁後撳一次右上角 **「🔄 同步最新賽程」**，即會即時拉取昨日至未來 7 日嘅英超、意甲、西甲、德甲、法甲、歐聯及歐霸賽程落 Supabase；之後每日香港時間朝早 **09:00** 系統亦會透過 Vercel Cron 自動更新。
3. **手機變成專屬 App**：
   - **iPhone (Safari)**：打開網址 → 按底部「分享」→ **「加入主畫面」**。
   - **Android (Chrome)**：打開網址 → 按右上角選單 → **「加到主畫面 / 安裝應用程式」**。
4. **進階雙重上鎖（可選）**：如想再加多一層保護，可於 Vercel 專案 **Settings → Deployment Protection** 開啟免費嘅 Vercel Authentication，連頁面外殼都必須先登入你嘅 Vercel 帳號先睇到。
