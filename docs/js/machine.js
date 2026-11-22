/* ═══════════════════════════════════════════════════════════════
   bkmontgomery.dev — machine.js
   Every behaviour here is an enhancement. With JS disabled the page
   renders complete: cards visible, gauge at its final reading.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ─── 1. Synthesised audio ────────────────────────────────────
     No files, no network. Oscillators and a noise buffer only.
     Muted until the operator asks for it; the choice persists.   */

  var Sfx = (function () {
    var ctx = null, on = false;

    try { on = localStorage.getItem('bkm-sound') === 'on'; } catch (e) {}

    function context() {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }

    function tone(freq, dur, type, gain, sweepTo) {
      var c = context(); if (!c) return;
      var osc = c.createOscillator(), amp = c.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (sweepTo) osc.frequency.exponentialRampToValueAtTime(sweepTo, c.currentTime + dur);
      amp.gain.setValueAtTime(0.0001, c.currentTime);
      amp.gain.exponentialRampToValueAtTime(gain || 0.05, c.currentTime + 0.006);
      amp.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      osc.connect(amp); amp.connect(c.destination);
      osc.start(); osc.stop(c.currentTime + dur + 0.02);
    }

    function hiss(dur, gain) {
      var c = context(); if (!c) return;
      var frames = Math.floor(c.sampleRate * dur);
      var buf = c.createBuffer(1, frames, c.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < frames; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
      }
      var src = c.createBufferSource(); src.buffer = buf;
      var filt = c.createBiquadFilter();
      filt.type = 'bandpass'; filt.frequency.value = 2400; filt.Q.value = 0.8;
      var amp = c.createGain(); amp.gain.value = gain || 0.05;
      src.connect(filt); filt.connect(amp); amp.connect(c.destination);
      src.start();
    }

    var voices = {
      tick:  function () { tone(880, 0.03, 'square', 0.022); },
      clunk: function () { tone(150, 0.09, 'sawtooth', 0.05, 70); },
      ratchet: function () {
        for (var i = 0; i < 4; i++) {
          setTimeout(function () { tone(620 + Math.random() * 260, 0.025, 'square', 0.02); }, i * 42);
        }
      },
      ding:  function () { tone(1320, 0.28, 'sine', 0.06); tone(1980, 0.2, 'sine', 0.025); },
      steam: function () { hiss(0.75, 0.05); tone(90, 0.5, 'sine', 0.05, 210); }
    };

    return {
      play: function (name) { if (on && voices[name]) { try { voices[name](); } catch (e) {} } },
      isOn: function () { return on; },
      toggle: function () {
        on = !on;
        try { localStorage.setItem('bkm-sound', on ? 'on' : 'off'); } catch (e) {}
        if (on) { context(); voices.ratchet(); }
        return on;
      }
    };
  })();

  var toggle = document.getElementById('soundToggle');
  if (toggle) {
    var label = toggle.querySelector('.sound__label');
    var paint = function () {
      var on = Sfx.isOn();
      toggle.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (label) label.textContent = on ? 'Sound on' : 'Sound off';
    };
    paint();
    toggle.addEventListener('click', function () { Sfx.toggle(); paint(); });
  }

  /* ─── 2. Boot overlay ─────────────────────────────────────────
     Additive layer on top of a page that is already readable.
     Plays once per tab, capped at 1.8s, dismissible by anything. */

  var boot = document.getElementById('boot');
  if (boot && !reduced) {
    var seen = false;
    try { seen = sessionStorage.getItem('bkm-boot') === '1'; } catch (e) {}

    if (!seen) {
      boot.hidden = false;
      try { sessionStorage.setItem('bkm-boot', '1'); } catch (e) {}

      // No scroll lock: it would remove the desktop scrollbar and shift the
      // page ~15px when released. Scrolling dismisses the overlay anyway.
      var closed = false;
      var close = function () {
        if (closed) return;
        closed = true;
        boot.classList.add('is-done');
        Sfx.play('steam');
        setTimeout(function () { boot.hidden = true; }, 520);
      };

      var timer = setTimeout(close, 1800);
      var bail = function () { clearTimeout(timer); close(); };
      var skip = document.getElementById('bootSkip');
      if (skip) skip.addEventListener('click', bail);
      ['keydown', 'wheel', 'touchstart'].forEach(function (ev) {
        window.addEventListener(ev, bail, { once: true, passive: true });
      });
    }
  }

  /* ─── 3. Gauge: ticks, needle, counter ────────────────────── */

  var STARS = 605, SCALE = 700, SPAN = 240, START = -120;

  var tickGroup = document.getElementById('tickGroup');
  if (tickGroup) {
    var ns = 'http://www.w3.org/2000/svg';
    for (var i = 0; i <= 28; i++) {
      var major = i % 4 === 0;
      var deg = START + (SPAN / 28) * i;
      var rad = (deg - 90) * Math.PI / 180;
      var r1 = major ? 72 : 78, r2 = 86;
      var line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', (100 + Math.cos(rad) * r1).toFixed(2));
      line.setAttribute('y1', (100 + Math.sin(rad) * r1).toFixed(2));
      line.setAttribute('x2', (100 + Math.cos(rad) * r2).toFixed(2));
      line.setAttribute('y2', (100 + Math.sin(rad) * r2).toFixed(2));
      // last quarter of the dial is the red zone, as any honest gauge has
      line.setAttribute('class', i >= 24 ? 'tick--red' : (major ? 'tick--major' : 'tick--minor'));
      tickGroup.appendChild(line);
    }
  }

  var gauge = document.getElementById('gauge');
  var counter = document.getElementById('starCount');

  /* Count from 0 to target. t0 is seeded on the first rAF callback, not from
     performance.now() — a frame timestamp can precede it and drive p negative. */
  function animateNumber(el, target, dur) {
    var t0 = null, settled = false;
    var settle = function () { settled = true; el.textContent = target; };

    // If rAF is throttled (backgrounded tab) the count would otherwise strand
    // on a wrong number. This guarantees the true figure always lands.
    var net = setTimeout(settle, dur + 400);

    el.textContent = '0';
    requestAnimationFrame(function step(ts) {
      if (settled) return;
      if (t0 === null) t0 = ts;
      var p = Math.max(0, Math.min((ts - t0) / dur, 1));
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
      else { clearTimeout(net); settle(); }
    });
  }

  function runGauge() {
    if (reduced) return;                 // needle already rests at the reading
    if (gauge) {
      gauge.classList.add('is-armed');   // wind back to zero, no transition
      // Two frames so the zero position paints before the class is dropped;
      // otherwise the browser coalesces both states and skips the sweep.
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { gauge.classList.remove('is-armed'); });
      });
    }
    if (counter) animateNumber(counter, STARS, 2100);
  }

  /* ─── 4. Scroll reveal + counters + pressure line ─────────── */

  // The stats plates are observed (to trigger their counters) but never faded:
  // they are above the fold, so a fade buys nothing and risks leaving the
  // headline figures dim if the transition is interrupted.
  var FADE = '.card, .lamp, .specs, .sechead';
  var revealables = document.querySelectorAll(FADE + ', .plates > div');
  if ('IntersectionObserver' in window && !reduced) {
    Array.prototype.forEach.call(revealables, function (el) {
      if (el.matches(FADE)) el.classList.add('reveal');
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        el.classList.add('is-in');
        io.unobserve(el);
        // Once the fade has had its 600ms, drop the class that set opacity:0.
        // Visibility must not depend on a transition actually completing.
        setTimeout(function () { el.classList.remove('reveal'); }, 700);
        var dd = el.querySelector('dd[data-count]');
        if (dd) countUp(dd);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
    Array.prototype.forEach.call(revealables, function (el) { io.observe(el); });

    // Last resort: if the observer never fires, strip the class outright so
    // nothing can be left hidden by an enhancement.
    setTimeout(function () {
      Array.prototype.forEach.call(revealables, function (el) {
        if (!el.classList.contains('reveal')) return;
        el.classList.remove('reveal');
        var dd = el.querySelector('dd[data-count]');
        if (dd) dd.textContent = dd.getAttribute('data-count');
      });
    }, 3000);
  }

  function countUp(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    if (isNaN(target) || reduced) return;
    animateNumber(el, target, 1100);
  }

  var pipeFill = document.getElementById('pipeFill');
  if (pipeFill) {
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        pipeFill.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
        ticking = false;
      });
    }, { passive: true });
  }

  /* ─── 5. Filters ──────────────────────────────────────────── */

  var filters = document.getElementById('filters');
  var cards = document.querySelectorAll('.grid .card');
  var empty = document.getElementById('gridEmpty');

  if (filters) {
    filters.addEventListener('click', function (ev) {
      var btn = ev.target.closest('.chip');
      if (!btn) return;
      var want = btn.getAttribute('data-filter');

      Array.prototype.forEach.call(filters.querySelectorAll('.chip'), function (c) {
        var on = c === btn;
        c.classList.toggle('is-on', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });

      var shown = 0;
      Array.prototype.forEach.call(cards, function (card) {
        var tags = (card.getAttribute('data-tags') || '').split(' ');
        var show = want === 'all' || tags.indexOf(want) !== -1;
        card.classList.toggle('is-hidden', !show);
        if (show) shown++;
      });

      // The "Yes." banner is a Makefile project and carries no tags — leaving
      // it on screen under a language filter would read as a bug.
      var lamp = document.querySelector('.lamp');
      if (lamp) lamp.classList.toggle('is-hidden', want !== 'all');

      if (empty) empty.hidden = shown !== 0;
      Sfx.play('ratchet');
    });
  }

  /* ─── 6. Copy buttons ─────────────────────────────────────── */

  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest('.copy');
    if (!btn) return;
    ev.preventDefault();
    var text = btn.getAttribute('data-copy') || '';
    var done = function () {
      var was = btn.textContent;
      btn.textContent = 'Copied';
      btn.classList.add('is-done');
      Sfx.play('ding');
      setTimeout(function () { btn.textContent = was; btn.classList.remove('is-done'); }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { btn.textContent = 'Copy failed'; });
    } else {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { btn.textContent = 'Copy failed'; }
      document.body.removeChild(ta);
    }
  });

  /* ─── 7. Mechanical hover ticks ───────────────────────────── */

  Array.prototype.forEach.call(cards, function (card) {
    card.addEventListener('mouseenter', function () { Sfx.play('tick'); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('.btn'), function (b) {
    b.addEventListener('mousedown', function () { Sfx.play('clunk'); });
  });

  /* ─── 8. Ambient embers ───────────────────────────────────── */

  var canvas = document.getElementById('fx');
  if (canvas && !reduced && canvas.getContext) {
    var ctx2d = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0, motes = [], raf = null, running = false;

    function size() {
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    }

    function seed() {
      // particle budget scales with viewport so phones stay smooth
      var n = Math.max(18, Math.min(70, Math.round(W / 22)));
      motes = [];
      for (var i = 0; i < n; i++) {
        motes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: Math.random() * 1.6 + 0.4,
          vy: -(Math.random() * 0.28 + 0.06),
          vx: (Math.random() - 0.5) * 0.16,
          a: Math.random() * 0.5 + 0.12,
          hot: Math.random() > 0.72
        });
      }
    }

    function frame() {
      ctx2d.clearRect(0, 0, W, H);
      for (var i = 0; i < motes.length; i++) {
        var m = motes[i];
        m.y += m.vy; m.x += m.vx;
        if (m.y < -6) { m.y = H + 6; m.x = Math.random() * W; }
        if (m.x < -6) m.x = W + 6;
        if (m.x > W + 6) m.x = -6;
        ctx2d.beginPath();
        ctx2d.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx2d.fillStyle = m.hot
          ? 'rgba(255, 90, 31, ' + m.a + ')'
          : 'rgba(201, 146, 47, ' + (m.a * 0.75) + ')';
        ctx2d.fill();
      }
      raf = requestAnimationFrame(frame);
    }

    function start() { if (!running) { running = true; frame(); } }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); }

    size();
    start();

    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt); rt = setTimeout(size, 180);
    }, { passive: true });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });
  }

  /* ─── 9. Kick off ─────────────────────────────────────────── */

  if (reduced) {
    runGauge();
  } else {
    // let the boot overlay clear the stage first
    setTimeout(runGauge, boot && !boot.hidden ? 1400 : 250);
  }
})();
