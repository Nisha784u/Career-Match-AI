import { useState, type FormEvent } from 'react';
import { BriefcaseBusiness, FileText, MessageSquareText, Sparkles, Target } from 'lucide-react';
import { Brand } from '@/components/AppShell';
import { Button, Card, Input } from '@/components/ui';
import { FadeIn, HoverLift, Stagger, StaggerItem } from '@/components/motion';

const features = [
  {
    icon: FileText,
    title: 'AI resume analysis',
    detail: 'Upload your resume and get an ATS-style score with concrete, evidence-based suggestions.',
  },
  {
    icon: Target,
    title: 'Job match scoring',
    detail: 'Paste any job description and see exactly how your resume stacks up, skill by skill.',
  },
  {
    icon: MessageSquareText,
    title: 'Interview prep',
    detail: 'Generate tailored interview questions from your resume and the role you are targeting.',
  },
  {
    icon: BriefcaseBusiness,
    title: 'Application tracking',
    detail: 'Keep every application, status, and follow-up organized in one place.',
  },
];

export default function Landing({
  onLogin,
  onRegister,
}: {
  onLogin: (email?: string, password?: string) => Promise<void>;
  onRegister: (email: string, password: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      if (mode === 'login') await onLogin(email, password);
      else await onRegister(email, password);
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : 'Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-background">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-primary/15 blur-[120px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 top-64 h-[380px] w-[380px] rounded-full bg-[hsl(var(--accent))]/15 blur-[110px]"
      />

      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Brand />
        <Button onClick={onLogin} className="bg-primary text-white hover:-translate-y-0.5" data-testid="button-login-header">
          Sign in
        </Button>
      </header>

      <main className="relative mx-auto max-w-6xl px-6 pb-20 pt-10 sm:pt-16">
        <FadeIn y={18} className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <Sparkles size={13} /> Powered by Gemini
          </span>
          <h1 className="mt-5 font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Your next career move, made clearer.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
            Analyze your resume, match it against real job descriptions, close your skill gaps, and walk into every
            interview prepared — all backed by AI grounded in your own experience.
          </p>
          <Card className="mx-auto mt-8 max-w-md text-left">
            <div className="flex gap-2">
              <Button type="button" onClick={() => setMode('login')} className={mode === 'login' ? 'bg-primary text-white' : 'bg-secondary'}>
                Sign in
              </Button>
              <Button type="button" onClick={() => setMode('register')} className={mode === 'register' ? 'bg-primary text-white' : 'bg-secondary'}>
                Create account
              </Button>
            </div>
            <form onSubmit={submit} className="mt-4 space-y-3">
              <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email address" autoComplete="email" required />
              <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password (8+ characters)" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={8} maxLength={128} required />
              {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
              <Button type="submit" disabled={isSubmitting} className="w-full bg-primary py-3 text-white shadow-lg shadow-primary/25 hover:-translate-y-0.5" data-testid="button-login-hero">
                {isSubmitting ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Get started free'} <Sparkles size={15} />
              </Button>
            </form>
          </Card>
        </FadeIn>

        <Stagger className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, detail }) => (
            <StaggerItem key={title}>
              <HoverLift>
                <Card className="h-full text-left">
                  <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Icon size={18} />
                  </div>
                  <h3 className="mt-4 font-display text-sm font-semibold">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{detail}</p>
                </Card>
              </HoverLift>
            </StaggerItem>
          ))}
        </Stagger>
      </main>
    </div>
  );
}
