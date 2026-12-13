"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { Person } from "@/lib/people";
import { PersonSwitcher } from "./PersonSwitcher";

// ----------------------------------------------------------------------
// 모바일·데스크탑이 같은 정보 구조를 쓴다. 항목·라벨·그룹 모두 동일.
// 시각만 다름: 모바일은 상단(로고+더보기) + 하단탭, 데스크탑은 상단바
// (로고 + 1차 탭 + 더보기) 한 줄.
//
// 1차 (사용자 지정): 예약 · 방문이력 · 질환추적
// 홈은 좌측 로고 클릭으로 접근. 리포트·그래프·다이어리·식단 등은 "더보기".
// ----------------------------------------------------------------------

type LeafLink = {
  href: string;
  label: string;
  short?: string; // 모바일 하단탭용 짧은 라벨
  icon: (p: { className?: string }) => React.ReactElement;
};

const PRIMARY: LeafLink[] = [
  { href: "/appointments", label: "예약", icon: IconCalendar },
  { href: "/visits", label: "방문이력", icon: IconStethoscope },
  { href: "/conditions", label: "건강추적", icon: IconPulse },
];

const SECONDARY_GROUPS: { label: string; items: LeafLink[] }[] = [
  // "리포트" 그룹은 사용자 요청으로 메뉴에서 숨김 — 라우트는 그대로 살아있음.
  // 다시 쓰고 싶으면 아래 블록 주석 해제.
  // {
  //   label: "리포트",
  //   items: [
  //     { href: "/health", label: "리포트", icon: IconHeart },
  //     { href: "/health/chart", label: "조울모니터링", icon: IconChart },
  //     { href: "/diary", label: "다이어리", icon: IconLock },
  //   ],
  // },
  // 리포트 그룹 숨김 때 같이 빠졌던 조울 그래프 복구 (사용자 요청).
  {
    label: "란하 컨디션",
    items: [
      { href: "/health/chart", label: "조울 그래프", icon: IconChart },
    ],
  },
  {
    label: "비공개",
    items: [
      { href: "/diary", label: "다이어리", icon: IconLock },
    ],
  },
  {
    label: "기타",
    items: [
      // 사용자 요청으로 숨김 — 필요하면 다시 노출.
      // { href: "/meals", label: "식단", icon: IconUtensils },
      // { href: "/period", label: "생리주기", icon: IconDrop },
      // { href: "/cautions", label: "주의음식", icon: IconAlert },
      // { href: "/notes", label: "선생님메모", icon: IconNote },
      { href: "/profile", label: "프로필", icon: IconUser },
      { href: "/admin", label: "관리자", icon: IconGear },
    ],
  },
];

const ALL_HREFS = [
  ...PRIMARY,
  ...SECONDARY_GROUPS.flatMap((g) => g.items),
].map((i) => i.href);

// 현재 경로에 가장 구체적으로 매칭되는 href 하나만 활성. /health 와
// /health/chart 가 동시에 켜지는 문제 방지 (가장 긴 접두사가 승리).
function activeHrefFor(pathname: string): string {
  if (pathname === "/") return "/";
  let best = "";
  for (const h of ALL_HREFS) {
    if (h === "/") continue;
    if (pathname === h || pathname.startsWith(h + "/")) {
      if (h.length > best.length) best = h;
    }
  }
  return best;
}

export function Nav({ currentPerson }: { currentPerson?: Person } = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);

  const active = activeHrefFor(pathname);
  const isActive = (href: string) => href === active;
  const moreActive = SECONDARY_GROUPS.some((g) =>
    g.items.some((it) => it.href === active),
  );

  // 라우트 변경 시 더보기 닫기
  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  // 모바일 드로어 높이 = 화면에서 (드로어 시작 위치 ~ 하단 탭바 위) 까지.
  // 고정 70vh 였을 땐 작은 폰·가로 모드에서 드로어 아래쪽이 하단 탭바 밑으로
  // 들어가 '관리자'·'로그아웃' 등을 누를 수 없었음. 회전·주소창 변화에도
  // 다시 계산.
  const drawerRef = useRef<HTMLDivElement>(null);
  const tabBarRef = useRef<HTMLDivElement>(null);
  const [drawerMaxH, setDrawerMaxH] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!moreOpen) return;
    function measure() {
      const d = drawerRef.current;
      if (!d) return;
      const top = d.getBoundingClientRect().top;
      const tab = tabBarRef.current?.getBoundingClientRect().height ?? 0;
      setDrawerMaxH(Math.max(120, Math.floor(window.innerHeight - top - tab)));
    }
    measure();
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, [moreOpen]);

  // 모바일 드로어가 열려 있는 동안 뒤 페이지 스크롤 잠금 (딤 위를 쓸어도
  // 뒤 페이지가 움직이지 않게). 데스크탑 드롭다운은 잠그지 않음.
  useEffect(() => {
    if (!moreOpen) return;
    if (!window.matchMedia("(max-width: 639px)").matches) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [moreOpen]);

  // Escape 로 닫기
  useEffect(() => {
    if (!moreOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMoreOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  async function logout() {
    await fetch("/api/login", { method: "DELETE" });
    setMoreOpen(false);
    router.push("/login");
    router.refresh();
  }

  // 로그인 페이지에선 Nav 숨김 — root layout 이 모든 경로에 Nav 를 심지만
  // /login 은 자체 full-screen UI 라서 Nav 가 거슬린다. (hook 전부 호출된
  // 뒤에 early-return 해야 React Hook 규칙 지켜짐.)
  if (pathname === "/login") return null;

  return (
    <>
      {/* 바깥 클릭용 백드롭. 토글 버튼/패널은 z-40 으로 이 위에 있어
          서로 싸우지 않음 (이전 mousedown 레이스 버그 제거). */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/10 sm:bg-transparent"
          aria-hidden
          onClick={() => setMoreOpen(false)}
        />
      )}

      {/* ─── 상단 바 ────────────────────────────────────────── */}
      <nav className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
        <div className="container-narrow flex items-center justify-between gap-2 py-3">
          <Link
            href="/"
            aria-label="홈"
            className="inline-flex items-center"
            onClick={() => {
              // 로고 = 홈 = "전체" 리셋. PersonSwitcher 가 리슨해서 UI 즉시
              // 업데이트. 쿠키/서버 반영은 PersonSwitcher 쪽 핸들러가 담당.
              if (typeof window !== "undefined") {
                window.dispatchEvent(
                  new CustomEvent("md:subject", { detail: "전체" }),
                );
              }
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="MyDoctor"
              width={40}
              height={40}
              className="h-10 w-10"
            />
          </Link>

          {/* 데스크탑: 1차 탭 + 더보기 (≥sm) */}
          <div className="hidden items-center gap-1 sm:flex">
            {PRIMARY.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm",
                  isActive(l.href)
                    ? "bg-accent font-medium text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent/60",
                )}
              >
                {l.label}
              </Link>
            ))}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm",
                  moreActive
                    ? "bg-accent font-medium text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent/60",
                )}
              >
                더보기
                <Chevron open={moreOpen} />
              </button>
              {moreOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-40 mt-1 max-h-[calc(100dvh-5rem)] w-64 overflow-y-auto overscroll-contain rounded-md border bg-card shadow-lg"
                >
                  <MoreContent isActive={isActive} onLogout={logout} onNavigate={() => setMoreOpen(false)} />
                </div>
              )}
            </div>
          </div>

          {/* 모바일: 햄버거/X 더보기 (<sm) */}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-label={moreOpen ? "메뉴 닫기" : "메뉴 열기"}
            aria-expanded={moreOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-accent/60 sm:hidden"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {moreOpen ? (
                <>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </>
              ) : (
                <>
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </>
              )}
            </svg>
          </button>
        </div>

        {/* 전역 인물 선택 행 — 모바일·데스크탑 공통, 항상 보임 */}
        <div className="border-t bg-background/60">
          <div className="container-narrow flex items-center justify-center py-1.5 sm:justify-start">
            <PersonSwitcher current={currentPerson} />
          </div>
        </div>

        {/* 모바일 더보기 드로어 (상단바 아래로 펼침) */}
        {moreOpen && (
          <div className="border-t bg-card sm:hidden">
            <div
              ref={drawerRef}
              className="container-narrow max-h-[70vh] overflow-y-auto overscroll-contain py-1"
              style={drawerMaxH ? { maxHeight: drawerMaxH } : undefined}
            >
              <MoreContent
                isActive={isActive}
                onLogout={logout}
                onNavigate={() => setMoreOpen(false)}
                includePrimary
              />
            </div>
          </div>
        )}
      </nav>

      {/* ─── 모바일 하단 탭 바 ───────────────────────────────── */}
      <div
        ref={tabBarRef}
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur sm:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto flex max-w-3xl items-stretch">
          {PRIMARY.map((l) => (
            <BottomTab
              key={l.href}
              link={l}
              active={isActive(l.href)}
              onNavigate={() => setMoreOpen(false)}
            />
          ))}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px]",
              moreActive || moreOpen ? "text-primary" : "text-muted-foreground",
            )}
            aria-label="더보기"
          >
            <IconMore className="h-5 w-5 stroke-[1.8]" />
            <span>더보기</span>
          </button>
        </div>
      </div>
    </>
  );
}

// ─── 공통 더보기 콘텐츠 (모바일·데스크탑 동일) ───────────────────
// 모바일 햄버거 메뉴는 1차 메뉴까지 포함한 "전체 메뉴" 로 보여준다.
// (데스크탑 드롭다운은 1차 탭이 상단바에 이미 있으므로 제외)
const MAIN_GROUP: { label: string; items: LeafLink[] } = {
  label: "메인",
  items: [{ href: "/", label: "홈", icon: IconHome }, ...PRIMARY],
};

function MoreContent({
  isActive,
  onLogout,
  onNavigate,
  includePrimary = false,
}: {
  isActive: (href: string) => boolean;
  onLogout: () => void;
  onNavigate: () => void;
  includePrimary?: boolean;
}) {
  const groups = includePrimary
    ? [MAIN_GROUP, ...SECONDARY_GROUPS]
    : SECONDARY_GROUPS;
  return (
    <div className="divide-y">
      {groups.map((g) => (
        <section key={g.label} className="p-2">
          <div className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {g.label}
          </div>
          <ul>
            {g.items.map((it) => {
              const Icon = it.icon;
              const active = isActive(it.href);
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    role="menuitem"
                    onClick={onNavigate}
                    className={cn(
                      "flex min-h-[40px] items-center gap-2.5 rounded-md px-2 py-2 text-sm",
                      active
                        ? "bg-accent font-medium text-accent-foreground"
                        : "hover:bg-accent/60",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span>{it.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <section className="p-2">
        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-[40px] w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-sm text-muted-foreground hover:bg-accent/60"
        >
          <IconLogout className="h-4 w-4 shrink-0" />
          로그아웃
        </button>
      </section>
    </div>
  );
}

// 탭/메뉴 클릭 즉시 메뉴를 닫는다. 이전엔 pathname 이 바뀔 때(= 새 페이지
// 서버 렌더 완료 후)에만 닫혀서, 실데이터로 수 초 걸리는 동안 메뉴가 그대로
// 떠 있어 "눌러도 반응 없음" 으로 보였음.
function BottomTab({
  link,
  active,
  onNavigate,
}: {
  link: LeafLink;
  active: boolean;
  onNavigate: () => void;
}) {
  const Icon = link.icon;
  return (
    <Link
      href={link.href}
      onClick={onNavigate}
      className={cn(
        "relative flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px]",
        active ? "text-primary" : "text-muted-foreground",
      )}
      aria-current={active ? "page" : undefined}
    >
      <Icon className={cn("h-5 w-5", active ? "stroke-[2.2]" : "stroke-[1.8]")} />
      <span className={cn(active && "font-medium")}>{link.short ?? link.label}</span>
      <PendingBar />
    </Link>
  );
}

// 링크 이동 대기 중 표시 (Link 자식에서만 동작). 탭 직후 바로 시각 피드백.
function PendingBar() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={cn(
        "absolute left-1/2 top-0 h-0.5 w-8 -translate-x-1/2 rounded-full bg-primary transition-opacity",
        pending ? "animate-pulse opacity-100" : "opacity-0",
      )}
    />
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("transition-transform", open && "rotate-180")}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

// ----------------------------------------------------------------------
// 인라인 아이콘 (외부 의존성 제거). stroke 기반으로 크기 변경에 강함.
// ----------------------------------------------------------------------

function svg(children: React.ReactNode, className?: string) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

function IconHome({ className }: { className?: string }) {
  return svg(
    <>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5 10v10h14V10" />
    </>,
    className,
  );
}
function IconHeart({ className }: { className?: string }) {
  return svg(
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 1 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />,
    className,
  );
}
function IconUtensils({ className }: { className?: string }) {
  return svg(
    <>
      <path d="M3 3v8a3 3 0 0 0 3 3v7" />
      <path d="M9 3v8a3 3 0 0 1-3 3" />
      <path d="M6 14v7" />
      <path d="M15 3v18" />
      <path d="M18 3c1.5 0 3 1 3 4v6a2 2 0 0 1-2 2h-1V3z" />
    </>,
    className,
  );
}
function IconCalendar({ className }: { className?: string }) {
  return svg(
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <line x1="16" y1="3" x2="16" y2="7" />
      <line x1="8" y1="3" x2="8" y2="7" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </>,
    className,
  );
}
function IconMore({ className }: { className?: string }) {
  return svg(
    <>
      <circle cx="5" cy="12" r="1.5" />
      <circle cx="12" cy="12" r="1.5" />
      <circle cx="19" cy="12" r="1.5" />
    </>,
    className,
  );
}
function IconStethoscope({ className }: { className?: string }) {
  return svg(
    <>
      <path d="M5 3v6a4 4 0 0 0 8 0V3" />
      <path d="M5 3h2" />
      <path d="M11 3h2" />
      <path d="M9 13v3a5 5 0 0 0 10 0v-1" />
      <circle cx="19" cy="14" r="2" />
    </>,
    className,
  );
}
function IconClipboard({ className }: { className?: string }) {
  return svg(
    <>
      <rect x="6" y="4" width="12" height="17" rx="2" />
      <rect x="9" y="2" width="6" height="4" rx="1" />
      <line x1="9" y1="11" x2="15" y2="11" />
      <line x1="9" y1="15" x2="15" y2="15" />
    </>,
    className,
  );
}
function IconChart({ className }: { className?: string }) {
  return svg(
    <>
      <path d="M3 3v18h18" />
      <polyline points="7 14 11 10 14 13 20 7" />
    </>,
    className,
  );
}
function IconPulse({ className }: { className?: string }) {
  return svg(
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 12h4l2-4 3 8 2-5 1 1h6" />
    </>,
    className,
  );
}
function IconDrop({ className }: { className?: string }) {
  return svg(
    <path d="M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z" />,
    className,
  );
}
function IconUser({ className }: { className?: string }) {
  return svg(
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>,
    className,
  );
}
function IconLock({ className }: { className?: string }) {
  return svg(
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>,
    className,
  );
}
function IconAlert({ className }: { className?: string }) {
  return svg(
    <>
      <path d="M12 3 2 21h20L12 3z" />
      <line x1="12" y1="10" x2="12" y2="14" />
      <line x1="12" y1="17" x2="12" y2="17" />
    </>,
    className,
  );
}
function IconNote({ className }: { className?: string }) {
  return svg(
    <>
      <path d="M4 4h11l5 5v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
      <polyline points="15 4 15 9 20 9" />
      <line x1="7" y1="13" x2="15" y2="13" />
      <line x1="7" y1="17" x2="13" y2="17" />
    </>,
    className,
  );
}
function IconPaperclip({ className }: { className?: string }) {
  return svg(
    <path d="M21 10l-9.19 9.19a5 5 0 0 1-7.07-7.07l9.19-9.19a3 3 0 0 1 4.24 4.24l-9.19 9.19a1 1 0 0 1-1.41-1.41l8.12-8.12" />,
    className,
  );
}
function IconLogout({ className }: { className?: string }) {
  return svg(
    <>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </>,
    className,
  );
}
function IconGear({ className }: { className?: string }) {
  return svg(
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </>,
    className,
  );
}
