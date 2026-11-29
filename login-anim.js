/* Team Empire: paint-splash login animation (add-on).
   A cartoon boy walks in with a bucket, throws gold paint at the screen, and a glass login card opens out of the splash.
   It does NOT contain any credentials and does not replace the sign-in logic: the new form hands the typed values to the
   existing login form (#lgf), so admin/agent accounts, roles, errors and the welcome screen work exactly as before.
   Optional settings: window.LOGIN_ANIM_CONFIG = { enabled, walkMs, title, subtitle, usernameLabel, passwordLabel, buttonText }  */
(() => {
  const login = document.getElementById('login'), oldForm = document.getElementById('lgf'), oldErr = document.getElementById('lge'), oldUser = document.getElementById('lgu'), oldPass = document.getElementById('lgp');
  if (!login || !oldForm) return;                                  // the existing login is not on this page: do nothing
  const CFG = Object.assign({ enabled: true, walkMs: 2500, title: 'Welcome back', subtitle: 'Sign in to Team Empire Performance', usernameLabel: 'Username', passwordLabel: 'Password', buttonText: 'Log in' }, window.LOGIN_ANIM_CONFIG || {});
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const small = () => Math.min(innerWidth, innerHeight) < 600;

  // ---------- build the overlay ----------
  const la = document.createElement('div'); la.id = 'la'; la.setAttribute('aria-hidden', 'false');
  la.innerHTML = `<button id="la-skip" type="button">Skip ›</button>
  <div id="la-boy"><svg viewBox="0 0 140 220" aria-hidden="true">
    <ellipse cx="70" cy="214" rx="40" ry="6" fill="rgba(0,0,0,.35)"/>
    <g id="la-legL"><rect x="51" y="124" width="15" height="60" rx="7.5" fill="#f1c8a0"/><rect x="46" y="177" width="27" height="15" rx="7.5" fill="#d9ae4a"/></g>
    <g id="la-legR"><rect x="74" y="124" width="15" height="60" rx="7.5" fill="#f1c8a0"/><rect x="68" y="177" width="27" height="15" rx="7.5" fill="#d9ae4a"/></g>
    <path d="M47 118h46l4 28H73l-3-13-3 13H43z" fill="#1d3f7a"/>
    <rect x="45" y="76" width="50" height="54" rx="17" fill="#12284c"/>
    <path d="M61 112v-9l4 4 5-8 5 8 4-4v9z" fill="#ffd978"/>
    <g id="la-armL"><rect x="37" y="82" width="14" height="44" rx="7" fill="#12284c"/><circle cx="44" cy="130" r="7.5" fill="#f1c8a0"/></g>
    <circle cx="44" cy="54" r="5.5" fill="#e9b88c"/><circle cx="96" cy="54" r="5.5" fill="#e9b88c"/>
    <circle cx="70" cy="52" r="27" fill="#f4cfa8"/>
    <path d="M43 50c-1-27 53-31 54 0-7-11-19-14-27-13-9-1-20 3-27 13z" fill="#1b1b2f"/>
    <circle cx="60" cy="55" r="3.4" fill="#1b1b2f"/><circle cx="80" cy="55" r="3.4" fill="#1b1b2f"/><circle cx="61.2" cy="53.8" r="1.1" fill="#fff"/><circle cx="81.2" cy="53.8" r="1.1" fill="#fff"/>
    <path d="M54 47q6-4 11-1M75 46q5-3 11 1" fill="none" stroke="#1b1b2f" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="52" cy="65" r="4.5" fill="#f08a7e" opacity=".45"/><circle cx="88" cy="65" r="4.5" fill="#f08a7e" opacity=".45"/>
    <path d="M60 66q10 11 20 0" fill="#fff" stroke="#8a3b1d" stroke-width="2" stroke-linejoin="round"/>
    <g id="la-arm"><g id="la-armw"><rect x="88" y="82" width="14" height="44" rx="7" fill="#12284c"/><circle cx="95" cy="130" r="7.5" fill="#f1c8a0"/>
      <g id="la-bucket"><path d="M80 140q16-30 32 0" fill="none" stroke="#9aa7bd" stroke-width="3" stroke-linecap="round"/>
        <path d="M79 142h34l-5 38H84z" fill="#7d8aa3"/><path d="M84 148h8l-2 28h-5z" fill="#a6b2c8" opacity=".55"/>
        <ellipse cx="96" cy="142" rx="17" ry="4.6" fill="#55627c"/><ellipse cx="96" cy="142.6" rx="14.6" ry="3.4" fill="#ffd34d"/><ellipse cx="93" cy="141.8" rx="6" ry="1.2" fill="#fff3b0" opacity=".8"/>
        <path d="M81 143q-1 8 2 9M110 143q2 7-1 10" fill="none" stroke="#ffd34d" stroke-width="3" stroke-linecap="round"/>
        <ellipse id="la-mouth" cx="96" cy="142" rx="3" ry="2" fill="none"/></g></g></g>
  </svg></div>
  <canvas id="la-paint"></canvas>
  <form id="la-card" autocomplete="on" novalidate>
    <div class="la-crest"><img src="logo.png" alt="Team Empire"></div>
    <h2>${CFG.title}</h2><p class="la-sub">${CFG.subtitle}</p>
    <label for="la-u">${CFG.usernameLabel}</label><input id="la-u" name="username" type="text" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="${CFG.usernameLabel}">
    <label for="la-p">${CFG.passwordLabel}</label><div class="la-pw"><input id="la-p" name="password" type="password" autocomplete="current-password" placeholder="${CFG.passwordLabel}"><button type="button" class="la-eye" id="la-eye" aria-label="Show password">👁</button></div>
    <div id="la-err" role="alert" aria-live="polite"></div>
    <button id="la-btn" type="submit">${CFG.buttonText}</button>
  </form>`;
  document.body.appendChild(la);
  const $ = s => la.querySelector(s), boy = $('#la-boy'), card = $('#la-card'), btn = $('#la-btn'), err = $('#la-err'), uIn = $('#la-u'), pIn = $('#la-p'), cv = $('#la-paint'), ctx = cv.getContext('2d');

  // ---------- paint engine (canvas) ----------
  let W = 0, H = 0, raf = 0, S = null;
  const sizeCv = () => { const d = Math.min(devicePixelRatio || 1, 1.6); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
  const easeBack = p => { const c = 1.70158; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
  const goldGrad = (x, y, R) => { const g = ctx.createRadialGradient(x - R * .28, y - R * .32, R * .05, x, y, R * 1.35); g.addColorStop(0, '#fff6c4'); g.addColorStop(.28, '#ffd95a'); g.addColorStop(.62, '#e9b52c'); g.addColorStop(1, '#a87408'); return g; };
  function newSplat(cx, cy) {
    const R = Math.max(small() ? 215 : 250, Math.min(W, H) * .46), ph = [rnd(0, TAU), rnd(0, TAU), rnd(0, TAU)];
    return { cx, cy, R, ph, start: performance.now(), arms: Array.from({ length: 13 }, (_, k) => ({ a: k / 13 * TAU + rnd(-.2, .2), len: R * rnd(.95, 2.05), w: R * rnd(.07, .15), d: rnd(40, 160), bend: rnd(-1, 1) })),
      spots: Array.from({ length: 16 }, () => { const a = rnd(0, TAU); return { a, r: R * rnd(1.08, 1.55), s: R * rnd(.025, .075), d: rnd(60, 260) }; }),
      drops: Array.from({ length: small() ? 70 : 120 }, () => { const a = rnd(0, TAU), v = rnd(280, 1250) * Math.max(.7, Math.min(W, H) / 800); return { x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: rnd(2, 9.5), life: rnd(1.1, 2.1), age: 0 }; }),
      drips: Array.from({ length: 8 }, () => { const a = rnd(.14, .86) * Math.PI; return { x: cx + Math.cos(a) * R * .78, y: cy + Math.sin(a) * R * .66, len: 0, v: rnd(34, 78), w: rnd(5, 10) }; }), fade: null };
  }
  function blob(s, g) {
    const N = 44, pts = []; for (let i = 0; i < N; i++) { const t = i / N * TAU, r = s.R * g * (.8 + .2 * Math.sin(3 * t + s.ph[0]) + .13 * Math.sin(5 * t + s.ph[1]) + .08 * Math.sin(9 * t + s.ph[2])); pts.push([s.cx + Math.cos(t) * r, s.cy + Math.sin(t) * r]); }
    ctx.beginPath(); for (let i = 0; i < N; i++) { const a = pts[i], b = pts[(i + 1) % N], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; i ? ctx.quadraticCurveTo(a[0], a[1], mx, my) : ctx.moveTo(mx, my); } ctx.closePath();
  }
  function drawSplat(now, dt) {
    const s = S.splat; if (!s) return; const p = clamp((now - s.start) / 520), g = easeBack(p), al = s.fade ? 1 - clamp((now - s.fade) / 900) : 1;
    if (al > 0) {
      ctx.save(); ctx.globalAlpha = al; ctx.lineCap = 'round'; ctx.fillStyle = ctx.strokeStyle = goldGrad(s.cx, s.cy, s.R);
      ctx.save(); ctx.globalAlpha = al * al; s.arms.forEach(a => {                      // tapered, slightly curved fingers of paint with a round bulb at the tip
        const q = easeBack(clamp((now - s.start - a.d * .3) / 460)), L = a.len * q, dx = Math.cos(a.a), dy = Math.sin(a.a), px = -dy, py = dx, wb = a.w * (.9 + .3 * q), wt = a.w * .3, bd = a.bend * L * .14;
        ctx.beginPath(); ctx.moveTo(s.cx + px * wb, s.cy + py * wb);
        ctx.quadraticCurveTo(s.cx + dx * L * .55 + px * (wb * .45 + bd), s.cy + dy * L * .55 + py * (wb * .45 + bd), s.cx + dx * L + px * wt, s.cy + dy * L + py * wt);
        ctx.lineTo(s.cx + dx * L - px * wt, s.cy + dy * L - py * wt);
        ctx.quadraticCurveTo(s.cx + dx * L * .55 - px * (wb * .45 - bd), s.cy + dy * L * .55 - py * (wb * .45 - bd), s.cx - px * wb, s.cy - py * wb); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(s.cx + dx * L, s.cy + dy * L, a.w * .62 * q, 0, TAU); ctx.fill(); });
      s.spots.forEach(sp => { const q = easeBack(clamp((now - s.start - sp.d) / 380)); if (q <= 0) return; ctx.beginPath(); ctx.arc(s.cx + Math.cos(sp.a) * sp.r, s.cy + Math.sin(sp.a) * sp.r, sp.s * q, 0, TAU); ctx.fill(); });
      ctx.restore();
      blob(s, g); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(120,76,0,.5)'; ctx.stroke();
      ctx.save(); ctx.translate(-s.R * .1 * g, -s.R * .12 * g); ctx.globalAlpha = al * .22; ctx.fillStyle = '#fff'; blob({ ...s, R: s.R * .62 }, g); ctx.fill(); ctx.restore();
      s.drips.forEach(d => { d.len += d.v * dt * Math.max(.15, 1 - d.len / 260); if (now - s.start < 500) return; ctx.strokeStyle = '#e9b52c'; ctx.lineWidth = d.w; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y + d.len); ctx.stroke(); ctx.fillStyle = '#ffd95a'; ctx.beginPath(); ctx.arc(d.x, d.y + d.len, d.w * .78, 0, TAU); ctx.fill(); });
      ctx.restore();
    }
    let alive = al > 0; ctx.save(); ctx.lineCap = 'round';
    s.drops.forEach(d => { d.age += dt; if (d.age > d.life) return; alive = true; d.vy += 1100 * dt; d.x += d.vx * dt; d.y += d.vy * dt; const a = 1 - d.age / d.life; ctx.globalAlpha = a; ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = d.r * .9; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.vx * .022, d.y - d.vy * .022); ctx.stroke(); ctx.fillStyle = '#ffe58a'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill(); });
    ctx.restore(); return alive;
  }
  function drawStream(now) {
    const st = S.stream; if (!st) return; const q = clamp((now - st.start) / st.dur), mx = (st.x0 + st.x1) / 2, my = Math.min(st.y0, st.y1) - H * .14, pt = t => { const u = 1 - t; return [u * u * st.x0 + 2 * u * t * mx + t * t * st.x1, u * u * st.y0 + 2 * u * t * my + t * t * st.y1]; };
    const q0 = Math.max(0, q - .5), n = 16; ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#ffd34d'; ctx.shadowColor = 'rgba(255,200,60,.9)'; ctx.shadowBlur = 14;
    for (let i = 0; i < n; i++) { const a = pt(q0 + (q - q0) * i / n), b = pt(q0 + (q - q0) * (i + 1) / n); ctx.lineWidth = 3 + 20 * ((i + 1) / n) * (.4 + .6 * q); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    ctx.restore(); if (q >= 1) { S.stream = null; st.hit(); }
  }
  let last = 0;
  function loop(now) { raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; ctx.clearRect(0, 0, W, H); drawStream(now); const alive = drawSplat(now, dt); if (S.splat && !alive && !S.stream) stopPaint(); }
  function startPaint() { sizeCv(); S = { splat: null, stream: null }; cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop); }
  function stopPaint() { cancelAnimationFrame(raf); raf = 0; ctx.clearRect(0, 0, W, H); S = null; }

  // ---------- timeline ----------
  let timers = [], playing = false, shown = false;
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  function finish() {
    clearTimers(); playing = false; boy.classList.add('gone'); la.classList.add('done'); card.classList.add('open'); stopPaint();
    if (matchMedia('(pointer: fine)').matches) at(60, () => uIn.focus({ preventScroll: true }));
  }
  function play() {
    if (playing) return; shown = true;
    login.classList.add('la-on'); la.classList.remove('leave', 'done'); la.classList.add('on'); card.classList.remove('open', 'shake'); err.textContent = ''; btn.disabled = false; btn.textContent = CFG.buttonText;
    if (!CFG.enabled || RM) { boy.classList.add('gone'); la.classList.add('done'); card.classList.add('open'); if (matchMedia('(pointer: fine)').matches) uIn.focus({ preventScroll: true }); return; }
    playing = true; boy.className = ''; boy.style.setProperty('--bx', '-80vw'); boy.style.setProperty('--walk', CFG.walkMs + 'ms'); void boy.offsetWidth; startPaint();
    boy.classList.add('walk'); boy.style.setProperty('--bx', '0vw');
    const wk = CFG.walkMs, tThrow = wk + 380, tRelease = tThrow + 130, STREAM = 320, tHit = tRelease + STREAM;
    at(wk, () => { boy.classList.remove('walk'); boy.classList.add('windup'); });
    at(tThrow, () => { boy.classList.remove('windup'); boy.classList.add('throw'); });
    at(tRelease, () => {
      const m = $('#la-mouth').getBoundingClientRect(), x1 = W / 2, y1 = H * .46;
      S.stream = { x0: m.left + m.width / 2, y0: m.top + m.height / 2, x1, y1, start: performance.now(), dur: STREAM, hit: () => { if (S) S.splat = newSplat(x1, y1); } };
    });
    at(tHit + 260, () => boy.classList.add('fade'));
    at(tHit + 400, () => card.classList.add('open'));
    at(tHit + 560, () => { if (S && S.splat) S.splat.fade = performance.now(); });
    at(tHit + 1800, finish);
  }
  $('#la-skip').addEventListener('click', e => { e.stopPropagation(); finish(); });

  // ---------- hand the typed values to the existing login (nothing else changes) ----------
  card.addEventListener('submit', e => {
    e.preventDefault(); const u = uIn.value.trim(), p = pIn.value;
    if (!u || !p) { err.textContent = 'Enter your username and password'; shake(); return; }
    oldUser.value = u; oldPass.value = p; err.textContent = ''; btn.disabled = true; btn.textContent = 'Signing in…';
    oldForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    at(9000, () => { btn.disabled = false; btn.textContent = CFG.buttonText; });
  });
  function shake() { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
  $('#la-eye').addEventListener('click', () => { pIn.type = pIn.type === 'password' ? 'text' : 'password'; });
  new MutationObserver(() => {                                      // show the existing login's error in the new card
    const t = oldErr.textContent.trim(); err.textContent = t;
    if (t) { shake(); btn.disabled = false; btn.textContent = CFG.buttonText; pIn.value = ''; pIn.focus({ preventScroll: true }); }
  }).observe(oldErr, { childList: true, characterData: true, subtree: true });

  // ---------- show when the login step appears; hide when it succeeds ----------
  function leave() { clearTimers(); playing = false; la.classList.remove('on'); la.classList.add('leave'); setTimeout(() => { if (S) stopPaint(); }, 450); }
  new MutationObserver(() => { if (login.hidden || login.classList.contains('out')) leave(); else if (!shown) play(); }).observe(login, { attributes: true, attributeFilter: ['hidden', 'class'] });
  document.addEventListener('click', e => { if (e.target.closest('[data-login-open]') && !login.hidden && !playing) { shown = false; play(); } });
  addEventListener('resize', () => { if (S) sizeCv(); });
  window.LoginAnim = { play: () => { if (!login.hidden) { shown = false; clearTimers(); playing = false; play(); } }, skip: finish };
  if (!login.hidden) play();                                        // the login step is already showing
})();
