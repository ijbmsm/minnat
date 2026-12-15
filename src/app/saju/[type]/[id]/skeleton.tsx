// Suspense fallback (loading.tsx 아님 — loading.tsx 는 notFound() 를 200 으로 만든다) for /saju/[type]/[id] — shown during server auth check + data fetch

const INK = {
  bg:       'var(--sj-bg)',
  card:     'rgb(var(--sj-ink-rgb) / 0.035)',
  cardLine: 'rgb(var(--sj-ink-rgb) / 0.10)',
  hair:     'rgb(var(--sj-ink-rgb) / 0.085)',
  ink45:    'rgb(var(--sj-ink-rgb) / 0.52)',
  ink28:    'rgb(var(--sj-ink-rgb) / 0.32)',
};

function Sk({ w, h, br = 6, style = {} }: { w: number | string; h: number; br?: number; style?: React.CSSProperties }) {
  return (
    <div className="saju-skeleton" style={{ width: w, height: h, borderRadius: br, flexShrink: 0, ...style }} />
  );
}

function SectionSk() {
  return (
    <div style={{
      padding: 20, borderRadius: 8,
      background: 'rgb(var(--sj-ink-rgb) / 0.05)',
      border: '1px solid rgb(var(--sj-ink-rgb) / 0.08)',
      display: 'flex', flexDirection: 'column', gap: 10,
    }}>
      <Sk w={80} h={10} br={3} />
      <Sk w="100%" h={14} br={4} />
      <Sk w="90%" h={14} br={4} />
      <Sk w="75%" h={14} br={4} />
    </div>
  );
}

export default function Skeleton() {
  return (
    <div style={{ background: INK.bg, minHeight: '100dvh', color: INK.ink45 }}>
      {/* Nav placeholder */}
      <div style={{ height: 56, borderBottom: `1px solid ${INK.hair}`, display: 'flex', alignItems: 'center', padding: '0 24px', gap: 16 }}>
        <Sk w={80} h={22} br={4} />
        <Sk w={1} h={18} style={{ background: INK.hair }} />
        <Sk w={50} h={18} br={4} />
        <Sk w={50} h={18} br={4} />
      </div>

      {/* Page body */}
      <div style={{ maxWidth: 920, margin: '0 auto', padding: '36px 20px 64px', boxSizing: 'border-box' }}>
        <Sk w={100} h={14} br={4} style={{ marginBottom: 24 }} />
        <Sk w={200} h={44} br={6} style={{ marginBottom: 12 }} />
        <Sk w={260} h={18} br={4} style={{ marginBottom: 40 }} />

        {/* Reading sections */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {Array.from({ length: 6 }).map((_, i) => <SectionSk key={i} />)}
        </div>
      </div>
    </div>
  );
}
