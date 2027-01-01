"use client";

import { BookOpen, Briefcase, CalendarDays, Home, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useToday } from "@/lib/hooks";
import { Button } from "@/components/ui/Button";
import { useEntryModal } from "@/components/providers/EntryModalProvider";

interface NavItem {
  href: string;
  label: string;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Overview" },
  { href: "/productivity", label: "Productivity" },
  { href: "/productivity/journal", label: "Productivity journal" },
  { href: "/daily", label: "Daily" },
  { href: "/weekly", label: "Weekly" },
  { href: "/monthly", label: "Monthly" },
  { href: "/yearly", label: "Year in Pixels" },
  { href: "/insights", label: "Insights" },
  { href: "/journal", label: "Journal" },
  { href: "/settings", label: "Settings" },
];

const MOBILE_PRIMARY_ITEMS = [
  { href: "/", label: "Home", Icon: Home },
  { href: "/productivity", label: "Productivity", Icon: Briefcase },
  { href: "/yearly", label: "Year", Icon: CalendarDays },
  { href: "/journal", label: "Journal", Icon: BookOpen },
];

const APP_VERSION = "1.2.0";

/**
 * Moodtracer mark: three day dots joined by a single traced line. No tile,
 * no gradient; the mark sits directly on the sidebar tone.
 */
export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 28 18" className="h-[18px] w-7 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M3 13.5 C 7.5 12.6, 9 5.4, 14 6.2 S 19.5 11.6, 25 4.4"
          stroke="var(--accent)"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <circle cx="3" cy="13.5" r="2" fill="#7FC0C4" />
        <circle cx="14" cy="6.2" r="2" fill="#91C8E3" />
        <circle cx="25" cy="4.4" r="2" fill="#C1E3F2" />
      </svg>
      {compact ? null : (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[22px] leading-none tracking-[-0.01em] text-text">Moodtracer</span>
          <span className="mt-1.5 text-[11px] text-muted">A year in pixels</span>
        </span>
      )}
    </span>
  );
}

function NavLink({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`flex h-10 items-center rounded-[12px] px-3 text-[13px] transition-[background-color,color,box-shadow,transform] duration-200 ease-out ${
        active
          ? "bg-accent-soft font-medium text-text shadow-[inset_0_1px_0_var(--glass-highlight)]"
          : "text-text-2 hover:bg-[var(--hover-surface)] hover:text-text"
      }`}
    >
      {item.label}
    </Link>
  );
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const mainItems = NAV_ITEMS.filter((item) => item.href !== "/settings");
  const settings = NAV_ITEMS.find((item) => item.href === "/settings");
  return (
    <nav aria-label="Main navigation" className="flex flex-col gap-0.5">
      {mainItems.map((item) => (
        <NavLink key={item.href} item={item} active={pathname === item.href} onNavigate={onNavigate} />
      ))}
      {settings ? (
        <>
          <div className="my-4 h-px bg-hairline" aria-hidden="true" />
          <NavLink item={settings} active={pathname === settings.href} onNavigate={onNavigate} />
        </>
      ) : null}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const today = useToday();
  const { openForDate } = useEntryModal();
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onVisibility = () => {
      document.documentElement.classList.toggle("app-backgrounded", document.hidden);
    };
    document.addEventListener("visibilitychange", onVisibility);
    onVisibility();
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [moreOpen]);

  const checkIn = () => {
    if (today) void openForDate(today);
  };
  const isPrimaryActive = (href: string) =>
    pathname === href || (href === "/productivity" && pathname.startsWith("/productivity/"));
  const moreItems = NAV_ITEMS.filter((item) => !MOBILE_PRIMARY_ITEMS.some((primary) => primary.href === item.href));
  const moreActive = !MOBILE_PRIMARY_ITEMS.some((item) => isPrimaryActive(item.href));

  return (
    <div className="app-root min-h-full">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-56 flex-col border-r border-hairline bg-sidebar shadow-[18px_0_60px_-42px_rgba(30,70,120,0.45)]  lg:flex">
        <div className="px-5 pb-8 pt-7">
          <Link href="/" aria-label="Moodtracer home" className="inline-flex rounded-lg">
            <BrandMark />
          </Link>
        </div>
        <div className="scrollbar-thin flex-1 overflow-y-auto px-3">
          <NavLinks pathname={pathname} />
        </div>
        <div className="flex items-center justify-between border-t border-hairline px-5 py-4 text-[11px] text-muted">
          <span>Private journal</span>
          <span className="font-mono text-[10.5px] tabular-nums">v{APP_VERSION}</span>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-hairline bg-sidebar px-4 py-3  lg:hidden">
        <Link href="/" aria-label="Moodtracer home" className="inline-flex items-center gap-2 rounded-lg">
          <BrandMark compact />
          <span className="font-display text-[21px] leading-none tracking-[-0.01em] text-text">Moodtracer</span>
        </Link>
        <div className="flex items-center gap-2">
          {pathname.startsWith("/productivity") ? null : (
            <Button size="sm" onClick={checkIn} disabled={!today}>
              Check in
            </Button>
          )}
        </div>
      </header>

      <nav
        aria-label="Bottom navigation"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-hairline bg-sidebar px-1 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-12px_40px_-22px_rgba(40,90,150,0.45)]  lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {MOBILE_PRIMARY_ITEMS.map(({ href, label, Icon }) => {
            const active = isPrimaryActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-[14px] px-1 text-[10px] leading-tight transition-[background-color,color] duration-200 ${
                  active ? "bg-accent-soft text-text" : "text-muted hover:bg-[var(--hover-surface)] hover:text-text-2"
                }`}
              >
                <Icon size={17} strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            aria-label="More sections"
            aria-expanded={moreOpen}
            aria-controls="mobile-more-sections"
            aria-pressed={moreActive || moreOpen}
            onClick={() => setMoreOpen((open) => !open)}
            className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-[14px] px-1 text-[10px] leading-tight transition-[background-color,color] duration-200 ${
              moreActive || moreOpen ? "bg-accent-soft text-text" : "text-muted hover:bg-[var(--hover-surface)] hover:text-text-2"
            }`}
          >
            <MoreHorizontal size={18} aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {moreOpen ? (
        <>
          <button
            type="button"
            aria-label="Close more sections"
            className="fixed inset-0 z-40 bg-black/30 lg:hidden"
            onClick={() => setMoreOpen(false)}
          />
          <div
            id="mobile-more-sections"
            role="dialog"
            aria-modal="true"
            aria-label="More sections"
            className="animate-tab-pop fixed right-3 z-50 max-h-[min(60vh,480px)] w-[min(280px,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-[var(--glass-border-bright)] bg-surface-3 p-4 shadow-pop lg:hidden"
            style={{ bottom: "calc(4.75rem + env(safe-area-inset-bottom))" }}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg text-text">More sections</h2>
              <span className="font-mono text-[10px] text-muted">v{APP_VERSION}</span>
            </div>
            <nav aria-label="More sections" className="grid grid-cols-2 gap-1">
              {moreItems.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  active={pathname === item.href}
                  onNavigate={() => setMoreOpen(false)}
                />
              ))}
            </nav>
          </div>
        </>
      ) : null}

      <div className="lg:pl-56">
        <main
          key={pathname}
          className="mx-auto w-full max-w-[1140px] animate-page-in px-5 pb-28 pt-8 sm:px-8 lg:px-12 lg:pt-12"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
