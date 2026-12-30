"use client";

import {
  BarChart3,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  LayoutDashboard,
  LayoutGrid,
  Menu,
  Plus,
  Settings,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useToday } from "@/lib/hooks";
import { Button } from "@/components/ui/Button";
import { useEntryModal } from "@/components/providers/EntryModalProvider";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/daily", label: "Daily", icon: CalendarCheck },
  { href: "/weekly", label: "Weekly", icon: CalendarRange },
  { href: "/monthly", label: "Monthly", icon: CalendarDays },
  { href: "/yearly", label: "Yearly", icon: LayoutGrid },
  { href: "/insights", label: "Insights", icon: BarChart3 },
  { href: "/journal", label: "Journal", icon: BookOpen },
  { href: "/settings", label: "Settings", icon: Settings },
];

const BRAND_COLORS = ["#087F46", "#66BB6A", "#FBC02D", "#D32F2F"];

export function BrandMark() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 shrink-0 grid-cols-2 gap-[3px] rounded-[10px] border border-border bg-surface-2 p-[5px]" aria-hidden="true">
        {BRAND_COLORS.map((color) => (
          <span key={color} className="rounded-[2px]" style={{ backgroundColor: color }} />
        ))}
      </span>
      <span className="leading-tight">
        <span className="block font-display text-lg font-semibold tracking-tight text-text">Moodtracer</span>
        <span className="block text-[10px] font-medium tracking-[0.12em] text-muted">YEAR IN PIXELS</span>
      </span>
    </span>
  );
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main navigation" className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const active = pathname === item.href;
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
              active ? "bg-surface-2 font-medium text-text" : "text-text-2 hover:bg-surface-2/70 hover:text-text"
            }`}
          >
            <Icon size={18} className={active ? "text-accent" : "text-muted transition-colors group-hover:text-text-2"} aria-hidden="true" />
            {item.label}
            {active ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" /> : null}
          </Link>
        );
      })}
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
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-sidebar px-4 py-6 lg:flex">
        <div className="px-2">
          <Link href="/" aria-label="Moodtracer home">
            <BrandMark />
          </Link>
        </div>
        <div className="mt-8 flex-1 overflow-y-auto">
          <NavLinks pathname={pathname} />
        </div>
        <div className="mt-6 space-y-3 rounded-2xl border border-border bg-surface p-4">
          <p className="text-xs leading-relaxed text-text-2">One mood a day. Ten colours. A full year of you.</p>
          <Button className="w-full" onClick={checkIn} disabled={!today}>
            <Plus size={16} aria-hidden="true" />
            Today&apos;s check-in
          </Button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-sidebar/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/" aria-label="Moodtracer home">
          <BrandMark />
        </Link>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={checkIn} disabled={!today}>
            <Plus size={15} aria-hidden="true" />
            Check in
          </Button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            className="rounded-xl border border-border bg-surface p-2 text-text transition-colors hover:bg-surface-2"
          >
            <Menu size={20} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 animate-fade-in bg-black/60 backdrop-blur-[2px]" onClick={() => setDrawerOpen(false)} />
          <div className="relative flex h-full w-72 max-w-[85vw] animate-fade-up flex-col border-r border-border bg-sidebar px-4 py-5 shadow-pop">
            <div className="flex items-center justify-between px-2">
              <BrandMark />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation"
                className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-2 hover:text-text"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="mt-6 flex-1 overflow-y-auto">
              <NavLinks pathname={pathname} onNavigate={() => setDrawerOpen(false)} />
            </div>
            <p className="px-2 text-xs text-muted">Private mood journal · no account needed</p>
          </div>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pt-10">
          <div key={pathname} className="animate-fade-up">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
