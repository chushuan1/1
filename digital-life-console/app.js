/* 数字生命控制台 · Digital Life Console — original interactive HUD wallpaper
   中央主体：《如我所书》魔法书（崩坏：星穹铁道 翁法罗斯意象，原创手绘 Canvas 动画） */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const pad2 = (n) => String(n).padStart(2, '0');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------------- settings ---------------- */
  const ACCENTS = { cyan: '#7fe3ff', amber: '#ffc36b', violet: '#c39bff', emerald: '#7dffc8', rose: '#ff8fbf' };
  const DEFAULTS = { showPanels: true, showClock: true, showParticles: true, showGrid: true, scale: 100, fpsCap: 60, accent: 'cyan' };

  function loadSettings() {
    try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('dlc-settings-v1') || '{}') }; }
    catch { return { ...DEFAULTS }; }
  }
  let settings = loadSettings();
  function saveSettings() { try { localStorage.setItem('dlc-settings-v1', JSON.stringify(settings)); } catch {} }

  /* ---------------- DOM ---------------- */
  const el = {
    stage: $('#stage'),
    bg: $('#bgCanvas'), pet: $('#petCanvas'),
    grid: document.querySelector('.grid-overlay'),
    topMem: $('#topMem'), topLink: $('#topLink'), topAlert: $('#topAlert'),
    sessionElapsed: $('#sessionElapsed'),
    mLoad: $('#mLoad'), bLoad: $('#bLoad'), mMem: $('#mMem'), bMem: $('#bMem'),
    mGpu: $('#mGpu'), mCpu: $('#mCpu'), mOs: $('#mOs'), mUptime: $('#mUptime'), mLocal: $('#mLocal'),
    mTemp: $('#mTemp'), mCoolant: $('#mCoolant'), mSync: $('#mSync'),
    weatherList: $('#weatherList'), wxCity: $('#wxCity'),
    logBox: $('#logBox'),
    runLabel: $('#runLabel'),
    cRecog: $('#cRecog'), cDeduce: $('#cDeduce'), cSubject: $('#cSubject'), cScene: $('#cScene'),
    cThink: $('#cThink'), cState: $('#cState'),
    pCur: $('#pCur'), bCur: $('#bCur'), pTru: $('#pTru'), bTru: $('#bTru'),
    pEne: $('#pEne'), bEne: $('#bEne'), pAff: $('#pAff'), bAff: $('#bAff'),
    mConf: $('#mConf'),
    clockBig: $('#clockBig'), dayPct: $('#dayPct'), dayBar: $('#dayBar'), elapsedPct: $('#elapsedPct'), fpsVal: $('#fpsVal'),
    speech: $('#speech'), hint: $('#hint'),
    settingsBtn: $('#settingsBtn'), settings: $('#settings'), settingsClose: $('#settingsClose'),
    optPanels: $('#optPanels'), optClock: $('#optClock'), optParticles: $('#optParticles'), optGrid: $('#optGrid'),
    optScale: $('#optScale'), optScaleVal: $('#optScaleVal'), optFps: $('#optFps'), optFpsVal: $('#optFpsVal'),
    optAccent: $('#optAccent')
  };

  /* ---------------- state ---------------- */
  // 中央主体开关：false = 中间清空（只保留 HUD 面板与背景），true = 显示《如我所书》书本
  const SHOW_CENTER = false;
  const now0 = performance.now();
  const book = {
    flipStart: -9999, flipDir: 1,   // 翻页动画
    petUntil: 0, lastPetAt: -9999, petCount: 0,
    thoughtUntil: 0, thought: '',
    dustAt: now0 + 300, nextThoughtAt: now0 + 9000, nextSpeechAt: now0 + 15000,
    tiltX: 0, tiltY: 0
  };
  const mouse = { x: innerWidth * 0.5, y: innerHeight * 0.5, movedAt: 0 };
  const metrics = { load: 24, mem: 38.1, temp: 32.4, coolant: 19.1, conf: 89.2, spike: 0 };
  /* ---------------- local weather（取代原 EMOTION MAP 六栏） ---------------- */
  const wxItems = [
    { key: 'cond',  label: '天气 WEATHER' },
    { key: 'temp',  label: '气温 TEMP' },
    { key: 'feels', label: '体感 FEELS' },
    { key: 'hum',   label: '湿度 HUMIDITY' },
    { key: 'wind',  label: '风速 WIND' },
    { key: 'range', label: '高/低 HIGH-LOW' }
  ];
  wxItems.forEach((w) => {
    const wrap = document.createElement('div');
    wrap.className = 'emo';
    wrap.innerHTML = `<div class="row"><span>${w.label}</span><b>—</b></div><div class="bar"><i></i></div>`;
    el.weatherList.appendChild(wrap);
    w.root = wrap; w.bar = wrap.querySelector('i'); w.num = wrap.querySelector('b');
  });

  const WMO = {
    0: ['晴', 'CLEAR'], 1: ['大部晴朗', 'CLEAR'], 2: ['多云', 'CLOUDY'], 3: ['阴', 'OVERCAST'],
    45: ['雾', 'FOG'], 48: ['雾凇', 'FOG'],
    51: ['小毛毛雨', 'DRIZZLE'], 53: ['毛毛雨', 'DRIZZLE'], 55: ['毛毛雨', 'DRIZZLE'], 56: ['冻毛毛雨', 'DRIZZLE'], 57: ['冻毛毛雨', 'DRIZZLE'],
    61: ['小雨', 'RAIN'], 63: ['中雨', 'RAIN'], 65: ['大雨', 'RAIN'], 66: ['冻雨', 'RAIN'], 67: ['冻雨', 'RAIN'],
    71: ['小雪', 'SNOW'], 73: ['中雪', 'SNOW'], 75: ['大雪', 'SNOW'], 77: ['雪粒', 'SNOW'],
    80: ['阵雨', 'SHOWERS'], 81: ['阵雨', 'SHOWERS'], 82: ['强阵雨', 'SHOWERS'], 85: ['阵雪', 'SNOW'], 86: ['阵雪', 'SNOW'],
    95: ['雷阵雨', 'STORM'], 96: ['雷阵雨', 'STORM'], 99: ['雷阵雨', 'STORM']
  };
  const WIND_DIRS = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
  const norm = (v, a, b) => clamp((v - a) / (b - a) * 100, 0, 100);
  const weather = { loading: true, ok: false, city: '', code: 0, temp: null, feels: null, hum: null, wind: null, dir: null, cloud: null, max: null, min: null, updatedAt: 0, condCn: '', stateEn: 'CLEAR' };

  function applyWeather() {
    const wm = WMO[weather.code];
    const cond = wm ? wm[0] : (weather.ok ? '未知' : '—');
    weather.condCn = cond;
    weather.stateEn = wm ? wm[1] : 'IDLE';
    const val = {
      cond: weather.ok ? cond : '—',
      temp: weather.temp !== null ? `${weather.temp.toFixed(1)}°C` : '—',
      feels: weather.feels !== null ? `${weather.feels.toFixed(1)}°C` : '—',
      hum: weather.hum !== null ? `${Math.round(weather.hum)}%` : '—',
      wind: weather.wind !== null ? `${weather.wind.toFixed(1)} m/s ${WIND_DIRS[Math.round(((weather.dir ?? 0) % 360) / 45) % 8]}` : '—',
      range: (weather.max !== null && weather.min !== null) ? `${weather.max.toFixed(1)}° / ${weather.min.toFixed(1)}°` : '—'
    };
    const bar = {
      cond: weather.cloud ?? 0,
      temp: weather.temp !== null ? norm(weather.temp, -10, 40) : 0,
      feels: weather.feels !== null ? norm(weather.feels, -15, 40) : 0,
      hum: weather.hum ?? 0,
      wind: weather.wind !== null ? clamp(weather.wind / 20 * 100, 0, 100) : 0,
      range: (weather.max !== null && weather.min !== null && weather.temp !== null && weather.max > weather.min)
        ? clamp((weather.temp - weather.min) / (weather.max - weather.min) * 100, 0, 100) : 0
    };
    for (const w of wxItems) {
      w.num.textContent = val[w.key];
      w.bar.style.width = bar[w.key].toFixed(1) + '%';
    }
    if (el.wxCity) {
      const upd = weather.updatedAt ? new Date(weather.updatedAt).toTimeString().slice(0, 5) : '';
      el.wxCity.textContent = (weather.city ? weather.city + ' · ' : '') + (upd ? upd + ' 更新' : '加载中…');
    }
  }

  async function fetchWeather() {
    try {
      let loc = null;
      try { loc = JSON.parse(localStorage.getItem('dlc-weather-loc') || 'null'); } catch {}
      if (!loc || loc.lat === undefined || Date.now() - (loc.at || 0) > 7 * 86400000) {
        const r = await fetch('https://ipinfo.io/json');
        const j = await r.json();
        const [lat, lon] = String(j.loc || '').split(',').map(Number);
        loc = { city: j.city || '', region: j.region || '', lat, lon, at: Date.now() };
        try { localStorage.setItem('dlc-weather-loc', JSON.stringify(loc)); } catch {}
      }
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}` +
        '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,cloud_cover' +
        '&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1';
      const r2 = await fetch(u);
      const j2 = await r2.json();
      const c = j2.current || {};
      weather.ok = true;
      weather.city = loc.city || '';
      weather.code = c.weather_code;
      weather.temp = c.temperature_2m;
      weather.feels = c.apparent_temperature;
      weather.hum = c.relative_humidity_2m;
      weather.wind = c.wind_speed_10m;
      weather.dir = c.wind_direction_10m;
      weather.cloud = c.cloud_cover;
      weather.max = j2.daily && j2.daily.temperature_2m_max ? j2.daily.temperature_2m_max[0] : null;
      weather.min = j2.daily && j2.daily.temperature_2m_min ? j2.daily.temperature_2m_min[0] : null;
      weather.updatedAt = Date.now();
      try { localStorage.setItem('dlc-weather-v1', JSON.stringify(weather)); } catch {}
    } catch (e) {
      weather.ok = false;
    }
    weather.loading = false;
    applyWeather();
  }

  // 先用上次缓存垫底，再拉新数据；每 10 分钟刷新一次
  try {
    const cached = JSON.parse(localStorage.getItem('dlc-weather-v1') || 'null');
    if (cached && cached.temp !== null && cached.temp !== undefined) Object.assign(weather, cached);
  } catch {}
  applyWeather();
  fetchWeather();
  setInterval(fetchWeather, 10 * 60 * 1000);
  const behavior = { curiosity: 70, trust: 55, energy: 82, affection: 50 };

  const phrases = [
    '这一页，写着你今天的名字。',
    '如我所书，如你所愿。',
    '别急，故事还很长。',
    '翁法罗斯的记忆，在纸上发光。',
    '要一起把今天写进去吗？',
    '翻到新的一页吧。',
    '十二个故事，都收在这里。',
    '昔涟说，页边的那行小字是留给你的。'
  ];
  const petPhrases = ['翻页了~', '又记下了一段故事。', '这一页写的是你。', '书页轻轻响了一声。', '我听见你在叫我。'];
  const thoughtNames = ['READING', 'THINKING', 'REMEMBERING', 'MEDITATING', 'DAYDREAMING'];
  const idleLogs = [
    'heartbeat ok / 550W node online',
    'surface layout synced',
    'weather feed synced',
    'amphoreus record indexed',
    'root environment connected',
    'local session active'
  ];

  /* ---------------- logs ---------------- */
  const logs = [];
  function addLog(text) {
    const d = new Date();
    const t = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    logs.push(`<em>${t}</em> ${text}`);
    while (logs.length > 6) logs.shift();
    el.logBox.innerHTML = logs.map((l) => `<div class="ln">${l}</div>`).join('');
  }

  /* ---------------- speech ---------------- */
  let speechTimer = 0;
  function showSpeech(text, ms = 3600) {
    el.speech.textContent = text;
    el.speech.hidden = false;
    clearTimeout(speechTimer);
    speechTimer = setTimeout(() => { el.speech.hidden = true; }, ms);
  }

  /* ---------------- environment ---------------- */
  let gpuLabel = 'GENERIC GPU';
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const raw = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      const m = String(raw).match(/(NVIDIA|AMD|Intel)[^)]*?([A-Za-z0-9 ]*(?:RTX|GTX|Radeon|Arc|UHD|Iris)[A-Za-z0-9 ]*)/i);
      if (m) gpuLabel = m[2].trim().replace(/\s+GPU$/i, '');
      else if (raw) gpuLabel = String(raw).slice(0, 28);
    }
  } catch {}
  el.mGpu.textContent = gpuLabel.split(/\(|,\s*NVIDIA|ANGLE/i).pop().trim().toUpperCase() || 'GENERIC GPU';
  el.mGpu.title = gpuLabel;

  const osName = (() => {
    const ua = navigator.userAgent;
    if (/Windows NT 10/.test(ua)) return 'WINDOWS 11 / x64';
    if (/Windows/.test(ua)) return 'WINDOWS';
    if (/Mac OS/.test(ua)) return 'macOS';
    if (/Linux/.test(ua)) return 'LINUX';
    return navigator.platform || 'UNKNOWN';
  })();
  el.mOs.textContent = osName;
  el.mCpu.textContent = `${navigator.hardwareConcurrency || 8} CORES`;

  /* ---------------- settings UI ---------------- */
  function applySettings() {
    const accent = ACCENTS[settings.accent] || ACCENTS.cyan;
    document.documentElement.style.setProperty('--accent', accent);
    document.documentElement.style.setProperty('--accent-2', `color-mix(in srgb, ${accent} 72%, #ffffff)`);
    document.body.classList.toggle('hide-hud', !settings.showPanels);
    const clockBlock = document.querySelector('.bottombar .bottom-block');
    if (clockBlock) clockBlock.style.display = settings.showClock ? '' : 'none';
    el.grid.classList.toggle('off', !settings.showGrid);
    el.optPanels.checked = settings.showPanels;
    el.optClock.checked = settings.showClock;
    el.optParticles.checked = settings.showParticles;
    el.optGrid.checked = settings.showGrid;
    el.optScale.value = settings.scale;
    el.optScaleVal.textContent = settings.scale + '%';
    el.optFps.value = settings.fpsCap;
    el.optFpsVal.textContent = String(settings.fpsCap);
    el.optAccent.value = settings.accent;
  }
  el.optPanels.onchange = () => { settings.showPanels = el.optPanels.checked; saveSettings(); applySettings(); };
  el.optClock.onchange = () => { settings.showClock = el.optClock.checked; saveSettings(); applySettings(); };
  el.optParticles.onchange = () => { settings.showParticles = el.optParticles.checked; saveSettings(); applySettings(); };
  el.optGrid.onchange = () => { settings.showGrid = el.optGrid.checked; saveSettings(); applySettings(); };
  el.optScale.oninput = () => { settings.scale = +el.optScale.value; saveSettings(); applySettings(); };
  el.optFps.oninput = () => { settings.fpsCap = +el.optFps.value; saveSettings(); applySettings(); };
  el.optAccent.onchange = () => { settings.accent = el.optAccent.value; saveSettings(); applySettings(); };
  el.settingsBtn.onclick = () => { el.settings.hidden = !el.settings.hidden; };
  el.settingsClose.onclick = () => { el.settings.hidden = true; };
  window.addEventListener('keydown', (e) => {
    if (e.key === 'h' || e.key === 'H') {
      settings.showPanels = !settings.showPanels;
      saveSettings(); applySettings();
    } else if (e.key === 'Escape') {
      el.settings.hidden = true;
    }
  });
  applySettings();
  if (!SHOW_CENTER) el.hint.style.display = 'none'; else setTimeout(() => el.hint.classList.add('fade'), 14000);

  /* ---------------- Wallpaper Engine bridge ---------------- */
  function processWe() {
    const q = window.__weQueue || [];
    while (q.length) {
      const [kind, p] = q.shift();
      if (kind === 'user' && p) {
        if (p.showpanels) settings.showPanels = !!p.showpanels.value;
        if (p.showclock) settings.showClock = !!p.showclock.value;
        if (p.showparticles) settings.showParticles = !!p.showparticles.value;
        if (p.showgrid) settings.showGrid = !!p.showgrid.value;
        if (p.characterscale) settings.scale = clamp(+p.characterscale.value || 100, 70, 130);
        if (p.fpscap) settings.fpsCap = clamp(+p.fpscap.value || 60, 30, 60);
        if (p.accentcolor && p.accentcolor.value) settings.accent = p.accentcolor.value;
        saveSettings(); applySettings();
      }
    }
  }

  /* ---------------- canvases ---------------- */
  const bgCtx = el.bg.getContext('2d');
  const petCtx = el.pet.getContext('2d');
  let W = innerWidth, H = innerHeight, DPR = 1;
  let particles = [];
  let dust = [];
  let sparkles = [];

  function resize() {
    W = innerWidth; H = innerHeight;
    DPR = clamp(window.devicePixelRatio || 1, 1, 2);
    for (const c of [el.bg, el.pet]) {
      c.width = Math.round(W * DPR);
      c.height = Math.round(H * DPR);
    }
    bgCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
    petCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
    initParticles();
  }
  function initParticles() {
    const n = Math.round(clamp((W * H) / 26000, 36, 120));
    particles = [];
    for (let i = 0; i < n; i++) {
      particles.push({
        x: Math.random() * W, y: Math.random() * H,
        r: rnd(0.8, 2.6), vy: rnd(-14, -3), vx: rnd(-5, 5),
        a: rnd(0.15, 0.6), phase: rnd(0, Math.PI * 2), twinkle: rnd(0.6, 2.2)
      });
    }
  }
  window.addEventListener('resize', resize);
  resize();

  /* ---------------- drawing: background ---------------- */
  function drawBackground(t) {
    bgCtx.clearRect(0, 0, W, H);
    if (!settings.showParticles) return;
    for (const p of particles) {
      p.y += p.vy * 0.016;
      p.x += p.vx * 0.016 + Math.sin(t * 0.5 + p.phase) * 0.08;
      if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
      if (p.x < -10) p.x = W + 10;
      if (p.x > W + 10) p.x = -10;
      const a = p.a * (0.6 + 0.4 * Math.sin(t * p.twinkle + p.phase));
      const grad = bgCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 6);
      grad.addColorStop(0, `rgba(160, 240, 255, ${a})`);
      grad.addColorStop(1, 'rgba(160, 240, 255, 0)');
      bgCtx.fillStyle = grad;
      bgCtx.beginPath();
      bgCtx.arc(p.x, p.y, p.r * 6, 0, Math.PI * 2);
      bgCtx.fill();
    }
  }

  /* ---------------- drawing: the Book（如我所书） ---------------- */
  function bookScale() {
    const base = Math.min(W / 1920, H / 1080);
    return base * clamp(settings.scale / 100, 0.6, 1.4) * 1.02;
  }

  function pagePolygon(side, inflate = 0) {
    // side: -1 left page, +1 right page; local coords
    const w = 286 + inflate, hTop = -150 - inflate * 0.4, hBot = 104 + inflate * 0.4;
    petCtx.beginPath();
    if (side < 0) {
      petCtx.moveTo(-12, hTop);
      petCtx.bezierCurveTo(-90, hTop - 30, -190, hTop - 26, -w, hTop);
      petCtx.lineTo(-w - 14, hBot - 12);
      petCtx.bezierCurveTo(-200, hBot + 16, -100, hBot + 20, -12, hBot);
      petCtx.closePath();
    } else {
      petCtx.moveTo(12, hTop);
      petCtx.bezierCurveTo(90, hTop - 30, 190, hTop - 26, w, hTop);
      petCtx.lineTo(w + 14, hBot - 12);
      petCtx.bezierCurveTo(200, hBot + 16, 100, hBot + 20, 12, hBot);
      petCtx.closePath();
    }
  }

  function drawBook(now, t, dt) {
    petCtx.clearRect(0, 0, W, H);

    const s = bookScale();
    const cx = W * 0.5, cy = H * 0.5;
    const accent = ACCENTS[settings.accent] || ACCENTS.cyan;

    // ---------- mouse tilt ----------
    const vx = (mouse.x - cx) / Math.max(1, W * 0.45);
    const vy = (mouse.y - cy) / Math.max(1, H * 0.45);
    book.tiltX = lerp(book.tiltX, clamp(vx, -1, 1), 1 - Math.pow(0.001, dt));
    book.tiltY = lerp(book.tiltY, clamp(vy, -1, 1), 1 - Math.pow(0.001, dt));

    // ---------- petting reaction ----------
    const sincePet = now - book.lastPetAt;
    const kick = sincePet < 480 ? 1 - sincePet / 480 : 0;
    const bob = Math.sin(t * 1.25) * 9 * s - kick * 16 * s;
    const squashY = 1 - kick * 0.05;
    const squashX = 1 + kick * 0.05;

    // ---------- soft glow behind book ----------
    petCtx.save();
    petCtx.translate(cx, cy + 10 * s);
    petCtx.scale(1, 0.72);
    const rg = petCtx.createRadialGradient(0, 0, 0, 0, 0, 480 * s);
    rg.addColorStop(0, `rgba(255, 214, 130, ${0.18 + 0.05 * Math.sin(t * 1.4) + kick * 0.2})`);
    rg.addColorStop(0.55, 'rgba(255, 214, 130, 0.07)');
    rg.addColorStop(1, 'rgba(255, 214, 130, 0)');
    petCtx.fillStyle = rg;
    petCtx.beginPath();
    petCtx.arc(0, 0, 480 * s, 0, Math.PI * 2);
    petCtx.fill();
    petCtx.restore();

    petCtx.save();
    petCtx.translate(cx, cy + bob);
    petCtx.rotate(book.tiltX * 0.05 + Math.sin(t * 0.6) * 0.012);
    petCtx.translate(0, -book.tiltY * 8);
    petCtx.scale(s * squashX, s * squashY);

    // shadow under book
    petCtx.save();
    petCtx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    petCtx.filter = 'blur(2px)';
    petCtx.beginPath();
    petCtx.ellipse(0, 158, 230, 26, 0, 0, Math.PI * 2);
    petCtx.fill();
    petCtx.restore();

    // ---------- cover (behind pages) ----------
    petCtx.save();
    const coverGradL = petCtx.createLinearGradient(-290, -160, -10, 120);
    coverGradL.addColorStop(0, '#12304a');
    coverGradL.addColorStop(1, '#0a1c2e');
    petCtx.fillStyle = coverGradL;
    pagePolygon(-1, 16);
    petCtx.fill();
    const coverGradR = petCtx.createLinearGradient(290, -160, 10, 120);
    coverGradR.addColorStop(0, '#173b58');
    coverGradR.addColorStop(1, '#0b2033');
    petCtx.fillStyle = coverGradR;
    pagePolygon(1, 16);
    petCtx.fill();
    // gold cover outline
    petCtx.lineWidth = 2.4;
    petCtx.strokeStyle = 'rgba(255, 214, 130, 0.75)';
    pagePolygon(-1, 16); petCtx.stroke();
    pagePolygon(1, 16); petCtx.stroke();
    petCtx.restore();

    // ---------- page thickness (stacked edges) ----------
    petCtx.save();
    petCtx.lineWidth = 1.6;
    for (let i = 3; i >= 1; i--) {
      petCtx.strokeStyle = `rgba(240, 222, 190, ${0.35 - i * 0.06})`;
      pagePolygon(-1, -i * 3);
      petCtx.stroke();
      pagePolygon(1, -i * 3);
      petCtx.stroke();
    }
    petCtx.restore();

    // ---------- paper pages ----------
    petCtx.save();
    // left page
    pagePolygon(-1, 0);
    const paperL = petCtx.createLinearGradient(-286, -150, -12, 104);
    paperL.addColorStop(0, '#f4e8cf');
    paperL.addColorStop(0.55, '#ecdcba');
    paperL.addColorStop(1, '#c9b58f');
    petCtx.fillStyle = paperL;
    petCtx.fill();
    // right page
    pagePolygon(1, 0);
    const paperR = petCtx.createLinearGradient(286, -150, 12, 104);
    paperR.addColorStop(0, '#fbf1da');
    paperR.addColorStop(0.55, '#f1e2c2');
    paperR.addColorStop(1, '#c9b58f');
    petCtx.fillStyle = paperR;
    petCtx.fill();

    // inner spine shading
    const spineGrad = petCtx.createLinearGradient(-30, 0, 30, 0);
    spineGrad.addColorStop(0, 'rgba(90, 60, 20, 0)');
    spineGrad.addColorStop(0.5, 'rgba(90, 60, 20, 0.35)');
    spineGrad.addColorStop(1, 'rgba(90, 60, 20, 0)');
    petCtx.fillStyle = spineGrad;
    petCtx.fillRect(-32, -160, 64, 280);
    petCtx.restore();

    // ---------- text on pages ----------
    petCtx.save();
    petCtx.textAlign = 'center';
    // right page: title
    petCtx.fillStyle = 'rgba(120, 78, 30, 0.9)';
    petCtx.font = '600 44px KaiTi, STKaiti, SimSun, "Microsoft YaHei", serif';
    petCtx.fillText('如我所书', 138, -55);
    petCtx.font = '600 12px Oxanium, "Barlow Condensed", sans-serif';
    petCtx.fillStyle = 'rgba(150, 105, 50, 0.85)';
    petCtx.fillText('AMPHOREUS / AS I HAVE WRITTEN', 138, -28);
    // chapter
    const chapter = (book.petCount % 13) + 1;
    petCtx.font = '600 16px KaiTi, SimSun, "Microsoft YaHei", serif';
    petCtx.fillStyle = 'rgba(125, 85, 36, 0.9)';
    petCtx.fillText(`第 ${'一二三四五六七八九十甲乙丙'[Math.min(12, chapter - 1)] || chapter} 章`, 138, 0);
    // lines on both pages
    petCtx.strokeStyle = 'rgba(120, 85, 42, 0.38)';
    petCtx.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
      const y = 24 + i * 15;
      petCtx.beginPath();
      petCtx.moveTo(52, y);
      petCtx.quadraticCurveTo(138, y + 2, 222, y);
      petCtx.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const y = -44 + i * 15;
      petCtx.beginPath();
      petCtx.moveTo(-224, y);
      petCtx.quadraticCurveTo(-118, y + 2, -42, y);
      petCtx.stroke();
    }
    // left page small vertical quote
    petCtx.fillStyle = 'rgba(120, 85, 42, 0.75)';
    petCtx.font = '500 14px KaiTi, SimSun, "Microsoft YaHei", serif';
    petCtx.fillText('「 记 忆 是 世 界 的 原 点 」', -134, 44);
    petCtx.restore();

    // ---------- bookmark ribbon ----------
    petCtx.save();
    petCtx.fillStyle = '#b53b3b';
    petCtx.beginPath();
    petCtx.moveTo(252, -150);
    petCtx.lineTo(270, -150);
    petCtx.lineTo(270, -42);
    petCtx.lineTo(261, -54);
    petCtx.lineTo(252, -42);
    petCtx.closePath();
    petCtx.fill();
    petCtx.strokeStyle = 'rgba(255, 214, 130, 0.8)';
    petCtx.lineWidth = 1.2;
    petCtx.stroke();
    petCtx.restore();

    // ---------- page flip animation ----------
    const flipP = clamp((now - book.flipStart) / 700, 0, 1);
    if (flipP < 1) {
      const dir = book.flipDir;
      const angle = flipP * Math.PI;
      const xOut = dir > 0 ? 286 * Math.cos(angle) : -286 * Math.cos(angle);
      const lift = Math.sin(angle) * 70;
      petCtx.save();
      petCtx.beginPath();
      petCtx.moveTo(dir * 10, -150);
      petCtx.bezierCurveTo(xOut * 0.45, -150 - lift * 0.7, xOut * 0.8, -160 - lift, xOut, -150 - lift);
      petCtx.lineTo(xOut, 104 - lift * 0.6);
      petCtx.bezierCurveTo(xOut * 0.8, 120 - lift * 0.8, xOut * 0.4, 122 - lift * 0.4, dir * 10, 104);
      petCtx.closePath();
      const flipGrad = petCtx.createLinearGradient(dir * 10, -150, xOut, 110);
      flipGrad.addColorStop(0, 'rgba(255, 249, 230, 0.96)');
      flipGrad.addColorStop(0.5, 'rgba(240, 226, 196, 0.94)');
      flipGrad.addColorStop(1, 'rgba(214, 194, 158, 0.92)');
      petCtx.fillStyle = flipGrad;
      petCtx.shadowColor = 'rgba(255, 220, 150, 0.6)';
      petCtx.shadowBlur = 18;
      petCtx.fill();
      petCtx.shadowBlur = 0;
      petCtx.strokeStyle = 'rgba(120, 85, 42, 0.45)';
      petCtx.lineWidth = 1.4;
      petCtx.stroke();
      petCtx.restore();
    }

    // ---------- feather quill ----------
    petCtx.save();
    petCtx.translate(-204 + Math.sin(t * 1.1) * 7, -160 + Math.sin(t * 1.7) * 7 - kick * 12);
    petCtx.rotate(-0.72 + Math.sin(t * 1.3) * 0.08 + book.tiltX * 0.06);
    // shaft
    petCtx.strokeStyle = 'rgba(255, 238, 200, 0.95)';
    petCtx.lineWidth = 2.2;
    petCtx.beginPath();
    petCtx.moveTo(0, 46);
    petCtx.quadraticCurveTo(-6, -10, 0, -64);
    petCtx.stroke();
    // vane
    const vaneGrad = petCtx.createLinearGradient(0, -64, 30, 40);
    vaneGrad.addColorStop(0, 'rgba(255, 252, 244, 0.96)');
    vaneGrad.addColorStop(0.6, 'rgba(255, 226, 196, 0.92)');
    vaneGrad.addColorStop(1, 'rgba(255, 190, 170, 0.9)');
    petCtx.fillStyle = vaneGrad;
    petCtx.beginPath();
    petCtx.moveTo(0, -64);
    petCtx.bezierCurveTo(26, -46, 34, -10, 26, 16);
    petCtx.bezierCurveTo(18, 34, 8, 42, 0, 46);
    petCtx.bezierCurveTo(-14, 28, -22, -8, -16, -36);
    petCtx.bezierCurveTo(-12, -50, -6, -58, 0, -64);
    petCtx.closePath();
    petCtx.fill();
    petCtx.strokeStyle = 'rgba(190, 140, 90, 0.5)';
    petCtx.lineWidth = 1.1;
    petCtx.stroke();
    petCtx.restore();

    // ---------- floating golden dust from pages ----------
    if (now > book.dustAt) {
      book.dustAt = now + rnd(260, 520);
      dust.push({
        x: cx + rnd(-240, 240) * s,
        y: cy - 10 * s + rnd(-60, 80) * s,
        r: rnd(1, 2.6) * s, v: rnd(14, 34) * s,
        vx: rnd(-12, 12), alpha: rnd(0.35, 0.85), life: 0, wob: rnd(0, 6)
      });
    }

    petCtx.restore();

    // dust in screen space
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i];
      d.y -= d.v * dt;
      d.x += d.vx * dt + Math.sin(t * 2 + d.wob) * 6 * dt;
      d.life += dt;
      if (d.life > 3 || d.y < -20) { dust.splice(i, 1); continue; }
      const a = d.alpha * (1 - d.life / 3);
      petCtx.beginPath();
      petCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      petCtx.fillStyle = `rgba(255, 223, 150, ${a})`;
      petCtx.shadowColor = 'rgba(255, 214, 130, 0.9)';
      petCtx.shadowBlur = 8;
      petCtx.fill();
      petCtx.shadowBlur = 0;
    }

    // ---------- sparkles on click ----------
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const h = sparkles[i];
      h.x += h.vx * dt; h.y += h.vy * dt;
      h.vy += 26 * dt;
      h.life += dt;
      if (h.life > 1.5) { sparkles.splice(i, 1); continue; }
      petCtx.save();
      petCtx.globalAlpha = 1 - h.life / 1.5;
      petCtx.font = `${Math.round(h.size * s)}px sans-serif`;
      petCtx.textAlign = 'center';
      petCtx.fillStyle = h.color;
      petCtx.shadowColor = h.color;
      petCtx.shadowBlur = 12;
      petCtx.fillText(h.ch, h.x, h.y);
      petCtx.restore();
    }

    return { cx, cy, s, accent };
  }

  /* ---------------- interaction ---------------- */
  window.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.movedAt = performance.now();
  }, { passive: true });

  el.pet.addEventListener('pointerdown', (e) => {
    if (!SHOW_CENTER) return;
    const s = bookScale();
    const cx = W * 0.5, cy = H * 0.5;
    const dx = (e.clientX - cx) / (310 * s);
    const dy = (e.clientY - cy) / (200 * s);
    if (dx * dx + dy * dy > 1) return;
    petTheBook(e.clientX, e.clientY);
  });

  function petTheBook(px, py) {
    const now = performance.now();
    const s = bookScale();
    book.petCount++;
    book.lastPetAt = now;
    book.petUntil = now + 1100;
    book.flipStart = now;
    book.flipDir = book.petCount % 2 === 0 ? 1 : -1;
    metrics.spike = Math.min(60, metrics.spike + rnd(6, 12));
    behavior.affection = clamp(behavior.affection + 3, 0, 100);
    behavior.trust = clamp(behavior.trust + 1, 0, 100);
    behavior.curiosity = clamp(behavior.curiosity + 2, 0, 100);
    showSpeech(pick(petPhrases));
    addLog(`page turned (+affection) #${book.petCount}`);
    const cx = W * 0.5, cy = H * 0.5;
    for (let i = 0; i < 8; i++) {
      sparkles.push({
        x: cx + rnd(-220, 220) * s,
        y: cy + rnd(-130, 60) * s,
        vx: rnd(-30, 30), vy: rnd(-85, -30),
        size: rnd(14, 26), life: 0,
        ch: Math.random() < 0.5 ? '✦' : '✧',
        color: Math.random() < 0.6 ? '#ffd993' : (ACCENTS[settings.accent] || '#7fe3ff')
      });
    }
  }

  /* ---------------- clock & metrics ---------------- */
  const sessionStart = performance.now();
  function fmtDur(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
  }
  function updateClock() {
    const now = new Date();
    el.clockBig.textContent = `${now.getFullYear()}/${pad2(now.getMonth() + 1)}/${pad2(now.getDate())} ${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())} 星期${'日一二三四五六'[now.getDay()]}`;
    const dayMs = 86400000;
    const elapsed = now.getHours() * 3600000 + now.getMinutes() * 60000 + now.getSeconds() * 1000 + now.getMilliseconds();
    const pct = (elapsed / dayMs) * 100;
    el.dayPct.textContent = pct.toFixed(1) + '%';
    el.dayBar.style.width = pct + '%';
    el.elapsedPct.textContent = (elapsed / (12 * 3600000) * 100).toFixed(1) + '%';
    el.mLocal.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
    el.sessionElapsed.textContent = fmtDur(performance.now() - sessionStart);
    el.mUptime.textContent = `SESSION ${fmtDur(performance.now() - sessionStart)}`;
    const h = now.getHours();
    el.cScene.textContent = h >= 4 && h < 7 ? 'DESKTOP / DAWN' : h >= 7 && h < 18 ? 'DESKTOP / DAY' : h >= 18 && h < 22 ? 'DESKTOP / DUSK' : 'DESKTOP / NIGHT';
  }

  /* ---------------- main loop ---------------- */
  let lastFrame = 0;
  let fpsFrames = 0, fpsAt = performance.now(), fpsShown = 60;
  let lastUi = 0;

  function frame(now) {
    requestAnimationFrame(frame);

    processWe();
    const interval = 1000 / clamp(settings.fpsCap, 15, 60);
    if (lastFrame && now - lastFrame < interval - 1) return;
    const dt = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 0.016;
    lastFrame = now;
    const t = now / 1000;

    drawBackground(t);
    if (SHOW_CENTER) drawBook(now, t, dt);

    // fps meter
    fpsFrames++;
    if (now - fpsAt >= 500) {
      fpsShown = Math.round(fpsFrames * 1000 / (now - fpsAt));
      fpsFrames = 0; fpsAt = now;
    }

    // UI refresh @ ~4Hz
    if (now - lastUi < 250) return;
    lastUi = now;

    updateClock();
    el.topMem.textContent = metrics.mem.toFixed(1) + '%';

    // metrics drift
    metrics.spike = Math.max(0, metrics.spike - dt * 6);
    metrics.load = clamp(24 + Math.sin(t * 0.55) * 6 + rnd(-1.5, 1.5) + metrics.spike, 8, 95);
    metrics.mem = clamp(38.1 + Math.sin(t * 0.13) * 1.6 + rnd(-0.15, 0.15), 30, 52);
    metrics.temp = clamp(32.4 + Math.sin(t * 0.21) * 2.2 + rnd(-0.2, 0.2), 28, 42);
    metrics.coolant = clamp(19.1 + Math.sin(t * 0.17) * 1.6 + rnd(-0.15, 0.15), 15, 26);
    metrics.conf = clamp(89.2 + Math.sin(t * 0.3) * 2 + rnd(-0.4, 0.4), 80, 97);

    el.mLoad.textContent = Math.round(metrics.load) + '%';
    el.bLoad.style.width = metrics.load + '%';
    el.mMem.textContent = metrics.mem.toFixed(1) + '%';
    el.bMem.style.width = metrics.mem + '%';
    el.mTemp.textContent = metrics.temp.toFixed(1) + ' °C';
    el.mCoolant.textContent = metrics.coolant.toFixed(1) + ' °C';
    el.mConf.textContent = metrics.conf.toFixed(1) + '%';
    el.fpsVal.textContent = String(fpsShown);
    el.topAlert.textContent = book.petCount ? `✦ ${book.petCount}` : '·';

    // behavior drift
    const petting = now < book.petUntil;
    behavior.energy = clamp(behavior.energy - dt * 0.15 + (petting ? dt * 2 : 0), 20, 100);
    for (const [k, idN, idB] of [['curiosity', 'pCur', 'bCur'], ['trust', 'pTru', 'bTru'], ['energy', 'pEne', 'bEne'], ['affection', 'pAff', 'bAff']]) {
      behavior[k] = clamp(behavior[k] + rnd(-0.3, 0.3), 0, 100);
      el[idN].textContent = Math.round(behavior[k]) + '%';
      el[idB].style.width = behavior[k] + '%';
    }

    // cognition / state machine
    const pettingNow = now < book.petUntil;
    let thinking = 'IDLE', stateName = 'CALM';
    if (pettingNow) { thinking = 'READING'; stateName = 'HAPPY'; }
    else if (now < book.thoughtUntil) { thinking = book.thought; stateName = book.thought; }
    else stateName = weather.stateEn || 'CLEAR';
    el.cThink.textContent = thinking;
    el.cState.textContent = stateName;
    el.cRecog.textContent = 'ACTIVE';
    el.cDeduce.textContent = (now < book.thoughtUntil || pettingNow) ? 'ACTIVE' : 'DORMANT';
    el.cSubject.textContent = 'USER';
    el.runLabel.textContent = pettingNow ? 'RESPONDING' : 'RUNNING';

    // periodic thoughts & speech & logs
    if (now > book.nextThoughtAt) {
      book.nextThoughtAt = now + rnd(9000, 18000);
      book.thought = pick(thoughtNames);
      book.thoughtUntil = now + rnd(2200, 4200);
    }
    if (SHOW_CENTER && now > book.nextSpeechAt) {
      book.nextSpeechAt = now + rnd(16000, 30000);
      showSpeech(pick(phrases));
    }
    if (Math.random() < 0.10) addLog(pick(idleLogs));
    if (!logs.length) addLog(pick(idleLogs));
  }

  updateClock();
  addLog('system init complete');
  addLog(SHOW_CENTER ? '如我所书 / page record loaded' : 'desktop surface ready');
  requestAnimationFrame(frame);
})();
