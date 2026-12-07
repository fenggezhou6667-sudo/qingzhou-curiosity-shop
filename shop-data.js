export const SOLAR_TERMS = [
  { name: '小寒', month: 1, day: 5, pentad: '雁北乡 / 鹊始巢 / 雉雊', mood: '岁暮天寒，围炉煮茗' },
  { name: '大寒', month: 1, day: 20, pentad: '鸡始乳 / 征鸟厉疾 / 水泽腹坚', mood: '坚冰深处，春意已生' },
  { name: '立春', month: 2, day: 4, pentad: '东风解冻 / 蛰虫始振 / 鱼陟负冰', mood: '东风解冻，春山可望' },
  { name: '雨水', month: 2, day: 19, pentad: '獭祭鱼 / 鸿雁来 / 草木萌动', mood: '随风潜入夜，润物细无声' },
  { name: '惊蛰', month: 3, day: 5, pentad: '桃始华 / 仓庚鸣 / 鹰化为鸠', mood: '春雷初响，万物舒荣' },
  { name: '春分', month: 3, day: 20, pentad: '玄鸟至 / 雷乃发声 / 始电', mood: '昼夜均分，草长莺飞' },
  { name: '清明', month: 4, day: 4, pentad: '桐始华 / 田鼠化为鴽 / 虹始见', mood: '风清景明，万物皆显' },
  { name: '谷雨', month: 4, day: 20, pentad: '萍始生 / 鸣鸠拂其羽 / 戴胜降于桑', mood: '雨生百谷，暮春将歇' },
  { name: '立夏', month: 5, day: 5, pentad: '蝼蝈鸣 / 蚯蚓出 / 王瓜生', mood: '绿树阴浓夏日长' },
  { name: '小满', month: 5, day: 21, pentad: '苦菜秀 / 靡草死 / 麦秋至', mood: '江河渐满，小得盈满' },
  { name: '芒种', month: 6, day: 5, pentad: '螳螂生 / 鵙始鸣 / 反舌无声', mood: '青梅煮酒，麦浪翻金' },
  { name: '夏至', month: 6, day: 21, pentad: '鹿角解 / 蜩始鸣 / 半夏生', mood: '日北至，日长之至' },
  { name: '小暑', month: 7, day: 7, pentad: '温风至 / 蟋蟀居壁 / 鹰始挚', mood: '荷风送香，竹露滴清' },
  { name: '大暑', month: 7, day: 23, pentad: '腐草为萤 / 土润溽暑 / 大雨时行', mood: '雷雨骤歇，流萤染夏' },
  { name: '立秋', month: 8, day: 7, pentad: '凉风至 / 白露生 / 寒蝉鸣', mood: '一叶梧桐，天下知秋' },
  { name: '处暑', month: 8, day: 23, pentad: '鹰乃祭鸟 / 天地始肃 / 禾乃登', mood: '暑向此时退，秋从此处生' },
  { name: '白露', month: 9, day: 7, pentad: '鸿雁来 / 玄鸟归 / 群鸟养羞', mood: '露从今夜白，月是故乡明' },
  { name: '秋分', month: 9, day: 23, pentad: '雷始收声 / 蛰虫坯户 / 水始涸', mood: '碧云天，秋色连波' },
  { name: '寒露', month: 10, day: 8, pentad: '鸿雁来宾 / 雀入大水为蛤 / 菊有黄华', mood: '秋深露重，菊有黄华' },
  { name: '霜降', month: 10, day: 23, pentad: '豺乃祭兽 / 草木黄落 / 蛰虫咸俯', mood: '气肃而凝，露结为霜' },
  { name: '立冬', month: 11, day: 7, pentad: '水始冰 / 地始冻 / 雉入大水为蜃', mood: '冬水初凝，静室宜读' },
  { name: '小雪', month: 11, day: 22, pentad: '虹藏不见 / 天气上升 / 闭塞成冬', mood: '晚来天欲雪，能饮一杯无' },
  { name: '大雪', month: 12, day: 7, pentad: '鹖鴠不鸣 / 虎始交 / 荔挺出', mood: '千山素裹，独钓寒江' },
  { name: '冬至', month: 12, day: 22, pentad: '蚯蚓结 / 麋角解 / 水泉动', mood: '阳气始萌，日南至' }
];

export const HERBARIUM_SAMPLES = [
  { tag: '雨后青苔', latin: 'Bryophyta · Noctis Imber', place: '旧墙隅与石阶阴面', note: '机器识别为「高湿度地表附生绿斑（置信度 0.91）」；人却记住了雨停后空气里微苦的泥土腥气，和一整个缓慢下来的下午。', verse: '阶前不语承残滴，替旧墙根记岁年。' },
  { tag: '九月梧桐', latin: 'Platanus · Autumnus Mensura', place: '秋风初起的街角', note: '机器提取出「掌状裂叶、边缘锯齿、褐化率 64%」；人拾起它蜷曲的叶脉，觉得那是一把丈量过彤云与远星的旧罗盘。', verse: '叶脉如尺量秋色，留得晴空一寸光。' },
  { tag: '晚霞与桂子', latin: 'Osmanthus · Vespera Aura', place: '暮色将合的江岸小城', note: '机器将气味分子归入「芳樟醇与紫罗兰酮簇」；人却在晚风里听见了客家乡音与采茶回响。', verse: '金粟微茫随水远，半城暮色半城香。' },
  { tag: '山谷雾松', latin: 'Pinus · Nebula Montis', place: '高海拔寒林与乱石间', note: '机器标注为「针叶林冠层低能见度样本」；人在雾海与铁索旁停下脚步，觉得树与树之间的空白才是最好的停留处。', verse: '雾锁寒松千嶂静，人行云外第几峰。' }
];

export const DEFAULT_RIVER_WISHES = [
  { id: 'w-1', text: '在暮色向日葵花海的小木屋前看了一会萤火虫，很治愈', stamp: '🌻', date: '昨夜', cheers: 18 },
  { id: 'w-2', text: '今天下定决心换座城市生活，愿顺水行舟', stamp: '⛵', date: '2天前', cheers: 24 },
  { id: 'w-3', text: '偷偷摸了摸屋檐上打呼噜的小猫，爪爪好软', stamp: '🐾', date: '3天前', cheers: 36 },
  { id: 'w-4', text: '夜深了，来光河边散散心。愿所有人都能睡个好觉', stamp: '🌙', date: '4天前', cheers: 42 },
  { id: 'w-5', text: '掌柜的，上一壶热龙井，今日摸鱼无罪', stamp: '🍵', date: '5天前', cheers: 15 },
  { id: 'w-6', text: '在《墨檐》里读到了乡愁。倚山水暖风走过', stamp: '🏮', date: '6天前', cheers: 29 }
];

export const PLACES_22 = [
  { index: 0, name: '玉林', group: '华南', hasDirectPoem: true },
  { index: 1, name: '北海', group: '华南', hasDirectPoem: false },
  { index: 2, name: '南宁', group: '华南', hasDirectPoem: false },
  { index: 3, name: '防城港', group: '华南', hasDirectPoem: false },
  { index: 4, name: '贵港', group: '华南', hasDirectPoem: false },
  { index: 5, name: '贵阳', group: '西南', hasDirectPoem: false },
  { index: 6, name: '昆明', group: '西南', hasDirectPoem: false },
  { index: 7, name: '丽江', group: '西南', hasDirectPoem: false },
  { index: 8, name: '大理', group: '西南', hasDirectPoem: false },
  { index: 9, name: '武汉', group: '华中', hasDirectPoem: false },
  { index: 10, name: '长沙', group: '华中', hasDirectPoem: false },
  { index: 11, name: '张家界', group: '华中', hasDirectPoem: false },
  { index: 12, name: '杭州', group: '华东', hasDirectPoem: false },
  { index: 13, name: '苏州', group: '华东', hasDirectPoem: true },
  { index: 14, name: '无锡', group: '华东', hasDirectPoem: false },
  { index: 15, name: '上海', group: '华东', hasDirectPoem: true },
  { index: 16, name: '济南', group: '华东', hasDirectPoem: false },
  { index: 17, name: '郑州', group: '中原与西北', hasDirectPoem: false },
  { index: 18, name: '洛阳', group: '中原与西北', hasDirectPoem: false },
  { index: 19, name: '华阴', group: '中原与西北', hasDirectPoem: true },
  { index: 20, name: '西安', group: '中原与西北', hasDirectPoem: false },
  { index: 21, name: '北京', group: '华北', hasDirectPoem: false }
];

export const CITY_MEMORIES = {
  '上海': { hydro: '长江入海口 · 黄浦江与吴淞江交汇', desc: '黄浦江畔的立桥、高厦与梧桐街区。从「欎外」奔赴「沪中」，《墨檐》七篇、《挽岚》四篇与六首长短句皆诞生于此。', workSlug: 'still-water', photoIdx: 0, soundTag: '江潮晚钟', soundKind: 'water' },
  '玉林': { hydro: '南流江与北流河流域 · 桂东南丘陵盆地', desc: '岭南桂东南的故地与起点。郁江支脉与南流江水滋养的烟火小城，收录了从旧旅、夏晚、暮霭到古言与《清平乐》的多首诗篇。', workSlug: 'long-afternoon', photoIdx: 0, soundTag: '岭南暮雨', soundKind: 'forest' },
  '苏州': { hydro: '太湖流域 · 江南运河水网', desc: '姑苏云泽、水巷与晚花笛声。在江南初冬的梧桐舟与荻花箫声里，写下了《初冬即兴（其一）·昆曲》。', workSlug: 'still-water', photoIdx: 0, soundTag: '姑苏水韵', soundKind: 'water' },
  '华阴': { hydro: '秦岭太华北麓 · 渭河入黄口', desc: '西岳华山脚下、渭水汇入黄河之地。曾在秋雨寒风的夜色里拄杖攀登太华绝险，于孤灯铁索间写下《夜登华山记》。', workSlug: 'still-water', photoIdx: 1, soundTag: '太华松涛', soundKind: 'mountain' },
  '南宁': { hydro: '珠江水系 · 郁江（邕江）河谷', desc: '绿城水岸与邕江晚风。顺郁江东去可抵贵港与桂东南故地，是一路向南与向西行旅的枢纽。', nearPoemCity: '玉林', workSlug: 'long-afternoon', photoIdx: 1, soundTag: '邕江木叶', soundKind: 'forest' },
  '北海': { hydro: '北部湾畔 · 南流江入海口南翼', desc: '北部湾畔的潮声、银滩与晚风。向南望去是蔚蓝天海与深褐礁岸，留存着南方海岸线的呼吸感。', nearPoemCity: '玉林', workSlug: 'still-water', photoIdx: 0, soundTag: '银滩海风', soundKind: 'coastal' },
  '防城港': { hydro: '十万大山南麓 · 北部湾深水港湾', desc: '山海相接的边境港湾，海风掠过湿润的岸线与红树林，留下一段安静的南方海岸记忆。', nearPoemCity: '玉林', workSlug: 'still-water', photoIdx: 0, soundTag: '十万海潮', soundKind: 'coastal' },
  '贵港': { hydro: '西江黄金水道 · 郁江与黔江交汇', desc: '西江水系流经的荷城，与毗邻的玉林、南宁同属桂东南至桂中的熟悉风土。', nearPoemCity: '玉林', workSlug: 'long-afternoon', photoIdx: 0, soundTag: '荷塘晚蝉', soundKind: 'forest' },
  '杭州': { hydro: '钱塘江畔 · 西子湖与京杭运河南端', desc: '湖山与晚榭相映的江南城池。秋夜微凉时，木樨香气与水岸灯影总与沪苏一带的江南行迹相连。', nearPoemCity: '苏州', workSlug: 'still-water', photoIdx: 0, soundTag: '西湖夜棹', soundKind: 'water' },
  '无锡': { hydro: '太湖北岸 · 江南古运河水道', desc: '太湖水畔的温润一驿，紧邻苏州，水岸与春风串联起太湖至吴淞江的江南旅途。', nearPoemCity: '苏州', workSlug: 'still-water', photoIdx: 0, soundTag: '太湖渔歌', soundKind: 'water' },
  '济南': { hydro: '黄河下游南岸 · 泰山北麓泉域', desc: '南依泰山、北临黄河的泉城。在由南向北跨越黄河的旅途中，记下了泉石与清寒晨风。', nearPoemCity: '上海', workSlug: 'shape-of-light', photoIdx: 1, soundTag: '清泉漱石', soundKind: 'water' },
  '西安': { hydro: '关中平原 · 渭河南岸、秦岭北麓', desc: '八水绕长安的古都风烟，向东沿秦岭北麓即达华阴与西岳太华山，是夜登华山前的重要驿站。', nearPoemCity: '华阴', workSlug: 'shape-of-light', photoIdx: 0, soundTag: '古都暮鼓', soundKind: 'bell' },
  '洛阳': { hydro: '黄河中游南岸 · 伊洛河盆地', desc: '伊洛河畔、崤函古道东端的千年古都，与华阴、西安同处黄河与渭洛水系串联的中原走廊。', nearPoemCity: '华阴', workSlug: 'shape-of-light', photoIdx: 1, soundTag: '伊洛风铃', soundKind: 'bell' },
  '郑州': { hydro: '黄河中下游分界 · 中原腹地', desc: '黄河之滨的中原交汇驿站，南来北往的列车在此停靠，把江南、岭南与关中的旅途织成网络。', nearPoemCity: '华阴', workSlug: 'shape-of-light', photoIdx: 0, soundTag: '大河长风', soundKind: 'mountain' },
  '武汉': { hydro: '长江中游 · 汉江入江口与江汉平原', desc: '大江东去、汉水来汇的百湖江城。在浩荡长江风浪与夜色灯火之间，感受过楚天山河之阔。', nearPoemCity: '上海', workSlug: 'still-water', photoIdx: 0, soundTag: '江城夜笛', soundKind: 'water' },
  '长沙': { hydro: '湘江下游 · 洞庭湖水系南翼', desc: '湘江北去、岳麓山映衬的星城夜色，热烈的人间烟火与旧友欢聚的笑谈都在此定格。', nearPoemCity: '玉林', workSlug: 'long-afternoon', photoIdx: 1, soundTag: '岳麓秋叶', soundKind: 'forest' },
  '张家界': { hydro: '武陵山脉腹地 · 澧水发源地', desc: '奇峰千仞、云海吞吐的武陵山脉。薄雾漫过石英砂岩峰林时，天地如同一幅未干的青墨山水。', nearPoemCity: '玉林', workSlug: 'still-water', photoIdx: 1, soundTag: '武陵云壑', soundKind: 'mountain' },
  '贵阳': { hydro: '云贵高原东斜坡 · 乌江流域与苗岭', desc: '黔中群山环抱的凉爽夏夜，林城多雨的屋檐与青苔，是西南行旅中安静的一站。', nearPoemCity: '玉林', workSlug: 'long-afternoon', photoIdx: 0, soundTag: '林城夜雨', soundKind: 'forest' },
  '昆明': { hydro: '云贵高原滇池盆地 · 金沙江与南盘江分水岭', desc: '高原澄澈的阳光与四季不败的花木，滇池云影低垂，风里带着西南特有的疏朗。', nearPoemCity: '玉林', workSlug: 'still-water', photoIdx: 0, soundTag: '滇池鸥风', soundKind: 'coastal' },
  '大理': { hydro: '横断山脉南延 · 点苍山与洱海盆地', desc: '苍山十九峰与洱海月光交汇之地。风吹过坝子与古镇屋檐，时间在这里变得格外轻缓。', nearPoemCity: '玉林', workSlug: 'still-water', photoIdx: 0, soundTag: '洱海苍风', soundKind: 'coastal' },
  '丽江': { hydro: '横断山脉腹地 · 金沙江虎跳峡大拐弯', desc: '玉龙雪山脚下、长江上游金沙江急转东流之处，抬头可见高原夜空里格外清亮的星河。', nearPoemCity: '玉林', workSlug: 'still-water', photoIdx: 1, soundTag: '雪山清籁', soundKind: 'mountain' },
  '北京': { hydro: '太行山与燕山交汇 · 华北平原北端', desc: '太行北端与燕山怀抱的北国都城。站在高处回望来路，万里山河与南北风物尽收眼底。', nearPoemCity: '华阴', workSlug: 'shape-of-light', photoIdx: 1, soundTag: '北国钟磬', soundKind: 'bell' }
};

export const LAB_SLUG_ALIAS = {
  herbarium: 'machine-herbarium',
  'topo-sound': 'memory-map'
};

export const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const archive = () => window.ARCHIVE || { works: [], images: {}, notes: [], labs: [] };

export function imgSrc(key, size = 640) {
  const img = archive().images[key];
  if (!img) return './assets/lake-640.jpg';
  const file = img.file || key;
  return `./assets/${file}-${size}.jpg`;
}

export const WEATHER_MODES = {
  auto: { id: 'auto', label: '随节气', icon: '✦' },
  snow: { id: 'snow', label: '飞雪', icon: '❄' },
  rain: { id: 'rain', label: '烟雨', icon: '🌧' },
  firefly: { id: 'firefly', label: '流萤', icon: '✨' },
  leaves: { id: 'leaves', label: '落叶', icon: '🍂' }
};

const WEATHER_BY_TERM = {
  立冬: 'snow', 小雪: 'snow', 大雪: 'snow', 冬至: 'snow', 小寒: 'snow', 大寒: 'snow',
  立春: 'rain', 雨水: 'rain', 惊蛰: 'rain', 春分: 'rain', 清明: 'rain', 谷雨: 'rain',
  立夏: 'firefly', 小满: 'firefly', 芒种: 'firefly', 夏至: 'firefly', 小暑: 'firefly', 大暑: 'firefly',
  立秋: 'leaves', 处暑: 'leaves', 白露: 'leaves', 秋分: 'leaves', 寒露: 'leaves', 霜降: 'leaves'
};

export function resolveEffectiveWeather(mode = 'auto', date = new Date()) {
  if (mode && mode !== 'auto' && WEATHER_MODES[mode]) return mode;
  const term = getSolarTerm(date);
  return WEATHER_BY_TERM[term.name] || 'firefly';
}

export function getChineseShichen(date = new Date()) {
  const h = date.getHours();
  const table = [
    { name: '子时', desc: '夜半沉静' },
    { name: '丑时', desc: '星河渐低' },
    { name: '寅时', desc: '东方微曦' },
    { name: '卯时', desc: '晨露初生' },
    { name: '辰时', desc: '晴岚将开' },
    { name: '巳时', desc: '日暖花间' },
    { name: '午时', desc: '日正风清' },
    { name: '未时', desc: '茶烟午歇' },
    { name: '申时', desc: '斜阳染叶' },
    { name: '酉时', desc: '暮合灯起' },
    { name: '戌时', desc: '夜色初浓' },
    { name: '亥时', desc: '清宵静读' }
  ];
  const idx = Math.floor(((h + 1) % 24) / 2);
  return table[idx] || table[0];
}

const WEATHER_MODE_KEY = 'qz-weather-mode';
export function getSavedWeatherMode() {
  try {
    const raw = localStorage.getItem(WEATHER_MODE_KEY);
    return raw && WEATHER_MODES[raw] ? raw : 'auto';
  } catch {
    return 'auto';
  }
}
export function saveWeatherMode(mode) {
  const clean = WEATHER_MODES[mode] ? mode : 'auto';
  try { localStorage.setItem(WEATHER_MODE_KEY, clean); } catch { /* ignore */ }
  return clean;
}

export function getSolarTerm(date = new Date()) {
  const code = (date.getMonth() + 1) * 100 + date.getDate();
  let current = SOLAR_TERMS[SOLAR_TERMS.length - 1];
  for (const term of SOLAR_TERMS) {
    if (code >= term.month * 100 + term.day) current = term;
  }
  return current;
}

export function updateSolarTermHUD(effectiveWeather = resolveEffectiveWeather(getSavedWeatherMode())) {
  const el = document.getElementById('hud-solar-term');
  if (!el) return;
  const term = getSolarTerm();
  const wMeta = WEATHER_MODES[effectiveWeather] || WEATHER_MODES.firefly;
  const shichen = getChineseShichen();
  el.textContent = `${term.name} · ${wMeta.icon}${wMeta.label} · ${term.mood}`;
  el.title = `物候三候：${term.pentad} · ${shichen.name}（${shichen.desc}）· 点击切换时令天象`;
}

/* ---------- Web Audio Soundscape ---------- */
let sfxCtx = null;
export function ensureSfx() {
  if (!sfxCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) sfxCtx = new Ctx();
  }
  if (sfxCtx && sfxCtx.state === 'suspended') {
    sfxCtx.resume().catch(() => {});
  }
  return sfxCtx;
}

export function playTone(freq, duration = 0.45, type = 'sine', gainVal = 0.06) {
  try {
    const ctx = ensureSfx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.92, ctx.currentTime + duration);
    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(gainVal, ctx.currentTime + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0005, ctx.currentTime + duration);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  } catch { /* ignore */ }
}

export const playChimeSound = () => { playTone(880, 0.7, 'sine', 0.05); setTimeout(() => playTone(1320, 0.65, 'sine', 0.035), 90); };
export const playWoodTapSound = () => playTone(210, 0.14, 'triangle', 0.07);
export const playWaterSplashSound = () => { playTone(528, 0.55, 'sine', 0.045); setTimeout(() => playTone(660, 0.5, 'sine', 0.03), 110); };
export const playBrassDialSound = () => { playTone(312, 0.18, 'triangle', 0.055); setTimeout(() => playTone(624, 0.24, 'sine', 0.035), 55); };
export const playDoorBellSound = () => { playTone(784, 0.52, 'sine', 0.05); setTimeout(() => playTone(1046.5, 0.68, 'sine', 0.038), 110); };
export const playCatPurrSound = () => { playTone(148, 0.28, 'sine', 0.035); setTimeout(() => playTone(587, 0.32, 'triangle', 0.032), 75); };
export const playSingularityHumSound = () => {
  playTone(65.4, 1.35, 'sine', 0.055);
  playTone(98.0, 1.25, 'triangle', 0.032);
  setTimeout(() => playTone(196.0, 0.95, 'sine', 0.022), 140);
};

export function playCityAmbiencePreview(soundKind = 'water') {
  try {
    const ctx = ensureSfx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.value = 0.85;
    out.connect(ctx.destination);

    const strike = (freq, startOff, dur, type = 'sine', peak = 0.12) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOff);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.992), now + startOff + dur);
      g.gain.setValueAtTime(0.0005, now + startOff);
      g.gain.linearRampToValueAtTime(peak, now + startOff + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0004, now + startOff + dur);
      osc.connect(g).connect(out);
      osc.start(now + startOff);
      osc.stop(now + startOff + dur + 0.03);
    };

    // Short shaped wind/water bed behind the city motif
    const nLen = Math.floor(ctx.sampleRate * 1.4);
    const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nData = nBuf.getChannelData(0);
    let b0 = 0;
    for (let i = 0; i < nLen; i++) {
      b0 = b0 * 0.985 + (Math.random() * 2 - 1) * 0.14;
      nData[i] = b0;
    }
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = nBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = soundKind === 'coastal' ? 520 : soundKind === 'mountain' ? 380 : soundKind === 'bell' ? 310 : 720;
    flt.Q.value = 1.1;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.16, now + 0.25);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.38);
    nSrc.connect(flt).connect(nGain).connect(out);
    nSrc.start(now);
    nSrc.stop(now + 1.4);

    if (soundKind === 'bell') {
      strike(220, 0.04, 1.35, 'triangle', 0.13);
      strike(440, 0.04, 1.15, 'sine', 0.09);
      strike(607, 0.05, 0.85, 'sine', 0.06);
    } else if (soundKind === 'mountain') {
      strike(293.66, 0.05, 1.1, 'triangle', 0.10);
      strike(440.00, 0.22, 1.0, 'sine', 0.11);
      strike(587.33, 0.42, 0.95, 'sine', 0.08);
    } else if (soundKind === 'coastal') {
      strike(329.63, 0.08, 1.0, 'sine', 0.10);
      strike(493.88, 0.30, 0.95, 'sine', 0.09);
    } else if (soundKind === 'forest') {
      strike(392.00, 0.06, 0.9, 'triangle', 0.11);
      strike(523.25, 0.24, 0.85, 'sine', 0.09);
      strike(659.25, 0.40, 0.85, 'sine', 0.07);
    } else {
      strike(440.00, 0.05, 0.95, 'sine', 0.11);
      strike(587.33, 0.21, 0.95, 'sine', 0.095);
      strike(783.99, 0.38, 0.85, 'sine', 0.075);
    }
  } catch { /* ignore */ }
}

export const SOUNDSCAPE_LABELS = {
  meadow: '花海晚风',
  study: '文房静谧',
  atlas: '山河清韵',
  singularity: '奇点深空',
  river: '夜河水声'
};

export function sceneKeyFromActRealm(act, realm = 'study') {
  if (act === 'meadow') return 'meadow';
  return SOUNDSCAPE_LABELS[realm] ? realm : 'study';
}

const AMBIENT_VOL_KEY = 'qz-ambient-volume';
function readSavedAmbientVolume() {
  try {
    const raw = Number(localStorage.getItem(AMBIENT_VOL_KEY));
    if (Number.isFinite(raw)) return clamp(raw, 0, 1);
  } catch { /* ignore */ }
  return 0.80;
}

export function createRealmSoundscape() {
  let enabled = false;
  let activeKey = 'meadow';
  let weatherMode = resolveEffectiveWeather(getSavedWeatherMode());
  let volume = readSavedAmbientVolume();
  let started = false;
  let masterGain = null;
  let channelGains = null;
  let studyRainTrim = null;
  let timers = [];
  let activeSources = [];

  function trackTimer(id) {
    timers.push(id);
    return id;
  }

  function createPanner(ctx, panVal) {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(panVal, -1, 1);
      return p;
    }
    const g = ctx.createGain();
    g.gain.value = 1.0;
    return g;
  }

  function buildStereoNoiseBuffer(ctx, seconds = 8.0) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let chIdx = 0; chIdx < 2; chIdx++) {
      const data = buf.getChannelData(chIdx);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, brown = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        brown = 0.992 * brown + w * 0.035;
        const pink = (b0 + b1 + b2 + b3 + w * 0.18) * 0.24;
        data[i] = clamp(pink * 0.72 + brown * 0.95, -0.95, 0.95);
      }
      // Smooth loop splice over trailing 0.25s
      const fadeLen = Math.floor(ctx.sampleRate * 0.25);
      for (let i = 0; i < fadeLen; i++) {
        const t = i / fadeLen;
        const tailIdx = len - fadeLen + i;
        data[tailIdx] = data[tailIdx] * (1 - t) + data[i] * t;
      }
    }
    return buf;
  }

  function ensureNodes() {
    if (started) return Boolean(masterGain);
    const ctx = ensureSfx();
    if (!ctx) return false;
    try {
      const noiseBuf = buildStereoNoiseBuffer(ctx, 8.0);

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.0;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 3.2;
      comp.attack.value = 0.015;
      comp.release.value = 0.25;
      masterGain.connect(comp).connect(ctx.destination);

      // Shared Stereo Shimmer Delay Bus
      const delaySend = ctx.createGain();
      delaySend.gain.value = 1.0;
      const delayL = ctx.createDelay(1.2);
      delayL.delayTime.value = 0.29;
      const delayR = ctx.createDelay(1.2);
      delayR.delayTime.value = 0.43;
      const dampingLpf = ctx.createBiquadFilter();
      dampingLpf.type = 'lowpass';
      dampingLpf.frequency.value = 1950;
      const fbL = ctx.createGain();
      fbL.gain.value = 0.28;
      const fbR = ctx.createGain();
      fbR.gain.value = 0.28;
      const merger = ctx.createChannelMerger(2);
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.34;

      delaySend.connect(delayL);
      delaySend.connect(delayR);
      delayL.connect(dampingLpf);
      delayR.connect(dampingLpf);
      dampingLpf.connect(fbL).connect(delayR);
      dampingLpf.connect(fbR).connect(delayL);
      delayL.connect(merger, 0, 0);
      delayR.connect(merger, 0, 1);
      merger.connect(wetGain).connect(masterGain);

      const SEND_AMOUNTS = {
        meadow: 0.32,
        study: 0.22,
        atlas: 0.44,
        singularity: 0.45,
        river: 0.36
      };

      channelGains = {};
      for (const k of Object.keys(SOUNDSCAPE_LABELS)) {
        const g = ctx.createGain();
        g.gain.value = 0.0;
        g.connect(masterGain);
        const s = ctx.createGain();
        s.gain.value = SEND_AMOUNTS[k] ?? 0.30;
        g.connect(s).connect(delaySend);
        channelGains[k] = g;
      }

      const makeNoiseLayer = (type, freq, q, gainTarget, level, pan = 0) => {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;
        const flt = ctx.createBiquadFilter();
        flt.type = type;
        flt.frequency.value = freq;
        if (q) flt.Q.value = q;
        const trim = ctx.createGain();
        trim.gain.value = level;
        const panner = createPanner(ctx, pan);
        src.connect(flt).connect(trim).connect(panner).connect(gainTarget);
        src.start(0, Math.random() * 6.0);
        activeSources.push(src);
        return { src, flt, trim, panner };
      };

      // 1. Meadow layers
      const meadowLow = makeNoiseLayer('bandpass', 210, 0.75, channelGains.meadow, 0.56, -0.18);
      const meadowGrass = makeNoiseLayer('bandpass', 1250, 1.1, channelGains.meadow, 0.24, 0.22);

      // 2. Study layers
      makeNoiseLayer('lowpass', 340, 0.7, channelGains.study, 0.36, -0.1);
      const studyRain = makeNoiseLayer('bandpass', 1650, 0.9, channelGains.study, weatherMode === 'rain' ? 0.26 : 0.16, 0.25);
      studyRainTrim = studyRain.trim;

      // 3. Atlas layers (ridge wind + mist + bowed D-A-D fifth drone)
      const atlasWind = makeNoiseLayer('bandpass', 460, 1.15, channelGains.atlas, 0.44, -0.12);
      makeNoiseLayer('bandpass', 1400, 1.3, channelGains.atlas, 0.18, 0.26);
      const atlasDroneLpf = ctx.createBiquadFilter();
      atlasDroneLpf.type = 'lowpass';
      atlasDroneLpf.frequency.value = 240;
      const atlasDroneTrim = ctx.createGain();
      atlasDroneTrim.gain.value = 0.24;
      atlasDroneLpf.connect(atlasDroneTrim).connect(channelGains.atlas);
      for (const f of [73.42, 110.0, 146.9]) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        osc.connect(atlasDroneLpf);
        osc.start();
        activeSources.push(osc);
      }

      // 4. Singularity layers (deep Gargantua resonant organ + cosmic plasma wind)
      const singWind = makeNoiseLayer('bandpass', 420, 1.0, channelGains.singularity, 0.32, 0.0);
      const droneLpf = ctx.createBiquadFilter();
      droneLpf.type = 'lowpass';
      droneLpf.frequency.value = 210;
      droneLpf.Q.value = 2.2;
      const droneTrim = ctx.createGain();
      droneTrim.gain.value = 0.36;
      droneLpf.connect(droneTrim).connect(channelGains.singularity);
      for (const f of [65.41, 98.0, 130.81, 146.83]) {
        const osc1 = ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.value = f;
        osc1.connect(droneLpf);
        osc1.start();
        activeSources.push(osc1);

        const osc2 = ctx.createOscillator();
        osc2.type = 'sawtooth';
        osc2.frequency.value = f * 1.003;
        const sawTrim = ctx.createGain();
        sawTrim.gain.value = 0.16;
        osc2.connect(sawTrim).connect(droneLpf);
        osc2.start();
        activeSources.push(osc2);
      }

      // 5. River layers (hull-lapping low + babbling surface)
      const riverLow = makeNoiseLayer('lowpass', 420, 0.7, channelGains.river, 0.50, -0.2);
      const riverSurf = makeNoiseLayer('bandpass', 1480, 0.95, channelGains.river, 0.32, 0.24);

      // Helpers for procedural voices routed cleanly into channelGains[sceneKey]
      const playVoiceTone = (sceneKey, freq, dur, type = 'sine', peakGain = 0.08, panVal = 0, attack = 0.015, slideRatio = 0.992) => {
        const dst = channelGains?.[sceneKey];
        if (!dst) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const pan = createPanner(ctx, panVal);
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (slideRatio !== 1.0) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(25, freq * slideRatio), now + dur);
        }
        g.gain.setValueAtTime(0.0004, now);
        g.gain.linearRampToValueAtTime(peakGain, now + attack);
        g.gain.exponentialRampToValueAtTime(0.0004, now + dur);
        osc.connect(g).connect(pan).connect(dst);
        osc.start(now);
        osc.stop(now + dur + 0.03);
      };

      const playFilteredNoiseEvent = (sceneKey, fStart, fMid, fEnd, q, dur, peakGain, panVal = 0) => {
        const dst = channelGains?.[sceneKey];
        if (!dst) return;
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;
        const flt = ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.Q.value = q;
        flt.frequency.setValueAtTime(fStart, now);
        flt.frequency.exponentialRampToValueAtTime(Math.max(80, fMid), now + dur * 0.35);
        flt.frequency.exponentialRampToValueAtTime(Math.max(80, fEnd), now + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(peakGain, now + dur * 0.22);
        g.gain.exponentialRampToValueAtTime(0.0004, now + dur);
        const pan = createPanner(ctx, panVal);
        src.connect(flt).connect(g).connect(pan).connect(dst);
        src.start(now, Math.random() * 6.0);
        src.stop(now + dur + 0.03);
      };

      // Asynchronous dual LFO modulation for breathing organic beds
      let lfoPhase = 0;
      trackTimer(setInterval(() => {
        if (!enabled || document.hidden || !sfxCtx) return;
        lfoPhase += 0.25;
        const t = sfxCtx.currentTime;
        meadowLow.flt.frequency.setTargetAtTime(215 + Math.sin(lfoPhase * 0.42) * 85 + Math.sin(lfoPhase * 0.17) * 40, t, 0.40);
        meadowGrass.flt.frequency.setTargetAtTime(1240 + Math.cos(lfoPhase * 0.36) * 320, t, 0.45);
        atlasWind.flt.frequency.setTargetAtTime(460 + Math.sin(lfoPhase * 0.31) * 140, t, 0.50);
        singWind.flt.frequency.setTargetAtTime(440 + Math.sin(lfoPhase * 0.23) * 165, t, 0.55);
        droneLpf.frequency.setTargetAtTime(235 + Math.sin(lfoPhase * 0.19) * 115, t, 0.65);
        riverLow.flt.frequency.setTargetAtTime(420 + Math.cos(lfoPhase * 0.55) * 110, t, 0.38);
        riverSurf.flt.frequency.setTargetAtTime(1550 + Math.sin(lfoPhase * 0.72) * 440, t, 0.35);
      }, 360));

      // Jitter scheduler helper (eliminates stiff metronomic repetition)
      const scheduleJitter = (minMs, maxMs, fn) => {
        const tick = () => {
          const delay = minMs + Math.random() * (maxMs - minMs);
          trackTimer(setTimeout(() => {
            fn();
            tick();
          }, delay));
        };
        tick();
      };

      // Meadow: Cricket chorus (pan -0.75..+0.75) + distant wooden wind-chime
      scheduleJitter(1700, 3600, () => {
        if (!enabled || document.hidden || activeKey !== 'meadow') return;
        const pan = (Math.random() * 1.5 - 0.75);
        const baseFreq = 4250 + Math.random() * 450;
        const chirps = 3 + Math.floor(Math.random() * 2);
        for (let i = 0; i < chirps; i++) {
          trackTimer(setTimeout(() => {
            if (enabled && !document.hidden && activeKey === 'meadow') {
              playVoiceTone('meadow', baseFreq, 0.042, 'sine', 0.045, pan, 0.008, 0.99);
            }
          }, i * 56));
        }
      });

      const chimeScale = [587.33, 659.25, 783.99, 880.0, 1174.66];
      scheduleJitter(5000, 9000, () => {
        if (!enabled || document.hidden || activeKey !== 'meadow') return;
        const count = 2 + Math.floor(Math.random() * 2);
        const pan = (Math.random() - 0.5) * 1.1;
        for (let i = 0; i < count; i++) {
          trackTimer(setTimeout(() => {
            if (!enabled || document.hidden || activeKey !== 'meadow') return;
            const f = chimeScale[Math.floor(Math.random() * chimeScale.length)];
            playVoiceTone('meadow', f, 1.35, 'sine', 0.075, pan, 0.015, 0.998);
            playVoiceTone('meadow', f * 2.76, 0.55, 'sine', 0.022, pan, 0.01, 0.996);
          }, i * (210 + Math.random() * 160)));
        }
      });

      // Study: Mechanical tick-tock escapement + soft paper page-turn whisper
      let tickPhase = true;
      trackTimer(setInterval(() => {
        if (!enabled || document.hidden || activeKey !== 'study') return;
        tickPhase = !tickPhase;
        const fNoise = tickPhase ? 2300 : 1750;
        const fWood = tickPhase ? 760 : 590;
        playFilteredNoiseEvent('study', fNoise, fNoise * 1.05, fNoise * 0.8, 3.4, 0.026, 0.13, -0.25);
        playVoiceTone('study', fWood, 0.048, 'triangle', 0.065, -0.25, 0.004, 0.92);
      }, 1000));

      scheduleJitter(6500, 12500, () => {
        if (!enabled || document.hidden || activeKey !== 'study') return;
        const pan = (Math.random() - 0.5) * 0.6;
        playFilteredNoiseEvent('study', 900, 1800, 700, 1.8, 0.45, 0.085, pan);
      });

      // Atlas: Guqin / Guzheng D-major pentatonic 1..3-note phrases
      const guqinNotes = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99];
      scheduleJitter(3200, 6000, () => {
        if (!enabled || document.hidden || activeKey !== 'atlas') return;
        const notesInPhrase = 1 + Math.floor(Math.random() * 3);
        const startIdx = Math.floor(Math.random() * (guqinNotes.length - 2));
        for (let i = 0; i < notesInPhrase; i++) {
          const delayMs = i * (180 + Math.random() * 160);
          const f = guqinNotes[Math.min(guqinNotes.length - 1, startIdx + i)];
          const pan = -0.4 + i * 0.35 + (Math.random() - 0.5) * 0.2;
          trackTimer(setTimeout(() => {
            if (!enabled || document.hidden || activeKey !== 'atlas') return;
            playVoiceTone('atlas', f, 2.1, 'triangle', 0.105, pan, 0.012, 0.992);
            playVoiceTone('atlas', f * 2.0, 1.4, 'sine', 0.036, pan, 0.012, 0.996);
            playVoiceTone('atlas', f * 3.0, 0.85, 'sine', 0.018, pan, 0.012, 0.996);
          }, delayMs));
        }
      });

      // Singularity: Slow ethereal high glass fifth harmonic swells
      const singHarmonics = [392.0, 587.33, 659.25];
      scheduleJitter(4800, 8500, () => {
        if (!enabled || document.hidden || activeKey !== 'singularity') return;
        const f = singHarmonics[Math.floor(Math.random() * singHarmonics.length)];
        const pan = (Math.random() - 0.5) * 0.9;
        playVoiceTone('singularity', f, 3.6, 'sine', 0.07, pan, 1.6, 1.0);
        playVoiceTone('singularity', f * 1.498, 3.6, 'sine', 0.04, -pan, 1.6, 1.0);
      });

      // River: Wupeng oar stroke + upward droplet pings & occasional bamboo flute whisper
      scheduleJitter(4200, 6800, () => {
        if (!enabled || document.hidden || activeKey !== 'river') return;
        const pan = (Math.random() - 0.5) * 0.9;
        playFilteredNoiseEvent('river', 350, 950, 280, 1.6, 1.3, 0.22, pan);
        playVoiceTone('river', 190, 0.35, 'triangle', 0.035, pan, 0.04, 1.13);
      });

      const fluteNotes = [587.33, 659.25, 440.0];
      scheduleJitter(2200, 4500, () => {
        if (!enabled || document.hidden || activeKey !== 'river') return;
        const pan = (Math.random() - 0.5) * 1.1;
        const fDrop = 520 + Math.random() * 140;
        playVoiceTone('river', fDrop, 0.18, 'sine', 0.075, pan, 0.008, 1.65);
        if (Math.random() < 0.25) {
          const fFlute = fluteNotes[Math.floor(Math.random() * fluteNotes.length)];
          trackTimer(setTimeout(() => {
            if (enabled && !document.hidden && activeKey === 'river') {
              playVoiceTone('river', fFlute, 1.8, 'sine', 0.048, -pan * 0.7, 0.45, 1.004);
            }
          }, 260));
        }
      });

      started = true;
      return true;
    } catch {
      return false;
    }
  }

  function applyGains() {
    if (!started || !sfxCtx || !masterGain || !channelGains) return;
    const now = sfxCtx.currentTime;
    const wantMaster = (enabled && !document.hidden) ? volume : 0.0;
    masterGain.gain.setTargetAtTime(wantMaster, now, 0.24);
    for (const [key, g] of Object.entries(channelGains)) {
      g.gain.setTargetAtTime(key === activeKey ? 1.0 : 0.0, now, 0.42);
    }
    if (studyRainTrim) {
      studyRainTrim.gain.setTargetAtTime(weatherMode === 'rain' ? 0.26 : 0.16, now, 0.6);
    }
  }

  const onVis = () => applyGains();
  document.addEventListener('visibilitychange', onVis);

  return {
    isEnabled: () => enabled,
    getSceneKey: () => activeKey,
    getSceneLabel: () => SOUNDSCAPE_LABELS[activeKey] || SOUNDSCAPE_LABELS.meadow,
    getVolume: () => volume,
    setVolume(v) {
      const next = clamp(Number(v) || 0, 0, 1);
      volume = next;
      try { localStorage.setItem(AMBIENT_VOL_KEY, String(volume)); } catch { /* ignore */ }
      if (enabled) ensureNodes();
      applyGains();
      return volume;
    },
    setWeather(mode) {
      weatherMode = mode || 'firefly';
      applyGains();
    },
    setEnabled(next) {
      enabled = Boolean(next);
      if (enabled) ensureNodes();
      applyGains();
      return enabled;
    },
    setScene(act, realm) {
      activeKey = sceneKeyFromActRealm(act, realm);
      if (enabled) ensureNodes();
      applyGains();
      return SOUNDSCAPE_LABELS[activeKey];
    },
    dispose() {
      document.removeEventListener('visibilitychange', onVis);
      for (const id of timers) {
        clearTimeout(id);
        clearInterval(id);
      }
      timers = [];
      for (const s of activeSources) {
        try { s.stop?.(); } catch { /* ignore */ }
      }
      activeSources = [];
    }
  };
}

/* ---------- Local Storage Helpers ---------- */
const lsGet = (k, fallback) => {
  try {
    const raw = localStorage.getItem(k);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
};
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export const getSealsMap = () => lsGet('qz-poem-seals', {});
export function togglePoemSeal(slug) {
  const m = getSealsMap();
  const next = !m[slug];
  m[slug] = next;
  lsSet('qz-poem-seals', m);
  return next;
}

export const getAnnotationsMap = () => lsGet('qz-poem-notes', {});
export function addPoemAnnotation(slug, lineIdx, text) {
  const m = getAnnotationsMap();
  if (!m[slug]) m[slug] = {};
  if (text) m[slug][lineIdx] = text;
  else delete m[slug][lineIdx];
  lsSet('qz-poem-notes', m);
}

export const getRiverWishes = () => lsGet('qz-river-wishes', DEFAULT_RIVER_WISHES);
export function addRiverWish(text, opts = {}) {
  const clean = String(text || '').trim().slice(0, 96);
  if (!clean) return getRiverWishes();
  const stamps = ['🏮', '✨', '⛵', '🌙', '🍂', '💧'];
  const wish = {
    id: opts.id || ('w-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5)),
    text: clean,
    stamp: String(opts.stamp || stamps[Math.floor(Math.random() * stamps.length)]).slice(0, 4) || '🏮',
    date: String(opts.date || '刚刚').slice(0, 24),
    cheers: Number(opts.cheers) || 1,
    ...(opts.source ? { source: opts.source } : {})
  };
  const next = [wish, ...getRiverWishes()].slice(0, 36);
  lsSet('qz-river-wishes', next);
  return next;
}

export function deleteRiverWish(id) {
  const next = getRiverWishes().filter((w) => w && w.id !== id);
  lsSet('qz-river-wishes', next);
  return next;
}

export function replaceRiverWishes(list) {
  const sanitized = (Array.isArray(list) ? list : [])
    .filter((w) => w && typeof w.text === 'string' && w.text.trim())
    .slice(0, 36)
    .map((w, idx) => ({
      id: String(w.id || `w-imp-${Date.now()}-${idx}`),
      text: String(w.text).trim().slice(0, 96),
      stamp: String(w.stamp || '🏮').slice(0, 4) || '🏮',
      date: String(w.date || '云端').slice(0, 24),
      cheers: Number(w.cheers) || 1,
      ...(w.source ? { source: String(w.source).slice(0, 16) } : {})
    }));
  lsSet('qz-river-wishes', sanitized);
  return sanitized;
}

/* ---------- Persistent Darkroom Custom Photos ---------- */
const CUSTOM_PHOTOS_KEY = 'qz_darkroom_custom_photos_v1';

export const getCustomPhotos = () => {
  const list = lsGet(CUSTOM_PHOTOS_KEY, []);
  return Array.isArray(list) ? list : [];
};

function saveCustomPhotosList(list) {
  const trimmed = list.slice(0, 12);
  while (trimmed.length > 0) {
    try {
      localStorage.setItem(CUSTOM_PHOTOS_KEY, JSON.stringify(trimmed));
      return { ok: true, photos: trimmed };
    } catch {
      trimmed.pop();
    }
  }
  try {
    localStorage.setItem(CUSTOM_PHOTOS_KEY, '[]');
  } catch { /* ignore */ }
  return { ok: false, photos: [] };
}

function compressImageFile(file, maxDim, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片解码失败'));
      img.onload = () => {
        const w = img.naturalWidth || img.width || 640;
        const h = img.naturalHeight || img.height || 480;
        const scale = Math.min(1, maxDim / Math.max(w, h));
        const cw = Math.max(1, Math.round(w * scale));
        const ch = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('画布初始化失败'));
          return;
        }
        ctx.drawImage(img, 0, 0, cw, ch);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export async function addCustomPhotos(fileList) {
  const files = Array.from(fileList || []).filter((f) => f && (!f.type || f.type.startsWith('image/')));
  if (!files.length) return { added: 0, photos: getCustomPhotos() };
  const addedItems = [];
  const today = new Date();
  const dateLabel = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;
  for (const file of files.slice(0, 6)) {
    try {
      const [mainUrl, thumbUrl] = await Promise.all([
        compressImageFile(file, 1280, 0.82),
        compressImageFile(file, 480, 0.78)
      ]);
      const baseName = String(file.name || '暗房底片').replace(/\.[^.]+$/, '').slice(0, 36) || '暗房底片';
      addedItems.push({
        id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: baseName,
        cap: baseName,
        date: dateLabel,
        mainUrl,
        thumbUrl
      });
    } catch { /* skip unreadable image */ }
  }
  if (!addedItems.length) return { added: 0, photos: getCustomPhotos() };
  const merged = [...addedItems, ...getCustomPhotos()];
  const res = saveCustomPhotosList(merged);
  return { added: addedItems.length, photos: res.photos, quotaTrimmed: !res.ok };
}

export function deleteCustomPhoto(id) {
  const next = getCustomPhotos().filter((p) => p && p.id !== id);
  lsSet(CUSTOM_PHOTOS_KEY, next);
  return next;
}

export function updateCustomPhotoCaption(id, cap) {
  const clean = String(cap || '').trim().slice(0, 80);
  const next = getCustomPhotos().map((p) => (p.id === id ? { ...p, cap: clean || p.title } : p));
  lsSet(CUSTOM_PHOTOS_KEY, next);
  return next;
}

/* ---------- Daily Desk Note (今日纸签) & Live-Feed Hydration ---------- */
const DAILY_NOTE_KEY = 'qz-daily-note-v1';
const CUSTOM_POEMS_KEY = 'qz-custom-poems-v1';
let remoteFeedDailyNote = null;
let remoteFeedExtraPoems = [];

export const DEFAULT_DAILY_NOTE = {
  reading: '《浮生六记》 · 闲情记趣',
  listening: '《有光的地方》 · 单曲循环',
  tea: '焙火乌龙 · 微温半盏',
  note: '雪意将至，案头留一盏暖灯，待远客推门听风。',
  updatedAt: '店主手书'
};

export function getDailyNote() {
  const saved = lsGet(DAILY_NOTE_KEY, null);
  const base = (saved && typeof saved === 'object')
    ? saved
    : (remoteFeedDailyNote && typeof remoteFeedDailyNote === 'object' ? remoteFeedDailyNote : DEFAULT_DAILY_NOTE);
  return {
    reading: String(base.reading || DEFAULT_DAILY_NOTE.reading).slice(0, 48),
    listening: String(base.listening || DEFAULT_DAILY_NOTE.listening).slice(0, 48),
    tea: String(base.tea || DEFAULT_DAILY_NOTE.tea).slice(0, 48),
    note: String(base.note || DEFAULT_DAILY_NOTE.note).slice(0, 140),
    updatedAt: String(base.updatedAt || DEFAULT_DAILY_NOTE.updatedAt).slice(0, 32)
  };
}

export function saveDailyNote(patch = {}) {
  const cur = getDailyNote();
  const d = new Date();
  const stamp = `${d.getMonth() + 1}月${d.getDate()}日 · ${getChineseShichen(d).name}`;
  const next = {
    reading: String(patch.reading ?? cur.reading).trim().slice(0, 48) || DEFAULT_DAILY_NOTE.reading,
    listening: String(patch.listening ?? cur.listening).trim().slice(0, 48) || DEFAULT_DAILY_NOTE.listening,
    tea: String(patch.tea ?? cur.tea).trim().slice(0, 48) || DEFAULT_DAILY_NOTE.tea,
    note: String(patch.note ?? cur.note).trim().slice(0, 140) || DEFAULT_DAILY_NOTE.note,
    updatedAt: stamp
  };
  lsSet(DAILY_NOTE_KEY, next);
  return next;
}

/* ---------- Custom Poems (掌柜新诗上新) ---------- */
export function getCustomPoems() {
  const list = lsGet(CUSTOM_POEMS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function addCustomPoem({ title, place, date, bodyText }) {
  const cleanTitle = String(title || '').trim().slice(0, 48);
  const cleanBody = String(bodyText || '').trim();
  if (!cleanTitle || !cleanBody) return null;
  const stanzas = cleanBody
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);
  const item = {
    id: 'S—新',
    slug: `poem-custom-${Date.now()}`,
    title: cleanTitle,
    place: String(place || '').trim().slice(0, 24),
    date: String(date || new Date().toISOString().slice(0, 10).replaceAll('-', '.')).trim().slice(0, 24),
    body: stanzas.length ? stanzas : [cleanBody],
    isCustom: true
  };
  const next = [item, ...getCustomPoems()].slice(0, 32);
  lsSet(CUSTOM_POEMS_KEY, next);
  return item;
}

export function deleteCustomPoem(slug) {
  const next = getCustomPoems().filter((p) => p && p.slug !== slug);
  lsSet(CUSTOM_POEMS_KEY, next);
  return next;
}

export function getAllPoems() {
  const merged = [];
  const seen = new Set();
  for (const src of [getCustomPoems(), remoteFeedExtraPoems, archive().notes || []]) {
    for (const item of src) {
      if (!item || !item.slug || seen.has(item.slug)) continue;
      seen.add(item.slug);
      merged.push(item);
    }
  }
  return merged;
}

export function hydrateLiveFeed(feed) {
  if (!feed || typeof feed !== 'object') return;
  if (Array.isArray(feed.extraPoems)) {
    const seen = new Set();
    remoteFeedExtraPoems = feed.extraPoems.filter((p) => {
      if (!p || !p.slug || seen.has(p.slug)) return false;
      seen.add(p.slug);
      return true;
    });
  }
  if (Array.isArray(feed.wishes) && feed.wishes.length) {
    const existing = getRiverWishes();
    const seenId = new Set(existing.map((w) => w.id));
    const seenText = new Set(existing.map((w) => w.text));
    const extras = feed.wishes.filter((w) => w && w.text && !seenId.has(w.id) && !seenText.has(w.text));
    if (extras.length) {
      const merged = [...existing, ...extras].slice(0, 36);
      lsSet('qz-river-wishes', merged);
    }
  }
  if (feed.dailyNote && typeof feed.dailyNote === 'object') {
    remoteFeedDailyNote = feed.dailyNote;
  }
}

export function buildLiveFeedPayload(cloudEndpoint = '') {
  return {
    version: 1,
    updatedAt: new Date().toISOString().slice(0, 10),
    cloudEndpoint: String(cloudEndpoint || ''),
    dailyNote: getDailyNote(),
    wishes: getRiverWishes(),
    extraPoems: getCustomPoems()
  };
}
