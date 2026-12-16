"use client";

import { useEffect, useRef, useState } from "react";

/**
 * "54%" · "4시간여" · "1,200억 원" 같은 숫자를 화면에 들어올 때 0 에서 세어 올린다.
 * 숫자 크기를 눈으로 느끼게 하려는 것 — 서버 그림과 스크립트 없는 화면에는 최종 값이 그대로 있고,
 * 이미 보이는 자리이거나 줄임 동작 설정이면 세지 않는다.
 */

const RE = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/;

export function parseFigure(value: string): { pre: string; num: number; decimals: number; comma: boolean; post: string } | null {
  const m = RE.exec(value);
  if (!m) return null;
  const raw = m[2];
  const num = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(num)) return null;
  const decimals = raw.includes(".") ? raw.split(".")[1].length : 0;
  return { pre: m[1], num, decimals, comma: raw.includes(","), post: m[3] };
}

function fmt(n: number, decimals: number, comma: boolean): string {
  const s = n.toFixed(decimals);
  if (!comma) return s;
  const [i, d] = s.split(".");
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (d ? `.${d}` : "");
}

export function CountUp({ value, duration = 900 }: { value: string; duration?: number }) {
  const parsed = parseFigure(value);
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const el = ref.current;
    if (!el || !parsed || parsed.num === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return;
    const { pre, num, decimals, comma, post } = parsed;
    setShown(`${pre}${fmt(0, decimals, comma)}${post}`);
    let raf = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        const t0 = performance.now();
        const tick = (t: number) => {
          // rAF 의 t 가 t0 보다 앞설 수 있다 — 그대로 두면 p 가 음수가 되어 "-3시간여" 가 잠깐 보였다
          const p = Math.max(0, Math.min(1, (t - t0) / duration));
          const eased = 1 - Math.pow(1 - p, 3);
          setShown(p < 1 ? `${pre}${fmt(num * eased, decimals, comma)}${post}` : value);
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
    // value 가 바뀌면 다시 센다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration]);

  // 화면 읽기 도구에는 세는 도중 값이 아니라 최종 값만 읽힌다
  return (
    <span ref={ref}>
      <span className="sr-only">{value}</span>
      <span aria-hidden>{shown}</span>
    </span>
  );
}
