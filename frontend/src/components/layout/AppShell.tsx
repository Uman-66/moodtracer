"use client";

import { Menu, X } from "lucide-react";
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
  { href: "/daily", label: "Daily" },
  { href: "/weekly", label: "Weekly" },
  { href: "/monthly", label: "Monthly" },
  { href: "/yearly", label: "Year in Pixels" },
  { href: "/insights", label: "Insights" },
  { href: "/journal", label: "Journal" },
  { href: "/settings", label: "Settings" },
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
          stroke="rgba(244,241,245,0.34)"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <circle cx="3" cy="13.5" r="2" fill="#72B7AD" />
        <circle cx="14" cy="6.2" r="2" fill="#A78BFA" />
        <circle cx="25" cy="4.4" r="2" fill="#E9A77E" />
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
      className={`flex h-9 items-center rounded-[8px] px-3 text-[13px] transition-colors duration-150 ${
        active
          ? "bg-white/[0.055] font-medium text-accent"
          : "text-text-2 hover:bg-white/[0.03] hover:text-text"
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
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const checkIn = () => {
    if (today) void openForDate(today);
  };

  return (
    <div className="min-h-full">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-56 flex-col border-r border-hairline bg-sidebar/65 backdrop-blur-2xl lg:flex">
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
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-hairline bg-sidebar/70 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Link href="/" aria-label="Moodtracer home" className="inline-flex items-center gap-2 rounded-lg">
          <BrandMark compact />
          <span className="font-display text-[21px] leading-none tracking-[-0.01em] text-text">Moodtracer</span>
        </Link>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={checkIn} disabled={!today}>
            Check in
          </Button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-hairline text-text-2 transition-colors hover:bg-white/[0.04] hover:text-text"
          >
            <Menu size={17} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-[#0b0d1f]/70 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="relative flex h-full w-[264px] max-w-[84vw] flex-col border-r border-hairline bg-sidebar/85 px-3 py-6 shadow-pop backdrop-blur-2xl">
            <div className="flex items-center justify-between px-2 pb-7">
              <BrandMark />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation"
                className="rounded-[8px] p-2 text-muted transition-colors hover:bg-white/[0.04] hover:text-text"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <div className="scrollbar-thin flex-1 overflow-y-auto">
              <NavLinks pathname={pathname} onNavigate={() => setDrawerOpen(false)} />
            </div>
            <div className="flex items-center justify-between px-2 pt-4 text-[11px] text-muted">
              <span>Private journal</span>
              <span className="font-mono text-[10.5px] tabular-nums">v{APP_VERSION}</span>
            </div>
          </div>
        </div>
      ) : null}

      <div className="lg:pl-56">
        <main className="mx-auto w-full max-w-[1140px] px-5 pb-28 pt-8 sm:px-8 lg:px-12 lg:pt-12">{children}</main>
      </div>
    </div>
  );
}
