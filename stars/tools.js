/* 星空 · 星座控制台 — 88 个星座各配一个专属内置工具（工具实现与界面） */
(function () {
  'use strict';

  const $ = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const trim = (x, d) => {
    if (!isFinite(x)) return '—';
    return String(parseFloat(x.toFixed(d)));
  };
  const pad2 = (n) => String(n).padStart(2, '0');

  const spec = (name, desc, build) => ({ name, desc, build });

  /* ---------- 通用控件 ---------- */
  function field(label, def, opts = {}) {
    const wrap = $('label', 'tf');
    wrap.append($('span', 'tfl', label));
    const inp = $('input', 'tinp');
    inp.type = opts.type || 'number';
    if (opts.type !== 'date' && opts.type !== 'time' && opts.type !== 'datetime-local') {
      inp.step = opts.step || 'any';
    }
    inp.value = def === undefined ? '' : def;
    if (opts.placeholder) inp.placeholder = opts.placeholder;
    wrap.append(inp);
    return { wrap, inp };
  }
  function textarea(def, placeholder) {
    const ta = $('textarea', 'tarea');
    ta.value = def || '';
    if (placeholder) ta.placeholder = placeholder;
    return ta;
  }
  function out(def, big) {
    const el = $('div', 'tout' + (big ? ' big' : ''), def === undefined ? '—' : def);
    return {
      el,
      set(t) {
        el.textContent = t;
        el.classList.remove('flash');
        void el.offsetWidth;
        el.classList.add('flash');
      },
    };
  }
  function btn(label, fn, cls) {
    const b = $('button', 'tbtn' + (cls ? ' ' + cls : ''), label);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }
  function row(...kids) {
    const r = $('div', 'tbtn-row');
    kids.forEach((k) => r.append(k));
    return r;
  }
  function select(options, def) {
    const s = $('select', 'tsel');
    options.forEach((o) => {
      const [val, lab] = Array.isArray(o) ? o : [o, o];
      const op = $('option', '', lab);
      op.value = val;
      s.append(op);
    });
    if (def !== undefined) s.value = def;
    return s;
  }
  function selField(label, options, def) {
    const wrap = $('label', 'tf');
    wrap.append($('span', 'tfl', label));
    const s = select(options, def);
    wrap.append(s);
    return { wrap, inp: s };
  }

  /* ---------- 生成器：单位换算 ---------- */
  const unit = (name, desc, from, to, fn, digits) => spec(name, desc || `输入 ${from}，实时换算为 ${to}`, (body) => {
    const f = field(from, 1);
    const o = out();
    const upd = () => {
      const v = parseFloat(f.inp.value);
      o.set(isNaN(v) ? '—' : `${trim(v, 2)} ${from} = ${trim(fn(v), digits || 3)} ${to}`);
    };
    f.inp.addEventListener('input', upd);
    upd();
    body.append(f.wrap, o.el);
  });

  /* ---------- 生成器：公式计算 ---------- */
  const calc = (name, desc, fields, fn) => spec(name, desc, (body) => {
    const rows = fields.map(([label, def, opts]) => field(label, def, opts || {}));
    const o = out();
    const upd = () => {
      const vals = rows.map((r) => r.inp.value);
      o.set(fn(vals));
    };
    rows.forEach((r) => r.inp.addEventListener('input', upd));
    upd();
    body.append(...rows.map((r) => r.wrap), o.el);
  });
  const num = (s) => parseFloat(s);

  /* ---------- 生成器：倒计时 / 番茄钟 ---------- */
  const fmtClock = (sec) => {
    sec = Math.max(0, Math.ceil(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
  };
  const countdown = (name, total, desc) => spec(name, desc || `倒计时 ${total / 60} 分钟`, (body) => {
    let left = total, timer = null, running = false;
    const disp = $('div', 'tbig', fmtClock(left));
    const bar = $('div', 'tprog');
    const fill = $('i');
    bar.append(fill);
    const update = () => { disp.textContent = fmtClock(left); fill.style.width = `${(1 - left / total) * 100}%`; };
    const stop = () => { clearInterval(timer); timer = null; running = false; };
    const bStart = btn('开始', () => {
      if (running) return;
      if (left <= 0) { left = total; update(); }
      running = true;
      timer = setInterval(() => {
        left -= 0.2;
        if (left <= 0) { left = 0; stop(); update(); disp.textContent = '时间到 ✦'; return; }
        update();
      }, 200);
    });
    const bPause = btn('暂停', () => { stop(); }, 'ghost');
    const bReset = btn('重置', () => { stop(); left = total; update(); }, 'ghost');
    update();
    body.append(disp, bar, row(bStart, bPause, bReset));
    return stop;
  });

  /* ---------- 生成器：秒表 ---------- */
  const stopwatchTool = () => spec('秒表', '精确到 0.01 秒的秒表，支持计次', (body) => {
    let elapsed = 0, startAt = 0, timer = null, lapNo = 0;
    const disp = $('div', 'tbig', '0.00');
    const laps = $('div', 'tout', '计次记录：—');
    const fmt = (ms) => {
      const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000), c = Math.floor((ms % 1000) / 10);
      return `${pad2(m)}:${pad2(s)}.${pad2(c)}`;
    };
    const cur = () => elapsed + (timer ? Date.now() - startAt : 0);
    const tick = () => { disp.textContent = fmt(cur()); };
    const bStart = btn('开始', () => {
      if (timer) return;
      startAt = Date.now();
      timer = setInterval(tick, 30);
    });
    const bLap = btn('计次', () => {
      lapNo++;
      const prefix = lapNo === 1 ? '计次记录：' : laps.textContent;
      laps.textContent = `${prefix}\n第 ${lapNo} 次：${fmt(cur())}`;
    }, 'ghost');
    const bStop = btn('停止', () => {
      if (!timer) return;
      elapsed += Date.now() - startAt;
      clearInterval(timer); timer = null; tick();
    }, 'ghost');
    const bReset = btn('清零', () => {
      clearInterval(timer); timer = null; elapsed = 0; lapNo = 0; disp.textContent = '0.00'; laps.textContent = '计次记录：—';
    }, 'ghost');
    body.append(disp, row(bStart, bStop, bLap, bReset), laps);
    return () => clearInterval(timer);
  });

  /* ---------- 生成器：日期时间 ---------- */
  const dateDiff = (name, desc) => spec(name, desc, (body) => {
    const a = field('开始日期', '', { type: 'date' });
    const b = field('结束日期', '', { type: 'date' });
    const o = out();
    const upd = () => {
      const d1 = new Date(a.inp.value), d2 = new Date(b.inp.value);
      if (isNaN(d1) || isNaN(d2)) { o.set('请选择两个日期'); return; }
      const days = Math.round((d2 - d1) / 86400000);
      const abs = Math.abs(days);
      o.set(`${abs} 天\n约 ${trim(abs / 7, 1)} 周 · 约 ${trim(abs / 30.44, 1)} 个月 · 约 ${trim(abs / 365.25, 2)} 年`);
    };
    a.inp.addEventListener('input', upd); b.inp.addEventListener('input', upd);
    body.append(a.wrap, b.wrap, o.el);
    return null;
  });

  const nowDate = () => new Date();
  const daysToYearEnd = () => spec('距今年结束', '显示距离今年 12 月 31 日还有多少天', (body) => {
    const o = out();
    const calcIt = () => {
      const n = nowDate();
      const end = new Date(n.getFullYear(), 11, 31, 23, 59, 59);
      const days = Math.ceil((end - n) / 86400000);
      const fixed = Math.floor((end - n) / 86400000);
      o.set(`${n.getFullYear()} 年还剩 ${Math.max(0, days)} 天（含今天）\n距离 ${n.getFullYear() + 1} 年还有 ${trim(fixed, 2)} 天左右`);
    };
    body.append(o.el, btn('刷新', calcIt, 'ghost'));
    calcIt();
  });

  const yearPercent = () => spec('今年已过', '今年已经过去的百分比与进度条', (body) => {
    const big = $('div', 'tbig', '—');
    const bar = $('div', 'tprog'); const fill = $('i'); bar.append(fill);
    const o = $('div', 'tout', '—');
    const calcIt = () => {
      const n = nowDate();
      const start = new Date(n.getFullYear(), 0, 1);
      const end = new Date(n.getFullYear() + 1, 0, 1);
      const p = ((n - start) / (end - start)) * 100;
      big.textContent = `${trim(p, 2)}%`;
      fill.style.width = `${Math.min(100, p)}%`;
      const daysInYear = (end - start) / 86400000;
      o.textContent = `今天是 ${n.getFullYear()} 年第 ${Math.ceil((n - start) / 86400000)} 天 / 共 ${daysInYear} 天`;
    };
    body.append(big, bar, o, btn('刷新', calcIt, 'ghost'));
    calcIt();
  });

  const weekNumber = () => spec('当前周数', 'ISO 周数与本年的第几天', (body) => {
    const o = out();
    const calcIt = () => {
      const d = new Date();
      const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
      const dayNum = t.getUTCDay() || 7;
      t.setUTCDate(t.getUTCDate() + 4 - dayNum);
      const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
      const week = Math.ceil((((t - yearStart) / 86400000) + 1) / 7);
      const start = new Date(d.getFullYear(), 0, 1);
      const doy = Math.floor((d - start) / 86400000) + 1;
      o.set(`${d.getFullYear()} 年 第 ${week} 周\n今天是本年 ${doy} 天 · 星期${'日一二三四五六'[d.getDay()]}`);
    };
    body.append(o.el, btn('刷新', calcIt, 'ghost'));
    calcIt();
  });

  const hour12 = () => spec('12/24 小时制转换', '把 24 小时制时间转成 12 小时制（反之亦可）', (body) => {
    const f = field('时间 (HH:MM)', '14:30', { type: 'time' });
    const o = out();
    const upd = () => {
      const v = f.inp.value; if (!v) { o.set('请选择时间'); return; }
      const [h, m] = v.split(':').map(Number);
      const ampm = h < 12 ? '上午' : '下午';
      const h12 = h % 12 === 0 ? 12 : h % 12;
      o.set(`24 小时制：${pad2(h)}:${pad2(m)}\n12 小时制：${ampm} ${h12}:${pad2(m)}\n（24 小时制共 ${h * 60 + m} 分钟）`);
    };
    f.inp.addEventListener('input', upd); upd();
    body.append(f.wrap, o.el);
  });

  const ageTool = () => spec('年龄计算', '输入出生日期，计算周岁与总天数', (body) => {
    const f = field('出生日期', '', { type: 'date' });
    const o = out();
    const upd = () => {
      if (!f.inp.value) { o.set('请选择出生日期'); return; }
      const b = new Date(f.inp.value), n = nowDate();
      if (b > n) { o.set('日期在未来'); return; }
      let age = n.getFullYear() - b.getFullYear();
      const md = (n.getMonth() - b.getMonth()) || (n.getDate() - b.getDate());
      if (md < 0) age--;
      const totalDays = Math.floor((n - b) / 86400000);
      o.set(`周岁：${age} 岁\n出生至今：${totalDays} 天（约 ${trim(totalDays / 365.25, 1)} 年）`);
    };
    f.inp.addEventListener('input', upd); upd();
    body.append(f.wrap, o.el);
  });

  const zodiacFromDate = (m, d) => {
    const z = [
      [1, 20, '水瓶座', '宝瓶座'], [2, 19, '双鱼座', '双鱼座'], [3, 21, '白羊座', '白羊座'], [4, 20, '金牛座', '金牛座'],
      [5, 21, '双子座', '双子座'], [6, 22, '巨蟹座', '巨蟹座'], [7, 23, '狮子座', '狮子座'], [8, 23, '处女座', '室女座'],
      [9, 23, '天秤座', '天秤座'], [10, 24, '天蝎座', '天蝎座'], [11, 23, '射手座', '人马座'], [12, 22, '摩羯座', '摩羯座'],
    ];
    let res = z[11]; // 1 月初属于摩羯座
    for (const b of z) {
      if (m > b[0] || (m === b[0] && d >= b[1])) res = b;
    }
    return { name: res[2], cn: res[3] };
  };
  const zodiacTool = () => spec('生日星座查询', '输入生日查询对应星座（黄道十二星座）', (body) => {
    const f = field('生日', '', { type: 'date' });
    const o = out();
    const upd = () => {
      if (!f.inp.value) { o.set('请选择生日'); return; }
      const d = new Date(f.inp.value);
      const z = zodiacFromDate(d.getMonth() + 1, d.getDate());
      o.set(`${d.getMonth() + 1} 月 ${d.getDate()} 日 → ${z.name}\n对应星官名称：${z.cn}`);
    };
    f.inp.addEventListener('input', upd); upd();
    body.append(f.wrap, o.el);
  });

  const nextBirthday = () => spec('距下次生日', '计算距离下一次生日的天数与星期', (body) => {
    const f = field('出生日期', '', { type: 'date' });
    const o = out();
    const upd = () => {
      if (!f.inp.value) { o.set('请选择出生日期'); return; }
      const b = new Date(f.inp.value); const n = nowDate();
      let next = new Date(n.getFullYear(), b.getMonth(), b.getDate());
      if (next < new Date(n.getFullYear(), n.getMonth(), n.getDate())) next = new Date(n.getFullYear() + 1, b.getMonth(), b.getDate());
      const days = Math.round((next - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000);
      o.set(`下次生日：${next.getFullYear()}-${pad2(next.getMonth() + 1)}-${pad2(next.getDate())}\n还有 ${days} 天 · 星期${'日一二三四五六'[next.getDay()]}${days === 0 ? '（就是今天！）' : ''}`);
    };
    f.inp.addEventListener('input', upd); upd();
    body.append(f.wrap, o.el);
  });

  const workdaysTool = () => spec('工作日天数', '统计两个日期之间共有多少个工作日（周一至周五）', (body) => {
    const a = field('开始日期', ''); const b = field('结束日期', '');
    const o = out();
    const upd = () => {
      if (!a.inp.value || !b.inp.value) { o.set('请选择两个日期'); return; }
      let d1 = new Date(a.inp.value), d2 = new Date(b.inp.value);
      if (d1 > d2) [d1, d2] = [d2, d1];
      let workdays = 0, total = 0;
      for (let t = new Date(d1); t <= d2; t.setDate(t.getDate() + 1)) {
        total++; const wd = t.getDay(); if (wd !== 0 && wd !== 6) workdays++;
      }
      o.set(`共 ${total} 天\n工作日 ${workdays} 天 · 休息日 ${total - workdays} 天`);
    };
    a.inp.addEventListener('input', upd); b.inp.addEventListener('input', upd);
    body.append(a.wrap, b.wrap, o.el);
  });

  const weekdayTool = () => spec('日期 → 星期', '输入任意日期，查看当天是星期几以及年内第几天', (body) => {
    const f = field('日期', '', { type: 'date' });
    const o = out();
    const upd = () => {
      if (!f.inp.value) { o.set('请选择日期'); return; }
      const d = new Date(f.inp.value);
      const start = new Date(d.getFullYear(), 0, 1);
      const doy = Math.floor((d - start) / 86400000) + 1;
      o.set(`${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} 是星期${'日一二三四五六'[d.getDay()]}\n这是 ${d.getFullYear()} 年的第 ${doy} 天`);
    };
    f.inp.addEventListener('input', upd); upd();
    body.append(f.wrap, o.el);
  });

  const timestampTool = () => spec('时间戳转换', 'Unix 时间戳与本地日期时间互相转换', (body) => {
    const tsF = field('Unix 时间戳（秒）', Math.floor(Date.now() / 1000));
    const dtF = field('本地日期时间', new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16), { type: 'datetime-local' });
    const o = out();
    const show = () => {
      const d = new Date(parseFloat(tsF.inp.value) * 1000);
      if (isNaN(d)) { o.set('时间戳无效'); return; }
      const local = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
      o.set(`秒：${Math.floor(d.getTime() / 1000)}\n毫秒：${d.getTime()}\n本地时间：${local}\nUTC：${d.toISOString()}`);
    };
    tsF.inp.addEventListener('input', () => { dtF.inp.value = new Date(parseFloat(tsF.inp.value) * 1000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16); show(); });
    dtF.inp.addEventListener('input', () => { const d = new Date(dtF.inp.value); if (!isNaN(d)) { tsF.inp.value = Math.floor(d.getTime() / 1000); show(); } });
    show();
    body.append(tsF.wrap, dtF.wrap, o.el);
  });

  /* ---------- 生成器：文本 / 编码 ---------- */
  const textStat = () => spec('文本统计', '统计字符数、词数、行数', (body) => {
    const ta = textarea('', '在此输入或粘贴文本…');
    const o = out();
    const upd = () => {
      const t = ta.value;
      const chars = Array.from(t).length;
      const noSpace = t.replace(/\s/g, '').length;
      const lines = t ? t.split(/\r?\n/).length : 0;
      const words = (t.match(/[A-Za-z0-9]+|[\u4e00-\u9fff]/g) || []).length;
      o.set(`字符数：${chars}（不含空白 ${noSpace}）\n词数：${words} · 行数：${lines}`);
    };
    ta.addEventListener('input', upd); upd();
    body.append(ta, o.el);
  });

  const caseTool = () => spec('大小写转换', '把英文文本转为大写、小写或首字母大写', (body) => {
    const ta = textarea('Hello World', '输入英文文本…');
    const o = out();
    const upd = (mode) => {
      const t = ta.value;
      if (mode === 'up') o.set(t.toUpperCase());
      else if (mode === 'low') o.set(t.toLowerCase());
      else if (mode === 'title') o.set(t.replace(/\b\w/g, (c) => c.toUpperCase()));
    };
    body.append(ta, row(btn('大写', () => upd('up')), btn('小写', () => upd('low'), 'ghost'), btn('首字母大写', () => upd('title'), 'ghost')), o.el);
  });

  const reverseTool = () => spec('文本倒序', '把输入文本按字符顺序倒过来', (body) => {
    const ta = textarea('', '输入文本…');
    const o = out();
    const upd = () => { o.set(Array.from(ta.value).reverse().join('')); };
    ta.addEventListener('input', upd); upd();
    body.append(ta, o.el);
  });

  const palindromeTool = () => spec('回文检测', '判断一段文字正读反读是否相同（忽略空格与标点）', (body) => {
    const ta = textarea('', '例如：上海自来水来自海上');
    const o = out();
    const upd = () => {
      const t = ta.value.replace(/[\s\p{P}\p{S}]/gu, '');
      if (!t) { o.set('—'); return; }
      const rev = Array.from(t).reverse().join('');
      o.set(t === rev ? `是回文 ✓\n${t}` : `不是回文 ✗\n原：${t}\n反：${rev}`);
    };
    ta.addEventListener('input', upd); upd();
    body.append(ta, o.el);
  });

  const b64enc = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const b64dec = (s) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
  const base64Tool = () => spec('Base64 编解码', 'UTF-8 安全的 Base64 编码与解码', (body) => {
    const ta = textarea('', '输入文本或 Base64…');
    const o = out();
    body.append(ta, row(
      btn('编码', () => { try { o.set(b64enc(ta.value)); } catch { o.set('编码失败'); } }),
      btn('解码', () => { try { o.set(b64dec(ta.value.trim())); } catch { o.set('解码失败：不是有效的 Base64'); } }, 'ghost'),
    ), o.el);
  });

  const urlTool = () => spec('URL 编解码', '对 URL 中的特殊字符进行编码或解码', (body) => {
    const ta = textarea('', '输入文本或 URL…');
    const o = out();
    body.append(ta, row(
      btn('编码', () => { try { o.set(encodeURIComponent(ta.value)); } catch { o.set('编码失败'); } }),
      btn('解码', () => { try { o.set(decodeURIComponent(ta.value)); } catch { o.set('解码失败'); } }, 'ghost'),
    ), o.el);
  });

  const hexTool = () => spec('十六进制编码', '把文本转为 UTF-8 十六进制字节，或把十六进制还原为文本', (body) => {
    const ta = textarea('', '输入文本或十六进制（如 e4bda0）…');
    const o = out();
    const toHex = () => Array.from(new TextEncoder().encode(ta.value)).map((b) => b.toString(16).padStart(2, '0')).join(' ');
    const fromHex = () => {
      const bytes = ta.value.trim().replace(/[^0-9a-fA-F]/g, '');
      if (bytes.length % 2) throw new Error('bad');
      return new TextDecoder().decode(Uint8Array.from(bytes.match(/../g).map((h) => parseInt(h, 16))));
    };
    body.append(ta, row(
      btn('编码', () => o.set(toHex())),
      btn('解码', () => { try { o.set(fromHex()); } catch { o.set('解码失败：请输入偶数位十六进制'); } }, 'ghost'),
    ), o.el);
  });

  const radixTool = () => spec('进制转换', '十进制整数一键转为二进制、八进制、十六进制', (body) => {
    const f = field('十进制整数', 255);
    const o = out();
    const upd = () => {
      const v = parseInt(f.inp.value, 10);
      if (isNaN(v)) { o.set('请输入整数'); return; }
      o.set(`十进制：${v}\n二进制：${v.toString(2)}\n八进制：${v.toString(8)}\n十六进制：${v.toString(16).toUpperCase()}`);
    };
    f.inp.addEventListener('input', upd); upd();
    body.append(f.wrap, o.el);
  });

  const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
  const morseTool = () => spec('摩尔斯电码', '把英文文本翻译为摩尔斯电码', (body) => {
    const ta = textarea('SOS', '输入英文或数字…');
    const o = out();
    const upd = () => {
      const t = ta.value.toUpperCase();
      const outStr = Array.from(t).map((ch) => (MORSE[ch] !== undefined ? MORSE[ch] : ch === ' ' ? '/' : '')).join(' ');
      o.set(outStr.replace(/\s+/g, ' ').trim() || '—');
    };
    ta.addEventListener('input', upd); upd();
    body.append(ta, o.el);
  });

  const passwordTool = () => spec('密码生成器', '生成高强度随机密码（字母 + 数字 + 符号）', (body) => {
    const f = field('长度', 16);
    const o = out('点击生成', true);
    const gen = () => {
      const len = Math.max(6, Math.min(64, parseInt(f.inp.value, 10) || 16));
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*-_=+?';
      const arr = new Uint32Array(len); crypto.getRandomValues(arr);
      o.set(Array.from(arr, (x) => chars[x % chars.length]).join(''));
    };
    body.append(f.wrap, btn('生成密码', gen), o.el, $('div', 'tnote', '密码在本地浏览器内生成，不会上传任何服务器。'));
  });

  const uuidTool = () => spec('UUID 生成器', '生成随机 UUID v4 通用唯一标识符', (body) => {
    const o = out('点击生成', true);
    const gen = () => {
      if (crypto.randomUUID) o.set(crypto.randomUUID()); else {
        const b = new Uint8Array(16); crypto.getRandomValues(b);
        b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
        const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
        o.set(`${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`);
      }
    };
    body.append(btn('生成 UUID', gen), o.el);
  });

  const fnvTool = () => spec('FNV-1a 哈希', '计算文本的 32 位 FNV-1a 哈希值', (body) => {
    const ta = textarea('', '输入文本…');
    const o = out();
    const upd = () => {
      let h = 0x811c9dc5;
      for (const b of new TextEncoder().encode(ta.value)) {
        h ^= b;
        h = Math.imul(h, 0x01000193) >>> 0;
      }
      o.set('0x' + h.toString(16).padStart(8, '0') + `\n十进制：${h}`);
    };
    ta.addEventListener('input', upd); upd();
    body.append(ta, o.el);
  });

  const freqTool = () => spec('词频统计', '统计英文/数字词频最高的前 8 个词', (body) => {
    const ta = textarea('', '输入英文文本…');
    const o = out();
    const upd = () => {
      const words = (ta.value.toLowerCase().match(/[a-z0-9]+/g) || []);
      if (!words.length) { o.set('—'); return; }
      const map = new Map();
      words.forEach((w) => map.set(w, (map.get(w) || 0) + 1));
      const top = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
      o.set(top.map(([w, c], i) => `${i + 1}. ${w} × ${c}`).join('\n'));
    };
    ta.addEventListener('input', upd); upd();
    body.append(ta, o.el);
  });

  const lineSortTool = () => spec('行排序', '把多行文本按字母顺序排序（可去空行）', (body) => {
    const ta = textarea('', '每行一条…');
    const o = out();
    const upd = () => {
      const lines = ta.value.split(/\r?\n/).filter((l) => l.trim() !== '');
      o.set(lines.sort((a, b) => a.localeCompare(b)).join('\n') || '—');
    };
    ta.addEventListener('input', upd); upd();
    body.append(ta, o.el);
  });

  const lineDedupTool = () => spec('行去重', '去掉多行文本中重复的行', (body) => {
    const ta = textarea('', '每行一条…');
    const o = out();
    const upd = () => {
      const lines = ta.value.split(/\r?\n/);
      const seen = new Set(); const res = [];
      for (const l of lines) { if (!seen.has(l)) { seen.add(l); res.push(l); } }
      o.set(res.join('\n') || '—');
    };
    ta.addEventListener('input', upd); upd();
    body.append(ta, o.el);
  });

  /* ---------- 生成器：随机 ---------- */
  const rint = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const randIntTool = (label, min, max) => spec(label, `在 ${min} ~ ${max} 之间随机取一个整数`, (body) => {
    const o = out('点击抽取', true);
    body.append(btn('抽一个', () => o.set(String(rint(min, max)))), o.el);
  });

  const diceTool = () => spec('骰子', '掷一颗六面骰子（1~6）', (body) => {
    const faces = ['⚀ 1', '⚁ 2', '⚂ 3', '⚃ 4', '⚄ 5', '⚅ 6'];
    const o = out('点击投掷', true);
    body.append(btn('投掷骰子', () => { o.set(faces[rint(0, 5)]); }), o.el);
  });

  const coinTool = () => spec('抛硬币', '随机抛出正反面', (body) => {
    const o = out('点击抛掷', true);
    body.append(btn('抛硬币', () => o.set(Math.random() < 0.5 ? '正面 ✦' : '反面 ✧')), o.el);
  });

  const rpsTool = () => spec('猜拳判定', '你与对手各出一拳，自动判定胜负', (body) => {
    const me = selField('你出', ['石头', '剪刀', '布'], '石头');
    const op = selField('对手出', ['石头', '剪刀', '布'], '剪刀');
    const o = out('—', true);
    const judge = () => {
      const a = me.inp.value, b = op.inp.value;
      const win = { 石头: '剪刀', 剪刀: '布', 布: '石头' };
      o.set(a === b ? '平局' : win[a] === b ? '你赢了 ✦' : '你输了');
    };
    body.append(me.wrap, op.wrap, btn('判定胜负', judge), o.el);
  });

  const drawTool = () => spec('随机抽签', '输入候选项（每行一个），随机抽取一个', (body) => {
    const ta = textarea('苹果\n香蕉\n橘子', '每行一个选项…');
    const o = out('点击抽取', true);
    const go = () => {
      const items = ta.value.split(/\r?\n/).filter((s) => s.trim() !== '');
      o.set(items.length ? items[rint(0, items.length - 1)].trim() : '请先输入候选项');
    };
    body.append(ta, btn('抽一个', go), o.el);
  });

  const luckyTool = () => spec('幸运数字', '随机取 1 ~ 88 之间的幸运数字', (body) => {
    const o = out('点击抽取', true);
    body.append(btn('抽幸运数字', () => o.set(String(rint(1, 88)))), o.el);
  });

  const randColorTool = () => spec('随机颜色', '生成一个随机十六进制颜色并显示色块', (body) => {
    const sw = $('div', 'tswatch'); const o = out('点击生成');
    const gen = () => { const c = '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'); sw.style.background = c; o.set(c.toUpperCase() + `\nRGB(${parseInt(c.slice(1, 3), 16)}, ${parseInt(c.slice(3, 5), 16)}, ${parseInt(c.slice(5, 7), 16)})`); };
    body.append(sw, btn('换一个颜色', gen), o.el);
  });

  const cardTool = () => spec('抽扑克牌', '从一副 52 张扑克中随机抽一张', (body) => {
    const suits = ['♠', '♥', '♣', '♦'], ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const o = out('点击抽牌', true);
    body.append(btn('抽一张牌', () => { o.set(suits[rint(0, 3)] + ' ' + ranks[rint(0, 12)]); }), o.el);
  });

  /* ---------- 生成器：颜色 ---------- */
  const hex2rgb = (hex) => {
    let h = (hex || '').replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  const colorTool = (name, desc, build) => spec(name, desc, build);

  const hexRgbTool = () => spec('HEX ↔ RGB', '输入 HEX 颜色查看对应的 RGB 数值', (body) => {
    const f = field('HEX 颜色', '#7fd7ff', { type: 'text' });
    const sw = $('div', 'tswatch'); const o = out();
    const upd = () => {
      const rgb = hex2rgb(f.inp.value);
      if (!rgb) { o.set('请输入如 #7fd7ff 的 HEX 颜色'); return; }
      sw.style.background = f.inp.value;
      o.set(`RGB：rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})\nHSL：${rgb2hslText(rgb)}`);
    };
    f.inp.addEventListener('input', upd); upd();
    body.append(f.wrap, sw, o.el);
  });
  const rgb2hslText = ([r, g, b]) => {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b); let h = 0, s = 0; const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) { case r: h = (g - b) / d + (g < b ? 6 : 0); break; case g: h = (b - r) / d + 2; break; default: h = (r - g) / d + 4; }
      h *= 60;
    }
    return `hsl(${trim(h, 1)}, ${trim(s * 100, 1)}%, ${trim(l * 100, 1)}%)`;
  };

  const complementTool = () => spec('互补色', '取一个颜色的互补色（色相 +180°）', (body) => {
    const inp = $('input', 'tcolor-in'); inp.type = 'color'; inp.value = '#7fd7ff';
    const sw = $('div', 'tswatch'); const o = out();
    const upd = () => {
      const rgb = hex2rgb(inp.value);
      const comp = [255 - rgb[0], 255 - rgb[1], 255 - rgb[2]];
      const hex = rgb2hex(...comp);
      sw.style.background = `linear-gradient(90deg, ${inp.value} 50%, ${hex} 50%)`;
      o.set(`原色：${inp.value.toUpperCase()}\n互补色：${hex.toUpperCase()}`);
    };
    inp.addEventListener('input', upd); upd();
    body.append($('div', 'trow'), sw, o.el);
    body.querySelector('.trow').append(inp);
  });

  const mixTool = () => spec('颜色混合', '两种颜色按比例混合', (body) => {
    const c1 = $('input', 'tcolor-in'); c1.type = 'color'; c1.value = '#ff5a5a';
    const c2 = $('input', 'tcolor-in'); c2.type = 'color'; c2.value = '#5a8cff';
    const f = field('混合比例（第一种颜色占比 %）', 50);
    const sw = $('div', 'tswatch'); const o = out();
    const upd = () => {
      const p = Math.max(0, Math.min(100, parseFloat(f.inp.value) || 0)) / 100;
      const a = hex2rgb(c1.value), b = hex2rgb(c2.value);
      const mix = a.map((v, i) => v * p + b[i] * (1 - p));
      const hex = rgb2hex(...mix);
      sw.style.background = hex;
      o.set(`混合结果：${hex.toUpperCase()}`);
    };
    [c1, c2].forEach((c) => c.addEventListener('input', upd));
    f.inp.addEventListener('input', upd); upd();
    const r = $('div', 'trow'); r.append(c1, c2);
    body.append(r, f.wrap, sw, o.el);
  });

  const paletteTool = () => spec('随机调色板', '生成一组 5 色协调调色板', (body) => {
    const wraps = $('div', 'trow');
    const o = out('点击生成');
    const gen = () => {
      const base = rint(0, 360);
      wraps.innerHTML = '';
      const cols = [];
      for (let i = 0; i < 5; i++) {
        const h = (base + i * 28 + rint(-6, 6) + 360) % 360;
        const c = hslToHex(h, 55 + rint(-10, 15), 55 + rint(-14, 10));
        cols.push(c);
        const sw = $('div', 'tswatch'); sw.style.background = c; sw.style.height = '42px'; sw.style.width = '60px'; sw.title = c;
        wraps.append(sw);
      }
      o.set(cols.map((c) => c.toUpperCase()).join('  '));
    };
    const hslToHex = (h, s, l) => {
      s /= 100; l /= 100;
      const k = (n) => (n + h / 30) % 12;
      const a = s * Math.min(l, 1 - l);
      const f2 = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
      return rgb2hex(f2(0) * 255, f2(8) * 255, f2(4) * 255);
    };
    body.append(wraps, btn('生成调色板', gen), o.el);
  });

  /* ---------- 生成器：世界时钟 ---------- */
  const clockTool = (city, tz) => spec(`${city}时间`, `实时显示${city}的当前时间（${tz}）`, (body) => {
    const big = $('div', 'tbig', '--:--:--');
    const dateEl = $('div', 'tout', '');
    const upd = () => {
      const now = new Date();
      try {
        big.textContent = new Intl.DateTimeFormat('zh-CN', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
        dateEl.textContent = new Intl.DateTimeFormat('zh-CN', { timeZone: tz, year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(now);
      } catch { big.textContent = '时区不可用'; }
    };
    upd();
    const t = setInterval(upd, 1000);
    body.append(big, dateEl, $('div', 'tnote', `时区：${tz} · 本地浏览器实时换算`));
    return () => clearInterval(t);
  });

  /* ---------- 88 个星座的工具分配（id → 工具） ---------- */
  const D = [
    /* 单位换算 20 */
    ['And', unit('米 ↔ 英尺', '米与英尺的实时换算（1 m ≈ 3.28084 ft）', '米', '英尺', (v) => v * 3.28084, 3)],
    ['Ant', unit('公里 ↔ 英里', '公里与英里的实时换算（1 km ≈ 0.621371 mi）', '公里', '英里', (v) => v * 0.621371, 3)],
    ['Aps', unit('厘米 ↔ 英寸', '厘米与英寸的实时换算（1 in = 2.54 cm）', '厘米', '英寸', (v) => v / 2.54, 3)],
    ['Aql', unit('公斤 ↔ 斤', '公斤与市斤的实时换算（1 kg = 2 斤）', '公斤', '斤', (v) => v * 2, 3)],
    ['Aqr', unit('磅 ↔ 公斤', '磅与公斤的实时换算（1 lb ≈ 0.453592 kg）', '磅', '公斤', (v) => v * 0.453592, 3)],
    ['Ara', unit('盎司 ↔ 克', '盎司与克的实时换算（1 oz ≈ 28.3495 g）', '盎司', '克', (v) => v * 28.3495, 3)],
    ['Ari', unit('摄氏度 ↔ 华氏度', '温度换算：°F = °C × 9/5 + 32', '摄氏度', '华氏度', (v) => v * 9 / 5 + 32, 2)],
    ['Aur', unit('摄氏度 ↔ 开尔文', '温度换算：K = °C + 273.15', '摄氏度', '开尔文', (v) => v + 273.15, 2)],
    ['Boo', unit('MB → GB', '存储容量换算（按 1024 进制）', 'MB', 'GB', (v) => v / 1024, 4)],
    ['CMa', unit('GB → TB', '存储容量换算（按 1024 进制）', 'GB', 'TB', (v) => v / 1024, 4)],
    ['CMi', unit('千米/时 → 米/秒', '速度换算：m/s = km/h ÷ 3.6', '千米/时', '米/秒', (v) => v / 3.6, 3)],
    ['CVn', unit('千米/时 → 英里/时', '速度换算：mph = km/h × 0.621371', '千米/时', '英里/时', (v) => v * 0.621371, 2)],
    ['Cae', unit('平方米 → 亩', '面积换算：1 亩 ≈ 666.667 m²', '平方米', '亩', (v) => v / 666.667, 4)],
    ['Cam', unit('千焦 → 千卡', '能量换算：1 kJ ≈ 0.239 kcal', '千焦', '千卡', (v) => v * 0.239006, 3)],
    ['Cap', unit('升 → 美制加仑', '容积换算：1 L ≈ 0.264172 gal', '升', '美制加仑', (v) => v * 0.264172, 3)],
    ['Car', unit('千帕 → 毫米汞柱', '压强换算：1 kPa ≈ 7.50062 mmHg', '千帕', '毫米汞柱', (v) => v * 7.50062, 2)],
    ['Cas', unit('海里 → 公里', '航程换算：1 海里 = 1.852 km', '海里', '公里', (v) => v * 1.852, 3)],
    ['Cen', unit('码 → 米', '长度换算：1 yd = 0.9144 m', '码', '米', (v) => v * 0.9144, 3)],
    ['Cep', unit('亩 → 平方米', '面积换算：1 亩 = 666.667 m²', '亩', '平方米', (v) => v * 666.667, 2)],
    ['Cet', unit('斤 → 磅', '重量换算：1 斤 ≈ 1.10231 lb', '斤', '磅', (v) => v * 1.10231, 3)],
    /* 公式计算 21 */
    ['Cha', calc('勾股定理', '已知两条直角边，求斜边 c = √(a² + b²)', [['直角边 a', 3], ['直角边 b', 4]], (v) => { const a = num(v[0]), b = num(v[1]); if (isNaN(a) || isNaN(b)) return '请输入两个数字'; return `斜边 c = ${trim(Math.hypot(a, b), 4)}\n面积 = ${trim(a * b / 2, 4)}`; })],
    ['Cir', calc('圆面积与周长', '输入半径，计算面积与周长', [['半径 r', 5]], (v) => { const r = num(v[0]); if (isNaN(r)) return '请输入半径'; return `面积 S = ${trim(Math.PI * r * r, 4)}\n周长 C = ${trim(2 * Math.PI * r, 4)}\n直径 d = ${trim(2 * r, 4)}`; })],
    ['Cnc', calc('球体体积与表面积', '输入半径，计算体积与表面积', [['半径 r', 5]], (v) => { const r = num(v[0]); if (isNaN(r)) return '请输入半径'; return `体积 V = ${trim(4 / 3 * Math.PI * r ** 3, 4)}\n表面积 S = ${trim(4 * Math.PI * r * r, 4)}`; })],
    ['Col', calc('矩形对角线', '已知长与宽，求对角线长度', [['长 w', 8], ['宽 h', 6]], (v) => { const w = num(v[0]), h = num(v[1]); if (isNaN(w) || isNaN(h)) return '请输入数字'; return `对角线 d = ${trim(Math.hypot(w, h), 4)}`; })],
    ['Com', calc('三角形面积（海伦公式）', '输入三边长度，计算面积与周长', [['边 a', 5], ['边 b', 6], ['边 c', 7]], (v) => { const [a, b, c] = v.map(num); if ([a, b, c].some(isNaN)) return '请输入三边'; if (a + b <= c || a + c <= b || b + c <= a) return '这三条边无法构成三角形'; const p = (a + b + c) / 2; return `面积 S = ${trim(Math.sqrt(p * (p - a) * (p - b) * (p - c)), 4)}\n周长 = ${trim(a + b + c, 4)} · 半周长 = ${trim(p, 4)}`; })],
    ['CrA', calc('折扣计算', '计算打折后的价格与节省金额', [['原价', 100], ['折扣（几折）', 8]], (v) => { const p = num(v[0]), d = num(v[1]); if (isNaN(p) || isNaN(d)) return '请输入数字'; const final = p * d / 10; return `折后价 = ${trim(final, 2)}\n节省 = ${trim(p - final, 2)}（${trim(100 - d * 10, 1)}% off）`; })],
    ['CrB', calc('小费与 AA 分账', '根据账单、人数与小费比例计算每人应付', [['账单金额', 200], ['人数', 4], ['小费 %', 10]], (v) => { const [bill, people, tipPct] = v.map(num); if ([bill, people, tipPct].some(isNaN) || people <= 0) return '请输入有效数字'; const tip = bill * tipPct / 100; const total = bill + tip; return `小费 = ${trim(tip, 2)}\n总计 = ${trim(total, 2)}\n每人应付 = ${trim(total / people, 2)}`; })],
    ['Crt', calc('百分比计算', '求一个数占另一个数的百分比，或计算 x 的 p%', [['数值 x', 25], ['百分比 p%', 40]], (v) => { const x = num(v[0]), p = num(v[1]); if (isNaN(x) || isNaN(p)) return '请输入数字'; return `${x} 的 ${p}% = ${trim(x * p / 100, 4)}\n${x} 是 ${p} 的 ${p === 0 ? '—' : trim(x / p * 100, 2) + '%'}`; })],
    ['Cru', calc('平均数与极值', '输入用逗号分隔的一组数，求平均数、最大值与最小值', [['数字（逗号分隔）', '12, 45, 7, 23', { type: 'text' }]], (v) => { const arr = v[0].split(/[,，\s]+/).map(Number).filter((x) => !isNaN(x)); if (!arr.length) return '请输入数字'; const sum = arr.reduce((a, b) => a + b, 0); return `个数 = ${arr.length}\n总和 = ${trim(sum, 4)} · 平均数 = ${trim(sum / arr.length, 4)}\n最小 = ${Math.min(...arr)} · 最大 = ${Math.max(...arr)}`; })],
    ['Crv', calc('一元二次方程', '求解 ax² + bx + c = 0', [['a', 1], ['b', -3], ['c', 2]], (v) => { const [a, b, c] = v.map(num); if ([a, b, c].some(isNaN)) return '请输入数字'; if (a === 0) return b === 0 ? '不是有效方程' : `一次方程解 x = ${trim(-c / b, 6)}`; const d = b * b - 4 * a * c; if (d < 0) return `△ = ${trim(d, 4)} < 0，无实数解`; const x1 = (-b + Math.sqrt(d)) / (2 * a), x2 = (-b - Math.sqrt(d)) / (2 * a); return `△ = ${trim(d, 4)}\nx₁ = ${trim(x1, 6)} · x₂ = ${trim(x2, 6)}`; })],
    ['Cyg', calc('矩形面积与周长', '输入长宽，计算面积、周长与对角线', [['长', 10], ['宽', 6]], (v) => { const w = num(v[0]), h = num(v[1]); if (isNaN(w) || isNaN(h)) return '请输入数字'; return `面积 = ${trim(w * h, 4)}\n周长 = ${trim(2 * (w + h), 4)}\n对角线 = ${trim(Math.hypot(w, h), 4)}`; })],
    ['Del', calc('圆柱体积', '输入底面半径与高，计算体积与侧面积', [['底面半径 r', 3], ['高 h', 10]], (v) => { const r = num(v[0]), h = num(v[1]); if (isNaN(r) || isNaN(h)) return '请输入数字'; return `体积 V = ${trim(Math.PI * r * r * h, 4)}\n底面积 = ${trim(Math.PI * r * r, 4)}\n侧面积 = ${trim(2 * Math.PI * r * h, 4)}`; })],
    ['Dor', calc('圆锥体积', '输入底面半径与高，计算体积与母线长', [['底面半径 r', 3], ['高 h', 4]], (v) => { const r = num(v[0]), h = num(v[1]); if (isNaN(r) || isNaN(h)) return '请输入数字'; const l = Math.hypot(r, h); return `体积 V = ${trim(Math.PI * r * r * h / 3, 4)}\n母线 l = ${trim(l, 4)}\n侧面积 = ${trim(Math.PI * r * l, 4)}`; })],
    ['Dra', calc('单利计算', '本金 × 年利率 × 年数（单利）', [['本金', 10000], ['年利率 %', 3], ['年数', 2]], (v) => { const [p, r, t] = v.map(num); if ([p, r, t].some(isNaN)) return '请输入数字'; const i = p * r / 100 * t; return `利息 = ${trim(i, 2)}\n本息合计 = ${trim(p + i, 2)}`; })],
    ['Equ', calc('复利计算', '按年复利计算本息合计', [['本金', 10000], ['年利率 %', 3], ['年数', 5], ['每年复利次数', 1]], (v) => { const [p, r, t, n] = v.map(num); if ([p, r, t, n].some(isNaN) || n <= 0) return '请输入有效数字'; const a = p * Math.pow(1 + r / 100 / n, n * t); return `本息合计 = ${trim(a, 2)}\n利息 = ${trim(a - p, 2)}\n约合 ${trim(a / p, 3)} 倍本金`; })],
    ['Eri', calc('房贷月供', '等额本息房贷：输入本金（元）、年利率、年数', [['贷款本金（元）', 1000000], ['年利率 %', 4.2], ['贷款年数', 30]], (v) => { const [p, r, y] = v.map(num); if ([p, r, y].some(isNaN) || y <= 0) return '请输入有效数字'; const i = r / 100 / 12, n = y * 12; const m = i === 0 ? p / n : p * i * Math.pow(1 + i, n) / (Math.pow(1 + i, n) - 1); return `月供 = ${trim(m, 2)} 元\n总还款 = ${trim(m * n, 2)} 元\n总利息 = ${trim(m * n - p, 2)} 元`; })],
    ['For', calc('BMI 计算', '身体质量指数 = 体重(kg) ÷ 身高(m)²', [['身高（cm）', 170], ['体重（kg）', 65]], (v) => { const [h, w] = v.map(num); if (isNaN(h) || isNaN(w) || h <= 0) return '请输入身高体重'; const bmi = w / Math.pow(h / 100, 2); const tag = bmi < 18.5 ? '偏瘦' : bmi < 24 ? '正常' : bmi < 28 ? '偏胖' : '肥胖'; return `BMI = ${trim(bmi, 2)}\n评价：${tag}（中国标准）\n健康范围：18.5 ~ 23.9`; })],
    ['Gem', calc('标准体重', '常用估算公式：标准体重(kg) = 身高(cm) - 105', [['身高（cm）', 170]], (v) => { const h = num(v[0]); if (isNaN(h)) return '请输入身高'; const s = h - 105; return `标准体重 ≈ ${trim(s, 1)} kg\n正常范围 ≈ ${trim(s * 0.9, 1)} ~ ${trim(s * 1.1, 1)} kg`; })],
    ['Gru', calc('每日饮水量', '按体重估算每日建议饮水量（30 ml / kg）', [['体重（kg）', 65]], (v) => { const w = num(v[0]); if (isNaN(w)) return '请输入体重'; const ml = w * 30; return `建议饮水 = ${trim(ml, 0)} ml\n≈ ${trim(ml / 1000, 2)} 升 ≈ ${trim(ml / 250, 1)} 杯（250 ml/杯）`; })],
    ['Her', calc('基础代谢 BMR', 'Mifflin-St Jeor 公式：10×体重 + 6.25×身高 - 5×年龄 + 性别常数', [['体重（kg）', 65], ['身高（cm）', 170], ['年龄', 25], ['性别常数（男 5 / 女 -161）', 5]], (v) => { const [w, h, a, s] = v.map(num); if ([w, h, a, s].some(isNaN)) return '请输入数字'; const bmr = 10 * w + 6.25 * h - 5 * a + s; return `基础代谢 BMR ≈ ${trim(bmr, 0)} kcal / 天\n久坐每日消耗 ≈ ${trim(bmr * 1.2, 0)} kcal\n中度运动每日消耗 ≈ ${trim(bmr * 1.55, 0)} kcal`; })],
    ['Hor', calc('跑步配速', '输入距离和时间，计算配速', [['距离（km）', 5], ['用时（分钟）', 30]], (v) => { const [d, t] = v.map(num); if (isNaN(d) || isNaN(t) || d <= 0) return '请输入有效数字'; const pace = t / d; const pm = Math.floor(pace), ps = Math.round((pace - pm) * 60); return `配速 ≈ ${pm}'${pad2(ps)}" / km\n时速 ≈ ${trim(d / (t / 60), 2)} km/h`; })],
    /* 时间日期 14 */
    ['Hya', countdown('倒计时 1 分钟', 60, '1 分钟倒计时，带进度条')],
    ['Hyi', countdown('番茄钟 25 分钟', 25 * 60, '25 分钟专注番茄钟')],
    ['Ind', stopwatchTool()],
    ['LMi', dateDiff('两个日期相差天数', '计算两个日期之间相隔多少天/周/月/年')],
    ['Lac', daysToYearEnd()],
    ['Leo', yearPercent()],
    ['Lep', weekNumber()],
    ['Lib', hour12()],
    ['Lup', ageTool()],
    ['Lyn', zodiacTool()],
    ['Lyr', nextBirthday()],
    ['Men', workdaysTool()],
    ['Mic', weekdayTool()],
    ['Mon', timestampTool()],
    /* 文本编码 15 */
    ['Mus', textStat()],
    ['Nor', caseTool()],
    ['Oct', reverseTool()],
    ['Oph', palindromeTool()],
    ['Ori', base64Tool()],
    ['Pav', urlTool()],
    ['Peg', hexTool()],
    ['Per', radixTool()],
    ['Phe', morseTool()],
    ['Pic', passwordTool()],
    ['PsA', uuidTool()],
    ['Psc', fnvTool()],
    ['Pup', freqTool()],
    ['Pyx', lineSortTool()],
    ['Ret', lineDedupTool()],
    /* 随机 8 */
    ['Scl', randIntTool('随机整数（1–100）', 1, 100)],
    ['Sco', diceTool()],
    ['Sct', coinTool()],
    ['Ser', rpsTool()],
    ['Sex', drawTool()],
    ['Sge', luckyTool()],
    ['Sgr', randColorTool()],
    ['Tau', cardTool()],
    /* 颜色 4 */
    ['Tel', hexRgbTool()],
    ['TrA', complementTool()],
    ['Tri', mixTool()],
    ['Tuc', paletteTool()],
    /* 世界时钟 6 */
    ['UMa', clockTool('北京', 'Asia/Shanghai')],
    ['UMi', clockTool('东京', 'Asia/Tokyo')],
    ['Vel', clockTool('纽约', 'America/New_York')],
    ['Vir', clockTool('伦敦', 'Europe/London')],
    ['Vol', clockTool('悉尼', 'Australia/Sydney')],
    ['Vul', clockTool('巴黎', 'Europe/Paris')],
  ];

  const map = {};
  D.forEach(([id, sp]) => { map[id] = sp; });
  window.SKY_TOOL_MAP = map;
})();
