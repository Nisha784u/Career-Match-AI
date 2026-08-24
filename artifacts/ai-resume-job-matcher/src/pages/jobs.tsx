import { useState } from 'react';
import { Link } from 'wouter';
import { Building2, Loader2, Plus, Target } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { getListJobsQueryKey, useCreateJob, useListJobs } from '@workspace/api-client-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Button, Card, EmptyState, ErrorState, Input, Textarea } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { CardListSkeleton } from '@/components/skeletons';
import { FadeIn, HoverLift, Stagger, StaggerItem } from '@/components/motion';

export default function Jobs() {
  const { data: jobs, isLoading, isError, error, refetch } = useListJobs();
  const [open, setOpen] = useState(false);

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <FadeIn className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Job matcher</h1>
          <p className="mt-1 text-sm text-muted-foreground">Save a job description and see how your resume stacks up.</p>
        </div>
        <CreateJobDialog open={open} onOpenChange={setOpen} />
      </FadeIn>

      {isLoading && <CardListSkeleton />}

      {isError && !isLoading && (
        <div className="mt-8">
          <ErrorState onRetry={() => refetch()} error={error} />
        </div>
      )}

      {jobs && jobs.length === 0 && (
        <div className="mt-8">
          <EmptyState
            title="No jobs saved yet"
            detail="Add a job description to compare it against your resume and get an AI match score."
            action={
              <Button onClick={() => setOpen(true)} className="bg-primary text-white" data-testid="button-empty-add-job">
                <Plus size={15} /> Add a job
              </Button>
            }
          />
        </div>
      )}

      {jobs && jobs.length > 0 && (
        <Stagger className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {jobs.map((job) => (
            <StaggerItem key={job.id}>
              <HoverLift>
                <Link href={`/jobs/${job.id}`} data-testid={`link-job-${job.id}`}>
                  <Card className="h-full cursor-pointer transition hover:border-primary/30">
                    <div className="flex items-center gap-2.5">
                      <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                        <Building2 size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{job.title}</div>
                        <div className="truncate text-xs text-muted-foreground">{job.company}</div>
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-muted-foreground">{job.description}</p>
                    <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                      <span>Saved {formatDate(job.createdAt)}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-primary">
                        Match <Target size={12} />
                      </span>
                    </div>
                  </Card>
                </Link>
              </HoverLift>
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </div>
  );
}

function CreateJobDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [description, setDescription] = useState('');

  const createMutation = useCreateJob({
    mutation: {
      onSuccess: () => {
        toast({ title: 'Job saved', description: `${title} at ${company}` });
        queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
        onOpenChange(false);
        setTitle('');
        setCompany('');
        setDescription('');
      },
      onError: (error: any) => {
        toast({ title: 'Could not save job', description: error?.message ?? 'Please try again.', variant: 'destructive' });
      },
    },
  });

  const canSubmit = title.trim().length > 0 && company.trim().length > 0 && description.trim().length >= 20;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          setTitle('');
          setCompany('');
          setDescription('');
        }
      }}
    >
      <DialogTrigger asChild>
        <Button className="bg-primary text-white shadow-lg shadow-primary/15" data-testid="button-open-add-job">
          <Plus size={15} /> Add a job
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg" data-testid="dialog-add-job">
        <DialogHeader>
          <DialogTitle>Add a job description</DialogTitle>
          <DialogDescription>Paste the full posting for the most accurate AI match.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="job-title">Job title</Label>
              <Input
                id="job-title"
                className="mt-1.5"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                data-testid="input-job-title"
              />
            </div>
            <div>
              <Label htmlFor="job-company">Company</Label>
              <Input
                id="job-company"
                className="mt-1.5"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                data-testid="input-job-company"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="job-description">Job description</Label>
            <Textarea
              id="job-description"
              className="mt-1.5 min-h-40"
              placeholder="Paste the full job description here…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              data-testid="textarea-job-description"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            disabled={!canSubmit || createMutation.isPending}
            onClick={() => createMutation.mutate({ data: { title, company, description } })}
            className="bg-primary text-white"
            data-testid="button-submit-job"
          >
            {createMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            Save job
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
