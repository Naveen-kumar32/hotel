import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useReducedMotion } from '../../lib/useMedia';
import './PanoViewer.css';

/**
 * Dependency-free 360° viewer for equirectangular panoramas (2:1).
 * A full-screen triangle; the fragment shader turns each pixel into a view ray
 * and samples the panorama. Two textures allow crossfading between spots.
 *
 * Yaw 0 = centre of the image, positive = to the right. Pitch positive = up.
 * Hotspots are HTML buttons re-projected every frame (no React re-render).
 */
const VS = `attribute vec2 p; varying vec2 v; void main(){ v = p; gl_Position = vec4(p, 0.0, 1.0); }`;
const FS = `precision highp float;
varying vec2 v;
uniform sampler2D a; uniform sampler2D b; uniform float mixAmt;
uniform float yaw; uniform float pitch; uniform vec2 tanHalf; uniform float flatMode; uniform vec2 span; uniform float mirrorX;
const float PI = 3.141592653589793;
vec2 uvFor(vec3 d){ return vec2(atan(d.x, -d.z) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(d.y, -1.0, 1.0)) / PI); }
void main(){
  if (flatMode > 0.5) {
    // Flat: the panorama shown like a photograph, scrolling 360° sideways (no reprojection, no curvature)
    vec2 uv = vec2(fract(yaw / (2.0 * PI) + 0.5 + v.x * span.x * 0.5), 0.5 - pitch / PI - v.y * span.y * 0.5);
    if (mirrorX > 0.5) uv.x = 1.0 - uv.x;
    gl_FragColor = mix(texture2D(a, uv), texture2D(b, uv), mixAmt);
    return;
  }
  vec3 r = normalize(vec3(v.x * tanHalf.x, v.y * tanHalf.y, -1.0));
  float cp = cos(pitch), sp = sin(pitch);
  r = vec3(r.x, r.y * cp - r.z * sp, r.y * sp + r.z * cp);
  float cy = cos(yaw), sy = sin(yaw);
  r = vec3(r.x * cy - r.z * sy, r.y, r.x * sy + r.z * cy);
  vec2 uv = uvFor(r);
  if (mirrorX > 0.5) uv.x = 1.0 - uv.x;
  gl_FragColor = mix(texture2D(a, uv), texture2D(b, uv), mixAmt);
}`;

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

function loadTexture(gl, src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      // NPOT-safe: no mipmaps, clamp to edge (the shader never samples across the seam)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      resolve(t);
    };
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

/** Pick the panorama size: the 2048 px variant on small screens / low memory, the full one otherwise. */
export function panoSrc(asset) {
  if (!asset) return null;
  const small = asset.variants?.find((v) => v.w <= 2048);
  const lowEnd = window.innerWidth < 900 || (navigator.deviceMemory && navigator.deviceMemory <= 4);
  return lowEnd && small ? `/images/${small.src}` : asset.url;
}

/**
 * projection: 'perspective' (default) — a normal camera view: straight lines stay straight,
 *   moderate field of view, tilt limited to the accurate middle band of generated panoramas.
 * 'sphere' — unrestricted 360° sphere (for true, camera-made equirectangular panoramas).
 * 'flat' — the raw image scrolled sideways (no reprojection).
 */
const LIMITS = {
  perspective: { fov: 58, min: 40, max: 68, pitch: 18 },
  sphere: { fov: 75, min: 35, max: 100, pitch: 85 },
  flat: { fov: 62, min: 35, max: 80, pitch: null },
};
export default function PanoViewer({ src, startYaw = 0, startPitch = 0, hotspots = [], onSelect, onHeading, label, projection = 'perspective', mirror = false, ref }) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const spotEls = useRef(new Map());
  const isFlat = projection === 'flat';
  const lim = LIMITS[projection] || LIMITS.perspective;
  const limRef = useRef(lim);
  limRef.current = lim;
  const flatRef = useRef(isFlat);
  flatRef.current = isFlat;
  const mirrorRef = useRef(mirror);
  mirrorRef.current = mirror;
  const state = useRef({ yaw: rad(startYaw), pitch: rad(startPitch), fov: rad(lim.fov), vy: 0, vp: 0, mix: 0, dragging: false, idle: 0 });
  const gl = useRef(null);
  const [status, setStatus] = useState('loading'); // loading | ready | fallback | error
  const reduced = useReducedMotion();
  const hotspotsRef = useRef(hotspots);
  hotspotsRef.current = hotspots;

  // ---------- WebGL setup ----------
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!ctx) return setStatus('fallback');
    const prog = ctx.createProgram();
    for (const [type, code] of [[ctx.VERTEX_SHADER, VS], [ctx.FRAGMENT_SHADER, FS]]) {
      const sh = ctx.createShader(type);
      ctx.shaderSource(sh, code);
      ctx.compileShader(sh);
      if (!ctx.getShaderParameter(sh, ctx.COMPILE_STATUS)) return setStatus('fallback');
      ctx.attachShader(prog, sh);
    }
    ctx.linkProgram(prog);
    ctx.useProgram(prog);
    const buf = ctx.createBuffer();
    ctx.bindBuffer(ctx.ARRAY_BUFFER, buf);
    ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), ctx.STATIC_DRAW);
    const loc = ctx.getAttribLocation(prog, 'p');
    ctx.enableVertexAttribArray(loc);
    ctx.vertexAttribPointer(loc, 2, ctx.FLOAT, false, 0, 0);
    const u = Object.fromEntries(['a', 'b', 'mixAmt', 'yaw', 'pitch', 'tanHalf', 'flatMode', 'span', 'mirrorX'].map((n) => [n, ctx.getUniformLocation(prog, n)]));
    ctx.uniform1i(u.a, 0);
    ctx.uniform1i(u.b, 1);
    gl.current = { ctx, u, texA: null, texB: null };

    const lost = (e) => {
      e.preventDefault();
      setStatus('fallback');
    };
    canvas.addEventListener('webglcontextlost', lost);

    let raf;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const g = gl.current;
      const s = state.current;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.viewport(0, 0, canvas.width, canvas.height);
      }
      // Inertia + gentle idle drift
      if (!s.dragging) {
        s.yaw += s.vy;
        s.pitch += s.vp;
        s.vy *= 0.92;
        s.vp *= 0.92;
        s.idle += 1;
        if (!reduced && s.idle > 420 && !s.anim) s.yaw += 0.00045;
      }
      const flat = flatRef.current;
      // Flat mode keeps to the undistorted middle band of the image
      const maxPitch = flat ? Math.max(0, rad(90) - s.fov / 2 - rad(14)) : rad(limRef.current.pitch);
      s.pitch = Math.max(-maxPitch, Math.min(maxPitch, s.pitch));
      const ty = Math.tan(s.fov / 2);
      const tx = ty * (w / h);
      const vspan = s.fov / Math.PI; // fraction of image height on screen (flat)
      const hspan = (s.fov * (w / h)) / (2 * Math.PI); // fraction of image width on screen (flat)
      if (g.texA) {
        ctx.activeTexture(ctx.TEXTURE0);
        ctx.bindTexture(ctx.TEXTURE_2D, g.texA);
        ctx.activeTexture(ctx.TEXTURE1);
        ctx.bindTexture(ctx.TEXTURE_2D, g.texB || g.texA);
        ctx.uniform1f(u.mixAmt, g.texB ? s.mix : 0);
        ctx.uniform1f(u.yaw, s.yaw);
        ctx.uniform1f(u.pitch, s.pitch);
        ctx.uniform2f(u.tanHalf, tx, ty);
        ctx.uniform1f(u.flatMode, flat ? 1 : 0);
        ctx.uniform2f(u.span, hspan, vspan);
        ctx.uniform1f(u.mirrorX, mirrorRef.current ? 1 : 0);
        ctx.drawArrays(ctx.TRIANGLES, 0, 3);
      }
      // Project hotspots
      const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
      for (const hs of hotspotsRef.current) {
        const el = spotEls.current.get(hs.id);
        if (!el) continue;
        if (flat) {
          const dx = wrap(hs.yaw - deg(s.yaw)) / (hspan * 360);
          const dy = ((hs.pitch || 0) - deg(s.pitch)) / (vspan * 180);
          const show = Math.abs(dx) < 0.55 && Math.abs(dy) < 0.55;
          el.style.opacity = show ? '1' : '0';
          el.style.pointerEvents = show ? 'auto' : 'none';
          if (show) el.style.transform = `translate3d(${(0.5 + dx) * w}px, ${Math.min(h - 150, (0.5 - dy) * h)}px, 0) translate(-50%, -50%)`;
          continue;
        }
        const Y = rad(hs.yaw), P = rad(hs.pitch || 0);
        const d = [Math.sin(Y) * Math.cos(P), Math.sin(P), -Math.cos(Y) * Math.cos(P)];
        const x1 = d[0] * cy + d[2] * sy;
        const z1 = -d[0] * sy + d[2] * cy;
        const y2 = d[1] * cp + z1 * sp;
        const z2 = -d[1] * sp + z1 * cp;
        if (z2 >= -0.05) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const sx = ((x1 / -z2 / tx + 1) / 2) * w;
        const syy = Math.min(h - 150, ((1 - y2 / -z2 / ty) / 2) * h); // stay above the control bar
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate3d(${sx}px, ${syy}px, 0) translate(-50%, -50%)`;
      }
      onHeading?.(wrap(deg(s.yaw)));
    };
    raf = requestAnimationFrame(frame);
    return () => {
      // Don't force-lose the context here: StrictMode remounts reuse this canvas,
      // and getContext() would hand back the dead context. Free GPU objects instead.
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', lost);
      const g = gl.current;
      if (g?.texA) ctx.deleteTexture(g.texA);
      if (g?.texB) ctx.deleteTexture(g.texB);
      ctx.deleteBuffer(buf);
      ctx.deleteProgram(prog);
      gl.current = null;
    };
  }, [reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- (Re)load the panorama, crossfading from the previous one ----------
  useEffect(() => {
    const g = gl.current;
    if (!g || !src) return;
    let cancelled = false;
    setStatus((st) => (st === 'fallback' ? st : g.texA ? 'switching' : 'loading'));
    loadTexture(g.ctx, src)
      .then((tex) => {
        if (cancelled) return g.ctx.deleteTexture(tex);
        const s = state.current;
        if (!g.texA) {
          g.texA = tex;
          setStatus('ready');
          return;
        }
        g.texB = tex;
        s.mix = 0;
        const t0 = performance.now();
        const dur = reduced ? 1 : 700;
        const step = (now) => {
          s.mix = Math.min(1, (now - t0) / dur);
          if (!reduced) s.fov = rad(limRef.current.fov - 10 + 10 * s.mix); // settle back out after the "step" forward
          if (s.mix < 1) requestAnimationFrame(step);
          else {
            g.ctx.deleteTexture(g.texA);
            g.texA = tex;
            g.texB = null;
            s.mix = 0;
            s.anim = false;
            setStatus('ready');
          }
        };
        requestAnimationFrame(step);
      })
      .catch(() => !cancelled && setStatus('error'));
    return () => {
      cancelled = true;
    };
  }, [src, reduced]);

  // Reset the view when a new spot asks for it
  useEffect(() => {
    state.current.yaw = rad(startYaw);
    state.current.pitch = rad(startPitch);
  }, [startYaw, startPitch]);

  /** Turn toward a direction and lean in (used before moving to the next spot). */
  const lookAt = (yawDeg, pitchDeg = 0, ms = 450) =>
    new Promise((resolve) => {
      const s = state.current;
      if (reduced) return resolve();
      s.anim = true;
      const y0 = s.yaw, p0 = s.pitch, f0 = s.fov;
      const dy = rad(wrap(yawDeg - deg(y0)));
      const t0 = performance.now();
      const ease = (t) => 1 - Math.pow(1 - t, 3);
      const step = (now) => {
        const t = Math.min(1, (now - t0) / ms);
        const e = ease(t);
        s.yaw = y0 + dy * e;
        s.pitch = p0 + (rad(Math.max(-limRef.current.pitch, Math.min(limRef.current.pitch, pitchDeg))) - p0) * e;
        s.fov = f0 + (rad(limRef.current.fov - 10) - f0) * e;
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });

  useImperativeHandle(ref, () => ({ lookAt, getYaw: () => wrap(deg(state.current.yaw)) }));

  // ---------- Input ----------
  const drag = useRef(null);
  const pointers = useRef(new Map());
  const onPointerDown = (e) => {
    if (e.target.closest('.pano__spot')) return;
    wrapRef.current.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    Object.assign(state.current, { dragging: true, vy: 0, vp: 0, idle: 0 });
  };
  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    const s = state.current;
    const prev = pointers.current.get(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      // Pinch to zoom
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (s.pinch) s.fov = Math.max(rad(lim.min), Math.min(rad(lim.max), s.fov * (s.pinch / dist)));
      s.pinch = dist;
      return;
    }
    const h = wrapRef.current.clientHeight;
    const k = s.fov / h;
    const dx = (e.clientX - prev.x) * k;
    const dy = (e.clientY - prev.y) * k;
    s.yaw -= dx;
    s.pitch += dy;
    s.vy = -dx;
    s.vp = dy;
  };
  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) state.current.pinch = null;
    if (pointers.current.size === 0) {
      state.current.dragging = false;
      if (reduced) Object.assign(state.current, { vy: 0, vp: 0 });
    }
  };
  const onWheel = (e) => {
    const s = state.current;
    s.fov = Math.max(rad(limRef.current.min), Math.min(rad(limRef.current.max), s.fov + e.deltaY * 0.0012));
    s.idle = 0;
  };
  const onKeyDown = (e) => {
    const s = state.current;
    const step = rad(e.shiftKey ? 30 : 10);
    const map = { ArrowLeft: () => (s.yaw -= step), ArrowRight: () => (s.yaw += step), ArrowUp: () => (s.pitch += step), ArrowDown: () => (s.pitch -= step), '+': () => (s.fov = Math.max(rad(lim.min), s.fov - rad(6))), '-': () => (s.fov = Math.min(rad(lim.max), s.fov + rad(6))) };
    if (map[e.key]) {
      e.preventDefault();
      map[e.key]();
      s.idle = 0;
    }
  };

  // Non-passive wheel listener so the page doesn't scroll while zooming
  useEffect(() => {
    const el = wrapRef.current;
    const h = (e) => {
      e.preventDefault();
      onWheel(e);
    };
    el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      ref={wrapRef}
      className={`pano pano--${status}`}
      tabIndex={0}
      role="application"
      aria-roledescription="360 degree panorama"
      aria-label={`${label || 'Panorama'}. Drag, or use the arrow keys, to look around. Plus and minus zoom.`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
    >
      <canvas ref={canvasRef} className="pano__canvas" />
      {status === 'fallback' && <FlatPano src={src} />}

      {hotspots.map((hs) => (
        <button
          key={hs.id}
          ref={(n) => (n ? spotEls.current.set(hs.id, n) : spotEls.current.delete(hs.id))}
          type="button"
          className="pano__spot"
          onClick={() => onSelect?.(hs)}
          style={status === 'fallback' ? { position: 'static', opacity: 1 } : undefined}
        >
          <span className="pano__spot-ring" aria-hidden="true" />
          <span className="pano__spot-label">{hs.label}</span>
        </button>
      ))}

      {(status === 'loading' || status === 'switching') && <div className="pano__loading t-mono" role="status">{status === 'loading' ? 'Loading 360° view' : ''}</div>}
      {status === 'error' && <div className="pano__error t-mono" role="alert">This panorama could not be loaded.</div>}
    </div>
  );
}

/** No-WebGL fallback: the panorama as a horizontally draggable strip. */
function FlatPano({ src }) {
  const [x, setX] = useState(0);
  const start = useRef(null);
  return (
    <div
      className="pano__flat"
      style={{ backgroundImage: `url(${src})`, backgroundPositionX: `${x}px` }}
      onPointerDown={(e) => (start.current = { x: e.clientX, x0: x })}
      onPointerMove={(e) => start.current && setX(start.current.x0 + e.clientX - start.current.x)}
      onPointerUp={() => (start.current = null)}
    />
  );
}
