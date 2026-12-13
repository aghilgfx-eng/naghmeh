(function () {
'use strict';
var SC = window.SCENES, N = SC.length;
var $ = function (s) { return document.querySelector(s); };
var stage = $('#stage'), scenesEl = $('#scenes'), fx = $('#fx'), bloom = $('#bloom'), rim = $('#rim'), hud = $('#hud');
var DEBUG = /[?&]debug/.test(location.search);
// pictures and logo come from the static (no-JS) layer, so the data is stored once
var STP = document.querySelectorAll('#static .pic'), STB = document.querySelector('#static .brand');
for (var si = 0; si < N; si++) { var sim = STP[si]; if (sim && sim.getAttribute('src')) SC[si].image = sim.getAttribute('src'); }
var BRAND = (STB && STB.getAttribute('src')) || window.BRAND_SRC || 'assets/akiloo.png';
var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
var CS = window.CSS && CSS.supports ? CSS : null;
var CLIP = !!(CS && (CS.supports('clip-path', 'circle(1px at 1px 1px)') || CS.supports('-webkit-clip-path', 'circle(1px at 1px 1px)')));
var CLIPR = !!(CS && (CS.supports('clip-path', 'inset(0px round 4px)') || CS.supports('-webkit-clip-path', 'inset(0px round 4px)')));
var FADE = REDUCED || !CLIP; // simple cross-fade navigation instead of the fly-through
var DUR_F = 1250, DUR_B = 1080;
var W = 0, H = 0, U = 4, dpr = 1, pw = 0, ph = 0, ox = 0, oy = 0;
var cur = 0, busy = false, anim = null, px = 0, py = 0, tx = 0, ty = 0, mouseAt = -1e9;
var clamp = function (x, a, b) { a = a === undefined ? 0 : a; b = b === undefined ? 1 : b; return x < a ? a : x > b ? b : x; };
var smooth = function (p, a, b) { var t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
var ease = function (p) { return 0.35 * p * p * (3 - 2 * p) + 0.65 * p * p * p; };

var G = {
 keyhole: '<path d="M24 5 L40 12 V26 C40 36 32 43 24 46 C16 43 8 36 8 26 V12 Z"/><circle cx="24" cy="21" r="5.5"/><path d="M21.5 26 L19.5 36 H28.5 L26.5 26"/>',
 star: '<path d="M24 4 L28.5 19.5 L44 24 L28.5 28.5 L24 44 L19.5 28.5 L4 24 L19.5 19.5 Z"/><circle cx="24" cy="24" r="2.2" fill="currentColor"/>',
 crown: '<path d="M6 38 L9 14 L18 25 L24 9 L30 25 L39 14 L42 38 Z"/><path d="M7 43 H41"/><circle cx="9" cy="11" r="2" fill="currentColor"/><circle cx="24" cy="6" r="2" fill="currentColor"/><circle cx="39" cy="11" r="2" fill="currentColor"/>',
 mask: '<path d="M6 10 C14 6 34 6 42 10 V24 C42 35 34 44 24 44 C14 44 6 35 6 24 Z"/><path d="M11 21 C14 18 19 19 21 23 C17 25 13 25 11 21 Z M37 21 C34 18 29 19 27 23 C31 25 35 25 37 21 Z" fill="currentColor"/><path d="M16 32 C20 37 28 37 32 32"/>',
 lantern: '<path d="M19 9 C19 3 29 3 29 9"/><path d="M15 12 H33 L36 17 H12 Z"/><path d="M13 17 V37 H35 V17"/><path d="M12 37 H36 L38 43 H10 Z"/><path d="M24 33 C19 30 21 25 24 21 C27 25 29 30 24 33 Z" fill="currentColor"/>'
};
function gsvg(n, sw) {
  return '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="' + (sw || 2.4) + '" stroke-linejoin="round" stroke-linecap="round">' + G[n] + '</svg>';
}
var PHONE = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/></svg>';
var FR = '<svg viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 3 H40 M3 3 V40 M9 9 H30 M9 9 V30" opacity=".9"/><path d="M3 .2 L5.8 3 L3 5.8 L.2 3 Z" fill="currentColor" stroke="none"/></svg>';

// ---------- build scenes ----------
var scenes = SC.map(function (d, i) {
  var s = { d: d, i: i, lift: 0, g: null };
  var el = document.createElement('section'); el.className = 'scene ' + d.text.type; el.dataset.id = d.id;
  var h = '<div class="cam"><div class="world">';
  if (d.image) h += '<img class="pic" alt="" decoding="async" draggable="false" src="' + d.image + '">';
  else h += '<div class="standin"></div>';
  if (d.portal) h += '<div class="ring"><b></b><b></b></div>';
  h += '</div><div class="txt">' + textHTML(d) + '</div><div class="frame"><div class="fr a">' + FR + '</div><div class="fr b">' + FR + '</div><div class="fr c">' + FR + '</div><div class="fr d">' + FR + '</div></div></div>';
  el.innerHTML = h; scenesEl.appendChild(el);
  s.el = el; s.cam = el.firstChild; s.world = el.querySelector('.world'); s.txt = el.querySelector('.txt'); s.frame = el.querySelector('.frame');
  s.ring = el.querySelector('.ring'); s.img = el.querySelector('.pic'); s.lines = [].slice.call(el.querySelectorAll('.ln'));
  if (!d.image) buildStandin(s);
  if (s.img) s.img.addEventListener('error', function () { var w = s.img; var f = document.createElement('div'); f.className = 'standin'; w.replaceWith(f); s.img = null; buildStandin(s); });
  return s;
});
function textHTML(d) {
  var t = d.text, L = t.lines;
  if (t.type === 'cover') return '<div class="band top"><div class="ln school" data-g="0"><i></i><em></em><span>' + L[0] + '</span><em></em><i></i></div><div class="ln t1" data-g="1">' + L[1] + '</div><div class="ln t2" data-g="2">' + L[2] + '</div></div><img class="brand ln" data-g="3" alt="" src="' + BRAND + '">';
  if (t.type === 'topic') {
    var c = ''; for (var k = 0; k < 5; k++) c += '<span class="' + (k === t.index ? 'on' : '') + '">' + gsvg(['keyhole', 'star', 'crown', 'mask', 'lantern'][k], 2.6) + '</span>';
    return '<div class="band top"><div class="ln gbig" data-g="0">' + gsvg(d.glyph) + '</div><div class="ln rule" data-g="0"><i></i><em></em><i></i></div><h2 class="ln t1" data-g="1">' + L[0].replace(/ (و|به) /g, ' $1\u00A0').replace(/ با /g, '\u00A0با ') + '</h2><div class="ln counter" data-g="2">' + c + '</div></div>';
  }
  return '<div class="band top"><div class="ln school" data-g="0"><i></i><em></em><span>' + L[0] + '</span><em></em><i></i></div><h2 class="ln" data-g="1" style="font-weight:400"><span class="t1" style="display:block">کلاس بازیگری</span><span class="t2" style="display:block">کودک و نوجوان</span></h2></div>' +
    '<div class="panel ln" data-g="2"><div class="lab">' + L[2] + '</div><div class="val">' + L[3] + '</div><div class="lab">' + L[4] + '</div><a class="pill" href="tel:' + t.tel + '">' + PHONE + '<span class="ph">' + L[5] + '</span></a></div>' +
    '<img class="brand ln" data-g="3" alt="" src="' + BRAND + '">';
}
function buildStandin(s) {
  var el = s.el.querySelector('.standin'), seed = s.i * 7919 + 13, h = '';
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  for (var k = 0; k < 46; k++) { var z = 2 + rnd() * 5; h += '<i style="left:' + (rnd() * 100).toFixed(1) + '%;top:' + (rnd() * 100).toFixed(1) + '%;width:' + z.toFixed(1) + 'px;height:' + z.toFixed(1) + 'px;opacity:' + (.25 + rnd() * .65).toFixed(2) + '"></i>'; }
  el.innerHTML = h + '<div class="big">' + gsvg(s.d.glyph || 'star', 1.5) + '</div>';
}
for (var m = 0; m < N; m++) { var mk = document.createElement('i'); mk.className = 'm'; hud.appendChild(mk); }
var marks = [].slice.call(hud.children);
var imgP = {};
function ensure(i) {
  var s = scenes[i]; if (!s.img) return Promise.resolve();
  var im = s.img;
  var p; try { p = (im.decode ? im.decode() : Promise.resolve()); p = p.catch(function () {}); } catch (e) { p = Promise.resolve(); }
  return Promise.race([p, new Promise(function (r) { setTimeout(r, 2500); })]);
}

// ---------- layout ----------
function layout() {
  var r = stage.getBoundingClientRect(); W = r.width; H = r.height; U = W / 100;
  stage.style.setProperty('--u', U + 'px');
  var c = Math.max(W / 9, H / 16) * 1.05; pw = 9 * c; ph = 16 * c; ox = (W - pw) / 2; oy = (H - ph) / 2;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  fx.width = Math.round(W * dpr); fx.height = Math.round(H * dpr);
  scenes.forEach(function (s) {
    var w = s.world; w.style.width = pw + 'px'; w.style.height = ph + 'px'; w.style.left = ox + 'px'; w.style.top = oy + 'px';
    var p = s.d.portal; if (!p) { s.g = null; return; }
    var g = { shape: p.shape, cx: ox + p.x * pw, cy: oy + p.y * ph };
    if (p.shape === 'circle') { g.r = p.r * pw; g.w = g.h = g.r * 2; } else { g.w = p.w * pw; g.h = p.h * ph; }
    s.g = g;
    var rg = s.ring; rg.style.left = (g.cx - ox - g.w / 2) + 'px'; rg.style.top = (g.cy - oy - g.h / 2) + 'px'; rg.style.width = g.w + 'px'; rg.style.height = g.h + 'px';
    rg.style.borderRadius = p.shape === 'circle' ? '50%' : (g.w / 2) + 'px ' + (g.w / 2) + 'px ' + (g.w * .05) + 'px ' + (g.w * .05) + 'px';
    if (DEBUG) {
      var d = s.world.querySelector('.dbg') || document.createElement('div'); d.className = 'dbg';
      d.style.cssText = 'left:' + (g.cx - ox - g.w / 2) + 'px;top:' + (g.cy - oy - g.h / 2) + 'px;width:' + g.w + 'px;height:' + g.h + 'px;border-radius:' + rg.style.borderRadius;
      if (!d.parentNode) s.world.appendChild(d);
    }
  });
}

// ---------- dust ----------
var sprite = document.createElement('canvas'); sprite.width = sprite.height = 32;
(function () { var c = sprite.getContext('2d'), g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,240,190,1)'); g.addColorStop(.35, 'rgba(255,214,120,.55)'); g.addColorStop(1, 'rgba(255,190,80,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); })();
function mkMotes(n, depth) { var a = []; for (var i = 0; i < n; i++) a.push({ x: Math.random(), y: Math.random(), v: (.006 + Math.random() * .012) * (depth ? 1.6 : 1), s: (depth ? 7 : 3.5) + Math.random() * (depth ? 8 : 4), ph: Math.random() * 6.28, al: (depth ? .5 : .32) + Math.random() * .3, sw: .004 + Math.random() * .01 }); return a; }
var far = mkMotes(26, 0), near = mkMotes(12, 1), streaks = [];
for (var q = 0; q < 70; q++) streaks.push({ a: Math.random() * 6.283, r: Math.pow(Math.random(), .8) * .55, g: .5 + Math.random() * .6, al: .25 + Math.random() * .6, w: .7 + Math.random() * 1.4 });
var fctx = fx.getContext('2d');

function drawFx(t, tr) {
  fctx.setTransform(dpr, 0, 0, dpr, 0, 0); fctx.clearRect(0, 0, W, H);
  if (!REDUCED) {
    fctx.globalCompositeOperation = 'lighter';
    [[far, 6], [near, 16]].forEach(function (L) {
      var arr = L[0], par = L[1];
      for (var i = 0; i < arr.length; i++) {
        var m = arr[i], y = ((m.y - t * m.v / 1000) % 1 + 1) % 1, x = m.x + Math.sin(t / 1000 * .6 + m.ph) * m.sw * 3;
        var a = m.al * (.6 + .4 * Math.sin(t / 700 + m.ph)) * Math.sin(Math.PI * y);
        fctx.globalAlpha = Math.max(0, a); var s = m.s * (U / 3.9 * .9 + .1);
        fctx.drawImage(sprite, x * W + px * par - s / 2, y * H + py * par * .8 - s / 2, s, s);
      }
    });
    fctx.globalAlpha = 1;
  }
  if (tr && tr.k) {
    var env = smooth(tr.p, .04, .35) * (1 - smooth(tr.p, .86, 1)), cx = tr.cx, cy = tr.cy, dg = Math.hypot(W, H);
    if (env > .01) {
      fctx.lineCap = 'round';
      var kp = Math.exp(tr.lnK * ease(clamp(tr.p + (tr.rev ? .05 : -.05))));
      for (var i = 0; i < streaks.length; i++) {
        var s = streaks[i], dx = Math.cos(s.a), dy = Math.sin(s.a), r = s.r * dg * .5 + 6;
        var d1 = r * Math.pow(tr.k, s.g), d0 = r * Math.pow(kp, s.g);
        fctx.strokeStyle = 'rgba(255,226,150,' + (s.al * env).toFixed(3) + ')'; fctx.lineWidth = s.w * (U / 3.9 * .8 + .2) * (.6 + .5 * Math.min(tr.k, 3) / 3);
        fctx.beginPath(); fctx.moveTo(cx + dx * d0, cy + dy * d0); fctx.lineTo(cx + dx * d1, cy + dy * d1); fctx.stroke();
      }
    }
    fctx.globalCompositeOperation = 'source-over';
  }
  fctx.globalCompositeOperation = 'source-over';
}

// ---------- parallax ----------
function applyPar(s) {
  s.world.style.transform = 'translate3d(' + (-px * 7).toFixed(2) + 'px,' + (-py * 6).toFixed(2) + 'px,0)';
  s.txt.style.transform = 'translate3d(' + (px * 3.5).toFixed(2) + 'px,' + (py * 2.5 + s.lift).toFixed(2) + 'px,0)';
  s.frame.style.transform = 'translate3d(' + (-px * 1.5).toFixed(2) + 'px,' + (-py * 1.2).toFixed(2) + 'px,0)';
}
stage.addEventListener('pointermove', function (e) {
  if (e.pointerType !== 'mouse') return;
  var r = stage.getBoundingClientRect(); tx = clamp(((e.clientX - r.left) / r.width - .5) * 2, -1, 1); ty = clamp(((e.clientY - r.top) / r.height - .5) * 2, -1, 1); mouseAt = performance.now();
});
stage.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') mouseAt = -1e9; });

// ---------- transition rendering ----------
var T = null; // current transition {A,B,lnK,cx,cy,...}
function prep(A, B) {
  var g = A.g, cx = g.cx, cy = g.cy, K;
  if (g.shape === 'circle') {
    var md = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
    K = md / g.r * 1.06;
  } else {
    K = 1.06 * Math.max(2 * Math.max(cx, W - cx) / g.w, 2 * Math.max(cy, H - cy) / g.h);
  }
  return { A: A, B: B, g: g, K: K, lnK: Math.log(K) };
}
function render(tr, p) {
  var A = tr.A, B = tr.B, g = tr.g, cx = g.cx - px * 7, cy = g.cy - py * 6, k = Math.exp(tr.lnK * ease(p));
  tr.p = p; tr.k = k; tr.cx = cx; tr.cy = cy;
  A.cam.style.transform = 'scale(' + k.toFixed(4) + ')';
  var s = smooth(p, .55, .95), clip;
  if (g.shape === 'circle') clip = 'circle(' + (g.r * k).toFixed(1) + 'px at ' + cx.toFixed(1) + 'px ' + cy.toFixed(1) + 'px)';
  else {
    var hw = g.w * k / 2, hh = g.h * k / 2, rt = hw * (1 - s), rb = Math.min(g.w * .03 * k, hw) * (1 - s);
    clip = 'inset(' + (cy - hh).toFixed(1) + 'px ' + (W - cx - hw).toFixed(1) + 'px ' + (H - cy - hh).toFixed(1) + 'px ' + (cx - hw).toFixed(1) + 'px' + (CLIPR ? ' round ' + rt.toFixed(1) + 'px ' + rt.toFixed(1) + 'px ' + rb.toFixed(1) + 'px ' + rb.toFixed(1) + 'px' : '') + ')';
  }
  B.el.style.clipPath = clip; B.el.style.webkitClipPath = clip;
  var e = smooth(p, 0, .85), bs = 1 + .3 * (1 - e);
  B.cam.style.transform = 'translate3d(' + clamp((cx - W / 2) * (1 - e), -(bs - 1) * W / 2, (bs - 1) * W / 2).toFixed(1) + 'px,' + clamp((cy - H / 2) * (1 - e), -(bs - 1) * H / 2, (bs - 1) * H / 2).toFixed(1) + 'px,0) scale(' + bs.toFixed(4) + ')';
  // text: outgoing lifts away early, incoming settles last, staggered
  var a = 1 - smooth(p, 0, .28);
  A.txt.style.opacity = a.toFixed(3); A.lift = -2.4 * U * (1 - a); A.frame.style.opacity = (1 - smooth(p, 0, .4)).toFixed(3);
  B.txt.style.opacity = ''; B.lift = 0; B.frame.style.opacity = smooth(p, .7, 1).toFixed(3);
  B.lines.forEach(function (l) {
    var gI = +(l.dataset.g || 0), o = smooth(p, .6 + .04 * gI, .84 + .04 * gI);
    l.style.opacity = o.toFixed(3); l.style.transform = 'translate3d(0,' + ((1 - o) * 2.6 * U).toFixed(2) + 'px,0)';
  });
  // bloom + rim
  var b = Math.pow(Math.max(0, 1 - Math.abs(p - .52) / .3), 1.4);
  bloom.style.opacity = (b * .9).toFixed(3); bloom.style.transform = 'scale(' + (.7 + .9 * p).toFixed(3) + ')';
  rim.style.opacity = (1 - smooth(p, .45, .8)).toFixed(3) * (smooth(p, 0, .06)); rim.style.transform = 'scale(' + k.toFixed(4) + ')';
}
function startTr(A, B) {
  var tr = prep(A, B); T = tr; var g = tr.g;
  [A, B].forEach(function (s) { s.el.classList.add('vis', 'go'); s.cam.style.willChange = 'transform'; });
  A.el.style.zIndex = 1; B.el.style.zIndex = 2; B.el.style.willChange = 'clip-path';
  A.cam.style.transformOrigin = g.cx.toFixed(1) + 'px ' + g.cy.toFixed(1) + 'px';
  bloom.style.background = 'radial-gradient(circle at ' + g.cx.toFixed(0) + 'px ' + g.cy.toFixed(0) + 'px,rgba(255,243,205,.98) 0%,rgba(255,206,110,.72) 16%,rgba(255,160,50,.28) 38%,rgba(255,160,50,0) 64%)';
  bloom.style.transformOrigin = g.cx.toFixed(0) + 'px ' + g.cy.toFixed(0) + 'px';
  rim.style.cssText = 'left:' + (g.cx - g.w / 2) + 'px;top:' + (g.cy - g.h / 2) + 'px;width:' + g.w + 'px;height:' + g.h + 'px;border-radius:' + (g.shape === 'circle' ? '50%' : (g.w / 2) + 'px ' + (g.w / 2) + 'px ' + (g.w * .03) + 'px ' + (g.w * .03) + 'px') + ';transform-origin:50% 50%;will-change:transform,opacity;opacity:0';
  bloom.style.willChange = 'opacity,transform';
  return tr;
}
function rest(i) {
  scenes.forEach(function (s, j) {
    var on = j === i; s.el.classList.toggle('vis', on); s.el.classList.remove('go');
    s.el.style.zIndex = ''; s.el.style.clipPath = ''; s.el.style.webkitClipPath = ''; s.el.style.opacity = ''; s.el.style.willChange = '';
    s.cam.style.transform = ''; s.cam.style.transformOrigin = ''; s.cam.style.willChange = '';
    s.txt.style.opacity = ''; s.frame.style.opacity = ''; s.lift = 0;
    s.lines.forEach(function (l) { l.style.opacity = ''; l.style.transform = ''; });
  });
  bloom.style.opacity = 0; bloom.style.willChange = ''; rim.style.opacity = 0; rim.style.willChange = '';
  cur = i; T = null;
  marks.forEach(function (m, j) { m.classList.toggle('on', j === i); });
  stage.dataset.scene = scenes[i].d.id;
}
function setHash(i) { var h = '#s' + (i + 1); try { history.replaceState(null, '', h); } catch (e) { try { location.hash = h; } catch (e2) {} } }

// ---------- navigation ----------
function run(dur, fn, done) { anim = { t0: performance.now(), dur: dur, fn: fn, done: done }; }
function fade(to) { // reduced motion / non-adjacent jumps
  var A = scenes[cur], B = scenes[to];
  B.el.classList.add('vis'); B.el.style.zIndex = 2; B.el.style.opacity = 0; A.el.style.zIndex = 1;
  run(320, function (t) { B.el.style.opacity = t; }, function () { rest(to); setHash(to); finish(); });
}
function finish() { busy = false; ensure((cur + 1) % N); ensure((cur + N - 1) % N); }
function go(to) {
  if (busy || to === cur) return; busy = true;
  var from = cur, outer, inner, rev = false, adj = true;
  if (to === from + 1) { outer = from; inner = to; }
  else if (to === from - 1) { outer = to; inner = from; rev = true; }
  else if (from === N - 1 && to === 0) { outer = 0; inner = N - 1; rev = true; }
  else if (from === 0 && to === N - 1) { outer = 0; inner = N - 1; }
  else adj = false;
  Promise.all([ensure(from), ensure(to)]).then(function () {
    if (FADE || !adj) { fade(to); return; }
    var A = scenes[outer], B = scenes[inner], tr = startTr(A, B);
    var dur = rev ? DUR_B : DUR_F; tr.rev = rev;
    // forward direction of travel decides timeline direction: moving 'to' from 'from'
    var reverse = rev; // rev: p runs 1 -> 0
    render(tr, reverse ? 1 : 0);
    run(dur, function (t) { render(tr, reverse ? 1 - t : t); }, function () { rest(to); setHash(to); finish(); });
  });
}
function next() { go((cur + 1) % N); }
function prev() { go((cur + N - 1) % N); }

// ---------- loop ----------
function tick(t) {
  if (anim) {
    var u = clamp((t - anim.t0) / anim.dur); anim.fn(u);
    if (u >= 1) { var d = anim.done; anim = null; d(); }
  }
  if (!REDUCED) {
    if (t - mouseAt > 2500) { tx = Math.sin(t * .00031) * .7; ty = Math.cos(t * .00023) * .6; }
    px += (tx - px) * .06; py += (ty - py) * .06;
  }
  scenes.forEach(function (s) { if (s.el.classList.contains('vis')) applyPar(s); });
  drawFx(t, T);
  requestAnimationFrame(tick);
}

// ---------- input ----------
var down = null;
function inLink(t) { return !!(t && t.closest && t.closest('a')); }
function onDown(x, y, t) { if (inLink(t)) { down = null; return; } down = { x: x, y: y }; }
function onUp(x, y, t) {
  if (!down) return; var d = down; down = null;
  if (inLink(t)) return;
  var dx = x - d.x, dy = y - d.y;
  if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) { if (dx < 0) next(); else prev(); return; } // finger moves left = forward (RTL)
  if (Math.sqrt(dx * dx + dy * dy) < 14) { var r = stage.getBoundingClientRect(); var g = scenes[cur].g, inPortal = false;
    if (g) { var lx = x - r.left - g.cx, ly = y - r.top - g.cy; inPortal = Math.abs(lx) < g.w / 2 * 1.25 && Math.abs(ly) < g.h / 2 * 1.15; }
    if (!inPortal && x - r.left > r.width * .74) prev(); else next(); }
}
if (window.PointerEvent) {
  stage.addEventListener('pointerdown', function (e) { onDown(e.clientX, e.clientY, e.target); });
  stage.addEventListener('pointercancel', function () { down = null; });
  stage.addEventListener('pointerup', function (e) { onUp(e.clientX, e.clientY, e.target); });
} else { // very old browsers
  var lastTouch = 0;
  stage.addEventListener('touchstart', function (e) { var t = e.changedTouches[0]; lastTouch = Date.now(); onDown(t.clientX, t.clientY, e.target); });
  stage.addEventListener('touchend', function (e) { var t = e.changedTouches[0]; onUp(t.clientX, t.clientY, e.target); });
  stage.addEventListener('mousedown', function (e) { if (Date.now() - lastTouch > 700) onDown(e.clientX, e.clientY, e.target); });
  stage.addEventListener('mouseup', function (e) { if (Date.now() - lastTouch > 700) onUp(e.clientX, e.clientY, e.target); });
}
window.addEventListener('keydown', function (e) {
  var a = document.activeElement, onLink = a && a.tagName === 'A';
  if (onLink && (e.key === 'Enter' || e.key === ' ')) return;
  var k = e.key;
  if (k === 'ArrowLeft' || k === ' ' || k === 'Enter' || k === 'PageDown') { e.preventDefault(); next(); }
  else if (k === 'ArrowRight' || k === 'Backspace' || k === 'PageUp') { e.preventDefault(); prev(); }
});
function hashIdx() { var m = /^#s([1-7])$/.exec(location.hash); return m ? +m[1] - 1 : -1; }
window.addEventListener('hashchange', function () { var i = hashIdx(); if (i >= 0 && i !== cur && !busy) { busy = true; Promise.all([ensure(cur), ensure(i)]).then(function () { fade(i); }); } });
window.addEventListener('resize', layout);
if (window.ResizeObserver) new ResizeObserver(layout).observe(stage);
document.addEventListener('dragstart', function (e) { e.preventDefault(); });

// ---------- boot ----------
if (DEBUG) { var ds = document.createElement('div'); ds.className = 'dbgs'; ds.style.cssText = 'top:calc(var(--st) + 3.4*var(--u));bottom:calc(var(--sb) + 3.4*var(--u));left:calc(var(--sl) + 3.4*var(--u));right:calc(var(--sr) + 3.4*var(--u));z-index:50'; stage.appendChild(ds); }
layout();
var start = Math.max(0, hashIdx());
rest(start);
requestAnimationFrame(tick);
function wait(p, ms) { return Promise.race([Promise.resolve(p).then(function () {}, function () {}), new Promise(function (r) { setTimeout(r, ms); })]); }
function reveal() {
  if (window.__ready) return; window.__ready = true;
  try { layout(); } catch (e) {}
  stage.classList.add('ready');
  setTimeout(function () { ensure((cur + 1) % N); ensure((cur + N - 1) % N); }, 300);
}
var fontsP = wait(document.fonts && document.fonts.ready, 2200);
wait(Promise.all([fontsP, ensure(start)]), 2400).then(reveal);
setTimeout(reveal, 2600); // never stay invisible
window.__degrade = function () { FADE = true; REDUCED = true; anim = null; busy = false; try { rest(cur); } catch (e) {} stage.classList.add('ready'); window.__ready = true; };
function preview(o, p) { if (o === 'end') { rest(cur); return; } anim = null; busy = false; rest(cur); var A = scenes[o === 'wrap' ? 0 : o], B = o === 'wrap' ? scenes[N - 1] : scenes[o + 1]; var tr = startTr(A, B); tr.rev = false; render(tr, p); }
window.__nav = { preview: preview, next: next, prev: prev, go: go, cur: function () { return cur; }, busy: function () { return busy; }, scenes: scenes };
})();
