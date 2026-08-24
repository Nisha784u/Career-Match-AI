import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTheme } from 'next-themes';
import { Link, useLocation } from 'wouter';
import {
  ArrowUpRight,
  BriefcaseBusiness,
  ChevronRight,
  FileText,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { useAuth } from '@workspace/replit-auth-web';
import { initials } from '@/lib/format';

const items = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/resumes', label: 'Resumes', icon: FileText },
  { href: '/jobs', label: 'Job matcher', icon: Target },
  { href: '/interview', label: 'Interview prep', icon: MessageSquareText },
  { href: '/applications', label: 'Applications', icon: BriefcaseBusiness },
];

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`flex items-center gap-2.5 font-display text-lg font-bold tracking-tight ${light ? 'text-white' : 'text-foreground'}`}
      data-testid="link-brand"
    >
      <span className="grid size-8 place-items-center rounded-[10px] bg-primary text-white shadow-lg shadow-primary/20">
        <Sparkles size={16} />
      </span>
      career<span className="text-primary">signal</span>
    </Link>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  return (
    <button
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className="grid size-9 place-items-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground"
      aria-label="Toggle theme"
      data-testid="button-theme-toggle"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={isDark ? 'moon' : 'sun'}
          initial={{ opacity: 0, rotate: -60, scale: 0.6 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 60, scale: 0.6 }}
          transition={{ duration: 0.2 }}
          className="grid place-items-center"
        >
          {isDark ? <Moon size={16} /> : <Sun size={16} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [location] = useLocation();
  const { user } = useAuth();
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Account';
  const activeHref = location === '/' ? '/dashboard' : location;

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col bg-sidebar px-4 py-5 text-sidebar-foreground transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between px-3">
          <Brand light />
          <button onClick={() => setOpen(false)} className="text-white/50 lg:hidden" data-testid="button-close-menu">
            <X size={19} />
          </button>
        </div>
        <div className="mt-10 px-3 text-[10px] font-bold uppercase tracking-[.18em] text-white/35">Workspace</div>
        <nav className="mt-3 space-y-1">
          {items.map(({ href, label, icon: Icon }) => {
            const active = activeHref === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className="relative flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-white/58 transition hover:text-white"
                data-testid={`link-nav-${label.toLowerCase().replaceAll(' ', '-')}`}
              >
                {active && (
                  <motion.span
                    layoutId="active-nav-pill"
                    className="absolute inset-0 rounded-xl bg-white/12"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  />
                )}
                <Icon size={17} className="relative" />
                <span className={`relative ${active ? 'text-white' : ''}`}>{label}</span>
                {active && <ChevronRight size={14} className="relative ml-auto opacity-60" />}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto rounded-2xl border border-white/10 bg-white/7 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Sparkles size={14} className="text-[hsl(var(--sidebar-primary))]" /> Weekly signal
          </div>
          <p className="mt-2 text-xs leading-relaxed text-white/55">
            Your profile is getting stronger. Add one impact metric to raise your ATS signal.
          </p>
          <Link
            href="/resumes"
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[hsl(var(--sidebar-primary))] hover:text-white"
            data-testid="link-weekly-signal"
          >
            Improve resume <ArrowUpRight size={13} />
          </Link>
        </div>
        <Link
          href="/settings"
          className="mt-4 flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/60 hover:bg-white/7 hover:text-white"
          data-testid="link-nav-settings"
        >
          <Settings size={17} /> Settings
        </Link>
      </aside>

      <AnimatePresence>
        {open && (
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
            data-testid="button-overlay"
          />
        )}
      </AnimatePresence>

      <main className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-border/70 bg-background/90 px-5 backdrop-blur-md lg:px-10">
          <button
            onClick={() => setOpen(true)}
            className="rounded-lg p-2 text-muted-foreground hover:bg-secondary lg:hidden"
            data-testid="button-open-menu"
          >
            <Menu size={20} />
          </button>
          <div className="hidden text-sm text-muted-foreground lg:block">Your next move, made clearer.</div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/jobs"
              className="hidden items-center gap-2 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-primary/15 transition hover:-translate-y-0.5 sm:flex"
              data-testid="link-header-match"
            >
              Find your next match <Target size={14} />
            </Link>
            <Link
              href="/settings"
              className="grid size-9 place-items-center overflow-hidden rounded-full bg-secondary text-xs font-bold text-primary"
              data-testid="link-header-profile"
            >
              {user?.profileImageUrl ? (
                <img src={user.profileImageUrl} alt={fullName} className="size-full object-cover" />
              ) : (
                initials(fullName)
              )}
            </Link>
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
