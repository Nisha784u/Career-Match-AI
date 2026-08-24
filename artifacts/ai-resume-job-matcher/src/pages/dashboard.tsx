import { Link } from 'wouter';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  BriefcaseBusiness,
  FileText,
  MessageSquareText,
  Sparkles,
  Target,
  TrendingUp,
  Upload,
  Wand2,
} from 'lucide-react';
import type { DashboardStats } from '@workspace/api-client-react';
import { useGetDashboard } from '@workspace/api-client-react';
import { Card, EmptyState, ErrorState, Pill, ScoreRing } from '@/components/ui';
import { formatRelativeTime } from '@/lib/format';
import { AnimatedNumber } from '@/components/animated-number';
import { DashboardSkeleton } from '@/components/skeletons';
import { FadeIn, FadeInView, HoverLift, Stagger, StaggerItem } from '@/components/motion';

const statCards: { key: keyof DashboardStats; label: string; icon: typeof FileText; suffix?: string }[] = [
  { key: 'resumesAnalyzed', label: 'Resumes analyzed', icon: FileText },
  { key: 'jobsMatched', label: 'Jobs matched', icon: Target },
  { key: 'averageMatchScore', label: 'Avg. match score', icon: TrendingUp, suffix: '%' },
  { key: 'applicationsTracked', label: 'Applications tracked', icon: BriefcaseBusiness },
  { key: 'interviewSessions', label: 'Interview sessions', icon: MessageSquareText },
];

const quickActions = [
  { href: '/resumes', label: 'Upload resume', detail: 'Add a new resume to analyze', icon: Upload },
  { href: '/jobs', label: 'Find jobs', detail: 'Match against a saved role', icon: Target },
  { href: '/resumes', label: 'Improve resume', detail: 'AI-rewrite a section', icon: Wand2 },
  { href: '/interview', label: 'Practice interview', detail: 'Generate new questions', icon: MessageSquareText },
];

export default function Dashboard() {
  const { data, isLoading, isError, error, refetch } = useGetDashboard();

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <FadeIn>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              Welcome back{data?.user.firstName ? `, ${data.user.firstName}` : ''}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">Here's where your job search stands today.</p>
          </div>
          <Link
            href="/jobs"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-primary/15 transition hover:-translate-y-0.5"
            data-testid="link-dashboard-new-match"
          >
            Find your next match <Target size={15} />
          </Link>
        </div>
      </FadeIn>

      {isLoading && <DashboardSkeleton />}

      {isError && !isLoading && (
        <div className="mt-8">
          <ErrorState onRetry={() => refetch()} error={error} />
        </div>
      )}

      {data && (
        <>
          <Stagger className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {statCards.map(({ key, label, icon: Icon, suffix }) => (
              <StaggerItem key={key}>
                <HoverLift>
                  <Card data-testid={`card-stat-${key}`}>
                    <div className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
                      <Icon size={16} />
                    </div>
                    <div className="mt-4 font-display text-2xl font-bold" data-testid={`text-stat-${key}`}>
                      <AnimatedNumber value={data.stats[key]} suffix={suffix} />
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">{label}</div>
                  </Card>
                </HoverLift>
              </StaggerItem>
            ))}
          </Stagger>

          <Stagger className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {quickActions.map(({ href, label, detail, icon: Icon }) => (
              <StaggerItem key={label}>
                <HoverLift>
                  <Link href={href} data-testid={`link-quickaction-${label.toLowerCase().replaceAll(' ', '-')}`}>
                    <Card className="h-full cursor-pointer transition hover:border-primary/30">
                      <div className="grid size-9 place-items-center rounded-xl bg-accent/15 text-[hsl(var(--accent))]">
                        <Icon size={16} />
                      </div>
                      <div className="mt-3 text-sm font-semibold">{label}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">{detail}</div>
                    </Card>
                  </Link>
                </HoverLift>
              </StaggerItem>
            ))}
          </Stagger>

          <FadeInView className="mt-6 grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold">Match score trend</h2>
                <Pill tone="indigo">last {data.insights.matchHistory.length} matches</Pill>
              </div>
              {data.insights.matchHistory.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title="No match history yet"
                    detail="Match a resume against a job description to start tracking your score over time."
                    action={
                      <Link
                        href="/jobs"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
                        data-testid="link-empty-matchhistory"
                      >
                        Run a match
                      </Link>
                    }
                  />
                </div>
              ) : (
                <div className="mt-4 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.insights.matchHistory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                      <RechartsTooltip
                        contentStyle={{
                          borderRadius: 12,
                          border: '1px solid hsl(var(--border))',
                          fontSize: 12,
                          background: 'hsl(var(--popover))',
                          color: 'hsl(var(--popover-foreground))',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke="hsl(var(--primary))"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                        isAnimationActive
                        animationDuration={900}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <h2 className="font-display text-base font-semibold">Top matches</h2>
              {data.topMatches.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Your best-scoring job matches will show up here once you run a few.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  {data.topMatches.map((match) => (
                    <div key={match.id} className="flex items-center gap-3" data-testid={`row-topmatch-${match.id}`}>
                      <ScoreRing score={match.score} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{match.title ?? 'Untitled role'}</div>
                        <div className="truncate text-xs text-muted-foreground">{match.company}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </FadeInView>

          <FadeInView className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="font-display text-base font-semibold">Most common missing skills</h2>
              {data.insights.missingSkills.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  No skill gaps recorded yet — run a job match to see where to focus.
                </p>
              ) : (
                <div className="mt-4 h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.insights.missingSkills} layout="vertical" margin={{ left: 8 }}>
                      <XAxis type="number" hide domain={[0, 'dataMax']} />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={110}
                        tick={{ fontSize: 11 }}
                        stroke="hsl(var(--muted-foreground))"
                      />
                      <RechartsTooltip
                        contentStyle={{
                          borderRadius: 12,
                          border: '1px solid hsl(var(--border))',
                          fontSize: 12,
                          background: 'hsl(var(--popover))',
                          color: 'hsl(var(--popover-foreground))',
                        }}
                      />
                      <Bar
                        dataKey="value"
                        radius={[0, 6, 6, 0]}
                        fill="hsl(var(--primary))"
                        isAnimationActive
                        animationDuration={800}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <h2 className="font-display text-base font-semibold">Applications by status</h2>
              {data.insights.applicationsByStatus.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Track an application to see your pipeline breakdown.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {data.insights.applicationsByStatus.map((item) => {
                    const max = Math.max(...data.insights.applicationsByStatus.map((s) => s.value), 1);
                    return (
                      <div key={item.label}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-foreground">{item.label}</span>
                          <span className="text-muted-foreground">{item.value}</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-700"
                            style={{ width: `${(item.value / max) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </FadeInView>

          <FadeInView className="mt-4">
            <Card>
              <div className="flex items-center gap-2">
                <Sparkles size={15} className="text-primary" />
                <h2 className="font-display text-base font-semibold">Recent activity</h2>
              </div>
              {data.activity.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Upload a resume, save a job, or run a match to see your activity feed fill in.
                </p>
              ) : (
                <ol className="relative mt-5 space-y-5 border-l border-border pl-5">
                  {data.activity.map((item) => (
                    <li key={item.id} className="relative" data-testid={`row-activity-${item.id}`}>
                      <span className="absolute -left-[25px] top-1 size-2.5 rounded-full bg-primary ring-4 ring-primary/15" />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{item.title}</div>
                          <div className="truncate text-xs text-muted-foreground">{item.detail}</div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                          {formatRelativeTime(item.timestamp)} <ArrowUpRight size={12} className="opacity-40" />
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </FadeInView>
        </>
      )}
    </div>
  );
}
