import { type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { LoaderCircle, LogIn, RotateCw, TriangleAlert } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { ApiError } from '@workspace/api-client-react';
import { useAuth } from '@workspace/replit-auth-web';

export function Button({ className = '', children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100 ${className}`} {...props}>{children}</button>;
}
export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 ${className}`} {...props} />;
}
export function Textarea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 ${className}`} {...props} />;
}
export function Card({ className = '', children, ...props }: HTMLAttributes<HTMLElement> & { className?: string; children: ReactNode }) {
  return <section className={`rounded-2xl border border-card-border bg-card p-5 shadow-[0_14px_40px_-28px_rgba(0,0,0,.45)] ${className}`} {...props}>{children}</section>;
}
export function Pill({ children, tone = 'indigo' }: { children: ReactNode; tone?: 'indigo'|'cyan'|'amber'|'rose'|'green' }) {
  const colors = {
    indigo: 'bg-primary/10 text-primary',
    cyan: 'bg-accent/15 text-[hsl(var(--accent))]',
    amber: 'bg-amber-400/15 text-amber-600 dark:text-amber-300',
    rose: 'bg-destructive/10 text-destructive',
    green: 'bg-emerald-400/15 text-emerald-600 dark:text-emerald-300',
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ${colors[tone]}`}>{children}</span>;
}
export function LoadingBlock({ label = 'Loading your workspace' }: { label?: string }) {
  return (
    <div className="flex min-h-48 items-center justify-center rounded-2xl border border-border bg-card">
      <LoaderCircle className="mr-2 animate-spin text-primary" size={18} />
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}
export function EmptyState({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 text-center">
      <div className="mb-3 grid size-10 place-items-center rounded-xl bg-secondary text-primary text-lg font-bold">+</div>
      <h3 className="font-display text-base font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{detail}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export function ErrorState({ onRetry, error }: { onRetry: () => void; error?: unknown }) {
  const { login } = useAuth();
  const isUnauthorized = error instanceof ApiError && error.status === 401;

  if (isUnauthorized) {
    return (
      <div className="rounded-2xl border border-amber-400/25 bg-amber-400/5 p-6 text-center">
        <div className="mx-auto mb-3 grid size-10 place-items-center rounded-xl bg-amber-400/15 text-amber-600 dark:text-amber-300">
          <LogIn size={18} />
        </div>
        <p className="font-semibold">Your session has expired</p>
        <p className="mt-1 text-sm text-muted-foreground">Sign in again to keep viewing your data.</p>
        <Button onClick={login} className="mt-4 bg-primary text-white" data-testid="button-session-login">
          <LogIn size={14} /> Sign in
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-destructive/25 bg-destructive/5 p-6 text-center">
      <div className="mx-auto mb-3 grid size-10 place-items-center rounded-xl bg-destructive/10 text-destructive">
        <TriangleAlert size={18} />
      </div>
      <p className="font-semibold text-destructive">We couldn't load this view.</p>
      <p className="mt-1 text-sm text-muted-foreground">Something went wrong talking to the server. Try again in a moment.</p>
      <Button onClick={onRetry} className="mt-4 bg-destructive text-destructive-foreground hover:opacity-90" data-testid="button-retry">
        <RotateCw size={14} /> Retry
      </Button>
    </div>
  );
}
export function ScoreRing({ score, label = 'match', size = 'lg' }: { score: number; label?: string; size?: 'sm'|'lg' }) {
  const reduce = useReducedMotion();
  const radius = size === 'lg' ? 44 : 30; const circ = 2 * Math.PI * radius;
  return (
    <div className={`relative ${size === 'lg' ? 'size-28' : 'size-[76px]'}`}>
      <svg className="size-full -rotate-90" viewBox="0 0 110 110">
        <circle cx="55" cy="55" r={radius} fill="none" stroke="hsl(var(--secondary))" strokeWidth="8" />
        <motion.circle
          cx="55"
          cy="55"
          r={radius}
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: circ - (circ * score) / 100 }}
          transition={{ duration: reduce ? 0 : 0.9, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className={`font-display font-bold ${size === 'lg' ? 'text-2xl' : 'text-lg'}`}>{score}</div>
          <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</div>
        </div>
      </div>
    </div>
  );
}
export function ProgressBar({ value, color = 'bg-primary' }: { value: number; color?: string }) {
  const reduce = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="h-2 overflow-hidden rounded-full bg-secondary">
      <motion.div
        className={`h-full rounded-full ${color}`}
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: reduce ? 0 : 0.7, ease: [0.16, 1, 0.3, 1] }}
      />
    </div>
  );
}
