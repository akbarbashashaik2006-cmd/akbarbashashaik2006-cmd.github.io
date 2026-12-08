/* =========================================================
   SK AKBAR BASHA — cinematic portfolio · script.js
   Vanilla JS + GSAP/ScrollTrigger + Lenis (CDN)
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const html = document.documentElement;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

  /* ---------------------------------------------------------
     ENV
     --------------------------------------------------------- */
  const env = {
    touch: matchMedia('(hover: none), (pointer: coarse)').matches,
    mobile: matchMedia('(max-width: 640px)').matches,
    compact: matchMedia('(max-width: 1024px)').matches,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    dpr: Math.min(window.devicePixelRatio || 1, matchMedia('(max-width: 640px)').matches ? 1.5 : 1.75),
  };

  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  if (env.reduced) html.classList.add('reduced');

  /* Without GSAP: show everything statically and bail out gracefully. */
  if (!hasGSAP) {
    html.classList.remove('js');
    html.classList.add('is-ready');
    window.__siteReady = true;
    document.addEventListener('DOMContentLoaded', () => initStaticFallback());
    if (document.readyState !== 'loading') initStaticFallback();
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: 'expo.out', duration: 1.2 });

  let lenis = null;
  const fields = [];   // procedural neural canvases
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  /* ---------------------------------------------------------
     SPLIT TEXT (chars / words, optional masks)
     --------------------------------------------------------- */
  function split(el, { chars = false, mask = false } = {}) {
    if (el._split) return el._split;
    const out = { words: [], chars: [] };
    if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((tok) => {
            if (!tok) return;
            if (/^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span');
            w.className = 'sw';
            w.setAttribute('aria-hidden', 'true');
            if (chars) {
              Array.from(tok).forEach((ch) => {
                const c = document.createElement('span');
                c.className = 'sc';
                c.textContent = ch;
                w.appendChild(c);
                out.chars.push(c);
              });
            } else {
              w.textContent = tok;
            }
            out.words.push(w);
            if (mask) {
              const m = document.createElement('span');
              m.className = 'smask';
              m.appendChild(w);
              frag.appendChild(m);
            } else frag.appendChild(w);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') {
          walk(n);
        }
      });
    };
    walk(el);
    el._split = out;
    return out;
  }

  /* ---------------------------------------------------------
     SCRAMBLE TEXT
     --------------------------------------------------------- */
  const GLYPHS = '!<>-_\\/[]{}—=+*^?#01ABCDEFXYZ';
  function scramble(el, duration = 0.8) {
    const final = el.dataset.text || (el.dataset.text = el.textContent);
    const len = final.length;
    const state = { p: 0 };
    gsap.killTweensOf(state);
    return gsap.to(state, {
      p: 1, duration, ease: 'none',
      onUpdate() {
        const reveal = Math.floor(state.p * len);
        let s = '';
        for (let i = 0; i < len; i++) {
          if (i < reveal || final[i] === ' ') s += final[i];
          else s += GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        el.textContent = s;
      },
      onComplete() { el.textContent = final; },
    });
  }

  /* ---------------------------------------------------------
     LENIS
     --------------------------------------------------------- */
  function initLenis() {
    if (env.reduced || typeof window.Lenis === 'undefined') return;
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 1, smoothWheel: true, syncTouch: false });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }

  function scrollToTarget(sel) {
    const el = $(sel);
    if (!el) return;
    let y = el;
    // pinned "contact": land at the end of its pin, where the CTA is fully resolved
    if (sel === '#contact') {
      const st = ScrollTrigger.getById('contact-pin');
      if (st) y = st.end - 2;
    }
    if (lenis) lenis.scrollTo(y, { duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else {
      const top = typeof y === 'number' ? y : y.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top, behavior: env.reduced ? 'auto' : 'smooth' });
    }
  }

  /* ---------------------------------------------------------
     MEDIA: VIDEO SCRUBBER
     --------------------------------------------------------- */
  class VideoScrubber {
    constructor(video, scene) {
      this.v = video;
      this.scene = scene;
      this.ready = false;
      this.target = 0;
      this.cur = 0;
      this.duration = 0;
    }
    load() {
      const v = this.v;
      const list = [];
      if (env.mobile && v.dataset.mobile) list.push(v.dataset.mobile);
      if (v.dataset.desktop) list.push(v.dataset.desktop);
      return new Promise((resolve) => {
        const next = () => {
          const src = list.shift();
          if (!src) { v.removeAttribute('src'); resolve(false); return; }
          const onMeta = () => { cleanup(); this.onReady(); resolve(true); };
          const onErr = () => { cleanup(); next(); };
          const cleanup = () => { v.removeEventListener('loadedmetadata', onMeta); v.removeEventListener('error', onErr); };
          v.addEventListener('loadedmetadata', onMeta);
          v.addEventListener('error', onErr);
          v.src = src;
          v.load();
        };
        next();
      });
    }
    onReady() {
      this.ready = true;
      this.duration = this.v.duration || 10;
      this.v.pause();
      this.scene.classList.add('has-media');
      // iOS needs a user-gesture "prime" before seeking paints frames
      const prime = () => { this.v.play().then(() => this.v.pause()).catch(() => {}); };
      window.addEventListener('touchstart', prime, { once: true, passive: true });
      gsap.ticker.add(() => this.tick());
    }
    set(p) { this.target = clamp(p) * Math.max(0, this.duration - 0.05); }
    tick() {
      if (!this.ready) return;
      this.cur = lerp(this.cur, this.target, 0.16);
      if (Math.abs(this.v.currentTime - this.cur) > 0.016 && !this.v.seeking) {
        try { this.v.currentTime = this.cur; } catch (e) { /* noop */ }
      }
    }
  }

  /* ---------------------------------------------------------
     MEDIA: IMAGE SEQUENCE (canvas)
     --------------------------------------------------------- */
  class FrameSequence {
    constructor(canvas, scene) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.scene = scene;
      this.count = parseInt(canvas.dataset.count, 10) || 120;
      this.base = (env.mobile && canvas.dataset.mobile) || canvas.dataset.desktop;
      this.frames = new Array(this.count);
      this.idx = 0;
      this.ready = false;
    }
    url(i) { return `${this.base}${String(i + 1).padStart(3, '0')}.webp`; }
    loadOne(i) {
      return new Promise((res) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => { this.frames[i] = img; res(true); };
        img.onerror = () => res(false);
        img.src = this.url(i);
      });
    }
    async load() {
      const ok = await this.loadOne(0);
      if (!ok) return false;
      this.ready = true;
      this.scene.classList.add('has-media');
      this.resize();
      this.draw();
      // key frames first, then fill in the rest
      const keys = [Math.round(this.count * .25), Math.round(this.count * .5), Math.round(this.count * .75), this.count - 1];
      await Promise.all(keys.map((k) => this.loadOne(k)));
      for (let i = 1; i < this.count; i += 6) {
        await Promise.all(Array.from({ length: 6 }, (_, j) => i + j).filter((k) => k < this.count && !this.frames[k]).map((k) => this.loadOne(k)));
        this.draw();
      }
      return true;
    }
    resize() {
      const r = this.c.getBoundingClientRect();
      this.c.width = Math.round(r.width * env.dpr);
      this.c.height = Math.round(r.height * env.dpr);
      this.draw();
    }
    set(p) {
      const i = Math.round(clamp(p) * (this.count - 1));
      if (i !== this.idx) { this.idx = i; this.draw(); }
    }
    nearest(i) {
      for (let d = 0; d < this.count; d++) {
        if (this.frames[i - d]) return this.frames[i - d];
        if (this.frames[i + d]) return this.frames[i + d];
      }
      return null;
    }
    draw() {
      if (!this.ready) return;
      const img = this.nearest(this.idx);
      if (!img) return;
      const { width: cw, height: ch } = this.c;
      const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      this.ctx.clearRect(0, 0, cw, ch);
      this.ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    }
  }

  /* ---------------------------------------------------------
     PROCEDURAL NEURAL FIELD (fallback + ambience)
     modes: brain (hero) · panels (builder) · tunnel (network)
     --------------------------------------------------------- */
  const CY = [0, 229, 255], EB = [47, 123, 255], ICE = [232, 247, 255];
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  function makeGlow(size, color) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, rgba(ICE, 1));
    grd.addColorStop(0.18, rgba(color, 0.9));
    grd.addColorStop(0.5, rgba(color, 0.18));
    grd.addColorStop(1, rgba(color, 0));
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    return c;
  }
  const GLOW_C = makeGlow(64, CY);
  const GLOW_B = makeGlow(64, EB);

  // deterministic random so the composition is stable across reloads
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  class NeuralField {
    constructor(canvas, scene) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.scene = scene;
      this.mode = canvas.dataset.mode;
      this.p = 0;
      this.t = 0;
      this.visible = true;
      this.dirty = true;
      this.w = this.h = 0;
      this.resize();
      this['init_' + this.mode]();
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }, { rootMargin: '100px' }).observe(canvas);
      }
    }
    get suppressed() { return this.scene.classList.contains('has-media'); }
    resize() {
      const r = this.c.getBoundingClientRect();
      this.w = Math.max(1, r.width);
      this.h = Math.max(1, r.height);
      this.c.width = Math.round(this.w * env.dpr);
      this.c.height = Math.round(this.h * env.dpr);
      this.ctx.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
      this.dirty = true;
    }
    set(p) { if (Math.abs(p - this.p) > 1e-4) { this.p = p; this.dirty = true; } }
    tick(dt) {
      if (!this.visible || this.suppressed) return;
      if (env.reduced && !this.dirty) return;
      if (!env.reduced) this.t += dt;
      this.dirty = false;
      this['draw_' + this.mode]();
    }
    background(cx, cy, r, a = 0.22) {
      const g = this.ctx;
      g.fillStyle = '#03050A';
      g.fillRect(0, 0, this.w, this.h);
      const grd = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      grd.addColorStop(0, `rgba(16,40,90,${a})`);
      grd.addColorStop(0.45, `rgba(10,22,52,${a * 0.7})`);
      grd.addColorStop(1, 'rgba(3,5,10,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, this.w, this.h);
    }
    initDust(n) {
      this.dust = Array.from({ length: n }, () => ({ x: rnd(), y: rnd(), z: 0.2 + rnd() * 0.8, s: 0.3 + rnd() * 0.7 }));
    }
    drawDust(speed = 0.012, par = 30) {
      const g = this.ctx;
      for (const d of this.dust) {
        const y = ((d.y - this.t * speed * d.z) % 1 + 1) % 1;
        const x = d.x * this.w + pointer.x * par * d.z;
        const yy = y * this.h + pointer.y * par * 0.6 * d.z;
        g.fillStyle = rgba(ICE, 0.12 + d.z * 0.35);
        g.fillRect(x, yy, d.s * 1.6 * d.z + 0.4, d.s * 1.6 * d.z + 0.4);
      }
    }

    /* ---------- HERO: rotating neural "brain" ---------- */
    init_brain() {
      seed = 11;
      const N = env.mobile ? 230 : 460;
      const pts = [];
      for (let i = 0; i < N; i++) {
        let x = gauss(), y = gauss(), z = gauss();
        const m = Math.hypot(x, y, z) || 1;
        x /= m; y /= m; z /= m;
        const side = i % 2 ? 1 : -1;
        let r = 0.72 + 0.28 * Math.sqrt(rnd());
        r *= 1 + 0.07 * Math.sin(y * 9 + z * 7) * Math.cos(x * 5);
        pts.push({
          x: side * (0.04 + Math.abs(x) * 0.6 * r),
          y: y * 0.48 * r - 0.02,
          z: z * 0.56 * r,
          big: rnd() < 0.08,
          ph: rnd() * Math.PI * 2,
        });
      }
      const edges = [];
      const thr = env.mobile ? 0.24 : 0.19;
      for (let i = 0; i < N; i++) {
        const near = [];
        for (let j = i + 1; j < N; j++) {
          const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y, pts[i].z - pts[j].z);
          if (d < thr) near.push([j, d]);
        }
        near.sort((a, b) => a[1] - b[1]).slice(0, 3).forEach(([j]) => edges.push([i, j]));
      }
      this.pts = pts;
      this.proj = pts.map(() => ({ x: 0, y: 0, z: 0, a: 0 }));
      this.edges = edges;
      this.pulses = Array.from({ length: env.mobile ? 24 : 54 }, () => ({ e: (rnd() * edges.length) | 0, t: rnd(), s: 0.25 + rnd() * 0.6 }));
      this.initDust(env.mobile ? 50 : 110);
    }
    draw_brain() {
      const g = this.ctx, w = this.w, h = this.h, p = this.p;
      const cx = w * 0.5 + pointer.x * 14;
      const cy = h * (env.mobile ? 0.44 : 0.5) + pointer.y * 10;
      const flare = Math.exp(-Math.pow((p - 0.7) / 0.08, 2));        // node flare at ~70%
      const zoom = 1 + p * 1.25;
      const unit = Math.min(w, h * 1.25) * 0.55 * zoom;
      this.background(cx, cy, Math.max(w, h) * 0.6, 0.28 + flare * 0.2);
      this.drawDust(0.01, 26);

      const ry = this.t * 0.1 + pointer.x * 0.35 + p * 1.2;
      const rx = -0.12 + pointer.y * 0.18;
      const sy = Math.sin(ry), cyR = Math.cos(ry), sx = Math.sin(rx), cxR = Math.cos(rx);
      const F = 2.6;
      for (let i = 0; i < this.pts.length; i++) {
        const q = this.pts[i];
        let x = q.x * cyR + q.z * sy;
        let z = -q.x * sy + q.z * cyR;
        let y = q.y * cxR - z * sx;
        z = q.y * sx + z * cxR;
        const s = F / (F - z);
        const o = this.proj[i];
        o.x = cx + x * unit * s;
        o.y = cy + y * unit * s;
        o.z = z;
        o.a = clamp(0.18 + (z + 0.6) * 0.75, 0.08, 1);
      }

      // edges in 3 depth buckets
      g.lineWidth = 0.7;
      for (let b = 0; b < 3; b++) {
        g.beginPath();
        for (const [i, j] of this.edges) {
          const a = (this.proj[i].a + this.proj[j].a) * 0.5;
          const bucket = a < 0.4 ? 0 : a < 0.75 ? 1 : 2;
          if (bucket !== b) continue;
          g.moveTo(this.proj[i].x, this.proj[i].y);
          g.lineTo(this.proj[j].x, this.proj[j].y);
        }
        g.strokeStyle = rgba(b === 2 ? CY : EB, [0.08, 0.16, 0.32][b] * (1 + flare * 1.2));
        g.stroke();
      }

      // nodes
      for (let i = 0; i < this.pts.length; i++) {
        const o = this.proj[i], q = this.pts[i];
        const tw = 0.6 + 0.4 * Math.sin(this.t * 2 + q.ph);
        if (q.big) {
          const s = (10 + o.a * 14) * (1 + flare * 0.8) * tw;
          g.globalAlpha = o.a * 0.9;
          g.drawImage(GLOW_C, o.x - s / 2, o.y - s / 2, s, s);
        } else {
          g.globalAlpha = o.a * (0.55 + flare * 0.4);
          g.fillStyle = rgba(ICE, 1);
          const s = 0.8 + o.a * 1.4;
          g.fillRect(o.x - s / 2, o.y - s / 2, s, s);
        }
      }
      // pulses travelling along synapses
      for (const pl of this.pulses) {
        pl.t += pl.s * 0.016 * (env.reduced ? 0 : 1);
        if (pl.t > 1) { pl.t = 0; pl.e = (rnd() * this.edges.length) | 0; }
        const [i, j] = this.edges[pl.e];
        const a = this.proj[i], b = this.proj[j];
        const x = lerp(a.x, b.x, pl.t), y = lerp(a.y, b.y, pl.t);
        const s = 10 + 8 * flare;
        g.globalAlpha = Math.min(a.a, b.a);
        g.drawImage(GLOW_C, x - s / 2, y - s / 2, s, s);
      }
      g.globalAlpha = 1;
    }

    /* ---------- BUILDER: orbiting holographic panels ---------- */
    init_panels() {
      seed = 23;
      const types = ['graph', 'xray', 'code', 'chart', 'bars', 'pipeline', 'graph', 'code', 'chart', 'xray', 'pipeline', 'bars'];
      const n = env.mobile ? 8 : 12;
      this.panels = Array.from({ length: n }, (_, i) => ({
        a: (i / n) * Math.PI * 2 + rnd() * 0.2,
        y: (i % 3 - 1) * 0.42 + (rnd() - 0.5) * 0.12,
        r: 1 + (rnd() - 0.5) * 0.25,
        type: types[i % types.length],
        bob: rnd() * Math.PI * 2,
        w: 300 + rnd() * 80,
        h: 190 + rnd() * 40,
        seed: (rnd() * 1000) | 0,
      }));
      this.initDust(env.mobile ? 40 : 90);
    }
    draw_panels() {
      const g = this.ctx, w = this.w, h = this.h, p = this.p;
      const cx = env.mobile ? w * 0.5 : w * 0.62;
      const cy = h * (env.mobile ? 0.38 : 0.5);
      this.background(cx, cy, Math.max(w, h) * 0.55, 0.3);
      this.drawDust(0.008, 18);

      // desk glow / horizon
      const hz = cy + h * 0.28;
      const hg = g.createLinearGradient(0, hz - 1, 0, hz + 60);
      hg.addColorStop(0, rgba(CY, 0.35));
      hg.addColorStop(1, rgba(CY, 0));
      g.fillStyle = hg;
      g.fillRect(cx - w * 0.35, hz, w * 0.7, 60);
      g.fillStyle = rgba(CY, 0.6);
      g.fillRect(cx - w * 0.3, hz, w * 0.6, 1);

      // central core (where the builder sits)
      const core = 120 + Math.sin(this.t * 1.5) * 8;
      g.globalAlpha = 0.5;
      g.drawImage(GLOW_B, cx - core, cy - core, core * 2, core * 2);
      g.globalAlpha = 1;

      const theta = -0.9 + p * 1.8 + this.t * 0.04 + pointer.x * 0.15;
      const R = Math.min(w, h * 1.6) * (env.mobile ? 0.55 : 0.42);
      const D = 2.4;
      const list = this.panels.map((pn) => {
        const ang = pn.a + theta;
        const x = Math.sin(ang) * pn.r;
        const z = Math.cos(ang) * pn.r;
        const s = D / (D - z);
        return { pn, ang, z, s, sx: cx + x * R * s, sy: cy + (pn.y + Math.sin(this.t * 0.8 + pn.bob) * 0.02) * R * s * 1.1 };
      }).sort((a, b) => a.z - b.z);

      for (const it of list) {
        const { pn, ang, z, s } = it;
        const facing = Math.cos(ang);
        const alpha = clamp(0.15 + (z + 1) * 0.42, 0.06, 1);
        const sc = s * (env.mobile ? 0.55 : 0.8) * (1 + p * 0.15);
        g.save();
        g.translate(it.sx, it.sy);
        g.transform(sc * Math.max(0.12, Math.abs(facing)), -Math.sin(ang) * 0.12 * sc, 0, sc, 0, 0);
        g.globalAlpha = alpha;
        this.panel(g, pn, facing < 0);
        g.restore();
      }
      g.globalAlpha = 1;
    }
    panel(g, pn, back) {
      const W = pn.w, H = pn.h, x0 = -W / 2, y0 = -H / 2, t = this.t;
      // glass
      const grd = g.createLinearGradient(x0, y0, x0 + W, y0 + H);
      grd.addColorStop(0, 'rgba(20,60,120,.28)');
      grd.addColorStop(1, 'rgba(8,20,48,.12)');
      g.fillStyle = grd;
      g.strokeStyle = rgba(CY, back ? 0.18 : 0.55);
      g.lineWidth = 1;
      if (g.roundRect) { g.beginPath(); g.roundRect(x0, y0, W, H, 10); } else { g.beginPath(); g.rect(x0, y0, W, H); }
      g.fill(); g.stroke();
      if (back) return;
      // header
      g.fillStyle = rgba(CY, 0.5);
      g.fillRect(x0 + 12, y0 + 12, 6, 6);
      g.fillStyle = rgba(ICE, 0.25);
      g.fillRect(x0 + 24, y0 + 13, 60, 4);
      g.fillStyle = rgba(CY, 0.15);
      g.fillRect(x0, y0 + 28, W, 1);
      const ix = x0 + 14, iy = y0 + 40, iw = W - 28, ih = H - 54;
      g.strokeStyle = rgba(CY, 0.8);
      g.fillStyle = rgba(CY, 0.8);
      switch (pn.type) {
        case 'graph': {
          const nodes = [[0.1, 0.5], [0.35, 0.2], [0.35, 0.8], [0.62, 0.35], [0.62, 0.7], [0.9, 0.5]];
          const links = [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 5], [1, 4]];
          g.lineWidth = 1;
          g.strokeStyle = rgba(EB, 0.7);
          g.beginPath();
          links.forEach(([a, b]) => { g.moveTo(ix + nodes[a][0] * iw, iy + nodes[a][1] * ih); g.lineTo(ix + nodes[b][0] * iw, iy + nodes[b][1] * ih); });
          g.stroke();
          const k = Math.floor(t * 1.2 + pn.seed) % links.length;
          const lt = (t * 1.2 + pn.seed) % 1;
          const [a, b] = links[k];
          const mx = lerp(nodes[a][0], nodes[b][0], lt), my = lerp(nodes[a][1], nodes[b][1], lt);
          g.drawImage(GLOW_C, ix + mx * iw - 9, iy + my * ih - 9, 18, 18);
          nodes.forEach(([nx, ny], i) => {
            g.beginPath(); g.arc(ix + nx * iw, iy + ny * ih, i === 0 || i === 5 ? 7 : 5, 0, Math.PI * 2);
            g.fillStyle = '#061027'; g.fill(); g.strokeStyle = rgba(CY, 0.9); g.stroke();
          });
          break;
        }
        case 'xray': {
          g.strokeStyle = rgba(ICE, 0.2);
          g.lineWidth = 2;
          for (let i = 0; i < 5; i++) {
            const yy = iy + 14 + i * (ih / 6);
            g.beginPath(); g.ellipse(ix + iw * 0.5, yy + 10, iw * 0.32, 12, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
          }
          g.fillStyle = rgba(ICE, 0.12); g.fillRect(ix + iw * 0.5 - 4, iy, 8, ih);
          const hs = 70 + Math.sin(t * 2 + pn.seed) * 8;
          g.globalCompositeOperation = 'lighter';
          g.drawImage(GLOW_C, ix + iw * 0.66 - hs / 2, iy + ih * 0.62 - hs / 2, hs, hs);
          g.globalCompositeOperation = 'source-over';
          g.setLineDash([5, 4]); g.strokeStyle = rgba(CY, 0.9); g.lineWidth = 1.2;
          g.strokeRect(ix + iw * 0.52, iy + ih * 0.38, iw * 0.3, ih * 0.46);
          g.setLineDash([]);
          break;
        }
        case 'code': {
          const lines = 9;
          for (let i = 0; i < lines; i++) {
            const off = (i * 37 + pn.seed) % 7;
            const len = 0.25 + ((i * 53 + pn.seed) % 60) / 100;
            g.fillStyle = i === (Math.floor(t * 2) % lines) ? rgba(CY, 0.9) : rgba(i % 3 ? ICE : EB, i % 3 ? 0.3 : 0.7);
            g.fillRect(ix + off * 8, iy + i * (ih / lines), iw * len * 0.8, 4);
          }
          break;
        }
        case 'chart': {
          g.strokeStyle = rgba(ICE, 0.12); g.lineWidth = 1;
          for (let i = 0; i <= 3; i++) { g.beginPath(); g.moveTo(ix, iy + i * ih / 3); g.lineTo(ix + iw, iy + i * ih / 3); g.stroke(); }
          g.beginPath();
          for (let i = 0; i <= 40; i++) {
            const xx = i / 40;
            const v = 0.75 - xx * 0.5 + Math.sin(xx * 9 + t * 1.4 + pn.seed) * 0.08 * (1 - xx * 0.6);
            const px = ix + xx * iw, py = iy + v * ih;
            i ? g.lineTo(px, py) : g.moveTo(px, py);
          }
          g.strokeStyle = rgba(CY, 0.95); g.lineWidth = 1.6; g.stroke();
          break;
        }
        case 'bars': {
          const n = 10;
          for (let i = 0; i < n; i++) {
            const v = 0.25 + 0.65 * Math.abs(Math.sin(i * 1.7 + t * 0.9 + pn.seed));
            g.fillStyle = rgba(i % 4 === 0 ? CY : EB, i % 4 === 0 ? 0.9 : 0.55);
            g.fillRect(ix + i * (iw / n) + 3, iy + ih * (1 - v), iw / n - 6, ih * v);
          }
          break;
        }
        case 'pipeline': {
          const n = 4;
          for (let i = 0; i < n; i++) {
            const bx = ix + i * (iw / n) + 4, bw = iw / n - 18, by = iy + ih * 0.32, bh = ih * 0.36;
            g.strokeStyle = rgba(CY, 0.7); g.lineWidth = 1; g.strokeRect(bx, by, bw, bh);
            g.fillStyle = rgba(ICE, 0.25); g.fillRect(bx + 6, by + bh / 2 - 2, bw - 12, 4);
            if (i < n - 1) { g.beginPath(); g.moveTo(bx + bw, by + bh / 2); g.lineTo(bx + bw + 14, by + bh / 2); g.stroke(); }
          }
          const k = ((t * 0.6 + pn.seed) % 1) * iw;
          g.drawImage(GLOW_C, ix + k - 8, iy + ih * 0.5 - 8, 16, 16);
          break;
        }
      }
    }

    /* ---------- NETWORK: neural tunnel → digital universe ---------- */
    init_tunnel() {
      seed = 41;
      this.ringCount = env.mobile ? 22 : 34;
      this.ringNodes = env.mobile ? 14 : 20;
      this.spacing = 0.55;
      this.rings = Array.from({ length: this.ringCount }, () =>
        Array.from({ length: this.ringNodes }, (_, k) => ({
          a: (k / this.ringNodes) * Math.PI * 2 + (rnd() - 0.5) * 0.18,
          r: 1 + (rnd() - 0.5) * 0.28,
          link: rnd() < 0.55,
        })));
      this.streams = Array.from({ length: env.mobile ? 90 : 220 }, () => ({
        a: rnd() * Math.PI * 2, r: 0.55 + rnd() * 0.5, z: rnd() * this.ringCount * this.spacing, s: 0.8 + rnd() * 2.2, c: rnd() < 0.6,
      }));
      this.stars = Array.from({ length: env.mobile ? 160 : 380 }, () => ({
        x: gauss() * 0.9, y: gauss() * 0.35 - 0.05, z: rnd(), b: rnd(),
      }));
      this.constel = [];
      for (let i = 0; i < this.stars.length; i++) {
        for (let j = i + 1; j < this.stars.length; j++) {
          const a = this.stars[i], b = this.stars[j];
          if (Math.hypot(a.x - b.x, a.y - b.y) < 0.07 && rnd() < 0.5) this.constel.push([i, j]);
        }
      }
      this.initDust(env.mobile ? 30 : 60);
    }
    draw_tunnel() {
      const g = this.ctx, w = this.w, h = this.h, p = this.p;
      const cx = w * 0.5 + pointer.x * 12, cy = h * 0.5 + pointer.y * 8;
      const open = smooth(0.62, 0.95, p);             // tunnel opens into the universe
      this.background(cx, cy, Math.max(w, h) * (0.5 + open * 0.5), 0.25 + open * 0.2);

      const L = this.ringCount * this.spacing;
      const camZ = p * L * 0.8 + this.t * 0.12;
      const F = Math.min(w, h) * 0.9;
      const near = 0.15;
      const radius = 1 + open * 3.2;

      // universe (behind)
      if (open > 0.01) {
        const U = Math.max(w, h) * (0.9 + open * 0.2);
        g.globalAlpha = open;
        g.strokeStyle = rgba(EB, 0.22);
        g.lineWidth = 0.6;
        g.beginPath();
        for (const [i, j] of this.constel) {
          const a = this.stars[i], b = this.stars[j];
          g.moveTo(cx + a.x * U, cy + a.y * U); g.lineTo(cx + b.x * U, cy + b.y * U);
        }
        g.stroke();
        for (const s of this.stars) {
          const tw = 0.5 + 0.5 * Math.sin(this.t * 1.5 + s.b * 20);
          if (s.b > 0.93) {
            const sz = 8 + s.z * 14;
            g.drawImage(s.b > 0.97 ? GLOW_C : GLOW_B, cx + s.x * U - sz / 2, cy + s.y * U - sz / 2, sz, sz);
          } else {
            g.fillStyle = rgba(ICE, (0.25 + s.z * 0.6) * tw);
            g.fillRect(cx + s.x * U, cy + s.y * U, 1.2, 1.2);
          }
        }
        // horizon glow
        const hg = g.createRadialGradient(cx, cy + h * 0.12, 0, cx, cy + h * 0.12, w * 0.6);
        hg.addColorStop(0, rgba(CY, 0.18));
        hg.addColorStop(1, rgba(CY, 0));
        g.fillStyle = hg;
        g.fillRect(0, 0, w, h);
        g.globalAlpha = 1;
      }

      // tunnel rings
      const tunnelA = 1 - open * 0.92;
      const proj = [];
      for (let i = 0; i < this.ringCount; i++) {
        let z = (i * this.spacing - camZ) % L;
        if (z < 0) z += L;
        z += near;
        const s = F / (z * 1.0);
        const fog = clamp(1 - z / L) * clamp((z - near) / 0.6);
        const twist = z * 0.12 + this.t * 0.05;
        proj.push({ z, s, fog, pts: this.rings[i].map((n) => ({ x: cx + Math.cos(n.a + twist) * n.r * radius * s * 0.55, y: cy + Math.sin(n.a + twist) * n.r * radius * s * 0.55, link: n.link })) });
      }
      proj.sort((a, b) => b.z - a.z);
      g.lineWidth = 0.8;
      for (let k = 0; k < proj.length; k++) {
        const R = proj[k];
        const a = R.fog * tunnelA;
        if (a < 0.01) continue;
        g.strokeStyle = rgba(k % 3 === 0 ? CY : EB, a * 0.45);
        g.beginPath();
        R.pts.forEach((pt, j) => {
          const nx = R.pts[(j + 1) % R.pts.length];
          if (pt.link) { g.moveTo(pt.x, pt.y); g.lineTo(nx.x, nx.y); }
        });
        // longitudinal pathways to the next ring (closer)
        const N = proj[k + 1];
        if (N && N.z < R.z) {
          R.pts.forEach((pt, j) => { if (j % 2 === 0) { g.moveTo(pt.x, pt.y); g.lineTo(N.pts[j].x, N.pts[j].y); } });
        }
        g.stroke();
        for (const pt of R.pts) {
          g.globalAlpha = a;
          const sz = clamp(R.s * 0.05, 1.5, 18);
          g.drawImage(GLOW_C, pt.x - sz / 2, pt.y - sz / 2, sz, sz);
        }
        g.globalAlpha = 1;
      }

      // data streams racing past
      g.lineCap = 'round';
      for (const st of this.streams) {
        let z = (st.z - camZ * 1.6 - this.t * st.s * 0.3) % L;
        if (z < 0) z += L;
        z += near;
        const z2 = z + 0.25 * st.s;
        const s1 = F / z, s2 = F / z2;
        const rr = st.r * radius * 0.55;
        const x1 = cx + Math.cos(st.a) * rr * s1, y1 = cy + Math.sin(st.a) * rr * s1;
        const x2 = cx + Math.cos(st.a) * rr * s2, y2 = cy + Math.sin(st.a) * rr * s2;
        const a = clamp(1 - z / L) * tunnelA;
        if (a < 0.02) continue;
        g.strokeStyle = rgba(st.c ? CY : EB, a * 0.8);
        g.lineWidth = clamp(s1 * 0.004, 0.5, 3);
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      }

      // vanishing point glow
      const vp = 80 + open * 260;
      g.globalAlpha = 0.35 + open * 0.4;
      g.drawImage(GLOW_C, cx - vp, cy - vp, vp * 2, vp * 2);
      g.globalAlpha = 1;
      this.drawDust(0.02, 20);
    }
  }

  /* ---------------------------------------------------------
     IDENTITY PORTRAIT — half human / half machine
     Built at runtime from assets/img/akbar-portrait.jpg:
     left of the seam = graded photo, right = android rendering
     (steel-blue shading + displaced wireframe mesh + edge particles + optic glow)
     --------------------------------------------------------- */
  class Portrait {
    constructor(fig) {
      this.fig = fig;
      this.frame = $('.portrait__frame', fig);
      this.c = $('.portrait__canvas', fig);
      this.ctx = this.c.getContext('2d');
      this.img = $('.portrait__img', fig);
      this.scanEl = $('.js-scan', fig);
      this.IW = 640;
      this.IH = 560;
      this.p = 0;
      this.t = 0;
      this.split = 0;
      this.hover = null;
      this.ready = false;
      this.visible = false;
      this.dirty = true;
      // face landmarks in image space (640×560, flipped selfie)
      this.center = 352 / 640;
      this.eyes = [[275, 268], [422, 320]];
    }

    async init() {
      if (!(this.img.complete && this.img.naturalWidth)) {
        this.img.loading = 'eager';
        await new Promise((res, rej) => {
          this.img.addEventListener('load', res, { once: true });
          this.img.addEventListener('error', rej, { once: true });
        });
      }
      this.buildLayers();
      this.buildParticles();
      this.resize();
      this.ready = true;
      this.fig.classList.add('is-live');

      const setFromEvent = (e) => {
        const r = this.frame.getBoundingClientRect();
        this.hover = clamp((e.clientX - r.left) / r.width, 0.04, 0.96);
        this.dirty = true;
      };
      this.frame.addEventListener('pointermove', setFromEvent);
      this.frame.addEventListener('pointerdown', setFromEvent);
      this.frame.addEventListener('pointerleave', () => { this.hover = null; this.dirty = true; });
      this.frame.addEventListener('pointercancel', () => { this.hover = null; });

      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }, { rootMargin: '120px' }).observe(this.frame);
      } else this.visible = true;

      let last = performance.now();
      gsap.ticker.add(() => {
        const now = performance.now();
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        this.tick(dt);
      });
    }

    layer() {
      const c = document.createElement('canvas');
      c.width = this.IW;
      c.height = this.IH;
      return c;
    }

    buildLayers() {
      const W = this.IW, H = this.IH, img = this.img;

      // soft head-shaped mask (union of two feathered ellipses)
      const mask = this.layer();
      const m = mask.getContext('2d');
      const blob = (cx, cy, rx, ry) => {
        m.save();
        m.translate(cx, cy);
        m.scale(rx, ry);
        const g = m.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(0.68, 'rgba(0,0,0,1)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        m.fillStyle = g;
        m.beginPath();
        m.arc(0, 0, 1, 0, Math.PI * 2);
        m.fill();
        m.restore();
      };
      blob(315, 232, 292, 242);
      blob(275, 425, 182, 150);
      this.mask = mask;

      // HUMAN: natural photo, cinematic cool grade
      const hum = this.layer();
      const h = hum.getContext('2d');
      h.filter = 'saturate(0.88) contrast(1.08) brightness(0.97)';
      h.drawImage(img, 0, 0, W, H);
      h.filter = 'none';
      h.globalCompositeOperation = 'soft-light';
      const tint = h.createLinearGradient(0, 0, W, 0);
      tint.addColorStop(0, 'rgba(47,123,255,0.22)');
      tint.addColorStop(1, 'rgba(0,229,255,0.5)');
      h.fillStyle = tint;
      h.fillRect(0, 0, W, H);
      h.globalCompositeOperation = 'destination-in';
      h.drawImage(mask, 0, 0);
      this.human = hum;

      // MACHINE: steel-blue android shading with panel grid
      const rob = this.layer();
      const r = rob.getContext('2d');
      r.filter = 'grayscale(1) contrast(1.6) brightness(1.05)';
      r.drawImage(img, 0, 0, W, H);
      r.filter = 'none';
      r.globalCompositeOperation = 'multiply';
      r.fillStyle = '#2a7ae6';
      r.fillRect(0, 0, W, H);
      r.globalCompositeOperation = 'screen';
      const rim = r.createLinearGradient(W, 0, W * 0.35, 0);
      rim.addColorStop(0, 'rgba(0,229,255,0.38)');
      rim.addColorStop(1, 'rgba(0,229,255,0)');
      r.fillStyle = rim;
      r.fillRect(0, 0, W, H);
      r.globalCompositeOperation = 'source-over';
      r.strokeStyle = 'rgba(0,229,255,0.08)';
      r.lineWidth = 1;
      r.beginPath();
      for (let x = 0; x < W; x += 16) { r.moveTo(x + 0.5, 0); r.lineTo(x + 0.5, H); }
      for (let y = 0; y < H; y += 16) { r.moveTo(0, y + 0.5); r.lineTo(W, y + 0.5); }
      r.stroke();
      r.globalCompositeOperation = 'destination-in';
      r.drawImage(mask, 0, 0);
      this.metal = rob;

      // luminance + mask grid for the wireframe mesh (needs same-origin pixels)
      this.grid = null;
      try {
        const SW = 160, SH = 140;
        const sc = document.createElement('canvas');
        sc.width = SW; sc.height = SH;
        const s = sc.getContext('2d', { willReadFrequently: true });
        s.drawImage(img, 0, 0, SW, SH);
        const px = s.getImageData(0, 0, SW, SH).data;
        s.clearRect(0, 0, SW, SH);
        s.drawImage(mask, 0, 0, SW, SH);
        const mp = s.getImageData(0, 0, SW, SH).data;
        const lum = new Float32Array(SW * SH), ma = new Float32Array(SW * SH);
        for (let i = 0; i < SW * SH; i++) {
          lum[i] = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255;
          ma[i] = mp[i * 4 + 3] / 255;
        }
        this.grid = { SW, SH, lum, ma, cell: W / SW };
      } catch (e) { /* file:// or tainted canvas → mesh-less fallback */ }
    }

    buildParticles() {
      seed = 97;
      const W = this.IW, H = this.IH;
      const max = env.mobile ? 650 : 1400;
      const pts = [];
      if (this.grid) {
        const { SW, SH, lum, ma, cell } = this.grid;
        const cand = [];
        for (let y = 1; y < SH - 1; y++) {
          for (let x = 1; x < SW - 1; x++) {
            const i = y * SW + x;
            if (ma[i] < 0.35) continue;
            const L = (dx, dy) => lum[(y + dy) * SW + (x + dx)];
            const gx = -L(-1, -1) - 2 * L(-1, 0) - L(-1, 1) + L(1, -1) + 2 * L(1, 0) + L(1, 1);
            const gy = -L(-1, -1) - 2 * L(0, -1) - L(1, -1) + L(-1, 1) + 2 * L(0, 1) + L(1, 1);
            cand.push([Math.hypot(gx, gy) * ma[i], x * cell + cell / 2, y * cell + cell / 2 - lum[i] * 18 * ma[i]]);
          }
        }
        cand.sort((a, b) => b[0] - a[0]);
        cand.slice(0, max).forEach(([, x, y]) => pts.push([x, y]));
      } else {
        // analytic fallback: sample inside the head ellipses
        while (pts.length < max * 0.6) {
          const x = rnd() * W, y = rnd() * H;
          const inA = ((x - 315) / 292) ** 2 + ((y - 232) / 242) ** 2 < 0.55;
          const inB = ((x - 275) / 182) ** 2 + ((y - 425) / 150) ** 2 < 0.55;
          if (inA || inB) pts.push([x, y]);
        }
      }
      this.parts = pts.map(([x, y]) => {
        const a = rnd() * Math.PI * 2, rr = 200 + rnd() * 420;
        return {
          x, y,
          sx: W * 0.55 + Math.cos(a) * rr, sy: H * 0.5 + Math.sin(a) * rr * 0.8,
          d: rnd() * 0.45, s: 0.9 + rnd() * 1.4, ph: rnd() * Math.PI * 2, z: rnd(), glow: rnd() < 0.06,
        };
      });
    }

    resize() {
      const r = this.c.getBoundingClientRect();
      if (!r.width) return;
      this.c.width = Math.round(r.width * env.dpr);
      this.c.height = Math.round(r.height * env.dpr);
      this.dirty = true;
    }

    setProgress(p) {
      if (Math.abs(p - this.p) > 1e-4) { this.p = p; this.dirty = true; }
      if (this.scanEl) {
        const s = String(Math.round(clamp(p / 0.85) * 100)).padStart(3, '0');
        if (this.scanEl.textContent !== s) this.scanEl.textContent = s;
      }
    }

    tick(dt) {
      if (!this.ready || !this.visible) return;
      const asm = smooth(0, 0.45, this.p);
      const scrollSplit = this.center * (1 - Math.pow(1 - clamp((this.p - 0.5) / 0.35), 3));
      const target = this.hover !== null && asm > 0.85 ? this.hover : scrollSplit;
      const prev = this.split;
      this.split = lerp(this.split, target, 0.12);
      if (Math.abs(this.split - prev) > 1e-4) this.dirty = true;
      if (env.reduced && !this.dirty) return;
      if (!env.reduced) this.t += dt;
      this.dirty = false;
      this.draw(asm);
    }

    draw(asm) {
      const g = this.ctx, W = this.IW, H = this.IH, t = this.t;
      const k = this.c.width / W;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, this.c.width, this.c.height);
      g.setTransform(k, 0, 0, k, 0, 0);
      const sx = this.split * W;
      const par = { x: pointer.x * 6, y: pointer.y * 4 };

      /* ---- MACHINE (right of the seam) ---- */
      g.save();
      g.beginPath();
      g.rect(sx, 0, W - sx, H);
      g.clip();
      const solid = smooth(0.55, 1, asm);
      if (solid > 0) {
        g.globalAlpha = solid;
        g.drawImage(this.metal, par.x * 0.5, par.y * 0.5, W, H);
        this.drawMesh(g, solid, par);
        // scan beam
        const by = ((t * 0.18) % 1.3 - 0.15) * H;
        const beam = g.createLinearGradient(0, by - 26, 0, by + 26);
        beam.addColorStop(0, 'rgba(0,229,255,0)');
        beam.addColorStop(0.5, 'rgba(0,229,255,0.16)');
        beam.addColorStop(1, 'rgba(0,229,255,0)');
        g.fillStyle = beam;
        g.fillRect(0, by - 26, W, 52);
        this.drawOptics(g, solid);
      }
      this.drawParticles(g, asm, par);
      g.restore();
      g.globalAlpha = 1;

      /* ---- HUMAN (left of the seam) ---- */
      if (sx > 0.5) {
        g.save();
        g.beginPath();
        g.rect(0, 0, sx, H);
        g.clip();
        g.drawImage(this.human, 0, 0, W, H);
        g.restore();

        // seam: glowing scan line + handle
        const band = g.createLinearGradient(sx - 24, 0, sx + 24, 0);
        band.addColorStop(0, 'rgba(0,229,255,0)');
        band.addColorStop(0.5, 'rgba(0,229,255,0.22)');
        band.addColorStop(1, 'rgba(0,229,255,0)');
        g.fillStyle = band;
        g.fillRect(sx - 24, 0, 48, H);
        const line = g.createLinearGradient(0, 0, 0, H);
        line.addColorStop(0, 'rgba(0,229,255,0)');
        line.addColorStop(0.2, 'rgba(143,247,255,0.95)');
        line.addColorStop(0.8, 'rgba(143,247,255,0.95)');
        line.addColorStop(1, 'rgba(0,229,255,0)');
        g.fillStyle = line;
        g.fillRect(sx - 0.75, 0, 1.5, H);
        const hy = H * 0.5;
        g.beginPath();
        g.arc(sx, hy, 13, 0, Math.PI * 2);
        g.fillStyle = 'rgba(3,5,10,0.85)';
        g.fill();
        g.strokeStyle = 'rgba(0,229,255,0.9)';
        g.lineWidth = 1;
        g.stroke();
        g.fillStyle = '#00E5FF';
        g.beginPath();
        g.moveTo(sx - 3, hy - 4); g.lineTo(sx - 7, hy); g.lineTo(sx - 3, hy + 4);
        g.moveTo(sx + 3, hy - 4); g.lineTo(sx + 7, hy); g.lineTo(sx + 3, hy + 4);
        g.fill();
      }
    }

    drawMesh(g, a, par) {
      if (!this.grid) return;
      const { SW, SH, lum, ma, cell } = this.grid;
      const scanY = ((this.t * 0.18) % 1.3 - 0.15) * this.IH;
      const disp = (i) => lum[i] * 18 * ma[i];
      g.lineWidth = 0.8;
      // horizontal contour lines (depth-displaced, like a LIDAR scan)
      for (let row = 2; row < SH; row += 3) {
        const baseY = row * cell;
        const near = Math.exp(-Math.pow((baseY - scanY) / 34, 2));
        g.strokeStyle = `rgba(0,229,255,${(0.3 + near * 0.6) * a})`;
        g.beginPath();
        let pen = false;
        for (let col = 0; col < SW; col++) {
          const i = row * SW + col;
          if (ma[i] < 0.22) { pen = false; continue; }
          const x = col * cell + par.x, y = baseY - disp(i) + par.y;
          if (!pen) { g.moveTo(x, y); pen = true; } else g.lineTo(x, y);
        }
        g.stroke();
      }
      // vertical mesh lines
      g.strokeStyle = `rgba(47,123,255,${0.22 * a})`;
      g.beginPath();
      for (let col = 2; col < SW; col += 4) {
        let pen = false;
        for (let row = 0; row < SH; row++) {
          const i = row * SW + col;
          if (ma[i] < 0.22) { pen = false; continue; }
          const x = col * cell + par.x, y = row * cell - disp(i) + par.y;
          if (!pen) { g.moveTo(x, y); pen = true; } else g.lineTo(x, y);
        }
      }
      g.stroke();
    }

    drawOptics(g, a) {
      const t = this.t;
      this.eyes.forEach(([ex, ey], i) => {
        const pulse = 0.8 + 0.2 * Math.sin(t * 2.4 + i);
        g.globalAlpha = a;
        g.globalCompositeOperation = 'lighter';
        const s = 64 * pulse;
        g.drawImage(GLOW_C, ex - s / 2, ey - s / 2, s, s);
        g.drawImage(GLOW_C, ex - 9, ey - 9, 18, 18);
        g.globalCompositeOperation = 'source-over';
        g.strokeStyle = `rgba(0,229,255,${0.8 * a})`;
        g.lineWidth = 1;
        g.beginPath();
        g.arc(ex, ey, 20 + 3 * Math.sin(t * 3 + i), 0, Math.PI * 2);
        g.stroke();
        // reticle ticks
        g.beginPath();
        [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((ang) => {
          const r1 = 26, r2 = 32;
          const ca = ang + t * 0.6;
          g.moveTo(ex + Math.cos(ca) * r1, ey + Math.sin(ca) * r1);
          g.lineTo(ex + Math.cos(ca) * r2, ey + Math.sin(ca) * r2);
        });
        g.stroke();
      });
      // telemetry callout from the right optic
      const [ex, ey] = this.eyes[1];
      const lx = this.IW - 26, ly = ey - 92;
      g.strokeStyle = `rgba(0,229,255,${0.7 * a})`;
      g.beginPath();
      g.moveTo(ex + 24, ey - 12);
      g.lineTo(ex + 70, ly);
      g.lineTo(lx, ly);
      g.stroke();
      g.fillStyle = `rgba(0,229,255,${0.95 * a})`;
      g.font = '500 10px "JetBrains Mono", monospace';
      g.textAlign = 'right';
      g.fillText('OPTIC_R · ONLINE', lx, ly - 7);
      g.fillStyle = `rgba(138,155,180,${0.9 * a})`;
      g.fillText('VISION · REASONING · EXPLAIN', lx, ly + 15);
      g.textAlign = 'left';
      g.globalAlpha = 1;
    }

    drawParticles(g, asm, par) {
      const ease = (x) => 1 - Math.pow(1 - x, 3);
      const t = this.t;
      g.fillStyle = '#8FF7FF';
      for (const q of this.parts) {
        const kk = ease(clamp((asm - q.d) / 0.55));
        const x = lerp(q.sx, q.x, kk) + par.x * (1 + q.z);
        const y = lerp(q.sy, q.y, kk) + par.y * (1 + q.z);
        const tw = 0.55 + 0.45 * Math.sin(t * 3 + q.ph);
        const alpha = (0.2 + 0.8 * kk) * tw;
        if (q.glow) {
          g.globalAlpha = alpha;
          g.drawImage(GLOW_C, x - 5, y - 5, 10, 10);
        } else {
          g.globalAlpha = alpha * 0.85;
          g.fillRect(x - q.s / 2, y - q.s / 2, q.s, q.s);
        }
      }
      g.globalAlpha = 1;
    }
  }

  let portrait = null;
  function initIdentity(mm) {
    const fig = $('.portrait');
    if (!fig) return;
    portrait = new Portrait(fig);
    portrait.init().catch(() => { /* keep the plain <img> fallback */ });
    const hint = $('.portrait__hint', fig);
    if (env.touch && hint) hint.textContent = 'Drag across the portrait to rescan';

    mm.add({ desktop: '(min-width: 1025px) and (prefers-reduced-motion: no-preference)', compact: '(max-width: 1024px) and (prefers-reduced-motion: no-preference)', reduce: '(prefers-reduced-motion: reduce)' }, (ctx) => {
      if (ctx.conditions.reduce) { portrait.setProgress(1); return; }
      if (ctx.conditions.desktop) {
        ScrollTrigger.create({
          trigger: '#identity', start: 'top top', end: '+=160%',
          pin: true, anticipatePin: 1,
          onUpdate: (self) => portrait.setProgress(self.progress),
        });
      } else {
        ScrollTrigger.create({
          trigger: '.portrait__frame', start: 'top 85%', end: 'bottom 30%',
          onUpdate: (self) => portrait.setProgress(self.progress),
        });
      }
      gsap.from('.identity__body, .spec > div, .portrait__hint', {
        y: 24, opacity: 0, duration: 1, stagger: 0.06,
        scrollTrigger: { trigger: '#identity', start: 'top 65%' },
      });
      gsap.fromTo('.portrait__frame',
        { clipPath: 'inset(8% 8% 8% 8% round 18px)', opacity: 0 },
        { clipPath: 'inset(0% 0% 0% 0% round 18px)', opacity: 1, duration: 1.6, scrollTrigger: { trigger: '#identity', start: 'top 70%' } });
    });
  }

  /* ---------------------------------------------------------
     SCENE MEDIA SETUP
     --------------------------------------------------------- */
  const media = {};
  function initScenes() {
    $$('.scene').forEach((scene) => {
      const id = scene.id;
      const canvas = $('.scene__canvas', scene);
      const video = $('.scene__video', scene);
      const seq = $('.scene__seq', scene);
      const field = canvas ? new NeuralField(canvas, scene) : null;
      if (field) fields.push(field);
      const m = { field, video: null, seq: null };
      if (video) {
        m.video = new VideoScrubber(video, scene);
        // the last act loads lazily, when approached
        if (id === 'contact') {
          ScrollTrigger.create({ trigger: scene, start: 'top 250%', once: true, onEnter: () => m.video.load() });
        } else m.video.load();
      }
      if (seq) {
        m.seq = new FrameSequence(seq, scene);
        ScrollTrigger.create({ trigger: scene, start: 'top 300%', once: true, onEnter: () => m.seq.load() });
      }
      m.set = (p) => {
        if (m.field) m.field.set(p);
        if (m.video) m.video.set(p);
        if (m.seq) m.seq.set(p);
      };
      media[id] = m;
    });

    let last = performance.now();
    gsap.ticker.add(() => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      pointer.x = lerp(pointer.x, pointer.tx, 0.05);
      pointer.y = lerp(pointer.y, pointer.ty, 0.05);
      fields.forEach((f) => f.tick(dt));
    });
    if (!env.touch) {
      window.addEventListener('pointermove', (e) => {
        pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
      }, { passive: true });
    }
  }

  /* ---------------------------------------------------------
     PRELOADER
     --------------------------------------------------------- */
  function initPreloader() {
    const pre = $('.preloader');
    const count = $('.js-count');
    const bar = $('.preloader__bar i');
    const log = $('.js-log');
    const logs = ['> booting runtime…', '> mounting vision models…', '> indexing chromadb…', '> wiring langgraph agents…', '> agents online.'];
    const state = { v: 0 };
    const render = () => {
      const v = Math.round(state.v);
      count.textContent = String(v).padStart(3, '0');
      bar.style.transform = `scaleX(${state.v / 100})`;
      log.textContent = logs[Math.min(logs.length - 1, Math.floor(state.v / 21))];
    };
    const fontsReady = Promise.race([
      document.fonts ? document.fonts.ready : Promise.resolve(),
      new Promise((r) => setTimeout(r, 2200)),
    ]);
    return new Promise((resolve) => {
      if (env.reduced) {
        fontsReady.then(() => { pre.style.display = 'none'; resolve(); });
        return;
      }
      gsap.to(state, { v: 82, duration: 1.5, ease: 'power2.inOut', onUpdate: render });
      Promise.all([fontsReady, new Promise((r) => setTimeout(r, 1500))]).then(() => {
        gsap.to(state, {
          v: 100, duration: 0.5, ease: 'power2.out', onUpdate: render,
          onComplete() {
            const tl = gsap.timeline({ onComplete: () => { pre.style.display = 'none'; } });
            tl.to('.preloader__top, .preloader__bottom', { opacity: 0, duration: 0.4, ease: 'power2.out' })
              .to(count, { yPercent: -30, opacity: 0, duration: 0.6, ease: 'expo.in' }, 0)
              .to(pre, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, 0.25)
              .add(resolve, 0.75);
          },
        });
      });
    });
  }

  /* ---------------------------------------------------------
     CURSOR + MAGNETIC + TILT + SCRAMBLE HOVER
     --------------------------------------------------------- */
  function initCursor() {
    if (env.touch || env.reduced) return;
    html.classList.add('has-cursor');
    const cur = $('.cursor'), dot = $('.cursor__dot'), ring = $('.cursor__ring'), label = $('.cursor__label');
    const pos = { x: innerWidth / 2, y: innerHeight / 2 }, rp = { ...pos };
    window.addEventListener('pointermove', (e) => { pos.x = e.clientX; pos.y = e.clientY; cur.classList.remove('is-hidden'); }, { passive: true });
    document.addEventListener('pointerleave', () => cur.classList.add('is-hidden'));
    gsap.ticker.add(() => {
      rp.x = lerp(rp.x, pos.x, 0.16);
      rp.y = lerp(rp.y, pos.y, 0.16);
      dot.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
      ring.style.transform = `translate3d(${rp.x}px, ${rp.y}px, 0)`;
    });
    document.addEventListener('pointerover', (e) => {
      const lab = e.target.closest('[data-cursor]');
      const link = e.target.closest('a, button');
      const plainLink = link && !link.hasAttribute('data-cursor');
      if (lab && !plainLink) {
        label.textContent = lab.dataset.cursor;
        cur.classList.add('is-label');
        cur.classList.remove('is-link');
      } else if (link) {
        cur.classList.add('is-link');
        cur.classList.remove('is-label');
      } else {
        cur.classList.remove('is-link', 'is-label');
      }
    });
  }

  function initMagnetic() {
    if (env.touch || env.reduced) return;
    $$('[data-magnetic]').forEach((el) => {
      const txt = $('.btn__text', el);
      const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' });
      const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' });
      const tx = txt ? gsap.quickTo(txt, 'x', { duration: 0.6, ease: 'power3.out' }) : null;
      const ty = txt ? gsap.quickTo(txt, 'y', { duration: 0.6, ease: 'power3.out' }) : null;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        xTo(clamp(dx * 0.3, -14, 14)); yTo(clamp(dy * 0.3, -12, 12));
        if (tx) { tx(dx * 0.12); ty(dy * 0.12); }
      });
      el.addEventListener('pointerleave', () => { xTo(0); yTo(0); if (tx) { tx(0); ty(0); } });
    });
  }

  function initTilt() {
    if (env.touch || env.reduced) return;
    $$('[data-tilt]').forEach((el) => {
      const rx = gsap.quickTo(el, 'rotationX', { duration: 0.8, ease: 'power3.out' });
      const ry = gsap.quickTo(el, 'rotationY', { duration: 0.8, ease: 'power3.out' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--mx', `${px * 100}%`);
        el.style.setProperty('--my', `${py * 100}%`);
        rx((0.5 - py) * 12); ry((px - 0.5) * 12);
      });
      el.addEventListener('pointerleave', () => { rx(0); ry(0); });
    });
  }

  function initScrambleHover() {
    if (env.reduced) return;
    $$('[data-scramble]').forEach((el) => el.addEventListener('pointerenter', () => scramble(el, 0.5)));
  }

  /* ---------------------------------------------------------
     NAV, MENU, PROGRESS RAIL, EMAIL COPY
     --------------------------------------------------------- */
  function initNav() {
    const nav = $('.nav');
    if (lenis) {
      lenis.on('scroll', ({ scroll, direction }) => {
        if (html.classList.contains('menu-open')) return;
        nav.classList.toggle('is-hidden', direction === 1 && scroll > 120);
      });
    }
    const burger = $('.nav__burger'), menu = $('#menu');
    const setMenu = (open) => {
      html.classList.toggle('menu-open', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      menu.setAttribute('aria-hidden', String(!open));
      if (lenis) open ? lenis.stop() : lenis.start();
      if (open && !env.reduced) gsap.fromTo('.menu__links a', { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.07, duration: 1, delay: 0.25 });
    };
    burger.addEventListener('click', () => setMenu(!html.classList.contains('menu-open')));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && html.classList.contains('menu-open')) setMenu(false); });

    $$('[data-scroll-to]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const target = a.dataset.scrollTo;
      if (html.classList.contains('menu-open')) { setMenu(false); setTimeout(() => scrollToTarget(target), 350); }
      else scrollToTarget(target);
    }));
  }

  function initProgress() {
    const dots = $('.rail__dots');
    const act = $('.js-act');
    const fill = $('.rail__fill');
    const secs = $$('[data-act]').filter((s) => s.id);
    const max = () => ScrollTrigger.maxScroll(window);
    const items = secs.map((s) => { const li = document.createElement('li'); dots.appendChild(li); return li; });
    const place = () => {
      secs.forEach((s, i) => {
        const st = ScrollTrigger.getAll().find((t) => t.pin === s);
        const top = st ? st.start : s.getBoundingClientRect().top + window.scrollY;
        items[i].style.top = `${clamp(top / max()) * 100}%`;
      });
    };
    ScrollTrigger.addEventListener('refresh', place);
    let currentAct = act.textContent;
    secs.forEach((s, i) => {
      ScrollTrigger.create({
        trigger: s, start: 'top 55%', end: 'bottom 55%',
        onToggle(self) {
          if (!self.isActive) return;
          items.forEach((li, j) => li.classList.toggle('is-active', j === i));
          if (s.dataset.act !== currentAct) {
            currentAct = s.dataset.act;
            act.textContent = currentAct;
            if (!env.reduced) scramble(act, 0.6);
          }
        },
      });
    });
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (self) => { fill.style.transform = `scaleY(${self.progress})`; } });
  }

  function initEmailCopy() {
    const toast = $('.toast');
    let tid;
    $$('.js-email').forEach((a) => a.addEventListener('click', () => {
      const addr = 'akbarbashashaik.2006@gmail.com';
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(addr).then(() => {
          toast.textContent = 'Address copied ✓';
          toast.classList.add('is-on');
          clearTimeout(tid);
          tid = setTimeout(() => toast.classList.remove('is-on'), 2000);
        }).catch(() => {});
      }
    }));
  }

  /* ---------------------------------------------------------
     SECTION TIMELINES
     --------------------------------------------------------- */
  function heroIntro() {
    const chars = split($('.hero__chars'), { chars: true }).chars;
    const tl = gsap.timeline();
    if (env.reduced) return tl;
    tl.from(chars, { yPercent: 115, rotateX: -50, opacity: 0, duration: 1.4, stagger: 0.04 }, 0)
      .from('.hero__outline', { yPercent: 110, duration: 1.4 }, 0.18)
      .from('.hero__copy > *, .hero__ctas .btn', { y: 30, opacity: 0, duration: 1.2, stagger: 0.08 }, 0.55)
      .from('.hero__status, .hero__scroll, .hero__coords', { opacity: 0, duration: 1 }, 0.9)
      .from('.hero .scene__media', { scale: 1.12, opacity: 0, duration: 2.2, ease: 'power3.out' }, 0)
      .add(() => scramble($('.hero__kicker'), 0.9), 0.3);
    return tl;
  }

  function initHero(mm) {
    mm.add({ desktop: '(min-width: 641px)', mobile: '(max-width: 640px)', reduce: '(prefers-reduced-motion: reduce)' }, (ctx) => {
      const { mobile, reduce } = ctx.conditions;
      if (reduce) { media.hero.set(0.55); return; }
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: '#hero', start: 'top top', end: mobile ? '+=120%' : '+=200%',
          pin: true, scrub: 1, anticipatePin: 1,
          onUpdate: (self) => media.hero.set(self.progress),
        },
      });
      tl.to('.hero__outline', { backgroundPosition: '0% 0', duration: 0.3 }, 0)
        .to('.hero__line--1', { xPercent: -28, opacity: 0, duration: 0.6 }, 0.12)
        .to('.hero__line--2', { xPercent: 28, opacity: 0, duration: 0.6 }, 0.12)
        .to('.hero__bottom, .hero__top', { y: -50, opacity: 0, duration: 0.3 }, 0.05)
        .to('.hero__status, .hero__scroll', { opacity: 0, duration: 0.15 }, 0)
        .fromTo('.hero__resolve', { opacity: 0, scale: 0.9, filter: 'blur(14px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.25 }, 0.6)
        .to('.hero .scene__fade', { opacity: 0.55, duration: 0.15 }, 0.85);
    });
  }

  function initStats() {
    $$('.js-counter').forEach((el) => {
      const end = +el.dataset.count;
      const pad = +el.dataset.pad || 0;
      const o = { v: 0 };
      const fmt = (v) => String(Math.round(v)).padStart(pad, '0');
      if (env.reduced) { el.textContent = fmt(end); return; }
      el.textContent = fmt(0);
      ScrollTrigger.create({
        trigger: el, start: 'top 88%', once: true,
        onEnter: () => {
          gsap.fromTo(el, { filter: 'blur(8px)' }, { filter: 'blur(0px)', duration: 1.2, ease: 'power3.out' });
          gsap.to(o, { v: end, duration: 2, ease: 'power3.out', onUpdate: () => { el.textContent = fmt(o.v); } });
        },
      });
    });
    gsap.from('.stat__label', { opacity: 0, y: 14, stagger: 0.08, duration: 1, scrollTrigger: { trigger: '.stats', start: 'top 85%' } });

    // marquee: duplicate content, drift + velocity skew
    const track = $('.marquee__track');
    track.innerHTML += track.innerHTML;
    if (env.reduced) return;
    let x = 0, vel = 0, dir = 1;
    gsap.ticker.add((t, dtMs) => {
      const v = lenis ? lenis.velocity : 0;
      if (Math.abs(v) > 0.5) dir = v > 0 ? 1 : -1;
      vel = lerp(vel, v, 0.1);
      const half = track.scrollWidth / 2;
      x -= (0.6 + Math.abs(vel) * 0.35) * dir * (dtMs / 16.67);
      if (x <= -half) x += half;
      if (x > 0) x -= half;
      track.style.transform = `translate3d(${x}px,0,0) skewX(${clamp(-vel * 0.4, -8, 8)}deg)`;
    });
  }

  function initMission() {
    const el = $('.js-manifesto');
    const { words } = split(el);
    if (env.reduced) return;
    gsap.fromTo(words, { opacity: 0.12 }, {
      opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true },
    });
  }

  function initPillars(mm) {
    const cards = $$('.pillar');
    const idx = $('.js-pillar-idx');
    const titles = cards.map((c) => split($('.pillar__title', c), { chars: true, mask: false }).chars);
    mm.add({ motion: '(prefers-reduced-motion: no-preference)', reduce: '(prefers-reduced-motion: reduce)', mobile: '(max-width: 640px)' }, (ctx) => {
      if (ctx.conditions.reduce) {
        // static: show the cards stacked as a normal list
        media.pillars.set(0.5);
        gsap.set('.pillars', { height: 'auto' });
        gsap.set('.pillars__cards', { gap: 16, marginTop: 40 });
        gsap.set(cards, { gridArea: 'auto' });
        return;
      }
      gsap.set(cards, { autoAlpha: 0 });
      gsap.set(cards[0], { autoAlpha: 1 });
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: '#pillars', start: 'top top', end: ctx.conditions.mobile ? '+=220%' : '+=300%',
          pin: true, scrub: 1, anticipatePin: 1,
          onUpdate: (self) => {
            media.pillars.set(self.progress);
            const i = Math.min(2, Math.floor(self.progress * 3));
            const s = String(i + 1).padStart(2, '0');
            if (idx.textContent !== s) idx.textContent = s;
          },
        },
      });
      cards.forEach((card, i) => {
        const bar = $('.pillar__progress b', card);
        const start = i;
        if (i > 0) {
          tl.fromTo(card, { autoAlpha: 0, y: 60, filter: 'blur(10px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.18 }, start)
            .fromTo(titles[i], { opacity: 0, yPercent: 60 }, { opacity: 1, yPercent: 0, stagger: 0.008, duration: 0.15 }, start + 0.04)
            .fromTo([$('.pillar__body', card), $('.chips', card)], { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.15, stagger: 0.04 }, start + 0.1);
        }
        tl.fromTo(bar, { scaleY: 0 }, { scaleY: 1, duration: 0.8 }, start + 0.1);
        if (i < cards.length - 1) tl.to(card, { autoAlpha: 0, y: -60, filter: 'blur(10px)', duration: 0.18 }, start + 0.88);
      });
      tl.to({}, { duration: 0.1 });
    });
  }

  function initStory(mm) {
    const track = $('.story__track');
    const path = $('.story__line path');
    const quote = $('.story__quote');
    const qWords = split(quote, { mask: true }).words;
    mm.add({ desktop: '(min-width: 1025px) and (prefers-reduced-motion: no-preference)', compact: '(max-width: 1024px)', reduce: '(prefers-reduced-motion: reduce)' }, (ctx) => {
      if (ctx.conditions.reduce) return;
      if (ctx.conditions.desktop) {
        const len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        const dist = () => track.scrollWidth - window.innerWidth;
        const tween = gsap.to(track, {
          x: () => -dist(), ease: 'none',
          scrollTrigger: {
            trigger: '#story', start: 'top top', end: () => `+=${dist()}`,
            pin: '.story__pin', scrub: 1, anticipatePin: 1, invalidateOnRefresh: true,
          },
        });
        gsap.to(path, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '#story', start: 'top top', end: () => `+=${dist()}`, scrub: 1, invalidateOnRefresh: true } });
        gsap.from(qWords, { yPercent: 110, duration: 1.2, stagger: 0.03, scrollTrigger: { trigger: '#story', start: 'top 70%' } });
        $$('.chapter').forEach((ch) => {
          gsap.from(ch.querySelectorAll('.chapter__num, .chapter__title, .chapter__body, .chapter__aside'), {
            y: 50, opacity: 0, stagger: 0.08, duration: 1,
            scrollTrigger: { trigger: ch, containerAnimation: tween, start: 'left 80%' },
          });
          gsap.from($('.chapter__node', ch), {
            scale: 0, duration: 0.8, ease: 'back.out(3)',
            scrollTrigger: { trigger: ch, containerAnimation: tween, start: 'left 85%' },
          });
        });
      } else {
        gsap.from(qWords, { yPercent: 110, duration: 1.2, stagger: 0.03, scrollTrigger: { trigger: '#story', start: 'top 75%' } });
        $$('.chapter').forEach((ch) => {
          gsap.from(ch.children, { y: 40, opacity: 0, stagger: 0.07, duration: 1, scrollTrigger: { trigger: ch, start: 'top 85%' } });
        });
      }
    });
  }

  function initWork(mm) {
    const projects = $$('.project');
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      projects.forEach((pr, i) => {
        const inner = $('.project__inner', pr);
        const next = projects[i + 1];
        gsap.from([...$$('.project__meta, .project__title, .project__lede, .project__points, .project__info .chips, .project__link', pr)], {
          y: 40, opacity: 0, stagger: 0.06, duration: 1.1,
          scrollTrigger: { trigger: pr, start: 'top 60%' },
        });
        gsap.fromTo($('.project__visual', pr), { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.08 }, {
          clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 1.6,
          scrollTrigger: { trigger: pr, start: 'top 60%' },
        });
        if (next) {
          gsap.to(inner, {
            scale: 0.92, '--shade': 0.65, ease: 'none',
            scrollTrigger: { trigger: next, start: 'top bottom', end: 'top top', scrub: true },
          });
        }
      });
    });
  }

  /* HORIZON: full photo as a camera moment.
     slit opens → autofocus hunts and locks on the face → flash → full colour,
     while "CHASE THE / FADING / HORIZON" (printed on the shirt) slides through. */
  function initHorizon(mm) {
    const stage = $('.horizon__stage');
    if (!stage) return;
    const focus = $('.shot__focus');
    const af = $('.js-af');
    const rec = $('.js-rec');
    const setLock = (on) => {
      if (focus.classList.contains('is-locked') === on) return;
      focus.classList.toggle('is-locked', on);
      af.textContent = on ? 'AF · Locked' : 'AF';
    };
    const setRec = (p) => {
      const secs = p * 12;
      const ss = String(Math.floor(secs)).padStart(2, '0');
      const ff = String(Math.floor((secs % 1) * 24)).padStart(2, '0');
      rec.textContent = `00:00:${ss}:${ff}`;
    };
    const FACE = { left: '12%', top: '8%', width: '50%', height: '29%' };

    mm.add({ desktop: '(min-width: 641px)', mobile: '(max-width: 640px)', reduce: '(prefers-reduced-motion: reduce)' }, (ctx) => {
      if (ctx.conditions.reduce) {
        gsap.set('.shot__duo', { opacity: 0 });
        setLock(true);
        setRec(0.5);
        return;
      }
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: stage, start: 'top top', end: ctx.conditions.mobile ? '+=140%' : '+=220%',
          pin: true, scrub: 1, anticipatePin: 1,
          onUpdate: (self) => { setLock(self.progress > 0.56); setRec(self.progress); },
        },
      });
      tl.fromTo('.shot__frame', { clipPath: 'inset(0% 47% 0% 47% round 16px)' }, { clipPath: 'inset(0% 0% 0% 0% round 16px)', duration: 0.32, ease: 'power2.inOut' }, 0)
        .fromTo('.shot__img', { scale: 1.32 }, { scale: 1.07, duration: 0.6 }, 0)
        .fromTo('.shot__hud', { opacity: 0 }, { opacity: 1, duration: 0.08 }, 0.2)
        .fromTo('.shot__focus', { left: '5%', top: '4%', width: '90%', height: '62%' }, { ...FACE, duration: 0.22, ease: 'power3.inOut' }, 0.32)
        .to('.shot__focus', { scale: 1.06, duration: 0.03, yoyo: true, repeat: 1 }, 0.54)
        // the flash
        .fromTo('.shot__flash', { opacity: 0 }, { opacity: 0.95, duration: 0.025 }, 0.6)
        .set('.shot__duo', { opacity: 0 }, 0.625)
        .to('.shot__flash', { opacity: 0, duration: 0.1 }, 0.625)
        .to('.shot__img', { scale: 1, duration: 0.375 }, 0.625)
        .to('.shot__focus', { opacity: 0.35, duration: 0.1 }, 0.7)
        .fromTo('.note', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.08, stagger: 0.05 }, 0.7)
        // kinetic type, printed on the shirt
        .fromTo('.horizon__line--1', { x: '12vw' }, { x: '-62vw', duration: 1 }, 0)
        .fromTo('.horizon__line--2', { x: '-80vw' }, { x: '10vw', duration: 1 }, 0)
        .fromTo('.horizon__line--3', { x: '2vw' }, { x: '-70vw', duration: 1 }, 0);
    });
  }

  function initContact(mm) {
    const caps = $$('.contact__captions p');
    mm.add({ desktop: '(min-width: 641px)', mobile: '(max-width: 640px)', reduce: '(prefers-reduced-motion: reduce)' }, (ctx) => {
      if (ctx.conditions.reduce) { media.contact.set(1); return; }
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          id: 'contact-pin',
          trigger: '#contact', start: 'top top', end: ctx.conditions.mobile ? '+=140%' : '+=250%',
          pin: true, scrub: 1, anticipatePin: 1,
          onUpdate: (self) => media.contact.set(self.progress),
        },
      });
      gsap.set('.contact__inner', { autoAlpha: 0 });
      caps.forEach((c, i) => {
        const at = 0.06 + i * 0.2;
        tl.fromTo(c, { opacity: 0, y: 14, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.07 }, at)
          .to(c, { opacity: 0, y: -14, filter: 'blur(6px)', duration: 0.07 }, at + 0.14);
      });
      tl.set('.contact__inner', { autoAlpha: 1 }, 0.7)
        .fromTo('.contact__inner .label', { opacity: 0 }, { opacity: 1, duration: 0.05 }, 0.7)
        .fromTo('.contact__words', { yPercent: 115 }, { yPercent: 0, duration: 0.14, stagger: 0.05 }, 0.71)
        .fromTo('.contact__copy, .contact .btn--xl, .contact__links', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.1, stagger: 0.03 }, 0.82)
        .to({}, { duration: 0.06 });
    });
  }

  function initFooter() {
    if (!env.reduced) {
      gsap.to('.footer__mark-fill', {
        clipPath: 'inset(0 0% 0 0)', ease: 'none',
        scrollTrigger: { trigger: '.footer__mark', start: 'top 95%', end: 'max', scrub: 1 },
      });
    } else gsap.set('.footer__mark-fill', { clipPath: 'inset(0 0% 0 0)' });

    const clock = $('.js-clock');
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    const tick = () => { clock.textContent = fmt.format(new Date()); };
    tick();
    setInterval(tick, 1000);
  }

  function initReveals() {
    // generic reveal for [data-reveal]
    if (env.reduced) return;
    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 88%', once: true,
      onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.3, stagger: 0.1, overwrite: true }),
    });
    // big split headlines (outside the hero)
    $$('[data-split]').forEach((el) => {
      if (el.classList.contains('story__quote')) return;
      const { words } = split(el, { mask: true });
      gsap.from(words, { yPercent: 115, rotate: 4, duration: 1.4, stagger: 0.05, scrollTrigger: { trigger: el, start: 'top 85%' } });
    });
    // section labels scramble in
    $$('[data-scramble-in]').forEach((el) => {
      if (el.closest('#hero')) return;
      ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => scramble(el, 0.8) });
    });
    gsap.from('.mission__support', { opacity: 0, x: 30, duration: 1.4, scrollTrigger: { trigger: '.mission__support', start: 'top 90%' } });
  }

  /* ---------------------------------------------------------
     STATIC FALLBACK (no GSAP)
     --------------------------------------------------------- */
  function initStaticFallback() {
    if (initStaticFallback.done) return;
    initStaticFallback.done = true;
    const pre = $('.preloader');
    if (pre) pre.style.display = 'none';
    $$('.js-counter').forEach((el) => { el.textContent = String(el.dataset.count).padStart(+el.dataset.pad || 0, '0'); });
    $$('.scene__video').forEach((v) => {
      const src = v.dataset.desktop;
      v.addEventListener('loadeddata', () => { v.closest('.scene').classList.add('has-media'); v.currentTime = v.duration * 0.5; }, { once: true });
      v.src = src;
    });
  }

  /* ---------------------------------------------------------
     BOOT
     --------------------------------------------------------- */
  function boot() {
    window.scrollTo(0, 0);
    initLenis();
    initScenes();

    const mm = gsap.matchMedia();
    initHero(mm);
    initStats();
    initMission();
    initIdentity(mm);
    initPillars(mm);
    initStory(mm);
    initWork(mm);
    initHorizon(mm);
    initContact(mm);
    initFooter();
    initReveals();
    initNav();
    initProgress();
    initCursor();
    initMagnetic();
    initTilt();
    initScrambleHover();
    initEmailCopy();

    // hide hero text until the intro plays
    if (!env.reduced) gsap.set('.hero__inner', { autoAlpha: 0 });

    initPreloader().then(() => {
      html.classList.add('is-ready');
      html.classList.remove('is-loading');
      window.__siteReady = true;
      gsap.set('.hero__inner', { autoAlpha: 1 });
      heroIntro();
      if (lenis) lenis.start();
      ScrollTrigger.refresh();
    });

    // keep everything aligned after fonts/size changes
    if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
    let rt;
    let lastW = window.innerWidth;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        fields.forEach((f) => f.resize());
        Object.values(media).forEach((m) => m.seq && m.seq.resize());
        if (portrait && portrait.ready) portrait.resize();
        // ignore height-only resizes on touch (mobile URL bar)
        if (!(env.touch && window.innerWidth === lastW)) ScrollTrigger.refresh();
        lastW = window.innerWidth;
      }, 200);
    });
  }

  html.classList.add('is-loading');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
