// Dunnga'nin beyni (Android'deki DunngaWorld.java'nin JavaScript karsiligi).
// Davranis degisiklikleri iki tarafa da islenmeli; kareler (sprite) ortaktir.
class DunngaDunya {
  constructor(man, kareYukle, fxYukle) {
    this.man = man; this.kare = kareYukle; this.fx = fxYukle || (() => null); this.props = man.props || {};
    this.dreamT = -1; this.dreamIcon = 0; this.dreamSwap = 0; this.DREAM = ['saman', 'karpuz', 'gunes', 'yonca', 'kalp']; this.pxPerM0 = man.px_per_m;
    this.W = 0; this.H = 0; this.zemin = 0; this.boyKat = 0.15; this.size = 1; this.gece = true;
    this.x = -1; this.footY = -1; this.dir = 1; this.front = false;
    this.q = []; this.cur = null; this.t = 0; this.frameIdx = 0; this.spitDone = false; this.zzzClock = 0;
    this.splats = []; this.zeds = []; this.sleeping = false; this.pose = 0;
    this.sceneAge = 0; this.hardFall = false; this.swing = 0; this.swingV = 0; this.pivotH = 0; this.tgtDx = 0; this.tgtDy = 0; this.fingerX = 0; this.prevFingerX = 0; this.fingerVx = 0; this.fingerAx = 0; this.lastFingerY = 0;
    this.plats = []; this.on = null; this.pendingCare = -1;   // masaustu: pencere ust kenarlari (platform) ve uzerinde durulan
    this.dragging = false; this.falling = false; this.vy = 0; this.vx = 0; this.fingerVy = 0; this.prevFingerY = 0; this.sekme = 0; this.carpmaHizi = 0; this.ezilT = 9; this.ezilG = 0; this.grabDx = 0; this.grabDy = 0; this.dragT = 0;
    this.actor = null; this.scene = 0; this.sceneStage = 0;
    // bakim (evcil hayvan): 0 ac, 1 su, 2 temiz, 3 uyku; 1 = dolu. Hafif: olmez, ihmal edilince somurtur.
    this.need = [1, 1, 1, 1]; this.NEED_H = [5, 4, 20, 16]; this.NIGHT_MUL = [0.3, 0.3, 0.5, 1];   // v2: yem ~2,5 sa, su ~2 sa, banyo gunde bir, uyku ogleden sonra
    this.NEED_ICON = ['ikon_saman', 'ikon_su', 'ikon_kuvet', 'ikon_yatak'];
    this.love = 0.5; this.lively = 1; this.bigCd = 90; this.nightSlept = false;   // sevgi: oksaninca artar, 6 saatte biter
    this.signalCd = 25; this.flyT = 0; this.wantT = -1; this.wantIcon = null; this.menuOpen = false; this.menuT = 0; this.napMode = false;
    try {
      const k = JSON.parse(localStorage.getItem('dunnga_need') || 'null');
      if (k) {
        for (let i = 0; i < 4; i++) this.need[i] = Math.max(0, Math.min(1, k.v[i]));
        if (k.love !== undefined) this.love = k.love;
        // kapali gecen sure (en fazla 72 sa): gece yari hizda; gece uykusu aciksa uyku dolar, sabah dinc
        const away = Math.min(72 * 3600000, Math.max(0, Date.now() - k.t)); let wasNight = false;
        for (let done = 0; done < away; done += 60000) {
          const dt = Math.min(60000, away - done) / 1000, hr = new Date(Date.now() - away + done).getHours(), night = hr >= 23 || hr < 7;
          this.simNeeds(dt, night, (k.gece !== false) && night);
          if (wasNight && !night && k.gece !== false) this.need[3] = 1;
          wasNight = night;
        }
      }
    } catch (e) { }
    this.saveClock = 0;
  }
  saveNeeds() { try { localStorage.setItem('dunnga_need', JSON.stringify({ v: this.need, love: this.love, gece: this.gece, t: Date.now() })); } catch (e) { } }
  static nightHours() { const h = new Date().getHours(); return h >= 23 || h < 7; }
  simNeeds(dt, night, nightSleep) {
    for (let i = 0; i < 4; i++) if (!(i === 3 && nightSleep)) this.need[i] = Math.max(0, this.need[i] - dt * (night ? this.NIGHT_MUL[i] : 1) / (this.NEED_H[i] * 3600));
    if (nightSleep) this.need[3] = Math.min(1, this.need[3] + dt / (3 * 3600));
    this.love = Math.max(0, this.love - dt / (6 * 3600));
  }
  /** Mutluluk 0..1: ihtiyaclar (yarinin ustu tam sayilir), en dusuk ihtiyac ve sevgi. */
  happy() {
    let mn = 1, sum = 0; for (const v of this.need) { const s = Math.min(1, v / 0.5); sum += s; mn = Math.min(mn, s); }
    return Math.max(0, Math.min(1, 0.6 * sum / 4 + 0.15 * mn + 0.25 * this.love));
  }
  tickNeeds(dt) {
    const k = 1;
    this.simNeeds(dt * k, DunngaDunya.nightHours(), this.gece_mi() && this.sleeping && !this.napMode);
    if (this.cur && this.cur.fx === 'zzz' && this.napMode) this.need[3] = Math.min(1, this.need[3] + dt / 40);
    if (this.signalCd > 0) this.signalCd -= dt * k;
    if (this.bigCd > 0) this.bigCd -= dt;
    this.flyT += dt;
    if (this.wantT >= 0) { this.wantT += dt; if (this.wantT > 4.6) this.wantT = -1; }
    if (this.menuOpen) { this.menuT += dt; if (this.menuT > 8) this.menuOpen = false; }
    this.saveClock += dt; if (this.saveClock > 30) { this.saveClock = 0; this.saveNeeds(); }
  }
  planNeeds() {
    if (this.signalCd > 0 || this.scene) return false;
    let low = -1, lv = 0.5; const ls = this.lastShown === undefined ? -1 : this.lastShown;
    for (let i = 0; i < 4; i++) if (i !== ls && this.need[i] < lv) { lv = this.need[i]; low = i; }
    if (low < 0 && ls >= 0 && this.need[ls] < 0.5) { low = ls; lv = this.need[low]; }
    if (low < 0) return false;
    if (low === 3 && this.gece_mi()) return false;
    this.lastShown = low;
    this.signalCd = this.rr(25, 40) * 60; this.ensureFront();
    this.q.push(this.S(['on_ac', 'on_dil', 'on_hapsirma', 'on_esneme'][low], { hold: 0.6, want: this.NEED_ICON[low] }));
    this.q.push(this.S('on_bosta', { loopFor: this.rr(2, 4) }));
    if (lv < 0.2) this.q.push(this.S('on_kizgin'));
    return true;
  }
  dirty() { return this.need[2] < 0.35; }
  dirtLevel(c) {
    if (!this.dirty() || this.scene || !c) return 0;
    let k = Math.min(1, (0.35 - this.need[2]) / 0.25); const n = c.name || '';
    if (n === 'banyo_gir') k *= Math.max(0, 1 - this.frameIdx / Math.max(1, c.n - 1));
    else if (n.startsWith('banyo_dongu') || n.startsWith('banyo_c') || n.startsWith('banyo_git') || n.startsWith('kurutma') || n.startsWith('kabarik')) k = 0;
    return k;
  }
  markBathClean() { for (const st of this.q) if (st.clip === 'banyo_dongu') { st.fill = 2; break; } }
  openMenu() {
    if (this.havada() || this.scene || this.careLock) return;
    if (!this.sleeping && this.pose === 0) { this.interrupt(); this.ensureFront(); this.q.push(this.S('on_bosta', { loopFor: 9 })); }
    this.menuOpen = true; this.menuT = 0;
  }
  closeMenu() { this.menuOpen = false; }
  care(i) {
    this.menuOpen = false; if (this.havada() || this.scene || this.careLock) return;
    if (this.on) { this.pendingCare = i; this.startFall(); this.fallY0 = 1e9; return; }   // bakim icin iner: cakilmaz
    this.interrupt(); if (this.sleeping || this.pose !== 0) this.wakeUp(false);
    this.sleeping = false; this.napMode = false; this.careLock = true; this.love = Math.min(1, this.love + 0.08); const q = this.q;
    if (i === 0 || i === 1) {
      let d = this.front ? (this.x < this.W / 2 ? 1 : -1) : this.dir; if (!this.roomAhead(d)) d = -d; this.ensureSide(d);
      q.push(this.S(i === 0 ? 'yan_yeme2' : 'yan_su2', { prop: i === 0 ? 'saman' : 'cesme', fill: i }));
    } else if (i === 2) { this.planBath(); this.markBathClean(); }
    else {
      const need = 1.6 * this.pxPerMeter();
      if (this.x + need > this.W) { this.ensureSide(-1); q.push(this.S('yan_yurume', { loopFor: 20, speed: 0.185, targetX: Math.max(this.margin(), this.W - need) })); }
      this.ensureFront(); q.push(this.st('yatak_gel', 0, -1, false, null)); q.push(this.st('uyku_yat', 0, 1, false, null));
      q.push(this.st('uyku_cok', 9, -1, false, 'zzz')); q.push(this.st('uyku_yan_gec', 0, 2, false, null)); q.push(this.st('uyku_yan', 12, -1, false, 'zzz'));
      q.push(this.st('uyku_sirt_gec', 0, 3, false, null)); const z = this.st('uyku_sirt', 14, -1, false, 'zzz'); z.fill = 3; q.push(z);
      q.push(this.st('uyku_sirt_gec', 0, 2, true, null)); q.push(this.st('uyku_yan_gec', 0, 1, true, null)); q.push(this.st('uyku_yat', 0, 0, true, null));
      q.push(this.st('yatak_gel', 0, 0, true, null)); q.push(this.S('on_esneme', { setView: 1 })); this.napMode = true; this.sleeping = true;
    }
    if (q.length) q[q.length - 1].unlock = true; else this.careLock = false;
    this.saveNeeds();
  }
  menuLayout() {
    const pm = this.pxPerMeter(), s = this.scale(), c = this.curClip();
    const hy = c && c.head ? this.footY + (c.head[1] - c.ay) * s : this.footY - 0.9 * pm;
    const r = Math.max(0.24 * pm, 0.045 * Math.min(this.W, this.H)), R = Math.max(0.8 * pm, 3.9 * r);
    const cx = Math.max(R + r + 6, Math.min(this.W - R - r - 6, this.x)), cy = Math.max(R + r * 1.3 + 6, hy - 0.12 * pm);
    const o = []; for (const a of [-74, -37, 37, 74, 0]) { const t = (a - 90) * Math.PI / 180; o.push([cx + Math.cos(t) * R, cy + Math.sin(t) * R]); }
    return { b: o, r };   // b[4]: mutluluk (ortada)
  }
  menuHit(x, y) {
    if (!this.menuOpen) return -1; const m = this.menuLayout();
    for (let i = 0; i < 4; i++) if (Math.hypot(x - m.b[i][0], y - m.b[i][1]) < m.r * 1.3) return i;
    if (Math.hypot(x - m.b[4][0], y - m.b[4][1]) < m.r * 1.5) return -2;   // kalp: menu acik kalir
    return -1;
  }
  menuKutu() { const m = this.menuLayout(), r = m.r * 1.4; return { l: m.b[0][0] - r, r: m.b[3][0] + r, t: m.b[4][1] - r, b: m.b[0][1] + r }; }
  cizMenu(g) {
    if (!this.menuOpen) return;
    const m = this.menuLayout(); let pop = Math.min(1, this.menuT / 0.22); pop = 1 - Math.pow(1 - pop, 3);
    for (let i = 0; i < 5; i++) {
      const hp = i === 4, [cx, cy] = m.b[i], rr = m.r * (hp ? 1.22 : 1) * (0.6 + 0.4 * pop), v = hp ? this.happy() : this.need[i];
      g.save(); g.globalAlpha = pop;
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.arc(cx, cy + rr * 0.1, rr * 1.04, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.fill();
      g.lineWidth = rr * 0.13; g.lineCap = 'round';
      g.strokeStyle = '#e2e5ec'; g.beginPath(); g.arc(cx, cy, rr * 0.86, 0, 7); g.stroke();
      g.strokeStyle = v < 0.3 ? '#e85a50' : v < 0.6 ? '#f0b43c' : '#5abe78';
      g.beginPath(); g.arc(cx, cy, rr * 0.86, -Math.PI / 2, -Math.PI / 2 + Math.max(0.14, Math.PI * 2 * v)); g.stroke();
      const ic = this.fx(hp ? 'ikon_kalp' : this.NEED_ICON[i]);
      if (ic && ic.complete && ic.naturalWidth) {
        if (!hp) { const iw = rr * 1.15; g.drawImage(ic, cx - iw / 2, cy - iw / 2, iw, iw); }
        else {   // kalp: mutluluk kadar alttan renkli dolar, ustu gri; mutluyken atar
          const beat = v >= 0.7 ? 1 + 0.07 * Math.max(0, Math.sin(this.menuT * 7.5)) : 1, iw = rr * 1.12 * beat, x0 = cx - iw / 2, y0 = cy - iw / 2;
          g.save(); g.filter = 'grayscale(1)'; g.globalAlpha = pop * 0.43; g.drawImage(ic, x0, y0, iw, iw); g.restore();
          const t0 = y0 + iw * 0.12, t1 = y0 + iw - iw * 0.1, fy = t1 - (t1 - t0) * Math.max(0.05, v);
          g.save(); g.beginPath(); g.rect(x0, fy, iw, y0 + iw - fy); g.clip(); g.drawImage(ic, x0, y0, iw, iw); g.restore();
        }
      }
      g.restore();
    }
  }
  cizSinek(g, c, mir) {
    const pm = this.pxPerMeter(), sc = this.scale();
    const cc = this.cur ? this.cur.clip : '', suda = (cc.startsWith('banyo_') && cc !== 'banyo_gel') || cc.startsWith('kurutma') || cc.startsWith('kabarik');
    if (this.dirty() && !this.scene && !this.havada() && !(this.cur && this.cur.hidden) && !suda) {
      const l = this.x - c.ax * sc, top = this.footY - c.ay * sc;
      const cx = c.head ? (mir ? this.x + (c.ax - c.head[0]) * sc : this.x + (c.head[0] - c.ax) * sc) : (mir ? 2 * this.x - (l + c.w * sc / 2) : l + c.w * sc / 2);
      const cy = c.head ? this.footY + (c.head[1] - c.ay) * sc + 0.05 * pm : top + 0.22 * pm;
      for (let i = 0; i < 3; i++) {
        const a = this.flyT * (2.2 + 0.5 * i) + i * 2.1, fx = cx + Math.cos(a) * (0.32 + 0.06 * i) * pm, fy = cy + Math.sin(a * 1.7) * 0.16 * pm - 0.1 * i * pm;
        const r = 0.016 * pm, fl = Math.abs(Math.sin(this.flyT * 40 + i)) * 0.9 + 0.3;
        g.fillStyle = 'rgba(215,228,245,0.7)';
        g.beginPath(); g.ellipse(fx - r * 1.05, fy - r * (0.35 + 0.8 * fl), r * 0.85, r * 0.8 * fl + 0.1, 0, 0, 7); g.fill();
        g.beginPath(); g.ellipse(fx + r * 1.05, fy - r * (0.35 + 0.8 * fl), r * 0.85, r * 0.8 * fl + 0.1, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(40,40,46,0.9)'; g.beginPath(); g.arc(fx, fy, r, 0, 7); g.fill();
      }
    }
  }
  cizBakimFx(g) {
    const ok = (im) => im && im.complete && im.naturalWidth, pm = this.pxPerMeter();
    if (this.wantT >= 0.25 && this.wantIcon && !(this.cur && this.cur.hidden)) {
      const c = this.curClip(), bb = this.fx('ruya_balon'), ic = this.fx(this.wantIcon);
      if (c && ok(bb)) {
        const sc = this.scale(), k = 0.55 * pm / 260; let pop = Math.min(1, (this.wantT - 0.25) / 0.3); pop = 1 - (1 - pop) * (1 - pop);
        const fade = this.wantT > 4.1 ? Math.max(0, (4.6 - this.wantT) / 0.5) : 1;
        const hx = c.head ? this.x + (c.head[0] - c.ax) * sc : this.x, hy = c.head ? this.footY + (c.head[1] - c.ay) * sc : this.footY - 0.9 * pm;
        const tx = hx + 0.03 * pm, ty = hy - 0.05 * pm, l = Math.max(4, Math.min(this.W - 264 * k, tx - 28 * k)), t = Math.max(4, ty - 194 * k);
        g.save(); g.translate(tx, ty); g.scale(pop, pop); g.translate(-tx, -ty);
        g.globalAlpha = 0.94 * fade; g.drawImage(bb, l, t, 260 * k, 210 * k);
        if (ok(ic)) { const bob = Math.sin(this.wantT * 2.4) * 3 * k, iw = 92 * k; g.globalAlpha = fade; g.drawImage(ic, l + 140 * k - iw / 2, t + 92 * k + bob - iw / 2, iw, iw); }
        g.restore();
      }
    }
  }
  clip(n) { const c = this.man.clips[n]; if (c && !c.name) { c.name = n; c.side = c.view === 'yan'; } return c; }
  boyut(W, H, zemin) {
    this.W = W; this.H = H; this.zemin = zemin;
    if (this.x < 0 || this.x > W) this.x = W * 0.35;
    this.x = Math.max(this.margin(), Math.min(W - this.margin(), this.x));
    if (!this.dragging && !this.falling) this.footY = this.groundY();
  }
  scale() { return (Math.min(this.W, this.H) * this.boyKat * this.size) / 297; }
  pxPerMeter() { return this.pxPerM0 * this.scale(); }
  groundY() { return this.on ? this.on.y : this.zemin; }
  // ---- masaustu: acik pencerelerin ust kenarlari (Desktop Sheep gibi). list: [{id,l,t,r,b}] en ustteki once
  setWindows(list) {
    const pm = this.pxPerMeter(), c = this.clip('on_bosta'), boy = c ? c.ay * this.scale() : 1.1 * pm, segs = [];
    (list || []).forEach((w, i) => {
      const y = w.t; if (y < boy * 1.05 || y > this.zemin - 0.6 * pm || w.r - w.l < 1.2 * pm) return;
      if (w.r - w.l >= 0.95 * this.W && w.b - w.t >= 0.85 * this.zemin) return;   // tam ekran / ekrani kaplayan pencere
      let parts = [[Math.max(0, w.l), Math.min(this.W, w.r)]];
      for (let j = 0; j < i; j++) {   // ustteki pencerelerin ortttugu kisimlar yurunemez
        const o = list[j]; if (!(o.t <= y + 1 && o.b > y)) continue;
        const np = []; for (const [a, b] of parts) { if (o.r <= a || o.l >= b) { np.push([a, b]); continue; } if (o.l > a) np.push([a, o.l]); if (o.r < b) np.push([o.r, b]); } parts = np;
      }
      for (const [a, b] of parts) if (b - a >= 0.9 * pm) segs.push({ id: w.id, wl: w.l, l: a, r: b, y });
    });
    this.plats = segs;
  }
  // uzerinde durdugu pencere: tasindiysa onunla gider; kapandi/kuculdu/ustu ortuldu ya da kenardan cikti ise duser
  trackPlat() {
    if (!this.on || this.havada()) return;
    const e = 0.04 * this.pxPerMeter(), inis = this.cur ? this.cur.descend > 0 : !!(this.q[0] && this.q[0].descend > 0);   // parasutle iniyor: hedef pencereyi izler
    for (const p of this.plats) {
      if (p.id !== this.on.id) continue;
      const nx = this.x + (p.wl - this.on.wl);
      if (nx >= p.l - e && nx <= p.r + e) { this.x = nx; if (!inis) this.footY = p.y; this.on.wl = p.wl; this.on.y = p.y; this.on.l = p.l; this.on.r = p.r; return; }
    }
    if (inis) { this.on = null; return; }   // hedef pencere kayboldu: yere iner
    this.startFall();
  }
  startFall() {
    this.on = null; this.cur = null; this.q = []; this.dreamT = -1; if (this.scene) { this.scene = 0; this.actor = null; }
    this.sleeping = false; this.pose = 0; this.careLock = false; this.menuOpen = false;
    this.falling = true; this.vy = 0; this.vx = 0; this.sekme = 0; this.dragT = 0; this.front = true; this.hardFall = false; this.swing = 0; this.swingV = 0;
    this.footY += 3;   // bulundugu kenarin hemen altindan baslar, ayni pencereye geri konmaz
    this.fallY0 = this.footY;
    const c = this.clip(this.airClip()); this.pivotH = c ? c.ay * this.scale() * 0.8 : 0.8 * this.pxPerMeter();
  }
  landPlat(y0, y1) {   // dusus sirasinda ayak bu karede hangi pencere kenarini gecti
    let best = null;
    for (const p of this.plats) if (this.x >= p.l && this.x <= p.r && p.y >= y0 - 1 && p.y <= y1 && (!best || p.y < best.y)) best = p;
    return best;
  }
  // ara sira ekranin sagindan/solundan kaybolur, parasutle bir pencerenin ustune iner (Desktop Sheep)
  gokten() {
    const pm = this.pxPerMeter(), ss = this.plats.filter((p) => p.r - p.l >= 1.3 * pm);
    if (!ss.length || !this.clip('parasut_dongu')) { this.x = Math.max(this.margin(), Math.min(this.W - this.margin(), this.x)); return; }
    const p = ss[Math.floor(Math.random() * ss.length)];
    this.x = this.rr(p.l + 0.45 * pm, p.r - 0.45 * pm); this.front = true; this.dir = 1; this.footY = -0.25 * this.H;
    this.on = { id: p.id, wl: p.wl, y: p.y, l: p.l, r: p.r };
    this.q = [this.S('parasut_dongu', { loopFor: 99, descend: Math.max(0.55, (p.y + 0.25 * this.H) / (pm * 6)), autoMirror: false })];
    if (this.clip('parasut_in')) this.q.push(this.S('parasut_in', { autoMirror: false }));
  }
  planOnWindow() {
    const q = this.q, pm = this.pxPerMeter(), o = this.on;
    const atla = this.gece_mi() || this.need.some((v) => v < 0.5) || Math.random() < 0.14;   // uyku/ihtiyac yerde; arada da kendi atlar
    if (atla) { const d = (this.x - o.l < o.r - this.x) ? -1 : 1; this.ensureSide(d); q.push(this.S('yan_yurume', { loopFor: 30, speed: 0.185, dusmeli: true })); return; }
    const L = this.lively || 1, d = this.front ? (Math.random() < 0.5 ? 1 : -1) : this.dir;
    const pick = this.pickW(['walk', 'slow', 'sit', 'spit', 'gevis', 'turn', 'front'], [30 * L, 8, 6, 7 * L, 5, 6, 14]);
    switch (pick) {
      case 'walk': this.ensureSide(d); q.push(this.S('yan_yurume', { loopFor: this.rr(3, 7), speed: 0.185 })); break;
      case 'slow': this.ensureSide(d); q.push(this.S('yan_yavas', { loopFor: this.rr(3, 6), speed: 0.11 })); break;
      case 'sit': this.ensureSide(d); q.push(this.S('yan_oturma', { hold: this.rr(2, 5) })); q.push(this.S('yan_oturma', { to: 14, reverse: true })); break;
      case 'spit': this.ensureSide(d); q.push(this.S('yan_tukurme', { fx: 'spit' })); break;
      case 'gevis': this.ensureSide(d); q.push(this.S('yan_gevis')); break;
      case 'turn': if (this.front) this.ensureSide(-d); else q.push(this.turnStep(this.dir)); break;
      default: this.ensureFront(); q.push(this.S('on_bosta', { loopFor: this.rr(3, 7) }));
    }
  }
  margin() { return 0.45 * this.pxPerMeter(); }
  rr(a, b) { return a + Math.random() * (b - a); }
  pickW(k, w) { let s = 0; for (const v of w) s += v; let r = Math.random() * s; for (let i = 0; i < k.length; i++) { r -= w[i]; if (r <= 0) return k[i]; } return k[0]; }
  S(clip, o) { return Object.assign({ clip, from: 0, to: -1, mirror: false, reverse: false, loopFor: 0, hold: 0, speed: 0, targetX: null, setDir: 0, setView: 0, fx: null, autoMirror: true, setPose: -1, prop: null, propPhase: 0, propT: 0, offscreen: false, descend: 0, ascend: 0, ascendTo: 0, air: false, hidden: false, cueStart: 0, cueEnd: 0, fill: -1, fillAmt: 1, want: null, unlock: false }, o || {}); }
  gece_mi() { const h = new Date().getHours(); return this.gece && (h >= 23 || h < 7); }
  ensureSide(d) {
    if (this.front) this.q.push(this.S('yan_donus', { from: 9, to: 18, mirror: d > 0, autoMirror: false, setDir: d, setView: -1 }));
    else if (d !== 0 && d !== this.dir) this.q.push(this.turnStep(this.dir));
  }
  turnStep(fd) { return this.S('yan_donus', { from: 0, to: 18, mirror: fd < 0, autoMirror: false, setDir: -fd }); }
  ensureFront() { if (!this.front) this.q.push(this.S('yan_donus', { from: 0, to: 8, mirror: this.dir < 0, autoMirror: false, setView: 1 })); }
  st(clip, loop, setPose, reverse, fx) { return this.S(clip, { loopFor: loop, setPose, reverse, fx, autoMirror: false }); }

  plan() {
    this.careLock = false;
    if (this.on) return this.planOnWindow();
    if (this.gece_mi()) { this.nightSlept = true; return this.planSleep(); }
    if (this.nightSlept) { this.nightSlept = false; this.need[3] = 1; }   // gece uyudu: sabah dinc
    if (this.pose !== 0) return this.wakeUp(false);
    this.sleeping = false; this.napMode = false;
    if (this.planNeeds()) return;
    const L = this.lively || 1, h = this.happy(), hi = h >= 0.7, lo = h < 0.4;
    // bakim (yem/su/banyo/uyku) yalnizca kullanicinin elinde; mutluluk yuksekse zipla/hopla/kos ve buyuk aksiyonlar, dusukse yavas/somurtkan
    const k = ['walk', 'slow', 'run', 'jump', 'hop', 'turn', 'sit', 'spit', 'front', 'gevis', 'rest', 'sulk', 'monster', 'ufo', 'bulut', 'disko', 'balon', 'kovboy'];
    const big = hi && this.bigCd <= 0 && !this.dirty() ? 1.6 * L : 0;
    const w = [30 * L * (lo ? 0.5 : 1), 8 * (lo ? 3 : 1), 10 * L * (hi ? 1.6 : lo ? 0.2 : 1), 6 * L * (hi ? 2 : lo ? 0.2 : 1),
      hi ? 7 * L : 0, 8, 6 / L * (lo ? 2 : 1), 7 * L * (lo ? 0.6 : 1), 14 / L, 5 / L, 4 / L * (lo ? 2.5 : 1), lo ? 6 : 0, big, big, big, big * 1.2, big, big];
    if (this.plats.length && !lo && !this.dirty() && !this.gece_mi() && Math.random() < 0.07 * L) {   // pencereye cik: kenardan kos, yukaridan in
      const dd = this.x < this.W / 2 ? -1 : 1; this.ensureSide(dd); this.q.push(this.S('yan_kosma', { loopFor: 30, speed: 0.618, offscreen: true, gokten: true })); return;
    }
    if (!this.front) { const m = this.margin() * 1.8; if ((this.dir > 0 && this.x > this.W - m) || (this.dir < 0 && this.x < m)) w[5] = 60; }
    const pick = this.pickW(k, w), d = this.front ? (this.x < this.W / 2 ? 1 : -1) : this.dir, q = this.q;
    switch (pick) {
      case 'walk': this.ensureSide(d); q.push(this.S('yan_yurume', { loopFor: this.rr(3, 8), speed: 0.185 })); break;
      case 'slow': this.ensureSide(d); q.push(this.S('yan_yavas', { loopFor: this.rr(3, 6), speed: 0.11 })); break;
      case 'run': this.ensureSide(d); q.push(this.S('yan_kosma', { loopFor: this.rr(1, 2.5), speed: 0.618 })); break;
      case 'jump': this.ensureSide(d); q.push(this.S('yan_zipla', { speed: 0.185 })); break;
      case 'turn': if (this.front) this.ensureSide(-d); else q.push(this.turnStep(this.dir)); break;
      case 'sit': this.ensureSide(d); q.push(this.S('yan_oturma', { hold: this.rr(2, 5) })); q.push(this.S('yan_oturma', { to: 14, reverse: true })); break;
      case 'hop': {   // cok mutlu: arka arkaya hoplar, sonra kahkaha
        this.ensureSide(d); const n = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < n; i++) q.push(this.S('yan_zipla', { speed: 0.185 }));
        if (Math.random() < 0.5) { q.push(this.S('yan_donus', { from: 0, to: 8, mirror: d < 0, autoMirror: false, setView: 1 })); q.push(this.S('on_kahkaha', { hold: 0.4 })); }
        break;
      }
      case 'sulk': this.ensureFront(); q.push(this.S('on_bosta', { loopFor: this.rr(2, 4) })); q.push(this.S('on_kizgin', { hold: 0.4 })); break;
      case 'gevis': this.ensureSide(d); q.push(this.S('yan_gevis')); break;
      case 'spit': this.ensureSide(d); q.push(this.S('yan_tukurme', { fx: 'spit' })); break;
      case 'monster': this.bigCd = this.rr(360, 600) / L; this.planMonster(); break;
      case 'ufo': this.bigCd = this.rr(360, 600) / L; this.planUfo(); break;
      case 'bulut': this.bigCd = this.rr(360, 600) / L; this.planBulut(); break;
      case 'disko': this.bigCd = this.rr(360, 600) / L; this.planDisko(); break;
      case 'balon': this.bigCd = this.rr(360, 600) / L; this.planBalon(); break;
      case 'kovboy': this.bigCd = this.rr(360, 600) / L; this.planKovboy(); break;
      case 'rest': this.ensureFront(); q.push(this.st('dinlen_yat', 0, 4, false, null)); q.push(this.st('dinlen_cok', this.rr(6, 14), -1, false, 'zzz')); q.push(this.st('dinlen_yat', 0, 0, true, null)); break;
      default:
        this.ensureFront(); q.push(this.S('on_bosta', { loopFor: this.rr(4, 9) }));
        if (Math.random() < 0.6) q.push(this.S(this.pickW(['on_esneme', 'on_hapsirma', 'on_dil', 'on_kahkaha', 'on_ac', 'on_kizgin'], hi ? [1, 2, 3, 5, 0.3, 0.2] : lo ? [3, 2, 1, 0.3, 2, 3] : [3, 3, 3, 2, 1, 1]), { hold: 0.5 }));
    }
  }
  roomAhead(d) { const need = 0.95 * this.pxPerMeter(); return d > 0 ? this.x + need < this.W : this.x - need > 0; }
  planBath() {
    const q = this.q; if (!this.man || !this.man.clips || !this.man.clips.banyo_gel) return;
    const need = 1.7 * this.pxPerMeter();
    if (this.x + need > this.W) { this.ensureSide(-1); q.push(this.S('yan_yurume', { loopFor: 20, speed: 0.185, targetX: Math.max(this.margin(), this.W - need) })); }
    this.ensureFront();
    for (const [c, l] of [['banyo_gel', 0], ['banyo_gir', 0], ['banyo_dongu', this.rr(5, 9)], ['banyo_cik', 0], ['banyo_git', 0], ['kurutma_gel', 0], ['kurutma_kapan', 0], ['kurutma_calis', this.rr(2.5, 4)], ['kurutma_pop', 0], ['kabarik_yuvarlan', 0], ['kabarik_son', 0]])
      q.push(this.st(c, l, -1, false, null));
  }
  clipX(c, px) { return this.x + (px - c.ax) * this.scale(); }
  clipY(c, py) { return this.footY + (py - c.ay) * this.scale(); }
  planMonster() {
    // Aksiyon 2: Dunnga solda sola donuk gevis; yaratik sagdan kollar onde yavas gelir, arada durup ekrana bakar; yaklasinca Dunnga sok olup kacar
    if (!this.clip('yaratik_yuru') || !this.clip('parasut_dongu') || !this.clip('yan_sok')) return;
    const pm = this.pxPerMeter(); this.scene = 2; this.sceneStage = 0; this.sceneT = 0;
    const tx = Math.max(this.margin() * 1.3, this.W * 0.2, this.W - 4.5 * pm);   // ekran boyundan bagimsiz sure
    if (this.x < tx - 0.3 * pm) {
      this.ensureSide(1); this.q.push(this.S('yan_yurume', { loopFor: 60, speed: 0.185, targetX: tx })); this.q.push(this.turnStep(1));
      this.q.push(this.S('yan_gevis', {}));
    } else {
      this.ensureSide(-1);
      const yuru = this.x > tx + 0.3 * pm;
      if (yuru) this.q.push(this.S('yan_yurume', { loopFor: 60, speed: 0.185, targetX: tx }));
      this.q.push(this.S('yan_gevis', {}));
    }
    this.q.push(this.S('yan_gevis', {}));
    this.monSpan = Math.max(1.6 * pm, this.W - tx); this.monPending = true;   // yaratik, Dunnga sola donup uzaklasinca girer
  }
  planUfo() {
    if (!this.clip('ufo_in') || !this.clip('ufo_uc') || !this.clip('on_kizgin')) return;
    const q = this.q, need = 2.3 * this.pxPerMeter();
    if (this.x + need > this.W) { this.ensureSide(-1); q.push(this.S('yan_yurume', { loopFor: 20, speed: 0.185, targetX: Math.max(this.margin(), this.W - need) })); }
    this.scene = 3; this.sceneStage = 0; this.ensureFront();
    q.push(this.S('on_bosta', { loopFor: 1.6, cueStart: 31 }));
    q.push(Object.assign(this.st('ufo_in', 0, -1, false, null), { cueStart: 32 }));
    for (const c of ['ufo_indir', 'ufo_bakis', 'ufo_tukur', 'ufo_silah', 'ufo_kucul', 'ufo_kacir']) q.push(this.st(c, 0, -1, false, null));
    q.push(this.S('on_bosta', { hidden: true, loopFor: 2.4, cueEnd: 34 }));
    q.push(this.S('on_bosta', { hidden: true, loopFor: 1.2 }));
    q.push(Object.assign(this.st('ufo_birak', 0, -1, false, null), { cueStart: 32 }));
    q.push(this.S('ufo_yatis', { loopFor: 2.6 }));
    q.push(this.st('ufo_kalk', 0, -1, false, null));
    q.push(this.S('on_kizgin', {}));                       // kalkip kufreder: standart kizgin (kulaktan duman, sansur bandi)
    q.push(this.S('on_kizgin', { cueEnd: 39 }));
  }
  // Aksiyon 4: yagmur bulutu (Android planBulut ile ayni)
  planBulut() {
    for (const c of ['bulut_uc', 'bulut_in', 'bulut_tukur', 'bulut_simsek', 'bulut_silkin', 'on_kizgin']) if (!this.clip(c)) return;
    const q = this.q, pm = this.pxPerMeter(), lim = 1.1 * pm; let x0 = this.x, fr = this.front, dd = this.dir;
    if (this.x < lim || this.x > this.W - lim) {
      x0 = Math.max(lim, Math.min(this.W - lim, this.W / 2)); const dw = x0 > this.x ? 1 : -1; this.ensureSide(dw);
      q.push(this.S('yan_yurume', { loopFor: 20, speed: 0.185, targetX: x0 })); fr = false; dd = dw;
    }
    this.scene = 4; this.sceneStage = 0;
    if (!fr) q.push(this.S('yan_donus', { from: 0, to: 8, mirror: dd < 0, autoMirror: false, setView: 1 }));
    q.push(this.S('on_bosta', { loopFor: 1.6, cueStart: 40 }));
    q.push(Object.assign(this.st('bulut_in', 0, -1, false, null), { cueStart: 32, cueEnd: 41 }));
    const lr = 0.75 * pm, xr = Math.min(this.W - lr, x0 + 0.9 * pm), xl = Math.max(lr, xr - 1.6 * pm);
    q.push(this.S('yan_donus', { from: 9, to: 18, mirror: true, autoMirror: false, setDir: 1, setView: -1 }));
    q.push(this.S('yan_kosma', { loopFor: 30, speed: 0.618, targetX: xr }));
    q.push(this.turnStep(1));
    q.push(this.S('yan_kosma', { loopFor: 30, speed: 0.618, targetX: xl }));
    q.push(this.S('yan_donus', { from: 0, to: 8, mirror: true, autoMirror: false, setView: 1, cueStart: 42 }));
    q.push(Object.assign(this.st('bulut_tukur', 0, -1, false, null), { cueStart: 32 }));
    q.push(Object.assign(this.st('bulut_simsek', 0, -1, false, null), { cueEnd: 43 }));
    q.push(this.st('bulut_silkin', 0, -1, false, null));
    q.push(this.S('on_kizgin', { cueEnd: 39 }));
  }
  // Aksiyon 5 (cok mutluyken): disko partisi
  planDisko() {
    for (const c of ['disko_top', 'disko_in', 'disko_dans', 'disko_twerk', 'disko_son']) if (!this.clip(c)) return;
    const q = this.q, lim = 0.9 * this.pxPerMeter();
    if (this.x < lim || this.x > this.W - lim) {
      const x0 = Math.max(lim, Math.min(this.W - lim, this.W / 2)), dw = x0 > this.x ? 1 : -1; this.ensureSide(dw);
      q.push(this.S('yan_yurume', { loopFor: 20, speed: 0.185, targetX: x0 }));
      q.push(this.S('yan_donus', { from: 0, to: 8, mirror: dw < 0, autoMirror: false, setView: 1 }));
    } else this.ensureFront();
    this.scene = 5; this.sceneStage = 0;
    q.push(Object.assign(this.st('disko_in', 0, -1, false, null), { cueStart: 50 }));
    q.push(this.S('disko_dans', { loopFor: this.rr(2.5, 3.5), autoMirror: false, cueStart: 32 }));
    q.push(this.st('disko_twerk', 0, -1, false, null));
    q.push(this.S('disko_dans', { loopFor: this.rr(2.5, 3.5), autoMirror: false }));
    q.push(Object.assign(this.st('disko_son', 0, -1, false, null), { cueEnd: 39 }));
  }
  // Aksiyon 6 v2: kutu, balon sisirme, yukselme, kus, tukurme, patlama, cakilma (Android planBalon ile ayni)
  planBalon() {
    for (const c of ['balon_kutu', 'balon_sisir1', 'balon_sisir5', 'balon_kalk', 'balon_dongu', 'balon_bak', 'balon_tukur', 'balon_pat', 'balon_dus', 'balon_cak', 'balon_sersem', 'kus_uc', 'kus_hover', 'kus_git', 'ufo_yatis', 'ufo_kalk', 'on_kizgin']) if (!this.clip(c)) return;
    const q = this.q, pm = this.pxPerMeter(), lim = 1.0 * pm; let fr = this.front, dd = this.dir;
    if (this.x < lim || this.x > this.W - 1.3 * pm) {
      const x0 = Math.max(lim, Math.min(this.W - 1.3 * pm, this.W / 2)), dw = x0 > this.x ? 1 : -1; this.ensureSide(dw);
      q.push(this.S('yan_yurume', { loopFor: 20, speed: 0.185, targetX: x0 })); fr = false; dd = dw;
    }
    this.scene = 6; this.sceneStage = 0;
    if (!fr) q.push(this.S('yan_donus', { from: 0, to: 8, mirror: dd < 0, autoMirror: false, setView: 1 }));
    q.push(this.st('balon_kutu', 0, -1, false, null));
    for (let i = 1; i <= 5; i++) q.push(this.st('balon_sisir' + i, 0, -1, false, null));
    q.push(this.st('balon_kalk', 0, -1, false, null));
    const top = Math.max(2.9 * pm, this.groundY() - 0.35 * this.H);
    q.push(this.S('balon_dongu', { loopFor: 99, ascend: 0.45, ascendTo: top, air: true, autoMirror: false }));
    q.push(this.S('balon_dongu', { loopFor: 1.8, air: true, autoMirror: false, cueStart: 61 }));
    q.push(Object.assign(this.st('balon_bak', 0, -1, false, null), { air: true, cueStart: 32 }));
    q.push(Object.assign(this.st('balon_tukur', 0, -1, false, null), { air: true }));
    q.push(Object.assign(this.st('balon_pat', 0, -1, false, null), { air: true, cueEnd: 62 }));
    q.push(this.S('balon_dus', { loopFor: 99, descend: 3.4, air: true, autoMirror: false }));
    q.push(this.st('balon_cak', 0, -1, false, null));
    q.push(this.S('ufo_yatis', { loopFor: 1.3 })); q.push(this.S('ufo_yatis', { loopFor: 1.5, cueStart: 63 }));
    q.push(this.st('ufo_kalk', 0, -1, false, null));
    q.push(this.st('balon_sersem', 0, -1, false, null));
    q.push(this.S('on_kizgin', { cueEnd: 39 }));
  }
  // Aksiyon 7 v2: kovboy (Android planKovboy ile ayni)
  planKovboy() {
    const gerek = ['kb_kos_sol', 'kb_kos_sag', 'kb_dur_cevir', 'kb_git', 'kement_gel', 'kement_at', 'kb_bak', 'kb_bak2', 'kb_panik', 'kb_don_sol', 'kb_kac_sol', 'kb_don_on', 'kb_bekle', 'kb_at', 'kb_tukur', 'kb_cikar', 'kb_don_sol2', 'kb_yuru_sol', 'kb_don_on2'];
    for (const c of gerek) if (!this.clip(c)) return;
    const q = this.q, pm = this.pxPerMeter(), lo = 1.6 * pm, hi = Math.max(lo, this.W - 2.7 * pm); let fr = this.front, dd = this.dir;
    const x0 = Math.max(lo, Math.min(hi, this.x));
    if (Math.abs(x0 - this.x) > 2) { const dw = x0 > this.x ? 1 : -1; this.ensureSide(dw); q.push(this.S('yan_yurume', { loopFor: 20, speed: 0.185, targetX: x0 })); fr = false; dd = dw; }
    this.kovX0 = x0; this.scene = 7; this.sceneStage = 0;
    if (!fr) q.push(this.S('yan_donus', { from: 0, to: 8, mirror: dd < 0, autoMirror: false, setView: 1 }));
    q.push(this.S('on_bosta', { loopFor: 0.5, cueStart: 80 }));
    q.push(Object.assign(this.st('kb_bak', 0, -1, false, null), { cueEnd: 81 }));
    q.push(Object.assign(this.st('kb_bak2', 0, -1, false, null), { cueEnd: 82 }));
    q.push(this.st('kb_panik', 0, -1, false, null));
    q.push(this.st('kb_don_sol', 0, -1, false, null));
    q.push(this.S('kb_kac_sol', { loopFor: 90, speed: 2.0, offscreen: true, autoMirror: false, startDir: -1, cueStart: 83 }));
    q.push(this.S('kb_kac_sol', { loopFor: 30, autoMirror: false, waitActor: true }));
    q.push(this.S('kb_kac_sol', { loopFor: 90, speed: 2.0, offscreen: true, autoMirror: false, mirror: true, startX: -1.0 * pm, startDir: 1, cueStart: 84 }));
    q.push(this.S('kb_kac_sol', { loopFor: 30, autoMirror: false, mirror: true, waitActor: true }));
    q.push(this.S('kb_kac_sol', { loopFor: 90, speed: 2.0, autoMirror: false, targetX: x0, startX: this.W + 1.0 * pm, startDir: -1, cueStart: 85 }));
    q.push(this.st('kb_don_on', 0, -1, false, null));
    q.push(Object.assign(this.st('kb_bekle', 0, -1, false, null), { loopFor: 30, waitActor: true }));
    q.push(Object.assign(this.st('kb_at', 0, -1, false, null), { cueStart: 32 }));
    q.push(Object.assign(this.st('kb_tukur', 0, -1, false, null), { cueEnd: 86 }));
    q.push(Object.assign(this.st('kb_cikar', 0, -1, false, null), { cueEnd: 87 }));   // halka boynundan ayaklarinin dibine duser
    q.push(this.st('kb_don_sol2', 0, -1, false, null));   // sola doner (ayni kamera)
    q.push(this.S('kb_yuru_sol', { loopFor: 3.2, speed: 0.34, autoMirror: false, startDir: -1 }));   // yuruyerek halkanin icinden cikar
    q.push(Object.assign(this.st('kb_don_on2', 0, -1, false, null), { cueEnd: 39 }));   // one doner; halka yerde solar
  }
  kosSure(d, pm) { const P = 16 / 24; return Math.max(P, Math.round(d / (1.46 * pm) / P) * P); }   // varista halka/adim fazi 0
  fly(clip, fx, fy, tx, ty, dur, leave, lin) { this.actor = { clip, fx, fy, tx, ty, dur, ft: 0, leave, lin: !!lin, x: fx, y: fy, t: 0, dir: 1 }; }
  sceneCue(cue) {
    const H = this.H;
    if (cue === 21) { this.q = [this.S('on_bosta', { hidden: true, loopFor: 99 })]; this.sceneStage = 3; this.sceneT = 0; }
    else if (cue === 23) { this.actor = { clip: 'yaratik_yuru', dir: -1, speed: 0.20, x: this.W + 0.35 * this.pxPerMeter(), y: this.groundY(), t: 0, dur: -1, stops: 0, lastFi: -1 }; this.monPending = false; }
    else if (cue === 24) { const A = this.actor; if (A) { A.clip = 'yaratik_hizli'; A.t = 0; A.speed = 0.44; A.lastFi = -1; A.mul = Math.max(1, Math.min(1.7, (A.x + 1.6 * this.pxPerMeter()) / (0.44 * this.pxPerMeter() * 7))); } this.sceneStage = 2; }
    else if (cue === 22) {
      this.x = this.W * (0.25 + 0.5 * Math.random()); this.front = true; this.dir = 1; this.footY = -0.25 * H;
      this.q.push(this.S('parasut_dongu', { loopFor: 99, descend: Math.max(0.55, (this.groundY() + 0.25 * H) / (this.pxPerMeter() * 6)), autoMirror: false }));
      this.q.push(this.S('parasut_in', { autoMirror: false, cueEnd: 39 }));
    }
    else if (cue === 31) { const c = this.clip('ufo_in'); if (c && c.ufo0) { const tx = this.clipX(c, c.ufo0[0]), ty = this.clipY(c, c.ufo0[1]); this.fly('ufo_uc', tx, -0.25 * H, tx, ty, 1.5, false); } }
    else if (cue === 32) this.actor = null;
    else if (cue === 33) { const c = this.clip('ufo_kacir'); if (c && c.ufo1) { const fx = this.clipX(c, c.ufo1[0]), fy = this.clipY(c, c.ufo1[1]); this.fly('ufo_uc', fx, fy, fx, -0.3 * H, 1.0, true); } }
    else if (cue === 34) { const c = this.clip('ufo_birak'); if (c && c.ufo0) { const tx = this.clipX(c, c.ufo0[0]), ty = this.clipY(c, c.ufo0[1]); this.fly(this.clip('ufo_uc2') ? 'ufo_uc2' : 'ufo_uc', tx + 0.6 * this.W, -0.3 * H, tx, ty, 1.1, false); } }
    else if (cue === 35) { const c = this.clip('ufo_birak'); if (c && c.ufo1) { const fx = this.clipX(c, c.ufo1[0]), fy = this.clipY(c, c.ufo1[1]); this.fly('ufo_uc', fx, fy, fx, -0.3 * H, 1.0, true); } }
    else if (cue === 40) { const c = this.clip('bulut_in'); if (c && c.ufo0) { const tx = this.clipX(c, c.ufo0[0]), ty = this.clipY(c, c.ufo0[1]); this.fly('bulut_uc', tx - 0.4 * this.W, -0.25 * H, tx, ty, 1.4, false); } }
    else if (cue === 41) { const c = this.clip('bulut_in'); if (c && c.ufo1) { const ax = this.clipX(c, c.ufo1[0]); this.actor = { clip: 'bulut_uc', x: ax, y: this.clipY(c, c.ufo1[1]), t: 0, dur: -1, dir: 1, follow: true, fox: ax - this.x }; } }
    else if (cue === 42) { const c = this.clip('bulut_tukur'), A = this.actor; if (c && c.ufo0 && A) this.fly('bulut_uc', A.x, A.y, this.clipX(c, c.ufo0[0]), this.clipY(c, c.ufo0[1]), 0.65, false); }
    else if (cue === 43) { const c = this.clip('bulut_simsek'); if (c && c.ufo1) { const fx = this.clipX(c, c.ufo1[0]), fy = this.clipY(c, c.ufo1[1]); this.fly('bulut_uc', fx, fy, fx + 0.3 * this.W, -0.3 * H, 1.1, true); } }
    else if (cue === 50) { const c = this.clip('disko_dans'); if (c && c.ufo0) { const tx = this.clipX(c, c.ufo0[0]); this.fly('disko_top', tx, -0.2 * H, tx, this.clipY(c, c.ufo0[1]), 1.4, false); } }
    else if (cue === 51) { const c = this.clip('disko_son'); if (c && c.ufo0) { const fx = this.clipX(c, c.ufo0[0]), fy = this.clipY(c, c.ufo0[1]); this.fly('disko_top', fx, fy, fx, -0.25 * H, 1.1, true); } }
    else if (cue === 61) { const c = this.clip('balon_bak'); if (c && c.ufo0) { const tx = this.clipX(c, c.ufo0[0]), ty = this.clipY(c, c.ufo0[1]), pm = this.pxPerMeter(); this.fly('kus_uc', this.W + 0.7 * pm, ty + 0.2 * pm, tx, ty, 1.6, false); } }
    else if (cue === 62) { const c = this.clip('balon_pat'); if (c && c.ufo1) { const fx = this.clipX(c, c.ufo1[0]), fy = this.clipY(c, c.ufo1[1]); this.fly('kus_hover', fx, fy, fx, fy - 0.05 * this.pxPerMeter(), 0.3, false); } }
    else if (cue === 63) { const A = this.actor, pm = this.pxPerMeter(); if (A) this.fly('kus_git', A.x, A.y, this.W + 0.9 * pm, A.y - 0.8 * pm, 1.6, true); }
    else if (cue === 80) { const pm = this.pxPerMeter(), ty = this.groundY(), tx = this.x + 0.62 * pm; this.fly('kement_at', tx, ty, tx, ty, 99, false); }
    else if (cue === 81) { const A = this.actor; if (A) this.fly('kement_gel', A.x, A.y, this.W + 0.9 * this.pxPerMeter(), A.y, 0.7, true, true); }
    else if (cue === 82) { const c = this.clip('kb_at'), pm = this.pxPerMeter(); if (c && c.ufo0) { const ty = this.clipY(c, c.ufo0[1]), fx = this.W + 0.8 * pm, tx = Math.min(this.x + 2.2 * pm, this.W - 0.75 * pm); this.fly('kb_kos_sol', fx, ty, tx, ty, this.kosSure(fx - tx, pm), false, true); this.actor.arrive = 'kb_dur_cevir'; } }
    else if (cue === 83) { if (this.actor) { this.actor.kosBekle = true; this.actor.kosTx = -1.6 * this.pxPerMeter(); } }   // kovboy faz denk gelince kosar
    else if (cue === 84) { const c = this.clip('kb_at'), pm = this.pxPerMeter(); if (c && c.ufo0) { const ty = this.clipY(c, c.ufo0[1]), fx = -2.6 * pm, tx = this.W + 1.6 * pm; this.fly('kb_kos_sag', fx, ty, tx, ty, (tx - fx) / (1.46 * pm), true, true); } }
    else if (cue === 85) { const c = this.clip('kb_at'), pm = this.pxPerMeter(); if (c && c.ufo0) { const tx = this.kovX0 + (c.ufo0[0] - c.ax) * this.scale(), ty = this.clipY(c, c.ufo0[1]), dn = this.clip('kb_don_on'), P = 16 / 24;   // Dunnga one donmeden varmasin (yerinde kosmasin)
      const T = (this.W + 1.0 * pm - this.kovX0) / (2.0 * pm) + (dn ? dn.n / dn.fps : 0.7) + 0.1, dur = Math.ceil(Math.max(T, (this.W + 2.4 * pm - tx) / (1.46 * pm)) / P) * P, fx = tx + dur * 1.46 * pm; this.fly('kb_kos_sol', fx, ty, tx, ty, dur, false, true); } }
    else if (cue === 86) { const c = this.clip('kb_tukur'), pm = this.pxPerMeter(); if (c && c.ufo1) { const fx = this.clipX(c, c.ufo1[0]), fy = this.clipY(c, c.ufo1[1]), tx = this.W + 1.0 * pm; this.fly('kb_git', fx, fy, tx, fy, Math.max(0.5, (tx - fx) / (0.634 * pm)), true, true); } }
    else if (cue === 87) { const c = this.clip('kb_cikar'); if (c && c.halka) { const k = this.scale(), h = c.halka; this.yerH = [this.clipX(c, h[0]), this.clipY(c, h[1]), h[2] * k, h[3] * k, this.clipX(c, h[4]), this.clipY(c, h[5]), h[6] * k]; this.yerHT = 0; } }
    else if (cue === 39) { this.endScene(); }
  }
  updateScene(dt) {
    const pm = this.pxPerMeter();
    { const A0 = this.actor; if (A0 && A0.kosBekle) {   // kb_dur_cevir 16./24. kare: halka ve adim fazi kosu klibinin 0/8. karesine denk
      const ac = this.clip(A0.clip), k_ = ac ? Math.floor((A0.t + dt * (A0.mul || 1)) * ac.fps) : 16;
      const fi = !ac ? 16 : (ac.loop_from > 0 && k_ >= ac.loop_from) ? ac.loop_from + (k_ - ac.loop_from) % (ac.n - ac.loop_from) : k_ % ac.n;
      if (fi === 16 || fi === 24 || !ac) { const sx = A0.x + ((ac && ac.kayma) || 0) * this.scale(), tx = A0.kosTx; this.fly('kb_kos_sol', sx, A0.y, tx, A0.y, (sx - tx) / (1.46 * pm), true, true); this.actor.t = (fi % 16) / 24 - dt; } } }
    if (this.yerHT >= 0) { this.yerHT += dt; if (this.yerHT > 4.6) this.yerHT = -1; }
    let A = this.actor;
    if (A) {
      A.t += dt * (A.mul || 1);
      if (A.follow) { A.x += (this.x + A.fox - A.x) * Math.min(1, dt * 2.4); }
      else if (A.dur > 0) { A.ft += dt; const u = Math.min(1, A.ft / A.dur), e = A.lin ? u : A.leave ? u * u : 1 - (1 - u) * (1 - u); A.x = A.fx + (A.tx - A.fx) * e; A.y = A.fy + (A.ty - A.fy) * e; if (u >= 1 && A.leave) this.actor = null; else if (u >= 1 && A.arrive) { A.clip = A.arrive; A.arrive = null; A.t = 0; } }
      else {
        let c = this.clip(A.clip), f = 1;
        if (c) {
          let abs = Math.floor(A.t * c.fps);
          if (!c.loop && abs >= c.n) { A.clip = 'yaratik_yuru'; A.t = 0; abs = 0; A.lastFi = -1; c = this.clip(A.clip); }
          let fi = c.loop ? abs % c.n : Math.min(abs, c.n - 1);
          if (c.spd && fi < c.spd.length) f = c.spd[fi];
          if (this.scene === 2 && this.sceneStage === 0 && A.clip === 'yaratik_yuru') {
            const wrap = A.lastFi >= 0 && fi < A.lastFi;   // tek sefer: ekran ortasi ya da Dunnga'ya ~2.2 m
            if (wrap && A.stops < 1 && A.x < this.x + 0.72 * this.monSpan && this.clip('yaratik_dur')) { A.clip = 'yaratik_dur'; A.t = 0; A.stops++; fi = 0; f = 0; }
          }
          A.lastFi = fi;
        }
        const ek = (A.dir < 0 && A.x > this.W + 0.3 * pm) || (A.dir > 0 && A.x < -0.3 * pm) ? 4 : 1;
        A.x += A.dir * A.speed * f * (A.mul || 1) * ek * pm * dt;
      }
    }
    if (this.scene !== 2) return;
    if (this.sceneStage === 0 && this.monPending && !this.actor && this.cur && !this.front && this.dir < 0
        && (this.x <= this.W - 0.55 * this.monSpan || this.cur.clip === 'yan_gevis')) this.sceneCue(23);   // sola donuk ve sag kenardan yeterince uzakta
    A = this.actor;
    if (this.sceneStage === 0) {
      const cur = this.cur;
      if (this.q.length === 0 && cur && cur.clip === 'yan_gevis') this.q.push(this.S('yan_gevis', {}));
      if (A) {
        const d = Math.abs(A.x - this.x), gn = this.clip('yan_gevis').n;
        const calm = cur && cur.clip === 'yan_gevis' && (this.frameIdx <= 2 || this.frameIdx >= gn - 3);
        const durdu = A.clip === 'yaratik_dur';
        if ((d < 0.45 * this.monSpan && calm && !durdu) || d < Math.max(0.9 * pm, 0.3 * this.monSpan)) {
          this.sceneStage = 1; this.cur = null; this.q = [];
          if (this.front || this.dir > 0) this.ensureSide(-1);
          this.q.push(this.S('yan_sok', {}));
          this.q.push(this.S('yan_kosma', { loopFor: 90, speed: 2.0, offscreen: true, cueStart: 24, cueEnd: 21 }));
          this.sonraki();
        }
      }
    }
    if (this.actor && this.sceneStage >= 2 && (this.actor.x < -1.6 * pm || this.actor.x > this.W + 1.6 * pm)) this.actor = null;
    if (this.sceneStage === 3 && !this.actor) {
      this.sceneT += dt;
      if (this.sceneT > 1.2) { this.sceneStage = 4; this.q = []; this.cur = null; this.sceneCue(22); }
    }
  }
  endScene() { this.yerHT = -1; this.actor = null; this.scene = 0; this.sceneStage = 0; this.monPending = false; this.x = Math.max(this.margin(), Math.min(this.W - this.margin(), this.x)); this.footY = this.groundY(); }
  planSleep() {
    const q = this.q;
    if (this.pose === 4) { q.push(this.st('dinlen_yat', 0, 0, true, null)); return; }
    if (this.pose === 0) {
      const need = 1.6 * this.pxPerMeter();
      if (this.x + need > this.W) { this.ensureSide(-1); q.push(this.S('yan_yurume', { loopFor: 20, speed: 0.185, targetX: Math.max(this.margin(), this.W - need) })); }
      this.ensureFront();
      if (!this.sleeping) q.push(this.S('on_esneme'));
      q.push(this.st('yatak_gel', 0, -1, false, null));
      q.push(this.st('uyku_yat', 0, 1, false, null)); q.push(this.st('uyku_cok', this.rr(25, 50), -1, false, 'zzz'));
      this.sleeping = true; return;
    }
    this.sleeping = true; const r = Math.random();
    if (this.pose === 1) {
      if (r < 0.45) { q.push(this.st('uyku_yan_gec', 0, 2, false, null)); q.push(this.st('uyku_yan', this.rr(30, 60), -1, false, 'zzz')); }
      else q.push(this.st('uyku_cok', this.rr(25, 50), -1, false, 'zzz'));
    } else if (this.pose === 2) {
      if (r < 0.40) { q.push(this.st('uyku_sirt_gec', 0, 3, false, null)); q.push(this.st('uyku_sirt', this.rr(30, 60), -1, false, 'zzz')); }
      else if (r < 0.65) { q.push(this.st('uyku_yan_gec', 0, 1, true, null)); q.push(this.st('uyku_cok', this.rr(20, 40), -1, false, 'zzz')); }
      else q.push(this.st('uyku_yan', this.rr(30, 60), -1, false, 'zzz'));
    } else {
      if (r < 0.45) { q.push(this.st('uyku_sirt_gec', 0, 2, true, null)); q.push(this.st('uyku_yan', this.rr(25, 50), -1, false, 'zzz')); }
      else q.push(this.st('uyku_sirt', this.rr(30, 60), -1, false, 'zzz'));
    }
  }
  wakeUp(grumpy) {
    const q = this.q;
    if (this.pose === 3) q.push(this.st('uyku_sirt_gec', 0, 2, true, null));
    if (this.pose === 2 || this.pose === 3) q.push(this.st('uyku_yan_gec', 0, 1, true, null));
    if (this.pose === 4) q.push(this.st('dinlen_yat', 0, 0, true, null));
    else if (this.pose >= 1) { q.push(this.st('uyku_yat', 0, 0, true, null)); q.push(this.st('yatak_gel', 0, 0, true, null)); }
    this.front = true; q.push(this.S('on_esneme'));
    if (grumpy) q.push(this.S('on_kizgin'));
    this.sleeping = false;
  }

  update(dt) {
    this.ezilT += dt;
    if (!this.W) return;
    this.tickNeeds(dt);
    this.stepFx(dt);
    if (this.scene) { this.sceneAge += dt; if (this.sceneAge > 150) { this.cur = null; this.q = []; this.endScene(); } } else this.sceneAge = 0;   // hicbir sahne bu kadar surmez
    this.updateScene(dt);
    if (this.dragging) {
      this.dragT += dt;
      const k = Math.min(1, dt * 12);   // tutulan yer yavasca ensesine kayar
      this.grabDx += (this.tgtDx - this.grabDx) * k; this.grabDy += (this.tgtDy - this.grabDy) * k;
      this.x = this.fingerX + this.grabDx; this.footY = this.lastFingerY + this.grabDy;
      this.swingStep(dt); this.animDrag(); return;
    }
    if (this.falling) {
      const y0 = this.footY, ppm = this.pxPerMeter(), m = this.margin();
      this.vy += 9.8 * 1.6 * ppm * dt; this.footY += this.vy * dt; this.dragT += dt;
      if (this.vx) {   // yatay ucus: hava surtunmesi, ekran kenarlarindan seker
        this.x += this.vx * dt; this.vx *= Math.exp(-0.35 * dt);
        if (this.x < m) { this.x = m; this.vx = Math.abs(this.vx) * 0.55; this.swingV += 1.6; this.cizgi(); }
        else if (this.x > this.W - m) { this.x = this.W - m; this.vx = -Math.abs(this.vx) * 0.55; this.swingV -= 1.6; this.cizgi(); }
        if (Math.abs(this.vx) < 0.15 * ppm) this.vx = 0;
      }
      const tavan = 1.3 * ppm;   // basi ekranin ustune carpar
      if (this.footY < tavan && this.vy < 0) { this.footY = tavan; this.vy = -this.vy * 0.4; this.cizgi(); }
      this.swingStep(dt); this.animDrag();
      if (this.vy > 0) {
        const p = this.landPlat(y0, this.footY), zem = p ? p.y : (this.footY >= this.zemin ? this.zemin : null);
        if (zem != null) {
          if (!this.sekme) this.carpmaHizi = this.vy;
          const g0 = 9.8 * 1.6 * ppm, sert = this.carpmaHizi > Math.sqrt(2 * g0 * 0.5 * this.H);
          const sekmeHizi = this.vy * 0.34;
          this.ezilT = 0; this.ezilG = Math.min(1, this.vy / (4 * ppm));
          if (!sert && sekmeHizi > 0.9 * ppm && this.sekme < 2) {   // ayaklarinin ustune konar, kucukce zipiar
            this.footY = zem; this.vy = -sekmeHizi; this.vx *= this.sekme ? 0 : 0.2; this.sekme++; this.swing = 0; this.swingV = 0; this.front = true; this.cizgi();
          } else {
            if (p) this.on = { id: p.id, wl: p.wl, y: p.y, l: p.l, r: p.r }; else this.on = null;
            this.land();
          }
        }
      }
      return;
    }
    this.trackPlat(); if (this.falling) return;
    if (!this.cur && !this.sonraki()) return;
    const cur = this.cur, c = this.clip(cur.clip);
    if (!c) { this.cur = null; return; }
    if (this.t === 0 && cur.autoMirror) cur.mirror = c.side && this.dir < 0;
    const to = cur.to < 0 ? c.n - 1 : Math.min(cur.to, c.n - 1), frames = to - cur.from + 1;
    if (cur.prop && cur.propPhase !== 1) {
      cur.propT += dt;
      if (cur.propPhase === 0) { this.frameIdx = cur.from; if (cur.propT >= 2.0) { cur.propPhase = 1; cur.propT = 0; } return; }
      this.frameIdx = to; if (cur.propT >= 0.7) { this.bitir(cur); this.sonraki(); } return;
    }
    this.t += dt;
    let idx, done;
    if (cur.loopFor > 0) {
      const abs = Math.floor(this.t * c.fps); idx = abs % frames; done = false;
      if (this.t >= cur.loopFor) {   // dongu cikis karesinde biter
        const ex = c.exit || 0;
        if (cur.exitAt == null) cur.exitAt = abs + (((ex - idx) % frames) + frames) % frames;
        if (abs >= cur.exitAt) { idx = ex % frames; done = true; }
      }
    }
    else { idx = Math.min(Math.floor(this.t * c.fps), frames - 1); done = this.t >= frames / c.fps + cur.hold; }
    if (cur.waitActor) { const A = this.actor; done = !A || !(A.dur > 0) || A.ft >= A.dur; }
    this.frameIdx = cur.reverse ? to - idx : cur.from + idx;
    if (cur.ascend > 0) { this.footY -= cur.ascend * this.pxPerMeter() * dt; if (this.footY <= cur.ascendTo) { this.footY = cur.ascendTo; done = true; } }
    if (cur.descend > 0) { this.footY += cur.descend * this.pxPerMeter() * dt; if (this.footY >= this.groundY()) { this.footY = this.groundY(); done = true; } }
    if (cur.speed > 0) {
      const before = this.x; this.x += this.dir * cur.speed * this.pxPerMeter() * dt;
      if (cur.targetX != null && ((this.dir > 0 && this.x >= cur.targetX) || (this.dir < 0 && this.x <= cur.targetX))) { cur.targetX = null; cur.loopFor = Math.min(cur.loopFor, this.t); }
      const m = this.margin(), pm = this.pxPerMeter();
      if (cur.offscreen) { if (this.x < -1.2 * pm || this.x > this.W + 1.2 * pm) done = true; }
      else if ((this.dir > 0 && this.x > this.W - m) || (this.dir < 0 && this.x < m)) { this.x = before; done = true; if (!this.scene) this.q = [this.turnStep(this.dir)]; }
      else if (this.on && !cur.dusmeli && ((this.dir > 0 && this.x > this.on.r - 0.28 * pm) || (this.dir < 0 && this.x < this.on.l + 0.28 * pm))) {
        this.x = before; done = true; const d = this.dir; this.q = [];
        if (Math.random() < 0.55) this.q.push(this.turnStep(d));
        else {   // kenarda durur, asagi bakar, sonra atlar
          this.ensureFront(); this.q.push(this.S('on_bosta', { loopFor: this.rr(0.8, 1.6) }));
          this.q.push(this.S('yan_donus', { from: 9, to: 18, mirror: d > 0, autoMirror: false, setDir: d, setView: -1 }));
          this.q.push(this.S('yan_zipla', { speed: 0.3, dusmeli: true })); this.q.push(this.S('yan_yurume', { loopFor: 4, speed: 0.185, dusmeli: true }));
        }
      }
    }
    if (cur.fx === 'spit' && !this.spitDone && this.frameIdx >= 12 && c.mouth) { this.spitDone = true; this.spawnSpit(c); }
    if (cur.fx === 'zzz') { this.zzzClock += dt; if (this.zzzClock > 1.6) { this.zzzClock = 0; this.spawnZ(c); } }
    if (cur.fx === 'zzz' && c.dream) { if (this.dreamT < 0) { this.dreamT = 0; this.dreamIcon = Math.floor(Math.random() * 5); this.dreamSwap = 0; } } else this.dreamT = -1;
    if (done) { if (cur.prop) { cur.propPhase = 2; cur.propT = 0; return; } this.bitir(cur); if (!this.falling) this.sonraki(); }
  }
  // siradaki adimi hemen baslat (arada bos/eski kare cizilmesin)
  sonraki() {
    if (!this.q.length && this.scene === 7) this.endScene();   // kovboy adimlari bitti: kapanis sinyali kacsa da sahne kapanir
    if (!this.q.length) this.plan();
    this.cur = this.q.shift() || null; this.t = 0; this.spitDone = false;
    if (!this.cur) return false;
    const c = this.clip(this.cur.clip); if (!c) { this.cur = null; return false; }
    if (this.cur.startX != null) this.x = this.cur.startX;
    if (this.cur.startDir) this.dir = this.cur.startDir;
    if (this.cur.autoMirror) this.cur.mirror = c.side && this.dir < 0;
    const to = this.cur.to < 0 ? c.n - 1 : Math.min(this.cur.to, c.n - 1);
    this.frameIdx = this.cur.reverse ? to : this.cur.from;
    if (this.cur.loopFor > 0 && c.exit && !this.cur.reverse) { this.t = c.exit / c.fps; this.frameIdx = c.exit; this.cur.loopFor += this.t; }
    if (this.cur.cueStart) this.sceneCue(this.cur.cueStart);
    if (this.cur.want) { this.wantIcon = this.cur.want; this.wantT = 0; }
    return true;
  }
  bitir(cur) {
    if (cur.gokten) { this.cur = null; this.gokten(); return; }
    if (cur.setDir) this.dir = cur.setDir;
    if (cur.setView === 1) this.front = true; else if (cur.setView === -1) this.front = false;
    if (cur.setPose >= 0) this.pose = cur.setPose;
    if (cur.fill >= 0) this.need[cur.fill] = Math.min(1, this.need[cur.fill] + cur.fillAmt);
    if (cur.unlock) this.careLock = false;
    const cue = cur.cueEnd;
    this.cur = null;
    if (cue) this.sceneCue(cue);
    if (cur.careAfter != null) this.care(cur.careAfter);   // pencereden inip bakima gecer
  }
  cizgi() { if (this.onCarpma) try { this.onCarpma(); } catch (e) { } }
  airClip() { const n = this.dragging ? 'kb_panik' : (this.sekme > 0 ? 'on_bosta' : 'balon_dus'); return this.clip(n) ? n : 'on_kizgin'; }
  animDrag() { const c = this.clip(this.airClip()); if (!c) return; if (this.sekme > 0) { this.frameIdx = 0; return; } const n = c.n, a = this.dragging ? Math.min(n - 1, Math.floor(n / 3)) : 0; this.frameIdx = a + Math.floor(this.dragT * c.fps) % Math.max(1, n - a); }
  // ensesinden tutulmus sarkac: farenin yatay ivmesi govdeyi ters yone savurur, sonra sonumlenir
  swingStep(dt) {
    const L = Math.max(20, this.pivotH), gr = 9.8 * this.pxPerMeter();
    if (this.dragging) {
      const vx = (this.fingerX - this.prevFingerX) / Math.max(1e-3, dt); this.prevFingerX = this.fingerX;
      const vy = (this.lastFingerY - this.prevFingerY) / Math.max(1e-3, dt); this.prevFingerY = this.lastFingerY; this.fingerVy += (vy - this.fingerVy) * Math.min(1, dt * 18);
      const ax = (vx - this.fingerVx) / Math.max(1e-3, dt); this.fingerVx += (vx - this.fingerVx) * Math.min(1, dt * 18);
      this.fingerAx += (ax - this.fingerAx) * Math.min(1, dt * 10);
      let acc = -(gr / L) * Math.sin(this.swing) - 4.5 * this.swingV - 0.55 * (this.fingerAx / L) * Math.cos(this.swing);
      acc += Math.sin(this.dragT * 5.3) * 0.9;
      this.swingV += acc * dt; this.swing += this.swingV * dt;
      if (Math.abs(this.swing) > 0.7) { this.swing = Math.sign(this.swing) * 0.7; this.swingV *= -0.3; }
    } else { this.swingV *= Math.exp(-5 * dt); this.swing += this.swingV * dt; this.swing *= Math.exp(-4 * dt); }
  }
  toSX(c, px, mir) { const s = this.scale(); return mir ? this.x + (c.ax - px) * s : this.x + (px - c.ax) * s; }
  toSY(c, py) { return this.footY + (py - c.ay) * this.scale(); }
  spawnSpit(c) {
    const m = c.mouth[String(Math.min(12, c.n - 1))]; if (!m) return;
    if (this.splats.length >= 3) this.splats.shift();
    const s = { sx: this.toSX(c, m[0], this.cur.mirror), sy: this.toSY(c, m[1]), t: 0, flying: true };
    const fwd = this.cur.mirror ? -1 : 1;
    s.tx = Math.max(this.W * 0.06, Math.min(this.W * 0.94, s.sx + fwd * this.rr(0.06, 0.16) * this.W));
    s.ty = Math.max(this.H * 0.08, s.sy - this.rr(0.12, 0.30) * this.H);
    s.r = Math.min(this.W, this.H) * 0.03;
    const n = 9, ang = Math.atan2(s.ty - s.sy, s.tx - s.sx); s.bx = [0]; s.by = [0]; s.br = [1];
    for (let i = 1; i < n; i++) { const a = ang + (Math.random() + Math.random() - 1) * 1.0, d = this.rr(0.8, 2.2); s.bx.push(Math.cos(a) * d); s.by.push(Math.sin(a) * d); s.br.push(this.rr(0.15, 0.4) * (1.3 - d / 2.6)); }
    this.splats.push(s);
  }
  spawnZ(c) {
    const s = this.scale(), z = { age: 0 };
    if (c.head) { z.x = this.x + (c.head[0] - c.ax) * s - 14 * s; z.y = this.footY + (c.head[1] - c.ay) * s; }
    else { z.x = this.x + (c.w * 0.62 - c.ax) * s; z.y = this.footY + (c.h * 0.10 - c.ay) * s; }
    this.zeds.push(z);
  }
  stepFx(dt) {
    for (const s of this.splats) { s.t += dt; if (s.flying && s.t > 0.14) { s.flying = false; s.t = 0; } }
    this.splats = this.splats.filter(s => s.flying || s.t <= 9);
    for (const z of this.zeds) z.age += dt;
    if (this.dreamT >= 0) { this.dreamT += dt; this.dreamSwap += dt; if (this.dreamSwap > 3.4) { this.dreamSwap = 0; this.dreamIcon = (this.dreamIcon + 1 + Math.floor(Math.random() * 4)) % 5; } }
    this.zeds = this.zeds.filter(z => z.age <= 2.6);
  }
  havada() { return this.dragging || this.falling; }
  yerdeZipliyor() { return this.falling && this.sekme > 0; }
  curClip() { return this.clip(this.havada() ? this.airClip() : (this.cur ? this.cur.clip : (this.front ? 'on_bosta' : 'yan_yurume'))); }
  curMirror() { return !this.havada() && (this.cur ? this.cur.mirror : (!this.front && this.dir < 0)); }
  curFrame() { return (this.cur || this.havada()) ? this.frameIdx : 0; }
  kutu() {
    const c = this.curClip(); if (!c || !this.W) return null;
    const s = this.scale(), mir = this.curMirror();
    const l = mir ? this.x - (c.w - c.ax) * s : this.x - c.ax * s, t = this.footY - c.ay * s;
    const k = { l, t, r: l + c.w * s, b: t + c.h * s };
    if (this.cur && this.cur.prop && !this.propFalling()) {
      const p = this.props[this.cur.prop];
      if (p) { const pl = mir ? this.x - (p.dx + p.w) * s : this.x + p.dx * s; k.l = Math.min(k.l, pl); k.r = Math.max(k.r, pl + p.w * s); k.t = Math.min(k.t, this.footY + p.dy * s); }
    }
    return k;
  }
  propFalling() { const c = this.cur; return !!(c && c.prop === 'saman' && c.propPhase === 0 && c.propT < 1.1); }
  golge(g, cx, gy, w, a) {
    if (w <= 2 || a <= 0.01) return;
    const r = w / 2; g.save(); g.translate(cx, gy); g.scale(1, 0.17);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, `rgba(60,40,40,${0.36 * a})`); gr.addColorStop(0.55, `rgba(60,40,40,${0.22 * a})`); gr.addColorStop(1, 'rgba(60,40,40,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore();
  }
  objeCiz(g, c, mir) {
    const cur = this.cur, p = this.props[cur.prop]; if (!p) return;
    let img = 0;
    if (cur.propPhase >= 1 && c.propK) { const f = cur.propPhase === 2 ? c.n - 1 : this.frameIdx; for (const k of c.propK) if (k[0] <= f) img = k[1]; }
    const im = this.fx(cur.prop + '_' + img); if (!im || !im.complete || !im.naturalWidth) return;
    const s = this.scale(), w = p.w * s, h = p.h * s, l = mir ? this.x - (p.dx + p.w) * s : this.x + p.dx * s, top = this.footY + p.dy * s, bottom = top + h, cx = l + w / 2;
    let alpha = 1, sy = 1, dy = 0, clip = false; const u = cur.propT;
    if (cur.prop === 'saman') {
      if (cur.propPhase === 0) { const k = Math.min(1, u / 1.1); dy = -(bottom + 0.1 * this.H) * (1 - k * k); if (u > 1.1) { const tb = u - 1.1; sy = 1 - 0.16 * Math.exp(-tb * 6) * Math.cos(tb * 22); } this.golge(g, cx, this.footY, w * (0.4 + 0.6 * k), 0.3 + 0.7 * k); }
      else if (cur.propPhase === 2) { const k = Math.min(1, u / 0.7); alpha = 1 - k; sy = 1 - 0.4 * k; this.golge(g, cx, this.footY, w * (1 - 0.4 * k), 1 - k); }
      else this.golge(g, cx, this.footY, w, 1);
    } else {
      clip = true;
      const k = cur.propPhase === 0 ? Math.min(1, u / 1.6) : (cur.propPhase === 2 ? 1 - Math.min(1, u / 0.7) : 1), e = 1 - Math.pow(1 - k, 3);
      dy = (1 - e) * h; if (cur.propPhase === 0 && u > 1.6) dy = -0.03 * h * Math.sin((u - 1.6) * 18) * Math.exp(-(u - 1.6) * 6);
      this.golge(g, cx, this.footY, w * 0.75, e);
    }
    g.save();
    if (clip) { g.beginPath(); g.rect(l - w, -this.H, 3 * w, this.footY + 0.012 * this.pxPerMeter() + this.H); g.clip(); }
    g.translate(0, dy); g.translate(cx, bottom); g.scale(mir ? -1 : 1, sy); g.translate(-cx, -bottom);
    g.globalAlpha = Math.max(0, Math.min(1, alpha)); g.drawImage(im, l, top, w, h); g.restore();
  }
  ciz(g) {
    let c = this.curClip(); if (!c) return;
    if (this.cur && this.cur.hidden) return;
    let im = this.kare(c.name, this.curFrame()); const s = this.scale(), pm = this.pxPerMeter();
    if (!im || !im.complete || !im.naturalWidth) {   // kare henuz yuklenmedi: son hazir kareyi Dunnga'nin bugunku yerinde goster
      if (!this.son) return; ({ im, c } = this.son);
    }
    const fi = this.curFrame(), mir0 = this.curMirror();
    if (this.cur && (this.cur.descend > 0 || this.cur.air)) this.golge(g, this.x, this.groundY(), 0.5 * pm, Math.max(0.12, 1 - (this.groundY() - this.footY) / (0.8 * this.H)));
    else if (!this.havada()) {
      if (this.cur && this.cur.prop && !this.propFalling()) this.objeCiz(g, c, mir0);
      let scx = this.x, sw = 0.52 * pm, sa = 1;
      if (c.sh && c.sh[fi]) { const h = c.sh[fi]; scx = mir0 ? this.x + (c.ax - h[0]) * s : this.x + (h[0] - c.ax) * s; sw = h[1] * s; sa = h[2]; }
      this.golge(g, scx, this.footY, sw, sa);
    } else this.golge(g, this.x, this.groundY(), 0.36 * pm, Math.max(0.15, 1 - (this.groundY() - this.footY) / (0.9 * this.H)));
    g.save();
    if (this.havada()) { const py = this.footY - (this.dragging ? this.pivotH : c.ay * s * 0.5); g.translate(this.x, py); g.rotate(this.swing); g.translate(-this.x, -py); }
    if (this.ezilT < 0.32) {   // yere carpma: ayaklarin uzerinde kisa ezilme-esneme
      const k = Math.exp(-this.ezilT * 14) * Math.cos(this.ezilT * 26) * this.ezilG;
      g.translate(this.x, this.footY); g.scale(1 + 0.16 * k, 1 - 0.2 * k); g.translate(-this.x, -this.footY);
    }
    if (this.curMirror()) { g.translate(this.x, 0); g.scale(-1, 1); g.translate(-this.x, 0); }
    const dk = this.dirtLevel(c), dx = this.x - c.ax * s, dy = this.footY - c.ay * s;
    if (dk <= 0.01) g.drawImage(im, dx, dy, c.w * s, c.h * s);
    else {   // kir: postun genel koyulasmasi/grilesmesi (benek yok)
      const f = `saturate(${(1 - 0.45 * dk).toFixed(2)}) brightness(${(1 - 0.34 * dk).toFixed(2)})`;
      if (c.name.startsWith('banyo_')) {   // kuvet ayni karede: yalnizca Dunnga'nin gorunen pikselleri (render maskesi)
        g.drawImage(im, dx, dy, c.w * s, c.h * s);
        const mc = this.clip(c.name + '_m'), mi = mc ? this.kare(mc.name, Math.min(fi, mc.n - 1)) : null;
        if (mi && mi.complete && mi.naturalWidth) {
          const w = Math.ceil(c.w * s), h = Math.ceil(c.h * s);
          if (!this.kirC) this.kirC = document.createElement('canvas');
          const kc = this.kirC; if (kc.width < w) kc.width = w; if (kc.height < h) kc.height = h;
          const k = kc.getContext('2d'); k.globalCompositeOperation = 'source-over'; k.filter = 'none'; k.clearRect(0, 0, kc.width, kc.height);
          k.drawImage(mi, 0, 0, w, h); k.globalCompositeOperation = 'source-in'; k.filter = f; k.drawImage(im, 0, 0, w, h);
          k.filter = 'none'; k.globalCompositeOperation = 'source-over';
          g.drawImage(kc, 0, 0, w, h, dx, dy, w, h);
        }
      } else { g.filter = f; g.drawImage(im, dx, dy, c.w * s, c.h * s); g.filter = 'none'; }
    }
    g.restore();
    this.cizSinek(g, c, mir0);
    this.son = { im, c };
  }
  cizYerHalka(g) {   // yerde kalan kement (kovboy sahnesi sonu): Dunnga'nin arkasinda, sonra solar
    if (!(this.yerHT >= 0) || !this.yerH) return;
    const a = this.yerHT < 3.6 ? 1 : Math.max(0, 1 - (this.yerHT - 3.6) / 1.0), [cx, cy, rx, ry, ix, iy, w] = this.yerH;
    const kx = cx + rx * 0.95, ky = cy, mx = (kx + ix) / 2, my = Math.max(ky, iy) + 0.01 * this.pxPerMeter();
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [r, kal] of [['92,52,22', w * 1.75], ['176,122,62', w]]) {
      g.strokeStyle = `rgba(${r},${a.toFixed(3)})`; g.lineWidth = kal;
      g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI); g.stroke();
      g.beginPath(); g.moveTo(kx, ky); g.quadraticCurveTo(mx, my, ix, iy); g.stroke();
    }
    g.restore();
  }
  cizFx(g) {
    this.cizYerHalka(g);
    const a2 = (v) => Math.max(0, Math.min(1, v)).toFixed(3);
    const ok = (im) => im && im.complete && im.naturalWidth;
    if (this.actor) {
      const A = this.actor, c = this.clip(A.clip);
      if (c) {
        const k_ = Math.floor(A.t * c.fps), im = this.kare(c.name, c.loop === false ? Math.min(c.n - 1, k_) : (c.loop_from > 0 && k_ >= c.loop_from) ? c.loop_from + (k_ - c.loop_from) % (c.n - c.loop_from) : k_ % c.n), s = this.scale(), pm = this.pxPerMeter();
        if (c.side) this.golge(g, A.x, this.groundY(), 0.62 * pm, 1);
        else this.golge(g, A.x, this.groundY(), 1.39 * pm, Math.max(0, Math.min(1, 1 - ((this.groundY() - A.y) / pm - 0.43) / 1.4)));
        if (ok(im)) { g.save(); if (c.side && A.dir < 0) { g.translate(A.x, 0); g.scale(-1, 1); g.translate(-A.x, 0); } g.drawImage(im, A.x - c.ax * s, A.y - c.ay * s, c.w * s, c.h * s); g.restore(); }
      }
    }
    for (const s of this.splats) {
      if (s.flying) {
        const u = s.t / 0.14, px = s.sx + (s.tx - s.sx) * u, py = s.sy + (s.ty - s.sy) * u, im = this.fx('tukuruk_ucan');
        if (!ok(im)) continue; const k = s.r * (0.35 + 0.55 * u) / 13; g.drawImage(im, px - 40 * k, py - 40 * k, 70 * k, 80 * k); continue;
      }
      const life = s.t, a = life > 7.8 ? Math.max(0, 1 - (life - 7.8) / 1.2) : 1;
      const im = this.fx('tukuruk_yapis_' + String(Math.min(29, Math.floor(life * 12))).padStart(2, '0')); if (!ok(im)) continue;
      const k = s.r / 27; g.save(); g.globalAlpha = a; g.drawImage(im, s.tx - 110 * k, s.ty - 95 * k, 220 * k, 380 * k); g.restore();
    }
    if (this.propFalling()) { const pc = this.curClip(); if (pc) this.objeCiz(g, pc, this.curMirror()); }
    { const sc = this.scale();
    for (const z of this.zeds) {
      const u = z.age / 2.6, size = (17 + 30 * u) * sc;
      const zx = z.x - 45 * sc * u * 2.2 + Math.sin(z.age * 3.5) * 10 * sc, zy = z.y - 95 * sc * u * 2.2, a = (u < 0.6 ? 1 : (1 - u) / 0.4) * 0.8;
      g.font = `bold ${size}px system-ui, sans-serif`; g.textAlign = 'center';
      g.lineWidth = size * 0.14; g.strokeStyle = `rgba(255,255,255,${a2(a)})`; g.strokeText('Z', zx, zy);
      g.fillStyle = `rgba(110,140,215,${a2(a)})`; g.fillText('Z', zx, zy);
    }
    }
    if (this.dreamT > 1.2) {
      const c = this.curClip(), bb = this.fx('ruya_balon');
      if (c && ok(bb)) {
        const pm = this.pxPerMeter(), sc = this.scale(), k = 0.55 * pm / 260;
        let pop = Math.min(1, (this.dreamT - 1.2) / 0.35); pop = 1 - (1 - pop) * (1 - pop);
        const hx = c.head ? this.x + (c.head[0] - c.ax) * sc : this.x, hy = c.head ? this.footY + (c.head[1] - c.ay) * sc : this.footY - 0.9 * pm;
        const tx = hx + 0.03 * pm, ty = hy - 0.05 * pm;
        let l = Math.max(4, Math.min(this.W - 264 * k, tx - 28 * k)), t = Math.max(4, ty - 194 * k);
        g.save(); g.translate(tx, ty); g.scale(pop, pop); g.translate(-tx, -ty);
        g.globalAlpha = 0.94; g.drawImage(bb, l, t, 260 * k, 210 * k);
        const ic = this.fx('ikon_' + this.DREAM[this.dreamIcon]);
        if (ok(ic)) { const ia = Math.min(1, this.dreamSwap / 0.3), bob = Math.sin(this.dreamT * 2.2) * 3 * k, iw = 86 * k; g.globalAlpha = ia; g.drawImage(ic, l + 140 * k - iw / 2, t + 92 * k + bob - iw / 2, iw, iw); }
        g.restore();
      }
    }
  }
  // etkilesim
  interrupt() { if (this.cur) { const c = this.cur; if (c.setDir) this.dir = c.setDir; if (c.setView === 1) this.front = true; else if (c.setView === -1) this.front = false; if (c.setPose >= 0) this.pose = c.setPose; } this.cur = null; this.q = []; this.dreamT = -1; if (this.scene) this.endScene(); }
  tap() {
    if (this.havada() || this.careLock) return; this.interrupt();
    if (this.sleeping || this.pose !== 0) return this.wakeUp(true);
    if (!this.front) { if (Math.random() < 0.65) this.q.push(this.S('yan_tukurme', { fx: 'spit' })); else this.q.push(this.S('yan_zipla')); }
    else this.q.push(this.S(this.pickW(['on_kahkaha', 'on_dil', 'on_hapsirma'], [3, 3, 2]), { hold: 0.5 }));
  }
  longPress() {
    if (this.havada() || this.careLock) return; this.interrupt();
    if (this.sleeping || this.pose !== 0) this.wakeUp(false);
    this.sleeping = false; this.ensureFront();
    this.love = Math.min(1, this.love + 0.3); this.q.push(this.S('on_oksanma', { hold: 0.3 })); this.q.push(this.S('on_kahkaha', { hold: 0.5 }));
  }
  goTo(tx) {
    if (this.havada() || this.careLock) return;
    const m = this.margin(); tx = Math.max(m, Math.min(this.W - m, tx));
    if (Math.abs(tx - this.x) < 0.2 * this.pxPerMeter()) return;
    this.interrupt(); if (this.sleeping || this.pose !== 0) return this.wakeUp(false);
    const d = tx > this.x ? 1 : -1; this.ensureSide(d);
    this.q.push(this.S('yan_kosma', { loopFor: 30, speed: 0.618, targetX: tx }));
  }
  dragStart(fx, fy) {
    if (this.careLock) return;
    this.menuOpen = false; this.interrupt(); this.on = null; this.sleeping = false; this.pose = 0; this.falling = false; this.dragging = true; this.dragT = 0; this.vy = 0; this.front = true; this.hardFall = false;
    const c = this.clip(this.airClip()), s = this.scale();
    this.pivotH = c ? c.ay * s * 0.80 : 0.8 * this.pxPerMeter();   // ense: ayaktan govdenin ~%80 yukarisi
    this.grabDx = this.x - fx; this.grabDy = this.footY - fy;        // once oldugu yerde, sonra enseye kayar
    this.tgtDx = 0; this.tgtDy = this.pivotH;
    this.fingerX = this.prevFingerX = fx; this.lastFingerY = this.prevFingerY = fy; this.fingerVy = 0; this.vx = 0; this.fingerVx = 0; this.fingerAx = 0; this.swing = 0; this.swingV = 0;
  }
  dragTo(fx, fy) { if (this.dragging) { this.fingerX = fx; this.lastFingerY = fy; this.x = fx + this.grabDx; this.footY = fy + this.grabDy; } }
  // birakildi: dustugu mesafe (nereye konarsa: pencere ya da yer) ekran yuksekliginin yarisindan fazlaysa cakilir, kisaysa ayak ustu
  dragEnd() {
    if (!this.dragging) return; this.dragging = false; this.dragT = 0;
    this.x = Math.max(this.margin(), Math.min(this.W - this.margin(), this.x));
    this.fallY0 = this.footY; this.sekme = 0; this.carpmaHizi = 0;
    // firlatma: birakilma anindaki el hizi Dunnga'ya gecer (yavas birakista eskisi gibi dik duser)
    const vmax = 2.6 * Math.max(this.W, this.H), esik = 1.2 * this.pxPerMeter();
    let vx = this.fingerVx || 0, vy = this.fingerVy || 0; const v = Math.hypot(vx, vy);
    if (v > vmax) { vx *= vmax / v; vy *= vmax / v; }
    if (v > esik) { this.vx = vx; this.vy = vy; this.falling = true; this.on = null; this.swingV += -vx / Math.max(200, this.W) * 1.2; return; }
    this.vx = 0;
    const p = this.landPlat(this.footY - 3, this.footY + 3);   // tam pencere kenarina birakildi
    if (p) { this.on = { id: p.id, wl: p.wl, y: p.y, l: p.l, r: p.r }; return this.land(); }
    if (this.footY >= this.zemin - 2) return this.land();
    this.falling = true; this.vy = 0;
  }
  land() {
    const g = 9.8 * 1.6 * this.pxPerMeter(), vCarp = this.sekme ? this.carpmaHizi : this.vy;
    const hard = this.falling && this.pendingCare < 0 && vCarp > Math.sqrt(2 * g * 0.5 * this.H);   // ekran yarisindan dusmuş kadar hizli carpti
    this.falling = false; this.dragging = false; this.vy = 0; this.vx = 0; this.sekme = 0; this.footY = this.groundY(); this.hardFall = false; this.swing = 0; this.swingV = 0;
    this.x = Math.max(this.margin(), Math.min(this.W - this.margin(), this.x));
    if (this.on) this.x = Math.max(this.on.l + 0.05 * this.pxPerMeter(), Math.min(this.on.r - 0.05 * this.pxPerMeter(), this.x));
    this.cur = null; this.q = []; this.front = true;
    if (this.pendingCare >= 0 && !this.on && !hard) { const i = this.pendingCare; this.pendingCare = -1; this.q.push(this.S('on_bosta', { loopFor: 0.3 })); this.q.push(this.S('on_bosta', { loopFor: 0.01, careAfter: i })); return; }
    this.pendingCare = -1;
    if (hard) { this.ezilT = 0; this.ezilG = 1; }
    if (hard && this.clip('balon_sersem')) this.q.push(this.st('balon_sersem', 0, -1, false, null));
    else this.q.push(this.S('on_bosta', { loopFor: 0.4 }));
  }
}
if (typeof module !== 'undefined') module.exports = DunngaDunya;
