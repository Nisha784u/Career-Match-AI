import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowLeft, Loader2, Sparkles } from 'lucide-react';
import type { Match } from '@workspace/api-client-react';
import { getGetDashboardQueryKey, useGetJob, useListResumes, useMatchJob } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Button, Card, EmptyState, ErrorState, Pill, ProgressBar } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { FadeIn, FadeInView } from '@/components/motion';
import { AnimatedScoreRing } from '@/components/animated-score-ring';
import { Skeleton } from '@/components/ui/skeleton';

export default function JobDetail({ id }: { id: string }) {
  const { data: job, isLoading, isError, error, refetch } = useGetJob(id);
  const { data: resumes } = useListResumes();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [resumeId, setResumeId] = useState<string>('');
  const [match, setMatch] = useState<Match | null>(null);

  const matchMutation = useMatchJob({
    mutation: {
      onSuccess: (data) => {
        setMatch(data);
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
        toast({ title: 'Match ready', description: `${data.overallScore}% overall fit for ${data.jobTitle}.` });
      },
      onError: (error: any) => {
        toast({ title: 'Match failed', description: error?.message ?? 'Please try again.', variant: 'destructive' });
      },
    },
  });

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 lg:px-10">
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        data-testid="link-back-jobs"
      >
        <ArrowLeft size={15} /> Back to jobs
      </Link>

      {isLoading && (
        <div className="mt-6 space-y-4">
          <Card>
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="mt-2 h-3 w-1/3" />
            <Skeleton className="mt-4 h-24 w-full" />
          </Card>
        </div>
      )}

      {isError && !isLoading && (
        <div className="mt-6">
          <ErrorState onRetry={() => refetch()} error={error} />
        </div>
      )}

      {job && (
        <>
          <FadeIn>
            <Card className="mt-6">
              <h1 className="font-display text-xl font-bold" data-testid="text-job-title">
                {job.title}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {job.company} · Saved {formatDate(job.createdAt)}
              </p>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-foreground">{job.description}</p>
            </Card>
          </FadeIn>

          <FadeIn delay={0.05}>
            <Card className="mt-4">
              <div className="flex items-center gap-2">
                <div className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Sparkles size={15} />
                </div>
                <h2 className="font-display text-base font-semibold">Match against a resume</h2>
              </div>

              {!resumes || resumes.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title="Upload a resume first"
                    detail="You'll need at least one resume on file before you can run a match."
                    action={
                      <Link
                        href="/resumes"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
                        data-testid="link-upload-resume-from-job"
                      >
                        Upload a resume
                      </Link>
                    }
                  />
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <div className="min-w-56">
                    <Label>Resume</Label>
                    <Select value={resumeId} onValueChange={setResumeId}>
                      <SelectTrigger className="mt-1.5" data-testid="select-match-resume">
                        <SelectValue placeholder="Choose a resume" />
                      </SelectTrigger>
                      <SelectContent>
                        {resumes.map((resume) => (
                          <SelectItem key={resume.id} value={resume.id}>
                            {resume.name}
                            {resume.isDefault ? ' (default)' : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    disabled={!resumeId || matchMutation.isPending}
                    onClick={() => matchMutation.mutate({ id: job.id, data: { resumeId } })}
                    className="bg-primary text-white"
                    data-testid="button-run-match"
                  >
                    {matchMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                    Run AI match
                  </Button>
                </div>
              )}
            </Card>
          </FadeIn>

          {matchMutation.isPending && (
            <Card className="mt-4">
              <div className="flex items-center gap-3 py-6">
                <div className="relative size-9 shrink-0">
                  <div className="absolute inset-0 animate-ping rounded-full bg-primary/25" />
                  <div className="relative grid size-9 place-items-center rounded-full bg-primary/15 text-primary">
                    <Sparkles size={16} />
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold">Gemini is comparing your resume to this role</div>
                  <div className="text-xs text-muted-foreground">This usually takes a few seconds…</div>
                </div>
              </div>
            </Card>
          )}

          {match && !matchMutation.isPending && (
            <FadeInView className="mt-4 space-y-4">
              <Card>
                <div className="grid gap-6 sm:grid-cols-[auto_1fr]">
                  <div className="mx-auto sm:mx-0" data-testid="score-match-overall">
                    <AnimatedScoreRing score={match.overallScore} label="overall fit" size={112} />
                  </div>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <MatchSubScore label="Skills" value={match.skillScore} />
                    <MatchSubScore label="Experience" value={match.experienceScore} />
                    <MatchSubScore label="Keywords" value={match.keywordScore} />
                    <MatchSubScore label="Education" value={match.educationScore} />
                  </div>
                </div>
              </Card>

              <div className="grid gap-4 sm:grid-cols-2">
                <Card>
                  <h3 className="font-display text-sm font-semibold">Matching skills</h3>
                  {match.matchingSkills.length === 0 ? (
                    <p className="mt-2 text-xs text-muted-foreground">No direct skill overlap found.</p>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-1.5" data-testid="list-matching-skills">
                      {match.matchingSkills.map((skill, i) => (
                        <Pill key={i} tone="green">
                          {skill}
                        </Pill>
                      ))}
                    </div>
                  )}
                </Card>
                <Card>
                  <h3 className="font-display text-sm font-semibold">Missing skills</h3>
                  {match.missingSkills.length === 0 ? (
                    <p className="mt-2 text-xs text-muted-foreground">No gaps found — great fit.</p>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-1.5" data-testid="list-missing-skills">
                      {match.missingSkills.map((skill, i) => (
                        <Pill key={i} tone="rose">
                          {skill}
                        </Pill>
                      ))}
                    </div>
                  )}
                </Card>
              </div>

              {match.recommendations.length > 0 && (
                <Card>
                  <h3 className="font-display text-sm font-semibold">Recommendations</h3>
                  <ul className="mt-3 space-y-2">
                    {match.recommendations.map((rec, i) => (
                      <li key={i} className="text-sm text-foreground" data-testid={`text-recommendation-${i}`}>
                        • {rec}
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </FadeInView>
          )}
        </>
      )}
    </div>
  );
}

function MatchSubScore({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">{value}</span>
      </div>
      <div className="mt-1.5">
        <ProgressBar value={value} />
      </div>
    </div>
  );
}
