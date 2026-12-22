import * as THREE from 'three';
import { HERO_XP } from './combat.js';
import { TOWER_LIST, TARGET_MODES, HERO_LIST, ENEMIES, UPGRADES, upgradeCost, MAPS, DIFFS, GUARD_SKILL } from './config.js';

const P = {
  heart: 'M12 21C5 15 2 11.500 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3.500-3 7-10 13z',
  coin: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3.200a6.800 6.800 0 1 1 0 13.600 6.800 6.800 0 0 1 0-13.600zM10.500 8h3v8h-3z',
  flag: 'M5 2h2v20H5zM8 3h12l-3.500 4.500L20 12H8z',
  gem: 'M6 3h12l4 6-10 12L2 9zm1.200 2L5 8.300h4L10.500 5zm6.300 0L15 8.300h4L16.800 5z',
  home: 'M12 3 2 11.500h3V21h5.500v-6h3v6H19v-9.500h3z',
  hammer: 'M13 3 21 11l-3 3-2-2-9.500 9.500-4-4L12 8l-2-2z',
  book: 'M4 3h7v17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm9 0h7a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-7z',
  camera: 'M9 4h6l1.500 2.500H20a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.500a2 2 0 0 1 2-2h3.500zm3 4.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9z',
  music: 'M8 5 20 2.500V16a3.500 3 0 1 1-2.500-2.900V7.500l-7 1.500v9.500A3.500 3 0 1 1 8 15.600z',
  sound: 'M3 9h4l6-5v16l-6-5H3zm13-1.500a6 6 0 0 1 0 9l-1-1.700a4 4 0 0 0 0-5.600zM18 4a10 10 0 0 1 0 16l-1-1.700a8 8 0 0 0 0-12.600z',
  pause: 'M6 4h4.500v16H6zm7.500 0H18v16h-4.500z',
  play: 'M6 3.500 20 12 6 20.500z',
  close: 'M5 3 12 10l7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z',
  star: 'M12 1.500l3.200 6.800 7.300.9-5.400 5.100 1.400 7.400L12 18.100 5.500 21.700l1.400-7.400L1.500 9.200l7.300-.9z',
  sword: 'M20 2h2v5L11 17l-1 3-2-1-3 3-3-3 3-3-1-2 3-1z',
  shield: 'M12 1.500 21 5v7c0 5-4 8.500-9 10.500C7 20.500 3 17 3 12V5z',
  target: 'M11 1h2v3a8 8 0 0 1 7 7h3v2h-3a8 8 0 0 1-7 7v3h-2v-3a8 8 0 0 1-7-7H1v-2h3a8 8 0 0 1 7-7zm1 5.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11zm0 3a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z',
  whirl: 'M12 2a10 10 0 0 1 10 10h-3a7 7 0 0 0-7-7 5 5 0 0 0-5 5H4a8 8 0 0 1 8-8zm0 20A10 10 0 0 1 2 12h3a7 7 0 0 0 7 7 5 5 0 0 0 5-5h3a8 8 0 0 1-8 8zm0-12.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z',
  horn: 'M2 9h5l9-6v18l-9-6H2zm17 0a4 4 0 0 1 0 6zM6 16h4l1 5H7z',
  meteor: 'M22 2 13.500 7.500 17 4l-9 4.500A7 7 0 1 0 15.500 16L20 7l-3.500 3.500zM9 11.500a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7z',
  snow: 'M11 1h2v4l2.500-1.500 1 1.700L13 7.300v3l2.600-1.500V4.700h2V7.600L21 5.600l1 1.800-3.400 2 2.500 1.400-1 1.700-3.500-2L14 12l2.600 1.500 3.500-2 1 1.700-2.500 1.400 3.400 2-1 1.800-3.400-2v2.900h-2v-4.100L13 13.700v3l3.500 2.100-1 1.700L13 19v4h-2v-4l-2.500 1.500-1-1.700 3.500-2.100v-3l-2.600 1.500v4.100h-2v-2.900l-3.400 2-1-1.800 3.400-2-2.500-1.400 1-1.700 3.500 2L10 12l-2.600-1.500-3.500 2-1-1.700 2.500-1.400-3.400-2 1-1.800 3.400 2V4.700h2v4.100L11 10.300v-3L7.500 5.200l1-1.700L11 5z',
  guard: 'M4 2l4 3h8l4-3v8a8 8 0 0 1-16 0zm4.500 6a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm7 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zM5 19h14v3H5z'
};
export const ico = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${P[n]}"/></svg>`;
const stars = (n) => `<span class="stars">${[1, 2, 3].map((i) => ico('star').replace('class="i"', `class="i ${i <= n ? 'on' : ''}"`)).join('')}</span>`;
const $ = (s) => document.querySelector(s);
const cost = (c, ok) => `<span class="cost ${ok ? '' : 'no'}">${ico('coin')}${c}</span>`;
const DMG = { phys: '物理', magic: '魔法', elec: '雷電' };
const DOT = { meadow: '#7cc94f', valley: '#3fa6a0', snow: '#dcebf8', forge: '#e8622a' };

function statRows(def, st, next) {
  const rows = [];
  const add = (label, get, unit = '', digits = 0) => {
    const a = get(st);
    const b = next && get(next);
    if (!a && !b) return;
    const f = (v) => `${Number((v ?? 0).toFixed(digits))}${unit}`;
    rows.push(`<span>${label}<b>${f(a)}</b>${next && b !== undefined && b !== a ? `<u>→ ${f(b)}</u>` : ''}</span>`);
  };
  if (def.id === 'garden') {
    add('每 7 秒產出', (s) => s.income);
  } else {
    add(`${DMG[def.dmgType]}傷害`, (s) => s.damage);
    add('每秒傷害', (s) => (s.damage * (s.burst || s.multi || 1)) / s.rate);
    add('射程', (s) => s.range, '', 1);
    add('爆炸範圍', (s) => s.splash, '', 1);
    add('減速', (s) => (s.slow === undefined ? undefined : s.slow * 100), '%');
    add('連鎖', (s) => s.chain, ' 個');
  }
  return `<div class="stat">${rows.join('')}</div>`;
}

export class Hud {
  constructor(faces, act) {
    this.faces = faces;
    this.act = act;
    this.last = {};
    this.introQueue = [];
    this.ctx = $('#overlay').getContext('2d');
    document.querySelectorAll('[data-ico]').forEach((e) => { e.innerHTML = ico(e.dataset.ico); });
    document.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b && !b.disabled) act.click();
    });
    $('#btn-upgrades').onclick = () => this.showUpgrades();
    $('#btn-codex').onclick = () => this.showCodex();
    for (const b of document.querySelectorAll('.skill')) {
      b.onclick = () => act.skill(b.dataset.slot);
      b.onpointerenter = (e) => e.pointerType === 'mouse' && this._tip(b.dataset.slot);
      b.onpointerleave = () => { $('#tip').hidden = true; };
    }
  }

  // ---------- 大廳 ----------
  lobby(save, sel) {
    $('#maps').innerHTML = MAPS.map((m) => `<button class="map ${m.id === sel.map ? 'on' : ''}" data-id="${m.id}"><i class="dot" style="background:${DOT[m.theme]}"></i><span><b>${m.name}</b><small>${m.level}・${m.waves.length} 波${save.hardClears[m.id] ? '・英雄難度已通關' : ''}</small></span>${stars(save.mapStars[m.id] || 0)}</button>`).join('');
    $('#map-desc').textContent = MAPS.find((m) => m.id === sel.map).desc;
    $('#heroes').innerHTML = HERO_LIST.map((h) => `<button class="hero-pick ${h.id === sel.hero ? 'on' : ''}" data-id="${h.id}"><img src="${this.faces[`c_${h.model}`]}" alt=""><span><b>${h.name.split('・')[1]}</b><small>${h.title}</small></span></button>`).join('');
    $('#diffs').innerHTML = Object.entries(DIFFS).map(([k, d]) => `<button class="${k === sel.diff ? 'on' : ''}" data-id="${k}">${d.name}</button>`).join('');
    $('#gems').textContent = save.gems;
    const open = !!save.mapStars[sel.map];
    const best = save.endlessBest[sel.map];
    $('#btn-endless').disabled = !open;
    $('#btn-endless').innerHTML = open ? `無盡模式${best ? `<br><small>最高 ${best} 波</small>` : ''}` : '無盡模式<br><small>通關後解鎖</small>';
    for (const [box, key] of [['#maps', 'map'], ['#heroes', 'hero'], ['#diffs', 'diff']]) for (const b of $(box).children) b.onclick = () => this.act.select(key, b.dataset.id);
    this.save = save;
  }

  modal(html, cls = '') {
    $('#modal').hidden = false;
    const p = $('#modal>.panel');
    p.className = `panel ${cls}`;
    p.innerHTML = html;
    const x = p.querySelector('.close');
    if (x) x.onclick = () => this.closeModal();
    return p;
  }

  closeModal() {
    $('#modal').hidden = true;
  }

  modalOpen() {
    return !$('#modal').hidden;
  }

  _head(t) {
    return `<header><h1>${t}</h1><button class="icon-btn close" title="關閉">${ico('close')}</button></header>`;
  }

  showUpgrades() {
    const s = this.save;
    const p = this.modal(`${this._head('王國強化')}<p style="color:var(--dim);margin:-6px 0 12px">過關拿到的寶石可以永久強化，目前有 <b style="color:#8fe4ff">${s.gems}</b> 顆。</p><div class="ups">${UPGRADES.map((u) => {
      const lv = s.upgrades[u.id];
      const max = lv >= u.max;
      return `<div><span class="ic">${ico(u.icon)}</span><span><b>${u.name}</b> <small>${u.desc}</small><span class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span></span><button class="gold" data-id="${u.id}" ${max || s.gems < upgradeCost(lv) ? 'disabled' : ''}>${max ? '滿級' : `${ico('gem')}${upgradeCost(lv)}`}</button></div>`;
    }).join('')}</div>`);
    p.querySelectorAll('.ups button').forEach((b) => { b.onclick = () => { this.act.buy(b.dataset.id); this.showUpgrades(); }; });
  }

  showCodex() {
    const row = (img, name, text) => `<div><img src="${img}" alt=""><span><b>${name}</b><p>${text}</p></span></div>`;
    this.modal(`${this._head('圖鑑')}<h2>防禦塔</h2><div class="codex">${TOWER_LIST.map((t) => row(this.faces[`t_${t.id}_3`], t.name, `${t.desc}最終可進化成「${t.branches[0].name}」或「${t.branches[1].name}」。`)).join('')}</div><h2>機械軍團</h2><div class="codex">${Object.values(ENEMIES).map((e) => row(this.faces[e.model], e.name, e.trait)).join('')}</div>`);
  }

  // ---------- 戰鬥 ----------
  enter(battle) {
    this.last = {};
    this.introQueue = [];
    $('#lobby').hidden = true;
    $('#hud').hidden = false;
    $('#intro').hidden = true;
    $('#boss').hidden = true;
    this.closeCard();
    this.closeModal();
    const h = battle.hero.def;
    $('#hero-face img').src = this.faces[`c_${h.model}`];
    $('#hero-name').textContent = h.name.split('・')[1];
    const skills = { q: h.skills.q, e: h.skills.e, r: GUARD_SKILL };
    this.skills = skills;
    for (const b of document.querySelectorAll('.skill')) b.innerHTML = `${ico(skills[b.dataset.slot].icon)}<i class="cd"></i><b class="n"></b><kbd>${b.dataset.slot.toUpperCase()}</kbd>`;
  }

  leave() {
    $('#lobby').hidden = false;
    $('#hud').hidden = true;
    this.closeModal();
    this.ctx.clearRect(0, 0, 1e4, 1e4);
  }

  _tip(slot) {
    const s = this.skills[slot];
    $('#tip').hidden = false;
    $('#tip').innerHTML = `<b>${s.name}（${slot.toUpperCase()}）</b>${s.desc}。冷卻 ${s.cooldown} 秒。`;
  }

  _set(sel, v, bump) {
    if (this.last[sel] === v) return;
    const e = $(sel);
    e.textContent = v;
    if (bump && this.last[sel] !== undefined) {
      e.parentElement.classList.remove('bump');
      void e.offsetWidth;
      e.parentElement.classList.add('bump');
    }
    this.last[sel] = v;
  }

  update(b, ui) {
    this._set('#lives', `${b.lives}`, true);
    this._set('#gold', `${Math.floor(b.gold)}`);
    this._set('#wave', b.endless ? `${b.wave}` : `${b.wave}/${b.total}`, true);
    this._nextWave(b);
    const h = b.hero;
    $('#hero-bars .hp i').style.width = `${h.alive ? (h.hp / h.maxHp) * 100 : 0}%`;
    const need = [0, ...HERO_XP];
    $('#hero-bars .xp i').style.width = h.level > 4 ? '100%' : `${((h.xp - need[h.level - 1]) / (need[h.level] - need[h.level - 1])) * 100}%`;
    this._set('#hero-lv', h.alive ? `Lv.${h.level}` : `${Math.ceil(h.respawn)} 秒`);
    $('#hero-face').classList.toggle('down', !h.alive);
    for (const el of document.querySelectorAll('.skill')) {
      const s = el.dataset.slot;
      const left = s === 'r' ? b.guardCd : h[s];
      const ready = b.skillReady(s);
      el.classList.toggle('ready', ready);
      el.classList.toggle('aim', s === 'r' && ui.aimGuard);
      el.querySelector('.cd').style.height = `${Math.min(1, left / (this.skills[s].cooldown * b.cdMult)) * 100}%`;
      el.querySelector('.n').textContent = left > 0 ? Math.ceil(left) : '';
    }
    const boss = b.enemies.filter((e) => e.def.boss).sort((x, y) => x.left - y.left)[0];
    $('#boss').hidden = !boss;
    if (boss) {
      if (this.last.boss !== boss) {
        this.last.boss = boss;
        $('#boss img').src = this.faces[boss.def.model];
        $('#boss b').textContent = boss.def.name;
      }
      $('#boss .bar i').style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    }
    if (this.card) this._refreshCard(b);
  }

  _nextWave(b) {
    const key = `${b.wave}|${b.canCall()}`;
    const btn = $('#btn-wave');
    if (this.last.next !== key) {
      this.last.next = key;
      const def = b.wave < b.total ? b.waveDef(b.wave) : null;
      $('#next').hidden = !def;
      if (def) {
        const sum = {};
        for (const g of def) sum[g.type] = (sum[g.type] || 0) + g.count;
        $('#next-title').textContent = b.canCall() ? '下一波敵人' : `第 ${b.wave} 波出兵中，下一波：`;
        $('#next-list').innerHTML = Object.entries(sum).map(([t, n]) => `<span class="foe ${ENEMIES[t].boss ? 'boss' : ''}" title="${ENEMIES[t].name}：${ENEMIES[t].trait}"><img src="${this.faces[ENEMIES[t].model]}" alt="${ENEMIES[t].name}"><b>${n}</b></span>`).join('');
      }
      btn.disabled = !b.canCall();
      btn.classList.toggle('call', b.canCall());
    }
    const bonus = b.callBonus();
    this._set('#wave-label', !b.canCall() ? '出兵中…' : b.wave === 0 ? '開始第 1 波' : `提前出戰 +${bonus}`);
    $('#wave-fill').style.width = b.countdown === null ? '0' : `${(b.countdown / 30) * 100}%`;
  }

  banner({ title, sub = '', bad = false }) {
    const e = $('#banner');
    e.className = '';
    void e.offsetWidth;
    e.innerHTML = `<b>${title}</b><span>${sub}</span>`;
    e.className = `show ${bad ? 'bad' : ''}`;
  }

  toast(t) {
    const e = $('#toast');
    e.textContent = t;
    e.classList.add('show');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => e.classList.remove('show'), 2200);
  }

  hurt() {
    const v = $('#vignette');
    v.classList.add('hurt');
    setTimeout(() => v.classList.remove('hurt'), 120);
  }

  introduce(types) {
    this.introQueue.push(...types);
    if ($('#intro').hidden) this._nextIntro();
  }

  _nextIntro() {
    const t = this.introQueue.shift();
    $('#intro').hidden = !t;
    if (!t) return;
    const e = ENEMIES[t];
    $('#intro').innerHTML = `<img src="${this.faces[e.model]}" alt=""><span><small style="color:var(--gold);font-weight:700">新敵人</small><b>${e.name}</b>${e.trait}</span>`;
    clearTimeout(this.introT);
    this.introT = setTimeout(() => this._nextIntro(), 5200);
  }

  _place(x, y) {
    const c = $('#card');
    c.hidden = false;
    const w = c.offsetWidth;
    const h = c.offsetHeight;
    const left = x + 70 + w < innerWidth - 220 ? x + 70 : x - 70 - w;
    c.style.left = `${Math.max(14, Math.min(innerWidth - w - 14, left))}px`;
    c.style.top = `${Math.max(76, Math.min(innerHeight - h - 100, y - h / 2))}px`;
  }

  openBuild(b, pad, x, y) {
    this.card = { kind: 'build', pad, sel: null };
    const c = $('#card');
    c.innerHTML = `<div class="grid">${TOWER_LIST.map((t, i) => `<button class="tile" data-id="${t.id}"><img src="${this.faces[`t_${t.id}_1`]}" alt=""><small>${t.name.length > 5 ? t.name.slice(2) : t.name}</small><span class="price"></span></button>`).join('')}</div><div class="info"><p>選一座塔蓋在這裡。${matchMedia('(pointer:coarse)').matches ? '點一下看介紹，再點一次建造。' : '也可以按數字鍵 1～6。'}</p></div>`;
    for (const el of c.querySelectorAll('.tile')) {
      const def = TOWER_LIST.find((t) => t.id === el.dataset.id);
      const show = () => {
        if (this.card?.sel === def.id) return;
        this.card.sel = def.id;
        c.querySelectorAll('.tile').forEach((o) => o.classList.toggle('on', o === el));
        c.querySelector('.info').innerHTML = `<b>${def.name}</b><em>${def.role}</em><p>${def.desc}</p>${statRows(def, def.levels[0])}`;
        this.act.preview(pad, def);
      };
      let touched = false;
      el.onpointerenter = (e) => e.pointerType === 'mouse' && show();
      el.onpointerdown = (e) => { touched = e.pointerType !== 'mouse' && this.card.sel !== def.id; };
      el.onclick = () => {
        show();
        if (touched) return;
        this.act.build(pad, def.id);
      };
    }
    this._refreshCard(b);
    this._place(x, y);
  }

  openTower(b, t, x, y) {
    this.card = { kind: 'tower', t, x, y };
    const c = $('#card');
    const st = b.stats(t);
    const opts = b.upgradeOptions(t);
    const stage = t.level < 3 ? t.level + 1 : 4 + t.branch;
    c.innerHTML = `<div class="t-head"><img src="${this.faces[`t_${t.def.id}_${stage}`]}" alt=""><span><b>${t.level === 3 ? st.name : t.def.name}</b><small style="display:block;color:var(--dim)">${t.level === 3 ? st.desc : `Lv.${t.level + 1}・${t.def.role}`}</small></span></div>${statRows(t.def, st, opts.length === 1 ? opts[0].st : null)}
      <div class="up">${opts.map((o, k) => `<button data-k="${k}"><img src="${this.faces[`t_${t.def.id}_${opts.length === 1 ? stage + 1 : 4 + k}`]}" alt=""><span><b>${o.name}</b>${o.st.desc ? `<small>${o.st.desc}</small>` : ''}</span><span class="price"></span></button>`).join('')}</div>
      <div class="row">${t.def.id === 'garden' || st.nova ? '<span style="flex:1"></span>' : `<div class="seg" title="優先攻擊目標">${TARGET_MODES.map(([k, n]) => `<button data-m="${k}" class="${t.mode === k ? 'on' : ''}">${n}</button>`).join('')}</div>`}<button class="sell">賣掉 +${b.refund(t)}</button></div>`;
    c.querySelectorAll('.up button').forEach((el) => {
      el.onclick = () => this.act.upgrade(t, +el.dataset.k);
      el.onpointerenter = () => this.act.previewUpgrade(t, opts[+el.dataset.k].st);
      el.onpointerleave = () => this.act.previewUpgrade(t, st);
    });
    c.querySelectorAll('[data-m]').forEach((el) => {
      el.onclick = () => {
        t.mode = el.dataset.m;
        c.querySelectorAll('[data-m]').forEach((o) => o.classList.toggle('on', o === el));
      };
    });
    c.querySelector('.sell').onclick = () => this.act.sell(t);
    this._refreshCard(b);
    this._place(x, y);
  }

  _refreshCard(b) {
    const c = $('#card');
    if (this.card.kind === 'build') {
      for (const el of c.querySelectorAll('.tile')) {
        const def = TOWER_LIST.find((t) => t.id === el.dataset.id);
        const why = b.canBuild(def.id);
        const html = why?.startsWith('最多') ? `<small>${why}</small>` : cost(def.levels[0].cost, !why);
        if (el._h !== html) {
          el._h = html;
          el.querySelector('.price').innerHTML = html;
          el.classList.toggle('no', !!why);
        }
      }
    } else {
      b.upgradeOptions(this.card.t).forEach((o, k) => {
        const el = c.querySelector(`[data-k="${k}"]`);
        const ok = b.gold >= o.st.cost;
        if (el && el._ok !== ok) {
          el._ok = ok;
          el.disabled = !ok;
          el.querySelector('.price').innerHTML = cost(o.st.cost, ok);
        }
      });
    }
  }

  closeCard() {
    this.card = null;
    $('#card').hidden = true;
  }

  showPause() {
    const p = this.modal(`${this._head('暫停中')}<div class="keys"><b>點地基</b><span>蓋塔；點蓋好的塔可以升級或賣掉</span><b>點草地／右鍵</b><span>派英雄走過去，也可以用 WASD</span><b>Q、E</b><span>英雄技能</span><b>R</b><span>柯基衛隊，按完再點道路</span><b>拖曳、滾輪</b><span>轉動與縮放鏡頭</span><b>空白鍵、F、P</b><span>提前出戰、切換速度、暫停</span></div><div class="btns"><button class="gold big" id="m-go">繼續</button><button class="ghost big" id="m-re">重新開始</button><button class="ghost big" id="m-quit">回大廳</button></div>`);
    p.querySelector('.close').onclick = p.querySelector('#m-go').onclick = () => this.act.resume();
    p.querySelector('#m-re').onclick = () => this.act.restart();
    p.querySelector('#m-quit').onclick = () => this.act.quit();
  }

  showEnd(b, { stars: n, gems, next }) {
    const mvp = [...b.towers].sort((x, y) => y.dealt - x.dealt)[0];
    const min = Math.floor(b.time / 60);
    const title = b.endless ? `撐過 ${b.wave - 1} 波` : b.won ? '王國守住了！' : '城堡被攻破了';
    const p = this.modal(`<h1>${title}</h1>${b.endless ? '' : b.won ? stars(n) : '<p style="color:var(--dim);margin-top:6px">試試換個塔的組合，或先用寶石強化王國。</p>'}
      <dl><div><dt>擊退敵人</dt><dd>${b.kills}</dd></div><div><dt>剩餘生命</dt><dd>${b.lives}/${b.maxLives}</dd></div><div><dt>時間</dt><dd>${min}:${String(Math.floor(b.time % 60)).padStart(2, '0')}</dd></div><div><dt>獲得寶石</dt><dd style="color:#8fe4ff">+${gems}</dd></div></dl>
      ${mvp && mvp.dealt > 0 ? `<div class="mvp"><img src="${this.faces[`t_${mvp.def.id}_${mvp.level < 3 ? mvp.level + 1 : 4 + mvp.branch}`]}" alt=""><span>本場最強：<b>${mvp.level === 3 ? b.stats(mvp).name : mvp.def.name}</b>，造成 ${Math.round(mvp.dealt).toLocaleString()} 傷害</span></div>` : ''}
      <div class="btns">${next ? '<button class="gold big" id="m-next">下一張地圖</button>' : ''}<button class="${next ? 'ghost' : 'gold'} big" id="m-re">再玩一次</button><button class="ghost big" id="m-quit">回大廳</button></div>`, `end ${b.won ? '' : 'lose'}`);
    if (next) p.querySelector('#m-next').onclick = () => this.act.next(next);
    p.querySelector('#m-re').onclick = () => this.act.restart();
    p.querySelector('#m-quit').onclick = () => this.act.quit();
  }

  draw(b, camera, w, h, ratio) {
    const g = this.ctx;
    const cv = g.canvas;
    if (cv.width !== Math.round(w * ratio) || cv.height !== Math.round(h * ratio)) {
      cv.width = Math.round(w * ratio);
      cv.height = Math.round(h * ratio);
    }
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    const v = (this.v ??= new THREE.Vector3());
    const at = (x, y, z) => {
      v.set(x, y, z).project(camera);
      return v.z < 1 ? [(v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * h] : null;
    };
    const bar = (p, len, k, color, th = 5) => {
      g.fillStyle = 'rgba(12,14,32,.8)';
      g.beginPath();
      g.roundRect(p[0] - len / 2 - 1.5, p[1] - 1.5, len + 3, th + 3, 4);
      g.fill();
      g.fillStyle = color;
      g.beginPath();
      g.roundRect(p[0] - len / 2, p[1], Math.max(0, len * k), th, 3);
      g.fill();
    };
    for (const e of b.enemies) {
      if (e.def.boss || (e.hp >= e.maxHp && e.shield <= 0)) continue;
      const p = at(e.x, e.y + 0.95 * e.def.scale, e.z);
      if (!p) continue;
      const len = 24 + e.def.scale * 8;
      const k = Math.max(0, e.hp / e.maxHp);
      bar(p, len, k, k > 0.5 ? '#74e27c' : k > 0.25 ? '#ffc94a' : '#ff6a5e');
      if (e.shield > 0) bar([p[0], p[1] - 7], len, e.shield / e.shieldMax, '#6fe4ff', 3);
    }
    for (const u of [b.hero, ...b.guards]) {
      if (!u.alive || (!u.isHero && u.hp >= u.maxHp)) continue;
      const p = at(u.x, 1.25, u.z);
      if (p) bar(p, u.isHero ? 44 : 28, u.hp / u.maxHp, u.isHero ? '#5fd0ff' : '#9db8ff', u.isHero ? 6 : 4);
    }
    for (const t of b.towers) {
      const p = at(t.x, 0.05, t.z + 0.75);
      if (!p) continue;
      for (let i = 0; i <= Math.min(2, t.level); i++) {
        g.fillStyle = t.level === 3 ? '#ff9be0' : '#ffd75a';
        g.strokeStyle = 'rgba(40,24,8,.85)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(p[0] + (i - Math.min(2, t.level) / 2) * 10, p[1] + 3, 3.6, 0, 7);
        g.stroke();
        g.fill();
      }
      if (b.upgradeOptions(t).some((o) => b.gold >= o.st.cost)) {
        const q = at(t.x, t.top + 0.75, t.z);
        if (!q) continue;
        const y = q[1] + Math.sin(performance.now() / 260 + t.x) * 2.5;
        g.fillStyle = '#7dff8a';
        g.strokeStyle = 'rgba(10,50,20,.9)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(q[0], y - 8);
        g.lineTo(q[0] + 8, y + 1);
        g.lineTo(q[0] + 3, y + 1);
        g.lineTo(q[0] + 3, y + 7);
        g.lineTo(q[0] - 3, y + 7);
        g.lineTo(q[0] - 3, y + 1);
        g.lineTo(q[0] - 8, y + 1);
        g.closePath();
        g.stroke();
        g.fill();
      }
    }
    g.textAlign = 'center';
    g.lineJoin = 'round';
    for (const o of b.popups) {
      const p = at(o.x, o.y, o.z);
      if (!p) continue;
      const u = o.age / 0.95;
      const s = o.size * (u < 0.12 ? 0.6 + u * 4 : 1.08);
      g.globalAlpha = u > 0.65 ? (1 - u) / 0.35 : 1;
      g.font = `900 ${Math.round(16 * s)}px "Noto Sans TC","Microsoft JhengHei",sans-serif`;
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(20,14,30,.85)';
      const y = p[1] - u * 34;
      g.strokeText(o.text, p[0] + o.dx, y);
      g.fillStyle = o.color;
      g.fillText(o.text, p[0] + o.dx, y);
    }
    g.globalAlpha = 1;
  }
}
