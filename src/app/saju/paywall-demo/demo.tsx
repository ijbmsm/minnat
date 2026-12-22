"use client";

import { useState } from "react";
import { GatedSections } from "@/components/saju-paywall";
import { SECTION_TITLES, SECTION_SUBTITLES, COMPAT_SECTION_TITLES, COMPAT_SECTION_SUBTITLES } from "@/lib/saju/sections";
import { INK } from "@/lib/saju-ink";
import type { GatedReading } from "@/lib/saju/paywall/catalog";

const SANS = 'var(--font-sans), "Apple SD Gothic Neo", sans-serif';
const SERIF = 'var(--font-noto-serif-kr), "Apple SD Gothic Neo", serif';

function sample(t: GatedReading) {
  const labels = t === "compat" ? COMPAT_SECTION_TITLES : SECTION_TITLES[t];
  const subs = t === "compat" ? COMPAT_SECTION_SUBTITLES : SECTION_SUBTITLES[t];
  return labels.map((label, i) => ({
    label,
    title: `(예시) ${subs[i] ?? label}`,
    body: "점검용 예시 문단이에요. 실제 화면에서는 이 사람 원국으로 쓴 풀이가 여기에 들어가요.",
  }));
}

export function PaywallDemo() {
  const [t, setT] = useState<GatedReading>("full");
  const sections = sample(t);
  return (
    <main style={{ background: INK.bg, minHeight: "100dvh", padding: "20px 16px 80px" }}>
      <div style={{ maxWidth: 640, margin: "0 auto", display: "flex", flexDirection: "column", gap: 12 }}>
        <p style={{ margin: 0, fontFamily: SANS, fontSize: 13, color: INK.ink45 }}>
          결제 흐름 점검 화면 (미리보기 배포 전용). 주소에 ?paywall=fake 를 붙여야 잠금이 보여요.
        </p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {(["full", "love", "career", "compat"] as const).map(x => (
            <button key={x} type="button" onClick={() => setT(x)}
              style={{ minHeight: 40, padding: "0 14px", borderRadius: 20, cursor: "pointer", fontFamily: SANS, fontSize: 14,
                border: `1px solid ${INK.cardLine}`, background: x === t ? INK.gold : "transparent", color: x === t ? INK.onGold : INK.ink70 }}>
              {x}
            </button>
          ))}
        </div>
        <GatedSections key={t} reading={t} sections={sections} subject={`demo-${t}`}
          renderOpen={(s, i) => (
            <section id={`saju-sec-${i}`} style={{ padding: 18, borderRadius: 12, border: `1px solid ${INK.cardLine}`, background: INK.bgRaise }}>
              <p style={{ margin: "0 0 4px", fontFamily: SANS, fontSize: 12.5, fontWeight: 600, color: INK.gold }}>{String(i + 1).padStart(2, "0")} {s.label}</p>
              <p style={{ margin: "0 0 8px", fontFamily: SERIF, fontSize: 17, fontWeight: 700, color: INK.ink }}>{s.title}</p>
              <p style={{ margin: 0, fontFamily: SANS, fontSize: 15, lineHeight: 1.7, color: INK.ink70 }}>{s.body}</p>
            </section>
          )} />
      </div>
    </main>
  );
}
