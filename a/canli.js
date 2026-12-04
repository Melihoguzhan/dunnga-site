// dunnga.com: ekranlardaki canli Dunnga (uygulamanin motoru dunya.js, siteye ozel sade davranis)
// Sitede: yurur/durur, dokununca sevilir, bos yere dokununca oraya gelir, tutup kaldirilip birakilabilir.
// Bakim menusu, ihtiyac baloncuklari, tukurme ve buyuk sahneler yalnizca uygulamada.
(function () {
  if (typeof DunngaDunya === 'undefined') return;
  class SiteDunnga extends DunngaDunya {
    plan() {
      this.careLock = false; this.sleeping = false; this.napMode = false;
      if (this.pose !== 0) return this.wakeUp(false);
      const q = this.q, d = this.front ? (this.x < this.W / 2 ? 1 : -1) : this.dir;
      const w = [34, 10, 8, 16];
      if (!this.front) { const m = this.margin() * 1.8; if ((this.dir > 0 && this.x > this.W - m) || (this.dir < 0 && this.x < m)) w[2] = 60; }
      switch (this.pickW(['walk', 'slow', 'turn', 'front'], w)) {
        case 'walk': this.ensureSide(d); q.push(this.S('yan_yurume', { loopFor: this.rr(3, 7), speed: 0.185 })); break;
        case 'slow': this.ensureSide(d); q.push(this.S('yan_yavas', { loopFor: this.rr(3, 6), speed: 0.11 })); break;
        case 'turn': if (this.front) this.ensureSide(-d); else q.push(this.turnStep(this.dir)); break;
        default: this.ensureFront(); q.push(this.S('on_bosta', { loopFor: this.rr(3, 6) }));
      }
    }
    planNeeds() { return false; }
    tickNeeds() { this.need = [1, 1, 1, 1]; this.love = 1; }
    saveNeeds() { }
    openMenu() { }
    tap() { this.longPress(); }   // dokun = sev
  }
  const SP = 'sp/', kareler = {}, fxler = {}, yuklu = {}; let man = null;
  function fx(ad) { let im = fxler[ad]; if (!im) { im = new Image(); im.decoding = 'async'; im.src = SP + 'fx/' + ad + '.webp'; fxler[ad] = im; } return im; }
  function klipYukle(k) {
    if (yuklu[k] || !man || !man.clips[k]) return; yuklu[k] = 1;
    const a = kareler[k] || (kareler[k] = []);
    for (let i = 0; i < man.clips[k].n; i++) if (!a[i]) { const im = new Image(); im.decoding = 'async'; im.src = SP + k + '/' + String(i).padStart(3, '0') + '.webp'; a[i] = im; }
  }
  function kare(k, i) { klipYukle(k); const a = kareler[k] || (kareler[k] = []); if (!a[i]) { const im = new Image(); im.src = SP + k + '/' + String(i).padStart(3, '0') + '.webp'; a[i] = im; } return a[i]; }

  function sahne(scr, man) {
    const cv = document.createElement('canvas'); cv.className = 'dcv'; scr.appendChild(cv);
    const g = cv.getContext('2d'), ipucu = scr.querySelector('.taphint'), boy = parseFloat(scr.dataset.boy || '1');
    const dunya = new SiteDunnga(man, kare, fx); dunya.size = boy; dunya.lively = 1; dunya.gece = false; dunya.need = [1, 1, 1, 1];
    let W = 0, H = 0, dpr = 1, dokundu = false;
    function olc() {
      const r = scr.getBoundingClientRect(), s = scr.offsetWidth ? r.width / scr.offsetWidth : 1;
      W = scr.offsetWidth; H = scr.offsetHeight; dpr = Math.min(3, (window.devicePixelRatio || 1) * s);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const z = scr.querySelector('.zemin'); dunya.boyut(W, H, z ? z.offsetTop - 3 : H * 0.85);
    }
    olc(); addEventListener('resize', olc); scr.classList.add('canli');
    if (ipucu) setTimeout(() => { if (!dokundu) ipucu.classList.add('show'); }, 1800);
    let basili = false, surukle = false, bx = 0, by = 0, uzunZ = null;
    const xy = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    function icinde(x, y) { const b = dunya.kutu(); if (!b) return false; const p = 10; return x >= b.l - p && x <= b.r + p && y >= b.t - p && y <= b.b + p; }
    cv.addEventListener('pointerdown', (e) => {
      const [x, y] = xy(e);
      if (!dokundu) { dokundu = true; if (ipucu) ipucu.classList.remove('show'); }
      if (!icinde(x, y)) { dunya.goTo(x); return; }
      e.preventDefault(); basili = true; surukle = false; bx = x; by = y;
      try { cv.setPointerCapture(e.pointerId); } catch (er) { }
      uzunZ = setTimeout(() => { if (basili && !surukle) dunya.longPress(); }, 450);
    });
    cv.addEventListener('pointermove', (e) => {
      const [x, y] = xy(e);
      if (basili) {
        if (!surukle && Math.hypot(x - bx, y - by) > 8) { surukle = true; clearTimeout(uzunZ); dunya.dragStart(bx, by); }
        if (surukle) dunya.dragTo(Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y)));
        return;
      }
      cv.style.cursor = icinde(x, y) ? 'grab' : 'pointer';
    });
    function birak() { if (!basili) return; basili = false; clearTimeout(uzunZ); if (surukle) dunya.dragEnd(); else dunya.tap(); surukle = false; }
    cv.addEventListener('pointerup', birak); cv.addEventListener('pointercancel', birak);
    cv.addEventListener('touchmove', (e) => { if (basili) e.preventDefault(); }, { passive: false });
    let gorunur = true; new IntersectionObserver((es) => { gorunur = es[0].isIntersecting; }).observe(scr);
    return (dt) => {
      if (!gorunur || document.hidden) return;
      dunya.update(dt);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      dunya.cizFx(g); dunya.ciz(g);
      if (ipucu && !dokundu) { const b = dunya.kutu(); if (b) { ipucu.style.left = Math.max(70, Math.min(W - 70, (b.l + b.r) / 2)) + 'px'; ipucu.style.top = Math.max(50, b.t - 44) + 'px'; } }
    };
  }
  fetch(SP + 'manifest.json').then(r => r.json()).then(m => {
    man = m;
    ['on_bosta', 'yan_yurume', 'yan_yavas', 'yan_donus', 'on_oksanma', 'on_kahkaha', 'yan_kosma'].forEach(klipYukle);
    const adimlar = [...document.querySelectorAll('.scr[data-dunnga]')].map((s) => sahne(s, m));
    let onceki = performance.now(), birikim = 0;
    (function dongu(now) {
      requestAnimationFrame(dongu);
      birikim += (now - onceki) / 1000; onceki = now;
      if (birikim < 1 / 30) return; const dt = Math.min(0.1, birikim); birikim = 0;
      for (const a of adimlar) a(dt);
    })(performance.now());
  });
})();
