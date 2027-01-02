import { redirect } from "next/navigation";
import Link from "next/link";
import { Nav } from "@/components/nav";
import { SajuHistory } from "@/components/saju-history";
import { TodayButton } from "@/components/today-button";
import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/saju/credits";
import { MyReports } from "@/components/my-reports";
import { MyComments, MyFollows } from "@/components/mypage-activity";

export const dynamic = "force-dynamic";
export const metadata = { title: "마이페이지" };

function formatBirthDate(p: {
  birth_year: number; birth_month: number; birth_day: number;
  birth_hour: number | null; birth_minute: number | null;
  birth_sex: string | null; birth_name: string | null;
}): string {
  let s = `${p.birth_year}년 ${p.birth_month}월 ${p.birth_day}일`;
  if (p.birth_hour !== null && p.birth_hour !== undefined) {
    const h = p.birth_hour;
    const ampm = h < 12 ? '오전' : '오후';
    const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
    const m = p.birth_minute ?? 0;
    s += ` ${ampm} ${h12}시${m > 0 ? ` ${m}분` : ''}`;
  }
  s += ` · ${p.birth_sex === 'male' ? '남' : '여'}`;
  if (p.birth_name) s += ` · ${p.birth_name}`;
  return s;
}

const SAJU_TYPES = [
  { href: '/saju/full',   label: '종합 풀이' },
  { href: '/saju/love',   label: '연애운' },
  { href: '/saju/career', label: '직업운' },
  { href: '/saju/today',  label: '오늘의 사주' },
] as const;

const TABS = [
  { key: 'saju',     label: '내 사주' },
  { key: 'comments', label: '내 댓글' },
  { key: 'follows',  label: '팔로우한 기록' },
] as const;
type TabKey = typeof TABS[number]['key'];

const CAMP_LABEL: Record<string, string> = { red: '국민의힘', blue: '더불어민주당', free: '무관' };

export default async function MyPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: rawTab } = await searchParams;
  const tab: TabKey = TABS.some(t => t.key === rawTab) ? (rawTab as TabKey) : 'saju';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(tab === 'saju' ? '/auth/login?next=/mypage' : `/auth/login?next=${encodeURIComponent(`/mypage?tab=${tab}`)}`);

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('kakao_nickname, profile_image, display_camp, birth_year, birth_month, birth_day, birth_hour, birth_minute, birth_sex, birth_name, birth_longitude')
    .eq('id', user.id)
    .single();

  const hasBirth = profile?.birth_year != null;

  return (
    <>
      <Nav />
      <main className="min-h-dvh pt-14 pb-24">
        <div className="mx-auto max-w-[680px] space-y-10 px-5 pt-8">

          {/* 프로필 */}
          <div className="flex items-center gap-4">
            {profile?.profile_image ? (
              <img
                src={profile.profile_image}
                alt="프로필"
                className="w-12 h-12 rounded-full border border-line object-cover"
              />
            ) : (
              <div className="w-12 h-12 rounded-full border border-line bg-raised flex items-center justify-center">
                <span className="text-fg-3 text-lg">☿</span>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-white font-medium text-lg leading-tight">
                {profile?.kakao_nickname ?? '사용자'}
              </p>
              <p className="text-fg-3 text-xs mt-0.5">
                댓글에 보이는 성향: {CAMP_LABEL[profile?.display_camp ?? 'free'] ?? '무관'}
                {' · '}
                <Link href="/auth/setup?next=/mypage" className="underline underline-offset-2 hover:text-fg">바꾸기</Link>
                {isAdmin(user.id) && (<>{' · '}<Link href="/admin/numbers" className="underline underline-offset-2 hover:text-fg">주간 숫자</Link></>)}
              </p>
            </div>
          </div>

          {/* 탭 — 주소에 남아서 뒤로가기·공유해도 같은 탭이 열린다 */}
          <nav className="flex gap-1 border-b border-line" aria-label="마이페이지 메뉴">
            {TABS.map(t => (
              <Link
                key={t.key}
                href={t.key === 'saju' ? '/mypage' : `/mypage?tab=${t.key}`}
                aria-current={tab === t.key ? 'page' : undefined}
                className={`-mb-px border-b-2 px-3 py-2.5 text-sm transition-colors ${
                  tab === t.key ? 'border-white text-white font-medium' : 'border-transparent text-fg-3 hover:text-fg'
                }`}
              >
                {t.label}
              </Link>
            ))}
          </nav>

          {tab === 'comments' && <section><MyComments /></section>}
          {tab === 'follows' && <section><MyFollows /></section>}

          {tab === 'saju' && (<>

          {/* 산 새해 운세 — 생일을 다시 넣지 않고 바로 연다 */}
          <MyReports userId={user.id} />

          {/* 오늘의 사주 빠른 접근 */}
          {hasBirth && profile && (
            <section>
              <p className="eyebrow mb-3">오늘</p>
              <TodayButton profile={{
                birth_year: profile.birth_year!,
                birth_month: profile.birth_month!,
                birth_day: profile.birth_day!,
                birth_hour: profile.birth_hour ?? null,
                birth_minute: profile.birth_minute ?? 0,
                birth_sex: profile.birth_sex ?? 'male',
                birth_longitude: profile.birth_longitude ?? 127.0,
                birth_name: profile.birth_name ?? null,
              }} />
            </section>
          )}

          {/* 내 사주 정보 */}
          <section>
            <p className="eyebrow mb-3">내 사주 정보</p>
            <div className="surface-card space-y-4 p-5">
              {hasBirth ? (
                <>
                  <div>
                    <p className="text-fg-3 text-xs mb-1">저장된 출생 정보</p>
                    <p className="text-white text-sm leading-relaxed">
                      {formatBirthDate(profile as Parameters<typeof formatBirthDate>[0])}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {SAJU_TYPES.map(({ href, label }) => (
                      <Link
                        key={href}
                        href={href}
                        className="rounded-xl border border-line px-3 py-2.5 text-center text-sm text-fg-2 transition-all hover:border-line-strong hover:text-fg hover:bg-card"
                      >
                        {label}
                      </Link>
                    ))}
                  </div>
                  <p className="text-caption text-fg-4 text-center pt-1">
                    사주 페이지에서 정보를 수정하면 자동 저장돼요
                  </p>
                </>
              ) : (
                <div className="py-4 text-center space-y-3">
                  <p className="text-fg-3 text-sm">아직 저장된 출생 정보가 없어요</p>
                  <Link
                    href="/saju/full"
                    className="inline-block rounded-xl border border-line bg-raised px-5 py-2 text-sm text-fg-3 hover:text-fg hover:bg-raised transition-all"
                  >
                    사주 보러 가기
                  </Link>
                </div>
              )}
            </div>
          </section>

          {/* 열람 내역 */}
          <section>
            <p className="eyebrow mb-3">내가 본 풀이</p>
            <SajuHistory manage />
          </section>
          </>)}

        </div>
      </main>
    </>
  );
}
