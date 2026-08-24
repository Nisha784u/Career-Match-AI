import { useState } from 'react';
import { CheckCircle2, Circle, Loader2, MessageSquareText, Plus, Sparkles } from 'lucide-react';
import { Link } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import {
  getListInterviewsQueryKey,
  getGetDashboardQueryKey,
  useCreateInterview,
  useListInterviews,
  useListJobs,
  useListResumes,
  useUpdateInterviewProgress,
} from '@workspace/api-client-react';
import type { Interview } from '@workspace/api-client-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Button, Card, EmptyState, ErrorState, Pill, ProgressBar } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { FadeIn, HoverLift, Stagger, StaggerItem } from '@/components/motion';
import { AnimatePresence, motion } from 'framer-motion';
import { ListSidebarSkeleton } from '@/components/skeletons';

export default function Interview() {
  const { data: interviews, isLoading, isError, error, refetch } = useListInterviews();
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const active = interviews?.find((s) => s.id === activeId) ?? null;

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <FadeIn className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Interview prep</h1>
          <p className="mt-1 text-sm text-muted-foreground">AI-generated questions grounded in your own resume.</p>
        </div>
        <NewInterviewDialog open={open} onOpenChange={setOpen} onCreated={(id) => setActiveId(id)} />
      </FadeIn>

      {isLoading && <ListSidebarSkeleton />}

      {isError && !isLoading && (
        <div className="mt-8">
          <ErrorState onRetry={() => refetch()} error={error} />
        </div>
      )}

      {interviews && interviews.length === 0 && (
        <div className="mt-8">
          <EmptyState
            title="No interview prep yet"
            detail="Generate a practice session from one of your resumes to get tailored questions."
            action={
              <Button onClick={() => setOpen(true)} className="bg-primary text-white" data-testid="button-empty-new-session">
                <Plus size={15} /> New session
              </Button>
            }
          />
        </div>
      )}

      {interviews && interviews.length > 0 && (
        <div className="mt-8 grid gap-4 lg:grid-cols-[300px_1fr]">
          <Stagger className="space-y-3">
            {interviews.map((session) => (
              <StaggerItem key={session.id}>
                <HoverLift>
                  <button
                    onClick={() => setActiveId(session.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition ${
                      (active?.id ?? interviews[0]?.id) === session.id
                        ? 'border-primary/40 bg-primary/5 shadow-sm'
                        : 'border-card-border bg-card hover:border-primary/25'
                    }`}
                    data-testid={`button-session-${session.id}`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                        <MessageSquareText size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{session.role}</div>
                        <div className="truncate text-xs text-muted-foreground">{formatDate(session.createdAt)}</div>
                      </div>
                    </div>
                    <div className="mt-3">
                      <ProgressBar value={session.progress} />
                      <div className="mt-1 text-right text-xs text-muted-foreground">{session.progress}% complete</div>
                    </div>
                  </button>
                </HoverLift>
              </StaggerItem>
            ))}
          </Stagger>

          <InterviewSessionPanel key={(active ?? interviews[0])!.id} session={active ?? interviews[0]!} />
        </div>
      )}
    </div>
  );
}

function InterviewSessionPanel({ session }: { session: Interview }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const updateMutation = useUpdateInterviewProgress({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInterviewsQueryKey() });
      },
      onError: (error: any) => {
        toast({ title: 'Could not update progress', description: error?.message ?? 'Please try again.', variant: 'destructive' });
      },
    },
  });

  const toggleQuestion = (questionId: string, completed: boolean) => {
    const completedIds = new Set(session.questions.filter((q) => q.completed).map((q) => q.id));
    if (completed) completedIds.add(questionId);
    else completedIds.delete(questionId);
    updateMutation.mutate({ id: session.id, data: { completedQuestionIds: [...completedIds] } });
  };

  return (
    <FadeIn className="space-y-3">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">{session.title}</h2>
            <p className="text-xs text-muted-foreground">
              {session.role} · {session.questions.filter((q) => q.completed).length} of {session.questions.length}{' '}
              completed
            </p>
          </div>
          <Pill tone={session.progress === 100 ? 'green' : 'indigo'}>{session.progress}%</Pill>
        </div>
        <div className="mt-3">
          <ProgressBar value={session.progress} />
        </div>
      </Card>

      <Stagger className="space-y-3">
        {session.questions.map((question) => (
          <StaggerItem key={question.id}>
            <Card data-testid={`card-question-${question.id}`}>
              <div className="flex items-start gap-3">
                <button
                  onClick={() => toggleQuestion(question.id, !question.completed)}
                  disabled={updateMutation.isPending}
                  className="mt-0.5 shrink-0 text-primary transition-transform active:scale-90 disabled:opacity-50"
                  aria-label={question.completed ? 'Mark as not completed' : 'Mark as completed'}
                  data-testid={`button-toggle-question-${question.id}`}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={question.completed ? 'done' : 'pending'}
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.6, opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="grid place-items-center"
                    >
                      {question.completed ? (
                        <CheckCircle2 size={19} />
                      ) : (
                        <Circle size={19} className="text-muted-foreground" />
                      )}
                    </motion.span>
                  </AnimatePresence>
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Pill tone="indigo">{question.category}</Pill>
                  </div>
                  <p className={`mt-2 text-sm font-medium ${question.completed ? 'text-muted-foreground line-through' : ''}`}>
                    {question.question}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{question.suggestion}</p>
                </div>
              </div>
            </Card>
          </StaggerItem>
        ))}
      </Stagger>
    </FadeIn>
  );
}

function NewInterviewDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: resumes } = useListResumes();
  const { data: jobs } = useListJobs();
  const [resumeId, setResumeId] = useState('');
  const [jobId, setJobId] = useState('none');

  const createMutation = useCreateInterview({
    mutation: {
      onSuccess: (interview) => {
        toast({ title: 'Interview prep ready', description: `${interview.questions.length} questions generated.` });
        queryClient.invalidateQueries({ queryKey: getListInterviewsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
        onCreated(interview.id);
        onOpenChange(false);
        setResumeId('');
        setJobId('none');
      },
      onError: (error: any) => {
        toast({ title: 'Could not generate prep', description: error?.message ?? 'Please try again.', variant: 'destructive' });
      },
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          setResumeId('');
          setJobId('none');
        }
      }}
    >
      <DialogTrigger asChild>
        <Button className="bg-primary text-white shadow-lg shadow-primary/15" data-testid="button-open-new-session">
          <Plus size={15} /> New session
        </Button>
      </DialogTrigger>
      <DialogContent data-testid="dialog-new-interview">
        <DialogHeader>
          <DialogTitle>Generate interview prep</DialogTitle>
          <DialogDescription>We'll create 8 tailored questions based on your resume and target role.</DialogDescription>
        </DialogHeader>

        {!resumes || resumes.length === 0 ? (
          <EmptyState
            title="Upload a resume first"
            detail="Interview prep is generated from your resume content."
            action={
              <Link
                href="/resumes"
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
                data-testid="link-upload-resume-from-interview"
              >
                Upload a resume
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            <div>
              <Label>Resume</Label>
              <Select value={resumeId} onValueChange={setResumeId}>
                <SelectTrigger className="mt-1.5" data-testid="select-interview-resume">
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
            <div>
              <Label>Target role (optional)</Label>
              <Select value={jobId} onValueChange={setJobId}>
                <SelectTrigger className="mt-1.5" data-testid="select-interview-job">
                  <SelectValue placeholder="General preparation" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">General preparation</SelectItem>
                  {jobs?.map((job) => (
                    <SelectItem key={job.id} value={job.id}>
                      {job.title} at {job.company}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            disabled={!resumeId || createMutation.isPending}
            onClick={() =>
              createMutation.mutate({ data: { resumeId, jobId: jobId === 'none' ? undefined : jobId } })
            }
            className="bg-primary text-white"
            data-testid="button-submit-interview"
          >
            {createMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            Generate questions
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
