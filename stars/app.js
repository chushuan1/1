/* 星空 · 星座控制台 — 主逻辑：星空投影渲染、南北半球切换、点击星座路由、详情页 */
(function () {
  'use strict';

  const data = window.SKY_DATA;
  if (!data) return;
  const CONS = data.constellations;
  const STARS = data.stars;
  const TOOLS = window.SKY_TOOL_MAP || {};
  const byId = new Map(CONS.map((c) => [c.id, c]));

  const sky = document.getElementById('sky');
  const ctx = sky.getContext('2d');
  let skyScroll = document.getElementById('sky-scroll');
  // 兼容旧缓存里的 index.html（没有 .sky-scroll 包裹层）：运行时自动补上，避免手机端空白
  if (!skyScroll) {
    skyScroll = document.createElement('div');
    skyScroll.id = 'sky-scroll';
    skyScroll.className = 'sky-scroll';
    skyScroll.style.cssText = 'position:absolute;inset:0;overflow:auto;-webkit-overflow-scrolling:touch;';
    sky.parentNode.insertBefore(skyScroll, sky);
    skyScroll.appendChild(sky);
  }
  const skyView = document.getElementById('sky-view');
  const detailView = document.getElementById('detail-view');
  const hoverCard = document.getElementById('hover-card');
  const hcZh = hoverCard.querySelector('.hc-zh');
  const hcLa = hoverCard.querySelector('.hc-la');
  const hcTool = hoverCard.querySelector('.hc-tool');
  const skyCount = document.getElementById('sky-count');
  const skyClock = document.getElementById('sky-clock');
  const hemiButtons = Array.from(document.querySelectorAll('.hemi-switch button'));
  const backBtn = document.getElementById('back-btn');
  const prevBtn = document.getElementById('prev-btn');
  const nextBtn = document.getElementById('next-btn');
  const mini = document.getElementById('mini');
  const dZh = document.getElementById('d-zh');
  const dLa = document.getElementById('d-la');
  const dDesc = document.getElementById('d-desc');
  const dInfo = document.getElementById('d-info');
  const toolName = document.getElementById('tool-name');
  const toolDesc = document.getElementById('tool-desc');
  const toolBody = document.getElementById('tool-body');

  const state = {
    hemi: new URLSearchParams(location.search).get('hemi') === 'S' ? 'S' : 'N',
    hover: null,
    mouse: { x: -9999, y: -9999 },
    W: 0, H: 0, dpr: 1, cx: 0, cy: 0, R: 0, fit: null, small: false,
    proj: null,
    bgStars: [],
    view: 'sky',
    raf: 0,
    toolCleanup: null,
    currentId: null,
  };

  /* ------------- 基础工具 ------------- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pad2 = (n) => String(n).padStart(2, '0');
  function starColor(bv) {
    if (bv === undefined || bv === null) return '255,255,255';
    if (bv < -0.1) return '176,206,255';
    if (bv < 0.4) return '232,240,255';
    if (bv < 0.9) return '255,246,222';
    if (bv < 1.4) return '255,220,168';
    return '255,186,140';
  }
  function raToHms(raDeg) {
    const r = ((raDeg % 360) + 360) % 360;
    const h = r / 15;
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    return `${hh}h ${pad2(mm)}m`;
  }
  function decToStr(dec) {
    const d = Math.abs(dec);
    return `${dec >= 0 ? '+' : '-'}${d.toFixed(1)}°`;
  }

  /* ------------- 星空投影（等距圆柱投影，整页平铺，横轴赤经 0h–24h，纵轴赤纬） ------------- */
  const wrap360 = (ra) => ((ra % 360) + 360) % 360;
  const wrap180 = (d) => {
    let v = ((d + 180) % 360 + 360) % 360 - 180;
    return v;
  };
  // 计算内容适配矩形：把赤纬范围与赤经展开整体缩放到页面中央并留边距，
  // 接缝选在切分星座最少的角度，所有内容都裁剪在矩形内，不会跑出网页。
  function computeFit(hemi, W, H) {
    const padX = Math.max(14, W * 0.03);
    const L = padX, R = W - padX;
    const T = state.small ? 96 : Math.min(62, H * 0.12);
    const B = H - (state.small ? 64 : Math.min(52, H * 0.1));
    let decLo = Infinity, decHi = -Infinity;
    const runs = [];
    for (const c of CONS) {
      if (c.hemi !== hemi) continue;
      const cr = wrap360(c.ra);
      for (const line of c.lines) {
        // 完整画出该半球的每个星座（不按赤道截断，避免星座被页面边缘切掉）
        const uw = line.map((p) => [cr + wrap180(p[0] - cr), p[1]]);
        let mn = Infinity, mx = -Infinity;
        for (const p of uw) {
          if (p[1] < decLo) decLo = p[1];
          if (p[1] > decHi) decHi = p[1];
          if (p[0] < mn) mn = p[0];
          if (p[0] > mx) mx = p[0];
        }
        runs.push([mn, mx]);
      }
    }
    if (!isFinite(decLo)) { decLo = hemi === 'N' ? 0 : -90; decHi = hemi === 'N' ? 90 : 0; }
    // 在 0..359° 里找让“被接缝切断的连线”最少的接缝角度
    let seam = 0, bestCross = Infinity;
    for (let a = 0; a < 360; a++) {
      let cross = 0;
      for (const [mn, mx] of runs) {
        const span = mx - mn;
        if (span >= 359.999 || ((a - mn) % 360 + 360) % 360 < span - 1e-9) cross++;
      }
      if (cross < bestCross) { bestCross = cross; seam = a; }
    }
    return { L, R, T, B, w: R - L, h: B - T, seam, decLo, decHi };
  }
  function fitX(fit, ra) { return fit.L + wrap360(ra - fit.seam) / 360 * fit.w; }
  function fitY(fit, dec) {
    const t = (fit.decHi - dec) / Math.max(1e-6, fit.decHi - fit.decLo);
    return fit.T + clamp(t, 0, 1) * fit.h;
  }
  function fitProj(fit, ra, dec) { return [fitX(fit, ra), fitY(fit, dec)]; }
  // 把折线按赤经区间 [lo, hi] 裁剪（接缝处截断，保证不画出内容矩形）
  function clipPolylineRA(points, lo, hi) {
    const runs = [];
    let cur = [];
    for (let i = 0; i < points.length - 1; i++) {
      const x1 = points[i][0], y1 = points[i][1], x2 = points[i + 1][0], y2 = points[i + 1][1];
      const dx = x2 - x1;
      let t0 = 0, t1 = 1, ok = true;
      if (dx === 0) {
        if (x1 < lo || x1 > hi) ok = false;
      } else {
        const tA = (lo - x1) / dx, tB = (hi - x1) / dx;
        t0 = Math.max(t0, Math.min(tA, tB));
        t1 = Math.min(t1, Math.max(tA, tB));
        if (t0 > t1) ok = false;
      }
      if (!ok) { if (cur.length >= 2) runs.push(cur); cur = []; continue; }
      const ax = x1 + dx * t0, ay = y1 + (y2 - y1) * t0;
      const bx = x1 + dx * t1, by = y1 + (y2 - y1) * t1;
      if (cur.length === 0) {
        cur.push([ax, ay]);
      } else {
        const last = cur[cur.length - 1];
        if (Math.hypot(last[0] - ax, last[1] - ay) > 1e-6) {
          if (cur.length >= 2) runs.push(cur);
          cur = [[ax, ay]];
        }
      }
      cur.push([bx, by]);
    }
    if (cur.length >= 2) runs.push(cur);
    return runs;
  }

  function makeBgStars() {
    const arr = [];
    const n = Math.round((state.W * state.H) / 5200);
    for (let i = 0; i < n; i++) {
      arr.push({
        x: Math.random() * state.W,
        y: Math.random() * state.H,
        r: Math.random() * 1.15 + 0.25,
        a: Math.random() * 0.55 + 0.12,
        tw: Math.random() * Math.PI * 2,
        sp: Math.random() * 1.2 + 0.4,
      });
    }
    state.bgStars = arr;
  }

  function layout() {
    const { hemi, W, H } = state;
    const fit = computeFit(hemi, W, H);
    state.fit = fit;
    const labelFont = clamp(Math.min(W, H) * 0.016, 11, 15);
    const cons = [];
    for (const c of CONS) {
      if (c.hemi !== hemi) continue;
      const centerRa = wrap360(c.ra);
      const lines = [];
      for (const line of c.lines) {
        // 以星座中心赤经展开经度，避免跨 0h/24h 接缝的连线断裂
        const run = line.map((p) => [centerRa + wrap180(p[0] - centerRa), p[1]]);
        const ras = run.map((p) => p[0]);
        const minRa = Math.min(...ras), maxRa = Math.max(...ras);
        // 取落在 [seam, seam+360] 窗口内的副本（跨接缝的在窗口边缘裁剪，绝不越出内容矩形）
        const k0 = Math.floor((fit.seam - maxRa) / 360);
        for (let k = k0; k <= k0 + 1; k++) {
          const shift = k * 360;
          if (maxRa + shift < fit.seam - 1e-6 || minRa + shift > fit.seam + 360 + 1e-6) continue;
          const shifted = run.map(([ra, dec]) => [ra + shift, dec]);
          for (const piece of clipPolylineRA(shifted, fit.seam, fit.seam + 360)) {
            lines.push(piece.map(([ra, dec]) => [
              fit.L + (ra - fit.seam) / 360 * fit.w,
              fitY(fit, dec),
            ]));
          }
        }
      }
      if (!lines.length) continue;
      const ctr = fitProj(fit, centerRa, c.dec);
      cons.push({
        c, lines, ctr, labelR: 0,
        clickable: true,
        segs: lines.flatMap((pts) => {
          const segs = [];
          for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]]);
          return segs;
        }),
      });
    }

    // 标签避让（按大小排序，较大的星座优先放置标签），位置夹在内容矩形内
    const placed = [];
    const sorted = [...cons].sort((a, b) => b.c.nstars - a.c.nstars);
    for (const item of sorted) {
      item.showLabel = false;
      const w = item.c.zh.length * labelFont + 4;
      const h = labelFont + 6;
      item.ctr[0] = clamp(item.ctr[0], fit.L + 34, fit.R - 34);
      item.ctr[1] = clamp(item.ctr[1], fit.T + h, fit.B - h * 0.5);
      const box = [item.ctr[0] - w / 2, item.ctr[1] - h / 2, w, h];
      let overlap = false;
      for (const b of placed) {
        if (box[0] < b[0] + b[2] && box[0] + box[2] > b[0] && box[1] < b[1] + b[3] && box[1] + box[3] > b[1]) { overlap = true; break; }
      }
      if (!overlap) { item.showLabel = true; item.labelBox = box; placed.push(box); }
    }

    const stars = [];
    for (const s of STARS) {
      const [lon, dec, mag, bv] = s;
      if (dec < fit.decLo - 0.5 || dec > fit.decHi + 0.5) continue;
      const [x, y] = fitProj(fit, lon, dec);
      if (x < fit.L - 2 || x > fit.R + 2 || y < fit.T - 2 || y > fit.B + 2) continue;
      stars.push({ x, y, mag, bv, phase: Math.random() * 6.28, speed: 0.6 + Math.random() * 1.6 });
    }

    state.proj = { cons, stars, labelFont };
  }

  function resize() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = skyScroll.clientWidth || window.innerWidth;
    const vh = skyScroll.clientHeight || window.innerHeight;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const small = vw < 760 || (coarse && vw < 1000);
    state.small = small;
    // 小屏（手机/平板）：把星图画布放大到可读的最小逻辑尺寸，外层容器可横向/纵向滑动
    if (small) {
      state.W = Math.max(vw, 1280);
      state.H = Math.max(vh, Math.round(state.W * 0.58));
    } else {
      state.W = vw;
      state.H = vh;
    }
    sky.style.width = state.W + 'px';
    sky.style.height = state.H + 'px';
    sky.width = Math.round(state.W * state.dpr);
    sky.height = Math.round(state.H * state.dpr);
    state.cx = state.W / 2;
    state.cy = state.H / 2;
    state.R = Math.min(state.W, state.H) * 0.42;
    makeBgStars();
    layout();
  }

  /* ------------- 渲染循环 ------------- */
  let lastT = 0;
  function frame(now) {
    if (state.view !== 'sky') { state.raf = 0; return; }
    state.raf = requestAnimationFrame(frame);
    const t = now / 1000;
    const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016);
    lastT = now;
    draw(t);
  }

  function draw(t) {
    const { W, H, dpr, cx, cy, R, hemi, hover, proj } = state;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // 屏幕背景浮尘
    for (const s of state.bgStars) {
      const a = s.a * (0.55 + 0.45 * Math.sin(t * s.sp + s.tw));
      ctx.fillStyle = `rgba(200,220,255,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 整页平铺底图（无圆形边界）
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, hemi === 'N' ? 'rgba(10,22,48,0.72)' : 'rgba(22,18,56,0.72)');
    g.addColorStop(0.55, 'rgba(8,16,36,0.66)');
    g.addColorStop(1, 'rgba(4,8,18,0.82)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 平铺坐标网格：只画在内容适配矩形内
    const fit = state.fit;
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(140,180,255,0.09)';
    for (let a = 0; a < 12; a++) {
      const x = fitX(fit, a * 30);
      ctx.beginPath(); ctx.moveTo(x, fit.T); ctx.lineTo(x, fit.B); ctx.stroke();
    }
    const decStart = Math.ceil(fit.decLo / 15) * 15;
    for (let dec = decStart; dec <= fit.decHi; dec += 15) {
      const y = fitY(fit, dec);
      ctx.beginPath(); ctx.moveTo(fit.L, y); ctx.lineTo(fit.R, y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(140,180,255,0.16)';
    ctx.strokeRect(fit.L + 0.5, fit.T + 0.5, fit.w - 1, fit.h - 1);
    // 赤道线（北：矩形底边；南：矩形顶边）
    ctx.strokeStyle = 'rgba(140,180,255,0.26)';
    ctx.beginPath();
    const eqY = hemi === 'N' ? fit.B : fit.T;
    ctx.moveTo(fit.L, eqY + 0.5); ctx.lineTo(fit.R, eqY + 0.5);
    ctx.stroke();

    // 网格刻度文字
    ctx.fillStyle = 'rgba(160,190,235,0.40)';
    ctx.font = '10px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let a = 0; a < 12; a++) {
      const x = fitX(fit, a * 30);
      if (x < fit.L - 20 || x > fit.R + 20) continue;
      ctx.fillText(`${a * 2}h`, clamp(x, fit.L + 14, fit.R - 14), H - 12);
    }
    ctx.textAlign = 'left';
    for (let dec = decStart; dec <= fit.decHi; dec += 15) {
      const y = fitY(fit, dec);
      ctx.fillText(hemi === 'N' ? `+${dec}°` : `-${dec}°`, fit.L + 10, clamp(y - 8, fit.T + 12, fit.B - 12));
    }
    ctx.fillStyle = 'rgba(190,215,255,0.5)';
    ctx.font = '12px "Microsoft YaHei", sans-serif';
    if (hemi === 'N') ctx.fillText('北天极 +90°', fit.L + 10, fit.T + 14);
    else ctx.fillText('南天极 −90°', fit.L + 10, fit.B - 14);

    // 背景星
    for (const s of proj.stars) {
      const tw = 0.72 + 0.28 * Math.sin(t * s.speed + s.phase);
      const size = clamp((6.4 - s.mag) * 0.48, 0.5, 3.4);
      const a = clamp(0.95 - (s.mag - 1) * 0.11, 0.28, 0.98) * tw;
      const col = starColor(s.bv);
      ctx.fillStyle = `rgba(${col},${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, size, 0, Math.PI * 2);
      ctx.fill();
      if (s.mag < 2.2) {
        const gl = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, size * 5);
        gl.addColorStop(0, `rgba(${col},0.32)`);
        gl.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = gl;
        ctx.beginPath();
        ctx.arc(s.x, s.y, size * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 星座连线与星点
    for (const item of proj.cons) {
      const isHover = hover && hover.c.id === item.c.id;
      const active = item.clickable;
      if (!active) continue;
      ctx.lineWidth = isHover ? 2.4 : 1.1;
      ctx.strokeStyle = isHover ? 'rgba(255,216,130,0.95)' : 'rgba(120,190,255,0.42)';
      ctx.shadowColor = isHover ? 'rgba(255,214,120,0.9)' : 'rgba(120,190,255,0.6)';
      ctx.shadowBlur = isHover ? 12 : 4;
      for (const pts of item.lines) {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      // 连线节点
      ctx.fillStyle = isHover ? '#ffe3a1' : 'rgba(225,240,255,0.9)';
      for (const pts of item.lines) {
        for (const p of pts) {
          ctx.beginPath();
          ctx.arc(p[0], p[1], isHover ? 2.2 : 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 标签
      const fs = proj.labelFont;
      ctx.font = `${isHover ? '700 ' : ''}${fs}px "Microsoft YaHei", "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (isHover) {
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 6;
        ctx.fillStyle = '#ffe3a1';
        ctx.fillText(item.c.zh, item.ctr[0], item.ctr[1]);
        ctx.shadowBlur = 0;
      } else if (item.showLabel) {
        ctx.fillStyle = 'rgba(208,224,250,0.82)';
        ctx.fillText(item.c.zh, item.ctr[0], item.ctr[1]);
      }
    }
    // 鼠标悬停高亮圈
    if (state.hover) {
      const p = state.hover.ctr;
      ctx.strokeStyle = 'rgba(255,214,120,0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /* ------------- 命中检测 ------------- */
  function segDist2(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    let t = l2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / l2;
    t = clamp(t, 0, 1);
    const qx = x1 + dx * t, qy = y1 + dy * t;
    return (px - qx) ** 2 + (py - qy) ** 2;
  }
  function hitTest(mx, my) {
    if (!state.proj) return null;
    let best = null, bestD = Infinity;
    const thresh = clamp(state.R * 0.045, 9, 20);
    const th2 = thresh * thresh;
    for (const item of state.proj.cons) {
      if (!item.clickable) continue;
      let d = Infinity;
      for (const s of item.segs) {
        const dd = segDist2(mx, my, s[0], s[1], s[2], s[3]);
        if (dd < d) d = dd;
      }
      // 标签区域命中
      if (item.labelBox) {
        const b = item.labelBox;
        if (mx > b[0] - 6 && mx < b[0] + b[2] + 6 && my > b[1] - 6 && my < b[1] + b[3] + 6) d = Math.min(d, 0);
      }
      if (d <= th2 && d < bestD) { best = item; bestD = d; }
    }
    if (best) best.ctr = best.ctr; // keep
    return best;
  }

  /* ------------- 悬停 / 点击 ------------- */
  function updateHover(x, y) {
    state.mouse.x = x; state.mouse.y = y;
    const item = hitTest(x, y);
    state.hover = item;
    if (item) {
      sky.style.cursor = 'pointer';
      hcZh.textContent = item.c.zh;
      hcLa.textContent = `${item.c.la} · ${item.c.en} · ${item.c.id}`;
      const tool = TOOLS[item.c.id];
      hcTool.textContent = `内置工具：${tool ? tool.name : '—'}`;
      hoverCard.hidden = false;
      const cardW = 240;
      const px = clamp(x + 16, 8, state.W - cardW - 8);
      const py = y + 18 > state.H - 90 ? y - 84 : y + 18;
      hoverCard.style.left = `${px}px`;
      hoverCard.style.top = `${py}px`;
    } else {
      sky.style.cursor = 'default';
      hoverCard.hidden = true;
    }
  }

  sky.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return; // 触屏滑动时不显示悬浮卡
    const rect = sky.getBoundingClientRect();
    updateHover(e.clientX - rect.left, e.clientY - rect.top);
  });
  sky.addEventListener('pointerleave', () => {
    state.hover = null;
    hoverCard.hidden = true;
  });
  sky.addEventListener('click', (e) => {
    const rect = sky.getBoundingClientRect();
    const item = hitTest(e.clientX - rect.left, e.clientY - rect.top);
    if (!item) return;
    location.hash = '#/c/' + item.c.id;
  });

  /* ------------- 顶部控件 ------------- */
  function setHemi(h) {
    if (state.hemi === h) return;
    state.hemi = h;
    state.hover = null;
    hoverCard.hidden = true;
    hemiButtons.forEach((b) => b.classList.toggle('on', b.dataset.hemi === h));
    layout();
    updateCount();
  }
  function updateCount() {
    const n = CONS.filter((c) => c.hemi === state.hemi).length;
    skyCount.textContent = `${state.hemi === 'N' ? '北半球' : '南半球'} · ${n} 个星座`;
  }
  hemiButtons.forEach((b) => b.addEventListener('click', () => setHemi(b.dataset.hemi)));

  function tickClock() {
    const d = new Date();
    skyClock.textContent = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}  ${d.getMonth() + 1}月${d.getDate()}日`;
  }
  setInterval(tickClock, 500);
  tickClock();

  /* ------------- 详情页 ------------- */
  function showSky() {
    state.view = 'sky';
    state.currentId = null;
    if (state.toolCleanup) { try { state.toolCleanup(); } catch (e) { /* ignore */ } state.toolCleanup = null; }
    detailView.hidden = true;
    skyView.hidden = false;
    if (!state.raf) state.raf = requestAnimationFrame(frame);
  }

  function drawMini(c) {
    const mc = mini.getContext('2d');
    const cssW = mini.clientWidth || 500, cssH = mini.clientHeight || 300;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    mini.width = Math.round(cssW * dpr);
    mini.height = Math.round(cssH * dpr);
    mc.setTransform(dpr, 0, 0, dpr, 0, 0);
    mc.clearRect(0, 0, cssW, cssH);

    // 展开经度（处理跨越 ±180° 的星座）
    const unwrap = (lon, ref) => {
      while (lon - ref > 180) lon -= 360;
      while (lon - ref < -180) lon += 360;
      return lon;
    };
    const ref = c.lines[0][0][0];
    const pts = [];
    for (const line of c.lines) {
      for (const p of line) pts.push([unwrap(p[0], ref), p[1]]);
    }
    const lons = pts.map((p) => p[0]), decs = pts.map((p) => p[1]);
    let lon0 = Math.min(...lons), lon1 = Math.max(...lons), dec0 = Math.min(...decs), dec1 = Math.max(...decs);
    const spanL = Math.max(lon1 - lon0, 1), spanD = Math.max(dec1 - dec0, 1);
    const pad = 34;
    const scale = Math.min((cssW - pad * 2) / spanL, (cssH - pad * 2) / spanD);
    const ox = (cssW - spanL * scale) / 2 - lon0 * scale;
    const oy = (cssH - spanD * scale) / 2 + dec1 * scale;
    const toXY = (lon, dec) => [ox + unwrap(lon, ref) * scale, oy - dec * scale];

    // 背景星
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * cssW, y = Math.random() * cssH;
      mc.fillStyle = `rgba(190,210,255,${(Math.random() * 0.4 + 0.1).toFixed(2)})`;
      mc.beginPath(); mc.arc(x, y, Math.random() * 1.2 + 0.3, 0, 6.28); mc.fill();
    }
    // 连线
    mc.strokeStyle = 'rgba(140,200,255,0.85)';
    mc.lineWidth = 1.6;
    mc.shadowColor = 'rgba(127,215,255,0.8)';
    mc.shadowBlur = 8;
    for (const line of c.lines) {
      mc.beginPath();
      line.forEach((p, i) => {
        const [x, y] = toXY(p[0], p[1]);
        if (i === 0) mc.moveTo(x, y); else mc.lineTo(x, y);
      });
      mc.stroke();
    }
    mc.shadowBlur = 0;
    // 星点
    for (const line of c.lines) {
      for (const p of line) {
        const [x, y] = toXY(p[0], p[1]);
        mc.fillStyle = '#fff';
        mc.beginPath(); mc.arc(x, y, 2.2, 0, 6.28); mc.fill();
        mc.fillStyle = 'rgba(160,210,255,0.35)';
        mc.beginPath(); mc.arc(x, y, 5.5, 0, 6.28); mc.fill();
      }
    }
    // 中央文字
    mc.fillStyle = 'rgba(160,190,235,0.5)';
    mc.font = '11px "Microsoft YaHei", sans-serif';
    mc.textAlign = 'center';
    mc.fillText(`${c.zh} · ${c.id}`, cssW / 2, cssH - 12);
  }

  function infoItem(k, v, cls) {
    const item = document.createElement('div');
    item.className = 'info-item';
    const kk = document.createElement('div'); kk.className = 'k'; kk.textContent = k;
    const vv = document.createElement('div'); vv.className = 'v' + (cls ? ' ' + cls : ''); vv.textContent = v;
    item.append(kk, vv);
    return item;
  }

  function showDetail(id) {
    const c = byId.get(id);
    if (!c) { showSky(); return; }
    if (state.toolCleanup) { try { state.toolCleanup(); } catch (e) { /* ignore */ } state.toolCleanup = null; }
    state.view = 'detail';
    state.currentId = id;
    state.hover = null;
    hoverCard.hidden = true;
    sky.style.cursor = 'default';
    if (state.raf) { cancelAnimationFrame(state.raf); state.raf = 0; }
    skyView.hidden = true;
    detailView.hidden = false;

    dZh.textContent = c.zh;
    dLa.textContent = `${c.la} · ${c.en} · 缩写 ${c.id}`;
    dDesc.textContent = `${c.zh}（${c.la}，缩写 ${c.id}）是${c.hemi === 'N' ? '北' : '南'}天星座，中心位于赤经 ${raToHms(c.ra)}、赤纬 ${decToStr(c.dec)} 附近，由 ${c.nstars} 个星点、${c.lines.length} 条连线构成。`;
    dInfo.innerHTML = '';
    dInfo.append(
      infoItem('所属半球', c.hemi === 'N' ? '北半球 · 北天' : '南半球 · 南天', c.hemi === 'N' ? 'hemi-N' : 'hemi-S'),
      infoItem('中心赤经', raToHms(c.ra)),
      infoItem('中心赤纬', decToStr(c.dec)),
      infoItem('星点数量', String(c.nstars)),
      infoItem('连线条数', String(c.lines.length)),
      infoItem('拉丁名', c.la),
    );

    const tool = TOOLS[id];
    if (tool) {
      toolName.textContent = tool.name;
      toolDesc.textContent = tool.desc;
      toolBody.innerHTML = '';
      const cleanup = tool.build(toolBody);
      state.toolCleanup = typeof cleanup === 'function' ? cleanup : null;
    } else {
      toolName.textContent = '暂无工具';
      toolDesc.textContent = '';
      toolBody.innerHTML = '';
    }

    drawMini(c);
    detailView.scrollTop = 0;
    detailView.scrollTo(0, 0);
  }

  /* ------------- 路由 ------------- */
  function applyRoute() {
    const m = /^#\/c\/([A-Za-z]+)$/.exec(location.hash);
    if (m && byId.has(m[1])) {
      showDetail(m[1]);
    } else {
      showSky();
    }
  }
  window.addEventListener('hashchange', applyRoute);
  backBtn.addEventListener('click', () => { location.hash = '#/'; });

  const order = CONS.map((c) => c.id);
  function nav(dir) {
    if (!state.currentId) return;
    const i = order.indexOf(state.currentId);
    const n = (i + dir + order.length) % order.length;
    location.hash = '#/c/' + order[n];
  }
  prevBtn.addEventListener('click', () => nav(-1));
  nextBtn.addEventListener('click', () => nav(1));
  document.addEventListener('keydown', (e) => {
    if (state.view !== 'detail') return;
    if (e.key === 'ArrowLeft') nav(-1);
    if (e.key === 'ArrowRight') nav(1);
    if (e.key === 'Escape') location.hash = '#/';
  });
  window.addEventListener('resize', () => {
    if (state.view === 'sky') { resize(); }
    else if (state.currentId) { const c = byId.get(state.currentId); if (c) drawMini(c); }
  });

  /* ------------- 启动 ------------- */
  resize();
  hemiButtons.forEach((b) => b.classList.toggle('on', b.dataset.hemi === state.hemi));
  updateCount();
  applyRoute();
  if (state.view === 'sky') state.raf = requestAnimationFrame(frame);
})();
