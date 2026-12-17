/* ==========================================================================
   api/_lib/leagues.js — 30 HKJC-Offered Competitions across 4 Tiers,
   HK Cantonese Team Name Dictionary & HKT (UTC+8) Date Helpers
   ========================================================================== */

export const LEAGUE_TIERS = [
  { id: "ALL",           label: "🌐 全部馬會賽事" },
  { id: "EU_TOP",        label: "⭐ 歐洲主流＋歐戰" },
  { id: "EU_VALUE",      label: "💎 歐洲次級油水" },
  { id: "EU_CUPS",       label: "🏆 歐洲主要盃賽" },
  { id: "ASIA_AMERICAS", label: "🌏 亞美馬會盤" }
];

// 30 verified HKJC 足智彩 club competitions with valid ESPN public scoreboard slugs
export const TARGET_LEAGUES = [
  // Tier 1: European Top 5 + UEFA Club Competitions (8)
  { code: "PL",   tier: "EU_TOP",        name: "英格蘭超級聯賽", shortName: "英超",   fdCode: "PL",  espnSlug: "eng.1",            oddsKey: "soccer_epl" },
  { code: "SA",   tier: "EU_TOP",        name: "意大利甲組聯賽", shortName: "意甲",   fdCode: "SA",  espnSlug: "ita.1",            oddsKey: "soccer_italy_serie_a" },
  { code: "PD",   tier: "EU_TOP",        name: "西班牙甲組聯賽", shortName: "西甲",   fdCode: "PD",  espnSlug: "esp.1",            oddsKey: "soccer_spain_la_liga" },
  { code: "BL1",  tier: "EU_TOP",        name: "德國甲組聯賽",   shortName: "德甲",   fdCode: "BL1", espnSlug: "ger.1",            oddsKey: "soccer_germany_bundesliga" },
  { code: "FL1",  tier: "EU_TOP",        name: "法國甲組聯賽",   shortName: "法甲",   fdCode: "FL1", espnSlug: "fra.1",            oddsKey: "soccer_france_ligue_one" },
  { code: "CL",   tier: "EU_TOP",        name: "歐洲聯賽冠軍盃", shortName: "歐聯",   fdCode: "CL",  espnSlug: "uefa.champions",   oddsKey: "soccer_uefa_champs_league" },
  { code: "EL",   tier: "EU_TOP",        name: "歐霸盃",         shortName: "歐霸",   fdCode: null,  espnSlug: "uefa.europa",      oddsKey: "soccer_uefa_europa_league" },
  { code: "UECL", tier: "EU_TOP",        name: "歐洲協會聯賽",   shortName: "歐協聯", fdCode: null,  espnSlug: "uefa.europa.conf", oddsKey: "soccer_uefa_europa_conference_league" },

  // Tier 2: High-Edge European Secondary Leagues offered on HKJC (10)
  { code: "ELC",  tier: "EU_VALUE",      name: "英格蘭冠軍聯賽", shortName: "英冠",   fdCode: "ELC", espnSlug: "eng.2",            oddsKey: "soccer_efl_champ" },
  { code: "ELO",  tier: "EU_VALUE",      name: "英格蘭甲組聯賽", shortName: "英甲",   fdCode: null,  espnSlug: "eng.3",            oddsKey: "soccer_england_league1" },
  { code: "DED",  tier: "EU_VALUE",      name: "荷蘭甲組聯賽",   shortName: "荷甲",   fdCode: "DED", espnSlug: "ned.1",            oddsKey: "soccer_netherlands_eredivisie" },
  { code: "PPL",  tier: "EU_VALUE",      name: "葡萄牙超級聯賽", shortName: "葡超",   fdCode: "PPL", espnSlug: "por.1",            oddsKey: "soccer_portugal_primeira_liga" },
  { code: "BPL",  tier: "EU_VALUE",      name: "比利時甲組聯賽", shortName: "比甲",   fdCode: null,  espnSlug: "bel.1",            oddsKey: "soccer_belgium_first_div" },
  { code: "TSL",  tier: "EU_VALUE",      name: "土耳其超級聯賽", shortName: "土超",   fdCode: null,  espnSlug: "tur.1",            oddsKey: "soccer_turkey_super_league" },
  { code: "SPL",  tier: "EU_VALUE",      name: "蘇格蘭超級聯賽", shortName: "蘇超",   fdCode: null,  espnSlug: "sco.1",            oddsKey: "soccer_spl" },
  { code: "BL2",  tier: "EU_VALUE",      name: "德國乙組聯賽",   shortName: "德乙",   fdCode: null,  espnSlug: "ger.2",            oddsKey: "soccer_germany_bundesliga2" },
  { code: "SD",   tier: "EU_VALUE",      name: "西班牙乙組聯賽", shortName: "西乙",   fdCode: null,  espnSlug: "esp.2",            oddsKey: "soccer_spain_segunda_division" },
  { code: "SB",   tier: "EU_VALUE",      name: "意大利乙組聯賽", shortName: "意乙",   fdCode: null,  espnSlug: "ita.2",            oddsKey: "soccer_italy_serie_b" },

  // Tier 3: Major European Domestic Cups offered on HKJC (5)
  { code: "FAC",  tier: "EU_CUPS",       name: "英格蘭足總盃",   shortName: "足總盃", fdCode: null,  espnSlug: "eng.fa",           oddsKey: "soccer_fa_cup" },
  { code: "EFLC", tier: "EU_CUPS",       name: "英格蘭聯賽盃",   shortName: "英聯盃", fdCode: null,  espnSlug: "eng.league_cup",   oddsKey: "soccer_england_efl_cup" },
  { code: "CIT",  tier: "EU_CUPS",       name: "意大利盃",       shortName: "意盃",   fdCode: null,  espnSlug: "ita.coppa_italia", oddsKey: null },
  { code: "CDR",  tier: "EU_CUPS",       name: "西班牙國王盃",   shortName: "國王盃", fdCode: null,  espnSlug: "esp.copa_del_rey", oddsKey: null },
  { code: "DFB",  tier: "EU_CUPS",       name: "德國盃",         shortName: "德國盃", fdCode: null,  espnSlug: "ger.dfb_pokal",    oddsKey: null },

  // Tier 4: Asia-Pacific & Americas HKJC Staples (7)
  { code: "J1",   tier: "ASIA_AMERICAS", name: "日本職業聯賽",   shortName: "日職",   fdCode: null,  espnSlug: "jpn.1",            oddsKey: "soccer_japan_j_league" },
  { code: "ALEA", tier: "ASIA_AMERICAS", name: "澳洲職業聯賽",   shortName: "澳職",   fdCode: null,  espnSlug: "aus.1",            oddsKey: "soccer_australia_aleague" },
  { code: "SAU",  tier: "ASIA_AMERICAS", name: "沙特職業聯賽",   shortName: "沙職",   fdCode: null,  espnSlug: "ksa.1",            oddsKey: null },
  { code: "MLS",  tier: "ASIA_AMERICAS", name: "美國職業聯賽",   shortName: "美職",   fdCode: null,  espnSlug: "usa.1",            oddsKey: "soccer_usa_mls" },
  { code: "LMX",  tier: "ASIA_AMERICAS", name: "墨西哥超級聯賽", shortName: "墨超",   fdCode: null,  espnSlug: "mex.1",            oddsKey: "soccer_mexico_ligamx" },
  { code: "BSA",  tier: "ASIA_AMERICAS", name: "巴西甲組聯賽",   shortName: "巴甲",   fdCode: "BSA", espnSlug: "bra.1",            oddsKey: "soccer_brazil_campeonato" },
  { code: "ARG",  tier: "ASIA_AMERICAS", name: "阿根廷甲組聯賽", shortName: "阿甲",   fdCode: null,  espnSlug: "arg.1",            oddsKey: "soccer_argentina_primera_division" }
];

export const LEAGUE_MAP = Object.fromEntries(TARGET_LEAGUES.map((l) => [l.code, l]));

export const TIER_LEAGUE_CODES = {
  EU_TOP:        TARGET_LEAGUES.filter((l) => l.tier === "EU_TOP").map((l) => l.code),
  EU_VALUE:      TARGET_LEAGUES.filter((l) => l.tier === "EU_VALUE").map((l) => l.code),
  EU_CUPS:       TARGET_LEAGUES.filter((l) => l.tier === "EU_CUPS").map((l) => l.code),
  ASIA_AMERICAS: TARGET_LEAGUES.filter((l) => l.tier === "ASIA_AMERICAS").map((l) => l.code)
};

/**
 * Resolve tier + league filter into a PostgREST query fragment (or empty string for ALL).
 */
export function buildLeagueFilterQuery(leagueParam, tierParam) {
  const lg = String(leagueParam || "ALL").toUpperCase();
  const tier = String(tierParam || "ALL").toUpperCase();

  if (lg && lg !== "ALL" && !lg.startsWith("TIER:")) {
    return `&league_code=eq.${encodeURIComponent(lg)}`;
  }
  const effectiveTier = lg.startsWith("TIER:") ? lg.slice(5) : tier;
  if (effectiveTier && effectiveTier !== "ALL" && TIER_LEAGUE_CODES[effectiveTier]) {
    const list = TIER_LEAGUE_CODES[effectiveTier].map((c) => encodeURIComponent(c)).join(",");
    return `&league_code=in.(${list})`;
  }
  return "";
}

// Common HKJC / Hong Kong Cantonese club names across major HKJC competitions
const TEAM_ZH_HK = {
  // Premier League & EFL
  "arsenal": "阿仙奴", "aston villa": "阿士東維拉", "bournemouth": "般尼茅夫",
  "brentford": "賓福特", "brighton": "白禮頓", "chelsea": "車路士",
  "crystal palace": "水晶宮", "everton": "愛華頓", "fulham": "富咸",
  "ipswich": "葉士域治", "leicester": "李斯特城", "liverpool": "利物浦",
  "manchester city": "曼城", "man city": "曼城", "manchester united": "曼聯", "man utd": "曼聯",
  "newcastle": "紐卡素", "nottingham forest": "諾定咸森林", "southampton": "修咸頓",
  "tottenham": "熱刺", "west ham": "韋斯咸", "wolverhampton": "狼隊", "wolves": "狼隊",
  "leeds": "列斯聯", "burnley": "般尼", "sunderland": "新特蘭", "sheffield united": "錫菲聯",
  "sheffield wednesday": "錫周三", "middlesbrough": "米杜士堡", "norwich": "諾域治",
  "west brom": "西布朗", "coventry": "高雲地利", "watford": "屈福特", "hull": "侯城",
  "birmingham": "伯明翰", "portsmouth": "樸茨茅夫", "derby": "打比郡", "swansea": "史雲斯",
  "cardiff": "卡迪夫城", "millwall": "米禾爾", "stoke": "史篤城", "queens park": "昆士柏流浪",
  "bristol city": "布里斯托城", "preston": "普雷斯頓", "blackburn": "布力般流浪",
  "oxford united": "牛津聯", "wrexham": "域斯咸", "luton": "盧頓", "plymouth": "普利茅夫",
  // Serie A & B
  "inter": "國際米蘭", "internazionale": "國際米蘭", "ac milan": "AC米蘭", "milan": "AC米蘭",
  "juventus": "祖雲達斯", "napoli": "拿玻里", "atalanta": "阿特蘭大",
  "roma": "羅馬", "lazio": "拉素", "fiorentina": "費倫天拿", "bologna": "博洛尼亞",
  "torino": "拖連奴", "udinese": "烏甸尼斯", "genoa": "熱拿亞", "cagliari": "卡利亞里",
  "lecce": "萊切", "sassuolo": "薩斯索羅", "parma": "帕爾馬", "como": "科木",
  "verona": "維羅納", "empoli": "安玻里", "monza": "蒙沙", "venezia": "威尼斯",
  "frosinone": "費辛隆尼", "pisa": "比薩", "cremonese": "克雷莫納", "palermo": "巴勒莫",
  "sampdoria": "森多利亞", "spezia": "史柏斯亞", "bari": "巴里", "salernitana": "沙蘭力坦拿",
  // La Liga & Segunda
  "real madrid": "皇家馬德里", "barcelona": "巴塞隆拿", "atletico madrid": "馬德里體育會",
  "atlético": "馬德里體育會", "athletic club": "畢爾包", "athletic bilbao": "畢爾包",
  "real sociedad": "皇家蘇斯達", "real betis": "貝迪斯", "villarreal": "維拉利爾",
  "sevilla": "西維爾", "valencia": "華倫西亞", "girona": "基羅納", "osasuna": "奧沙辛拿",
  "celta": "切爾達", "mallorca": "馬略卡", "rayo vallecano": "華歷簡奴", "getafe": "基達菲",
  "espanyol": "愛斯賓奴", "alaves": "艾拉維斯", "alavés": "艾拉維斯", "las palmas": "拉斯彭馬斯",
  "leganes": "利根尼斯", "valladolid": "華拉度列", "levante": "利雲特", "elche": "艾爾切",
  "cadiz": "卡迪斯", "almeria": "艾美利亞", "granada": "格蘭納達", "zaragoza": "薩拉戈薩",
  "sporting gijon": "希杭", "oviedo": "奧維多", "racing santander": "桑坦德",
  // Bundesliga & 2. Bundesliga
  "bayern": "拜仁慕尼黑", "dortmund": "多蒙特", "leverkusen": "利華古遜",
  "rb leipzig": "RB萊比錫", "leipzig": "RB萊比錫", "stuttgart": "史特加",
  "frankfurt": "法蘭克福", "freiburg": "弗賴堡", "wolfsburg": "禾夫斯堡",
  "monchengladbach": "慕遜加柏", "mönchengladbach": "慕遜加柏", "werder bremen": "雲達不來梅",
  "hoffenheim": "賀芬咸", "mainz": "緬恩斯", "augsburg": "奧格斯堡", "union berlin": "柏林聯",
  "heidenheim": "海登咸", "bochum": "波琴", "st. pauli": "聖保利", "holstein kiel": "基爾",
  "koln": "科隆", "köln": "科隆", "hamburg": "漢堡", "schalke": "史浩克04",
  "hertha": "哈化柏林", "hannover": "漢諾威", "fortuna dusseldorf": "杜塞爾多夫",
  "nurnberg": "紐倫堡", "kaiserslautern": "凱沙羅頓", "karlsruher": "卡爾斯魯厄", "paderborn": "柏達邦",
  // Ligue 1
  "paris saint": "巴黎聖日耳門", "psg": "巴黎聖日耳門", "marseille": "馬賽",
  "monaco": "摩納哥", "lyon": "里昂", "lille": "里爾", "nice": "尼斯",
  "lens": "朗斯", "rennes": "雷恩", "strasbourg": "史特拉斯堡", "brest": "比斯特",
  "reims": "蘭斯", "toulouse": "圖盧茲", "nantes": "南特", "auxerre": "歐塞爾",
  "angers": "昂熱", "le havre": "勒哈弗爾", "montpellier": "蒙彼利埃", "saint-etienne": "聖伊天",
  // European Secondary & UEFA Regulars
  "ajax": "阿積士", "psv": "PSV燕豪芬", "feyenoord": "飛燕諾", "az alkmaar": "阿爾克馬爾",
  "twente": "川迪", "utrecht": "烏德勒支", "heerenveen": "海倫芬", "nec nijmegen": "奈梅亨",
  "go ahead eagles": "前進伊高斯", "sparta rotterdam": "鹿特丹斯巴達",
  "benfica": "賓菲加", "porto": "波圖", "sporting cp": "士砵亭", "sporting lisbon": "士砵亭",
  "braga": "布拉加", "vitoria": "甘馬雷斯", "famalicao": "法馬利卡奧", "rio ave": "里奧阿維",
  "celtic": "些路迪", "rangers": "格拉斯哥流浪", "aberdeen": "鴨巴甸", "hearts": "赫斯", "hibernian": "喜伯年",
  "club brugge": "布魯日", "anderlecht": "安德列治", "genk": "亨克", "gent": "根特",
  "union saint": "聖基萊斯聯", "antwerp": "安特衛普", "standard liege": "標準列治",
  "galatasaray": "加拉塔沙雷", "fenerbahce": "費倫巴治", "fenerbahçe": "費倫巴治",
  "besiktas": "比錫達斯", "trabzonspor": "特拉布宗", "basaksehir": "巴沙克舒希",
  "olympiacos": "奧林比亞高斯", "paok": "PAOK", "salzburg": "薩爾斯堡", "sturm graz": "格拉茨",
  "shakhtar": "薩克達", "dinamo zagreb": "薩格勒布戴拿模", "slavia prague": "布拉格斯拉維亞",
  "sparta prague": "布拉格斯巴達", "young boys": "年青人", "bodo/glimt": "波杜基林特", "bodø/glimt": "波杜基林特",
  // Asia-Pacific (J1, A-League, Saudi)
  "vissel kobe": "神戶勝利船", "sanfrecce hiroshima": "廣島三箭", "machida zelvia": "町田澤維亞",
  "kashima antlers": "鹿島鹿角", "urawa": "浦和紅鑽", "kawasaki frontale": "川崎前鋒",
  "yokohama f. marinos": "橫濱水手", "gamba osaka": "大阪飛腳", "cerezo osaka": "大阪櫻花",
  "nagoya grampus": "名古屋鯨魚", "fc tokyo": "FC東京", "kashiwa reysol": "柏雷素爾",
  "melbourne city": "墨爾本城", "melbourne victory": "墨爾本勝利", "sydney fc": "悉尼FC",
  "central coast": "中岸水手", "wellington phoenix": "威靈頓鳳凰", "brisbane roar": "布里斯班獅吼",
  "perth glory": "珀斯光輝", "adelaide united": "阿德萊德聯", "western sydney": "西悉尼流浪者",
  "auckland fc": "奧克蘭FC", "macarthur": "麥克阿瑟FC", "newcastle jets": "紐卡素噴射機",
  "al hilal": "希拉爾", "al nassr": "艾納斯", "al ittihad": "伊蒂哈德", "al ahli": "吉達艾阿里",
  // Americas (MLS, Liga MX, Brazil, Argentina)
  "inter miami": "國際邁阿密", "la galaxy": "洛杉磯銀河", "lafc": "洛杉磯FC", "columbus crew": "哥倫布機員",
  "monterrey": "蒙特雷", "club america": "CF阿美利加", "américa": "CF阿美利加", "tigres": "堤格雷斯",
  "cruz azul": "藍十字", "guadalajara": "瓜達拉哈拉", "toluca": "托盧卡", "pumas": "普馬斯",
  "flamengo": "法林明高", "palmeiras": "彭美拉斯", "botafogo": "保地花高", "atletico mineiro": "明尼路",
  "sao paulo": "聖保羅", "são paulo": "聖保羅", "internacional": "國際體育會", "corinthians": "哥連泰斯",
  "gremio": "甘美奧", "grêmio": "甘美奧", "fluminense": "富明尼斯", "cruzeiro": "高士路",
  "river plate": "河床", "boca juniors": "小保加", "racing club": "競賽會", "independiente": "獨立隊", "velez": "沙士菲"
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
