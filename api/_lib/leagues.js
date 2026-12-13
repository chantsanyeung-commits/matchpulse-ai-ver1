/* ==========================================================================
   api/_lib/leagues.js — 7 Target European Leagues, HK Team Names & HKT Dates
   ========================================================================== */

export const TARGET_LEAGUES = [
  { code: "PL",  name: "英格蘭超級聯賽", shortName: "英超", fdCode: "PL",  espnSlug: "eng.1",          oddsKey: "soccer_epl" },
  { code: "SA",  name: "意大利甲組聯賽", shortName: "意甲", fdCode: "SA",  espnSlug: "ita.1",          oddsKey: "soccer_italy_serie_a" },
  { code: "PD",  name: "西班牙甲組聯賽", shortName: "西甲", fdCode: "PD",  espnSlug: "esp.1",          oddsKey: "soccer_spain_la_liga" },
  { code: "BL1", name: "德國甲組聯賽",   shortName: "德甲", fdCode: "BL1", espnSlug: "ger.1",          oddsKey: "soccer_germany_bundesliga" },
  { code: "FL1", name: "法國甲組聯賽",   shortName: "法甲", fdCode: "FL1", espnSlug: "fra.1",          oddsKey: "soccer_france_ligue_one" },
  { code: "CL",  name: "歐洲聯賽冠軍盃", shortName: "歐聯", fdCode: "CL",  espnSlug: "uefa.champions", oddsKey: "soccer_uefa_champs_league" },
  { code: "EL",  name: "歐霸盃",         shortName: "歐霸", fdCode: null,  espnSlug: "uefa.europa",    oddsKey: "soccer_uefa_europa_league" }
];

export const LEAGUE_MAP = Object.fromEntries(TARGET_LEAGUES.map((l) => [l.code, l]));

// Common HKJC / Hong Kong Cantonese club names for European Top 5 + UCL/UEL
const TEAM_ZH_HK = {
  // Premier League
  "arsenal": "阿仙奴", "aston villa": "阿士東維拉", "bournemouth": "般尼茅夫",
  "brentford": "賓福特", "brighton": "白禮頓", "chelsea": "車路士",
  "crystal palace": "水晶宮", "everton": "愛華頓", "fulham": "富咸",
  "ipswich": "葉士域治", "leicester": "李斯特城", "liverpool": "利物浦",
  "manchester city": "曼城", "man city": "曼城", "manchester united": "曼聯", "man utd": "曼聯",
  "newcastle": "紐卡素", "nottingham forest": "諾定咸森林", "southampton": "修咸頓",
  "tottenham": "熱刺", "west ham": "韋斯咸", "wolverhampton": "狼隊", "wolves": "狼隊",
  "leeds": "列斯聯", "burnley": "般尼", "sunderland": "新特蘭", "sheffield": "錫菲聯",
  // Serie A
  "inter": "國際米蘭", "internazionale": "國際米蘭", "ac milan": "AC米蘭", "milan": "AC米蘭",
  "juventus": "祖雲達斯", "napoli": "拿玻里", "atalanta": "阿特蘭大",
  "roma": "羅馬", "lazio": "拉素", "fiorentina": "費倫天拿", "bologna": "博洛尼亞",
  "torino": "拖連奴", "udinese": "烏甸尼斯", "genoa": "熱拿亞", "cagliari": "卡利亞里",
  "lecce": "萊切", "sassuolo": "薩斯索羅", "parma": "帕爾馬", "como": "科木",
  "verona": "維羅納", "empoli": "安玻里", "monza": "蒙沙", "venezia": "威尼斯",
  "frosinone": "費辛隆尼", "pisa": "比薩", "cremonese": "克雷莫納", "palermo": "巴勒莫",
  // La Liga
  "real madrid": "皇家馬德里", "barcelona": "巴塞隆拿", "atletico madrid": "馬德里體育會",
  "atlético": "馬德里體育會", "athletic club": "畢爾包", "athletic bilbao": "畢爾包",
  "real sociedad": "皇家蘇斯達", "real betis": "貝迪斯", "villarreal": "維拉利爾",
  "sevilla": "西維爾", "valencia": "華倫西亞", "girona": "基羅納", "osasuna": "奧沙辛拿",
  "celta": "切爾達", "mallorca": "馬略卡", "rayo vallecano": "華歷簡奴", "getafe": "基達菲",
  "espanyol": "愛斯賓奴", "alaves": "艾拉維斯", "alavés": "艾拉維斯", "las palmas": "拉斯彭馬斯",
  "leganes": "利根尼斯", "valladolid": "華拉度列", "levante": "利雲特", "elche": "艾爾切",
  // Bundesliga
  "bayern": "拜仁慕尼黑", "dortmund": "多蒙特", "leverkusen": "利華古遜",
  "rb leipzig": "RB萊比錫", "leipzig": "RB萊比錫", "stuttgart": "史特加",
  "frankfurt": "法蘭克福", "freiburg": "弗賴堡", "wolfsburg": "禾夫斯堡",
  "monchengladbach": "慕遜加柏", "mönchengladbach": "慕遜加柏", "werder bremen": "雲達不來梅",
  "hoffenheim": "賀芬咸", "mainz": "緬恩斯", "augsburg": "奧格斯堡", "union berlin": "柏林聯",
  "heidenheim": "海登咸", "bochum": "波琴", "st. pauli": "聖保利", "holstein kiel": "基爾",
  "koln": "科隆", "köln": "科隆", "hamburg": "漢堡",
  // Ligue 1
  "paris saint": "巴黎聖日耳門", "psg": "巴黎聖日耳門", "marseille": "馬賽",
  "monaco": "摩納哥", "lyon": "里昂", "lille": "里爾", "nice": "尼斯",
  "lens": "朗斯", "rennes": "雷恩", "strasbourg": "史特拉斯堡", "brest": "比斯特",
  "reims": "蘭斯", "toulouse": "圖盧茲", "nantes": "南特", "auxerre": "歐塞爾",
  "angers": "昂熱", "le havre": "勒哈弗爾", "montpellier": "蒙彼利埃", "saint-etienne": "聖伊天",
  // UCL / UEL Regulars
  "ajax": "阿積士", "psv": "PSV燕豪芬", "feyenoord": "飛燕諾", "az alkmaar": "阿爾克馬爾",
  "benfica": "賓菲加", "porto": "波圖", "sporting": "士砵亭", "braga": "布拉加",
  "celtic": "些路迪", "rangers": "格拉斯哥流浪", "club brugge": "布魯日", "anderlecht": "安德列治",
  "galatasaray": "加拉塔沙雷", "fenerbahce": "費倫巴治", "fenerbahçe": "費倫巴治", "besiktas": "比錫達斯",
  "olympiacos": "奧林比亞高斯", "paok": "PAOK", "salzburg": "薩爾斯堡", "sturm graz": "格拉茨",
  "shakhtar": "薩克達", "dinamo zagreb": "薩格勒布戴拿模", "slavia prague": "布拉格斯拉維亞",
  "sparta prague": "布拉格斯巴達", "young boys": "年青人", "bodo/glimt": "波杜基林特", "bodø/glimt": "波杜基林特"
};

export function translateTeamName(enName) {
  const raw = String(enName || "").trim();
  if (!raw) return "未知球隊";
  const lower = raw.toLowerCase();
  for (const [key, zh] of Object.entries(TEAM_ZH_HK)) {
    if (lower.includes(key)) return zh;
  }
  return raw;
}

/**
 * Format an ISO UTC timestamp into Hong Kong Time (UTC+8) YYYY-MM-DD date string.
 */
export function toHktDateStr(isoOrDate) {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (!Number.isFinite(d.getTime())) return getTodayHktStr();
  const hktMs = d.getTime() + 8 * 3600 * 1000;
  return new Date(hktMs).toISOString().slice(0, 10);
}

export function getTodayHktStr() {
  return toHktDateStr(new Date());
}

export function shiftDateStr(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}
