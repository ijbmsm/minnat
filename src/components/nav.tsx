"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import type { DisplayCamp } from "@/types";
import { loginHref } from "@/lib/login";
import { ThemeToggle } from "./theme-toggle";

const CAMP_COLOR: Record<DisplayCamp, string> = {
  red:  "#ef4444",
  blue: "#3b82f6",
  free: "var(--fg-3)",
};

const isSajuPath     = (p: string) => p.startsWith("/saju");
const isBigPath      = (p: string) => p.startsWith("/big");
const isNowPath      = (p: string) => p.startsWith("/now");
const isPoliticsPath = (p: string) => p.startsWith("/politics") || p.startsWith("/stories") || p.startsWith("/issues") || p.startsWith("/politicians") || p.startsWith("/report");

function SearchLink({ className = "" }: { className?: string }) {
  return (
    <Link href="/search" aria-label="검색" className={`flex h-8 w-8 items-center justify-center rounded-lg text-fg-3 transition-colors hover:text-white ${className}`}>
      <svg aria-hidden width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    </Link>
  );
}

export function Nav() {
  const pathname = usePathname();
  const router   = useRouter();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<{ id: string; camp: DisplayCamp } | null | undefined>(undefined);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user: authUser } }) => {
      if (!authUser) { setUser(null); return; }
      supabase.from("user_profiles").select("display_camp").eq("id", authUser.id).single()
        .then(({ data }) => setUser({ id: authUser.id, camp: (data?.display_camp as DisplayCamp) ?? "free" }));
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) { setUser(null); return; }
      supabase.from("user_profiles").select("display_camp").eq("id", session.user.id).single()
        .then(({ data }) => setUser({ id: session.user.id, camp: (data?.display_camp as DisplayCamp) ?? "free" }));
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleLogout() {
    await createClient().auth.signOut();
    setUser(null);
    router.refresh();
  }

  const onPolitics = isPoliticsPath(pathname);
  const onSaju     = isSajuPath(pathname);
  const onBig      = isBigPath(pathname);
  const onNow      = isNowPath(pathname);

  return (
    <>
      <nav className="fixed top-0 z-50 w-full border-b border-line bg-canvas/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">

          {/* 로고 + 섹션 버튼 (좌측 그룹) */}
          <div className="flex items-center gap-3">
            <Link href="/" className="text-xl font-bold tracking-tight text-white hover:opacity-80 transition-opacity"
              style={{ fontFamily: "'Shilla Culture', serif", WebkitTextStroke: "0.5px currentColor" }}>
              술자리
            </Link>

            {/* 데스크탑: 주 메뉴(정치·사주) | 뉴스(지금 뜨는·큰 이슈) */}
            <div className="hidden md:flex items-center gap-0.5 ml-1">
              <div className="h-3.5 w-px bg-white/15 mr-2" />
              <Link href="/politics" title="진행 중인 사안과 기소·판결·징계 기록"
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  onPolitics ? "bg-white/10 text-white" : "text-fg-3 hover:text-white"
                }`}>
                정치
              </Link>
              <Link href="/saju" title="생년월일시로 계산한 원국과 풀이"
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  onSaju ? "bg-white/10 text-white" : "text-fg-3 hover:text-white"
                }`}>
                사주
              </Link>
              {/* 뉴스 두 갈래는 주 메뉴 뒤에 — 오늘 막 늘어나는 이야기 / 며칠째 많이 다뤄진 일 */}
              <div className="mx-2 h-3.5 w-px bg-white/15" />
              <Link href="/now" title="오늘 여러 언론이 한꺼번에 다루기 시작한 일"
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  onNow ? "bg-white/10 text-white" : "text-fg-3 hover:text-white"
                }`}>
                지금 뜨는
              </Link>
              <Link href="/big" title="정치 밖에서 며칠째 많이 보도된 일"
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  onBig ? "bg-white/10 text-white" : "text-fg-3 hover:text-white"
                }`}>
                큰 이슈
              </Link>
            </div>
          </div>

          {/* 로그인 / 유저 */}
          <div className="hidden md:flex items-center gap-2">
            <SearchLink />
            <ThemeToggle className="mr-1" />
            {user === undefined ? (
              <div className="h-7 w-16 rounded-lg bg-raised animate-pulse" />
            ) : user ? (
              <>
                <Link href="/mypage"
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    pathname === '/mypage' ? "bg-white/10 text-white" : "text-fg-3 hover:text-white"
                  }`}>
                  마이페이지
                </Link>
                <div className="h-2 w-2 rounded-full ring-2 ring-white/10" style={{ backgroundColor: CAMP_COLOR[user.camp] }} />
                <button onClick={handleLogout} className="rounded-lg px-3 py-1.5 text-sm text-fg-3 hover:text-white transition-colors">
                  로그아웃
                </button>
              </>
            ) : (
              <Link href={loginHref(pathname)}
                className="rounded-lg border border-line-strong bg-raised px-3 py-1.5 text-sm text-fg-2 hover:bg-white/10 hover:text-white transition-all">
                로그인
              </Link>
            )}
          </div>

          {/* 모바일 햄버거 */}
          <SearchLink className="ml-auto mr-1 md:hidden" />
          <button onClick={() => setOpen(!open)} className="relative flex h-8 w-8 items-center justify-center md:hidden" aria-label="메뉴">
            <span className={`absolute h-px w-4 bg-fg-2 transition-all duration-300 ${open ? "rotate-45" : "-translate-y-1.5"}`} />
            <span className={`absolute h-px w-4 bg-fg-2 transition-all duration-300 ${open ? "opacity-0" : ""}`} />
            <span className={`absolute h-px w-4 bg-fg-2 transition-all duration-300 ${open ? "-rotate-45" : "translate-y-1.5"}`} />
          </button>
        </div>
      </nav>

      {/* 모바일 메뉴 */}
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 bg-canvas/96 backdrop-blur-2xl pt-14 md:hidden">
            <div className="flex flex-col px-6 pt-8 pb-8 gap-2 h-full">

              {/* 정치 섹션 */}
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
                <Link href="/politics" onClick={() => setOpen(false)}
                  className={`flex items-center justify-between rounded-2xl px-5 py-4 text-lg font-medium transition-colors ${
                    onPolitics ? "bg-white/10 text-white" : "text-fg-2 hover:text-white"
                  }`}>
                  <span>정치</span>
                  <span className="text-sm text-fg-3">사안 · 기록 · 정치인</span>
                </Link>
              </motion.div>

              {/* 사주 섹션 */}
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                <Link href="/saju" onClick={() => setOpen(false)}
                  className={`flex items-center justify-between rounded-2xl px-5 py-4 text-lg font-medium transition-colors ${
                    onSaju ? "bg-white/10 text-white" : "text-fg-2 hover:text-white"
                  }`}>
                  <span>사주</span>
                  <span className="text-sm text-fg-3">종합 · 연애운 · 직업운</span>
                </Link>
              </motion.div>

              {/* 지금 뜨는 이슈 — 여러 곳에서 동시에 늘어나는 이야기 */}
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.025 }}>
                <Link href="/now" onClick={() => setOpen(false)}
                  className={`flex items-center justify-between rounded-2xl px-5 py-4 text-lg font-medium transition-colors ${
                    onNow ? "bg-white/10 text-white" : "text-fg-2 hover:text-white"
                  }`}>
                  <span>지금 뜨는 이슈</span>
                  <span className="text-sm text-fg-3">오늘 막 늘어나는 이야기</span>
                </Link>
              </motion.div>

              {/* 큰 이슈 — 정치가 아닌, 많이 보도된 일 */}
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.075 }}>
                <Link href="/big" onClick={() => setOpen(false)}
                  className={`flex items-center justify-between rounded-2xl px-5 py-4 text-lg font-medium transition-colors ${
                    onBig ? "bg-white/10 text-white" : "text-fg-2 hover:text-white"
                  }`}>
                  <span>큰 이슈</span>
                  <span className="text-sm text-fg-3">며칠째 많이 다뤄진 일</span>
                </Link>
              </motion.div>

              {/* 로그인 / 로그아웃 */}
              <div className="mt-auto">
                <p className="mb-2 px-1 text-meta text-fg-3">화면 테마</p>
                <ThemeToggle withLabels className="mb-5" />
                <div className="h-px bg-line mb-4" />
                {user === undefined ? null : user ? (
                  <div className="flex flex-col gap-2">
                    <Link href="/mypage" onClick={() => setOpen(false)}
                      className={`flex items-center justify-between rounded-2xl px-5 py-4 text-lg font-medium transition-colors ${
                        pathname === '/mypage' ? "bg-white/10 text-white" : "text-fg-2 hover:text-white"
                      }`}>
                      <span>마이페이지</span>
                      <span className="text-sm text-fg-3">열람 내역 · 내 정보</span>
                    </Link>
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-2 rounded-full" style={{ backgroundColor: CAMP_COLOR[user.camp] }} />
                        <span className="text-sm text-fg-3">로그인됨</span>
                      </div>
                      <button onClick={() => { handleLogout(); setOpen(false); }}
                        className="rounded-lg px-4 py-2 text-sm text-fg-3 hover:text-white transition-colors">
                        로그아웃
                      </button>
                    </div>
                  </div>
                ) : (
                  <Link href={loginHref(pathname)} onClick={() => setOpen(false)}
                    className="block rounded-2xl border border-line-strong bg-raised px-5 py-3.5 text-center text-base text-fg-2 hover:bg-white/10 hover:text-white transition-all">
                    카카오 로그인
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
