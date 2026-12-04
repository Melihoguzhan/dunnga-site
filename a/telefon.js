// dunnga.com: telefon ekraninda canli Dunnga (uygulamanin kendi motoru, dunya.js)
(function () {
  const scr = document.querySelector('.scr'); if (!scr || typeof DunngaDunya === 'undefined') return;
  const cv = document.createElement('canvas'); cv.className = 'dcv'; scr.appendChild(cv);
  const g = cv.getContext('2d'), SP = 'sp/';
  let dunya = null, W = 0, H = 0, dpr = 1, man = null, dokundu = false; const ipucu = document.getElementById('taphint');
  const kareler = {}, fxler = {}, yuklu = {};
  function fx(ad) { let im = fxler[ad]; if (!im) { im = new Image(); im.decoding = 'async'; im.src = SP + 'fx/' + ad + '.webp'; fxler[ad] = im; } return im; }
  function klipYukle(k) {   // bir klibin ilk karesi istenince tumunu sirayla yukle
    if (yuklu[k] || !man || !man.clips[k]) return; yuklu[k] = 1;
    const a = kareler[k] || (kareler[k] = []);
    for (let i = 0; i < man.clips[k].n; i++) if (!a[i]) { const im = new Image(); im.decoding = 'async'; im.src = SP + k + '/' + String(i).padStart(3, '0') + '.webp'; a[i] = im; }
  }
  function kare(k, i) { klipYukle(k); const a = kareler[k] || (kareler[k] = []); if (!a[i]) { const im = new Image(); im.src = SP + k + '/' + String(i).padStart(3, '0') + '.webp'; a[i] = im; } return a[i]; }
  function olc() {
    const r = scr.getBoundingClientRect(), s = scr.offsetWidth ? r.width / scr.offsetWidth : 1;
    W = scr.offsetWidth; H = scr.offsetHeight; dpr = Math.min(3, (window.devicePixelRatio || 1) * s);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const dock = scr.querySelector('.dock'); const zemin = dock ? dock.offsetTop - 4 : H * 0.84;
    if (dunya) dunya.boyut(W, H, zemin);
  }
  fetch(SP + 'manifest.json').then(r => r.json()).then(m => {
    man = m; dunya = new DunngaDunya(m, kare, fx);
    dunya.size = 2.9; dunya.lively = 1.15; dunya.gece = false;
    ['on_bosta', 'yan_yurume', 'yan_yavas', 'yan_donus', 'on_kahkaha', 'on_dil', 'on_hapsirma', 'yan_tukurme', 'yan_zipla', 'on_oksanma', 'yan_kosma'].forEach(klipYukle);
    for (const ad of (m.fx || [])) fx(ad);
    olc(); scr.classList.add('canli');
    setTimeout(() => { if (!dokundu && ipucu) ipucu.classList.add('show'); }, 1800);
  });
  addEventListener('resize', olc);
  // dokunma / fare (uygulamadaki gibi: dokun = tepki, cift dokun = bakim menusu, basili tut = sev, surukle = tasi, bos yere dokun = oraya kos)
  let basili = false, surukle = false, bx = 0, by = 0, bT = 0, uzunZ = null, uzunOldu = false, sonTik = 0, tekZ = null, pid = null;
  const xy = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  function icinde(x, y) {
    if (dunya && dunya.menuOpen) { const m = dunya.menuKutu(); if (x >= m.l && x <= m.r && y >= m.t && y <= m.b) return true; }
    const b = dunya && dunya.kutu(); if (!b) return false; const p = 10; return x >= b.l - p && x <= b.r + p && y >= b.t - p && y <= b.b + p;
  }
  cv.addEventListener('pointerdown', (e) => {
    if (!dunya) return; const [x, y] = xy(e);
    if (!dokundu) { dokundu = true; if (ipucu) ipucu.classList.remove('show'); }
    if (dunya.menuOpen) { const i = dunya.menuHit(x, y); if (i >= 0) { dunya.care(i); return; } if (i === -2) return; }
    if (!icinde(x, y)) { dunya.closeMenu(); dunya.goTo(x); return; }
    e.preventDefault(); basili = true; surukle = false; uzunOldu = false; bx = x; by = y; bT = performance.now(); pid = e.pointerId;
    try { cv.setPointerCapture(pid); } catch (er) { }
    uzunZ = setTimeout(() => { if (basili && !surukle) { uzunOldu = true; dunya.longPress(); } }, 450);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!dunya) return; const [x, y] = xy(e);
    if (basili) {
      if (!surukle && !uzunOldu && !dunya.careLock && Math.hypot(x - bx, y - by) > 8) { surukle = true; clearTimeout(uzunZ); dunya.dragStart(bx, by); }
      if (surukle) dunya.dragTo(x, Math.min(y, H));
      return;
    }
    cv.style.cursor = icinde(x, y) ? 'pointer' : 'default';
  });
  function birak() {
    if (!basili) return; basili = false; clearTimeout(uzunZ);
    if (surukle) dunya.dragEnd(); else if (!uzunOldu && performance.now() - bT < 450) {
      const now = performance.now();
      if (now - sonTik < 320) { clearTimeout(tekZ); sonTik = 0; dunya.openMenu(); }
      else { sonTik = now; tekZ = setTimeout(() => dunya.tap(), 320); }
    }
    surukle = false;
  }
  cv.addEventListener('pointerup', birak); cv.addEventListener('pointercancel', birak);
  cv.addEventListener('touchmove', (e) => { if (basili) e.preventDefault(); }, { passive: false });
  let onceki = performance.now(), birikim = 0, gorunur = true;
  new IntersectionObserver((es) => { gorunur = es[0].isIntersecting; }).observe(scr);
  function dongu(now) {
    requestAnimationFrame(dongu);
    const dt = (now - onceki) / 1000; onceki = now; birikim += dt;
    if (birikim < 1 / 30 || !dunya || !gorunur || document.hidden) { if (birikim > 0.5) birikim = 0.1; return; }
    dunya.update(Math.min(0.1, birikim)); birikim = 0;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    dunya.cizFx(g); dunya.ciz(g); dunya.cizBakimFx(g); dunya.cizMenu(g);
    if (ipucu && !dokundu) { const b = dunya.kutu(); if (b) { ipucu.style.left = Math.max(70, Math.min(W - 70, (b.l + b.r) / 2)) + 'px'; ipucu.style.top = Math.max(50, b.t - 44) + 'px'; } }
  }
  requestAnimationFrame(dongu);
  addEventListener('pagehide', () => { if (dunya) dunya.saveNeeds(); });
})();
