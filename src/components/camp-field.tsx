"use client";

import { useEffect, useRef } from "react";

/**
 * 진영별 처분 비율 — 두 먹물이 맞부딪치는 실시간 셰이더.
 *
 * 왼쪽 파랑, 오른쪽 빨강 먹물이 도메인 워핑(fbm 노이즈를 노이즈로 다시 비트는 기법)으로 흐르고,
 * 둘이 만나는 경계는 처분 점수 비율 자리에 선다. 탭을 바꾸면 경계가 스프링으로 밀려 간다.
 * 경계선은 얇은 빛줄기 — 빛 분산(색수차)과 박막 무지개빛을 넣었다. 커서·손가락을 대면 먹물이 휜다.
 *
 * vertical 이면 좁은 화면(폭 768px 미만)에서 위아래로 가른다 — 위 빨강, 아래 파랑 (태극처럼, 사용자 요청 2026-12-16).
 * 그때 경계 높이는 비율을 따르되 글씨 자리(위·아래 약 28%)를 넘지 않게 가운데 쪽으로 눌러 둔다.
 *
 * 의존성 없이 WebGL2 하나로 그린다. 화면 밖이거나 탭이 숨으면 멈추고,
 * 움직임 줄이기 설정이면 한 장만 그린다. WebGL2 가 없으면 아무것도 안 그리고 뒤의 CSS 그라데이션이 보인다.
 */

const VERT = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes;
uniform float uTime;
uniform float uSplit;     // 0..1 — 파랑 몫
uniform float uVert;      // 1 이면 위아래로 가른다 (아래 파랑)
uniform vec2 uPtr;        // 0..1 화면 좌표
uniform float uPtrAmt;    // 0..1 커서 세기
uniform vec3 uBlue, uBlueHi, uRed, uRedHi;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
const mat2 R = mat2(0.8, -0.6, 0.6, 0.8);
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = R * p * 2.02 + 1.7; a *= 0.5; }
  return v;
}
// 박막 간섭 무지개빛 (코사인 팔레트)
vec3 film(float t) { return 0.5 + 0.5 * cos(6.2831 * (t + vec3(0.0, 0.33, 0.67))); }

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);
  float t = uTime;

  // 커서 근처를 소용돌이로 비튼다
  vec2 dp = p - vec2(uPtr.x * asp, uPtr.y);
  float fall = exp(-dot(dp, dp) * 9.0) * uPtrAmt;
  float ang = fall * 1.6;
  p = vec2(cos(ang) * dp.x - sin(ang) * dp.y, sin(ang) * dp.x + cos(ang) * dp.y) + vec2(uPtr.x * asp, uPtr.y);

  // 도메인 워핑 — 먹물 결
  vec2 q = vec2(fbm(p * 1.4 + vec2(0.0, t * 0.05)), fbm(p * 1.4 + vec2(5.2, 1.3) - t * 0.04));
  vec2 r = vec2(fbm(p * 1.4 + 3.5 * q + vec2(1.7, 9.2) + t * 0.07), fbm(p * 1.4 + 3.5 * q + vec2(8.3, 2.8) - t * 0.06));
  float f = fbm(p * 1.4 + 3.0 * r);

  // 가르는 축 — 가로면 x(왼쪽 파랑), 세로면 y(아래 파랑). across 는 경계를 따라가는 축
  float along = mix(uv.x, uv.y, uVert);
  float across = mix(uv.y, uv.x, uVert);
  float pd = mix(dp.x, dp.y, uVert);
  // 세로일 때는 위·아래 글씨를 덮지 않도록 경계를 가운데 쪽으로 누른다
  float s0 = mix(uSplit, clamp(0.5 + (uSplit - 0.5) * 0.7, 0.28, 0.72), uVert);

  // 경계 — 비율 자리 + 먹물 결로 흔들림 (세로는 화면이 길어 흔들림을 조금 줄인다)
  float split = s0 + 0.006 * sin(t * 0.6);
  float d = along - split + ((r.x - 0.5) * 0.30 + (f - 0.5) * 0.10) * mix(1.0, 0.6, uVert) - fall * 0.5 * pd;

  // 두 먹물. 경계 쪽이 가장 진하고 멀어질수록 바탕으로 가라앉는다
  float blueSide = 1.0 - smoothstep(-0.006, 0.006, d);
  // 세로일 때는 글씨가 제 색 위에 앉도록 먹물을 조금 더 멀리까지 퍼뜨린다
  float spread = mix(3.2, 2.3, uVert);
  float depthB = exp(-max(-d, 0.0) * spread);
  float depthR = exp(-max(d, 0.0) * spread);
  float m = smoothstep(0.3, 0.9, f);
  float floor0 = mix(0.06, 0.16, uVert);
  vec3 blue = mix(uBlue * 0.15, uBlueHi, m) * (floor0 + 1.1 * depthB);
  vec3 red = mix(uRed * 0.15, uRedHi, m) * (floor0 + 1.1 * depthR);
  float lift = 0.7 + 0.6 * length(q - 0.5);
  vec3 col = mix(red, blue, blueSide) * lift;

  // 먹물 가는 결 — 경계 가까이에서만 비친다
  float vein = smoothstep(0.46, 0.495, abs(fract(f * 6.0 + r.y * 2.0) - 0.5));
  col += vein * 0.18 * mix(depthR, depthB, blueSide) * mix(uRedHi, uBlueHi, blueSide);

  // 경계 빛줄기 — 채널마다 조금씩 어긋나게 (색수차)
  float w = 70.0;
  vec3 seam = vec3(exp(-abs(d - 0.0025) * w), exp(-abs(d) * w), exp(-abs(d + 0.0025) * w));
  vec3 iri = film(f * 1.5 + across * 0.6 + t * 0.03);
  col += seam * mix(vec3(1.0), iri, 0.45) * (0.75 + 0.5 * noise(vec2(across * 30.0, t * 2.0)));
  col += exp(-abs(d) * 14.0) * 0.35 * mix(uRedHi, uBlueHi, 0.5 + 0.5 * sign(-d));

  // 비네트·톤 매핑·필름 그레인
  vec2 v = uv - 0.5;
  col *= 1.0 - dot(v, v) * 0.9;
  col = 1.0 - exp(-col * 1.25);
  col += (hash(gl_FragCoord.xy + fract(t) * 91.0) - 0.5) * 0.035;
  o = vec4(col, 1.0);
}`;

/** 이 폭 아래에서 세로로 가른다. camp-board 의 md: 경계(768px)와 같아야 글씨 자리가 맞는다 */
export const VERTICAL_QUERY = "(max-width: 767.98px)";

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export interface CampFieldColors {
  blue: string;
  blueHi: string;
  red: string;
  redHi: string;
}

/** split: 파랑 몫 0..1. 바뀌면 경계가 스프링으로 옮겨 간다 (처음엔 가운데에서 출발) */
export function CampField({
  split,
  colors,
  className,
  vertical = false,
}: {
  split: number;
  colors: CampFieldColors;
  className?: string;
  /** 좁은 화면에서 위아래로 가른다 */
  vertical?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef(split);
  const kick = useRef<(() => void) | null>(null);
  // 움직임 줄이기 모드는 루프가 없으니 비율이 바뀔 때 한 장 다시 그린다
  useEffect(() => {
    target.current = split;
    kick.current?.();
  }, [split]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const gl = el.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) return;

    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const U = (n: string) => gl.getUniformLocation(prog, n);
    const uRes = U("uRes"), uTime = U("uTime"), uSplit = U("uSplit"), uPtr = U("uPtr"), uPtrAmt = U("uPtrAmt"), uVert = U("uVert");
    const narrow = window.matchMedia?.(VERTICAL_QUERY);
    gl.uniform3fv(U("uBlue"), hex(colors.blue));
    gl.uniform3fv(U("uBlueHi"), hex(colors.blueHi));
    gl.uniform3fv(U("uRed"), hex(colors.red));
    gl.uniform3fv(U("uRedHi"), hex(colors.redHi));

    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    // 픽셀 수를 아낀다 — 셰이더가 무겁다. 큰 화면은 0.75배로 그리고 늘린다
    const resize = () => {
      const r = el.getBoundingClientRect();
      let scale = Math.min(window.devicePixelRatio || 1, 1.5) * (r.width > 900 ? 0.75 : 1);
      // 화면 가득 채울 때도 그리는 점 수는 약 140만 개로 묶는다 (먹물은 부드러워 늘려도 티가 안 난다)
      const px = r.width * r.height * scale * scale;
      if (px > 1_400_000) scale *= Math.sqrt(1_400_000 / px);
      el.width = Math.max(1, Math.round(r.width * scale));
      el.height = Math.max(1, Math.round(r.height * scale));
      gl.viewport(0, 0, el.width, el.height);
      gl.uniform2f(uRes, el.width, el.height);
      gl.uniform1f(uVert, vertical && narrow?.matches ? 1 : 0);
    };
    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (reduce) draw(performance.now());
    });
    ro.observe(el);

    // 스프링 — 처음엔 50% 에서 당겨진다
    let pos = reduce ? target.current : 0.5;
    let vel = 0;
    const ptr = { x: 0.5, y: 0.5, amt: 0, want: 0 };
    let last = performance.now();
    const t0 = last;
    let shown = false;

    function draw(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = 38, c = 2 * Math.sqrt(k) * 0.72; // 살짝 덜 감쇠 → 끝에서 한 번 출렁
      vel += (-k * (pos - target.current) - c * vel) * dt;
      pos += vel * dt;
      if (reduce) pos = target.current;
      ptr.amt += (ptr.want - ptr.amt) * Math.min(1, dt * 4);
      gl!.uniform1f(uTime, reduce ? 12.0 : 8.0 + (now - t0) / 1000);
      gl!.uniform1f(uSplit, pos);
      gl!.uniform2f(uPtr, ptr.x, ptr.y);
      gl!.uniform1f(uPtrAmt, ptr.amt);
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);
      if (!shown) {
        shown = true;
        el!.style.opacity = "1";
      }
    }

    let raf = 0;
    let visible = true;
    const loop = (now: number) => {
      draw(now);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (reduce || raf || !visible || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(el);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);

    const host = el.parentElement ?? el;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      ptr.x = (e.clientX - r.left) / r.width;
      ptr.y = 1 - (e.clientY - r.top) / r.height;
      ptr.want = 1;
    };
    const onLeave = () => (ptr.want = 0);
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") onLeave();
    };
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerdown", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointerup", onUp);

    kick.current = () => (reduce ? draw(performance.now()) : start());
    kick.current();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerdown", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointerup", onUp);
      kick.current = null;
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
    // 색은 고정 상수라 한 번만 올린다. split 은 ref 로 읽는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 첫 장을 그린 뒤에야 보인다 — 셰이더가 못 뜨면 뒤의 CSS 바탕이 그대로 남는다
  return <canvas ref={canvas} aria-hidden className={className} style={{ opacity: 0, transition: "opacity 900ms ease" }} />;
}
