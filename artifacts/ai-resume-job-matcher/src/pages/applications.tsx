import { useEffect, useState } from 'react';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ApplicationStatus,
  getGetDashboardQueryKey,
  getListApplicationsQueryKey,
  useCreateApplication,
  useDeleteApplication,
  useListApplications,
  useUpdateApplication,
} from '@workspace/api-client-react';
import type { Application, ApplicationInput } from '@workspace/api-client-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Button, Card, EmptyState, ErrorState, Input, Pill, Textarea } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { FadeIn, HoverLift } from '@/components/motion';
import { Skeleton } from '@/components/ui/skeleton';

const statuses = Object.values(ApplicationStatus);
const columns = statuses; // Wishlist, Applied, Assessment, Interview, Offer, Rejected — every real status gets a lane.

const statusTone: Record<ApplicationStatus, 'indigo' | 'cyan' | 'amber' | 'rose' | 'green'> = {
  Wishlist: 'cyan',
  Applied: 'indigo',
  Assessment: 'amber',
  Interview: 'amber',
  Offer: 'green',
  Rejected: 'rose',
};

const columnAccent: Record<ApplicationStatus, string> = {
  Wishlist: 'bg-[hsl(var(--accent))]',
  Applied: 'bg-primary',
  Assessment: 'bg-amber-400',
  Interview: 'bg-amber-400',
  Offer: 'bg-emerald-400',
  Rejected: 'bg-destructive',
};

const emptyForm: ApplicationInput = {
  company: '',
  jobTitle: '',
  status: ApplicationStatus.Wishlist,
  appliedDate: new Date().toISOString().slice(0, 10),
  jobUrl: '',
  notes: '',
};

export default function Applications() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: applications, isLoading, isError, error, refetch } = useListApplications();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Application | null>(null);

  const deleteMutation = useDeleteApplication({
    mutation: {
      onSuccess: () => {
        toast({ title: 'Application removed' });
        queryClient.invalidateQueries({ queryKey: getListApplicationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
      },
    },
  });

  const statusMutation = useUpdateApplication({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListApplicationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
      },
      onError: (error: any) => {
        toast({ title: 'Could not update status', description: error?.message ?? 'Please try again.', variant: 'destructive' });
      },
    },
  });

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (application: Application) => {
    setEditing(application);
    setDialogOpen(true);
  };

  return (
    <div className="mx-auto max-w-[1600px] px-5 py-8 lg:px-10">
      <FadeIn className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Applications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track every role you've applied to — drag your focus from wishlist to offer.
          </p>
        </div>
        <Button
          onClick={openCreate}
          className="bg-primary text-white shadow-lg shadow-primary/15"
          data-testid="button-open-add-application"
        >
          <Plus size={15} /> Track application
        </Button>
      </FadeIn>

      {isLoading && (
        <div className="mt-8 flex gap-4 overflow-x-auto pb-2">
          {columns.map((status) => (
            <div key={status} className="w-[280px] shrink-0 space-y-3">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-28 w-full rounded-2xl" />
              <Skeleton className="h-28 w-full rounded-2xl" />
            </div>
          ))}
        </div>
      )}

      {isError && !isLoading && (
        <div className="mt-8">
          <ErrorState onRetry={() => refetch()} error={error} />
        </div>
      )}

      {applications && applications.length === 0 && (
        <div className="mt-8">
          <EmptyState
            title="No applications tracked yet"
            detail="Add a company and role to start tracking your pipeline from wishlist to offer."
            action={
              <Button onClick={openCreate} className="bg-primary text-white" data-testid="button-empty-add-application">
                <Plus size={15} /> Track application
              </Button>
            }
          />
        </div>
      )}

      {applications && applications.length > 0 && (
        <div className="mt-8 flex gap-4 overflow-x-auto pb-4" data-testid="board-applications">
          {columns.map((status) => {
            const items = applications.filter((a) => a.status === status);
            return (
              <div key={status} className="w-[280px] shrink-0">
                <div className="mb-3 flex items-center gap-2 px-1">
                  <span className={`size-2 rounded-full ${columnAccent[status]}`} />
                  <h2 className="text-sm font-semibold">{status}</h2>
                  <span className="ml-auto rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                    {items.length}
                  </span>
                </div>
                <div className="min-h-24 space-y-3 rounded-2xl bg-secondary/30 p-2">
                  {items.length === 0 && (
                    <div className="rounded-xl border border-dashed border-border/70 px-3 py-6 text-center text-xs text-muted-foreground">
                      No applications here
                    </div>
                  )}
                  {items.map((application) => (
                    <motion.div key={application.id} layout data-testid={`card-application-${application.id}`}>
                      <HoverLift>
                        <Card className="p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold">{application.jobTitle}</div>
                              <div className="truncate text-xs text-muted-foreground">{application.company}</div>
                            </div>
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                onClick={() => openEdit(application)}
                                className="grid size-6 place-items-center rounded-md text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                                aria-label="Edit application"
                                data-testid={`button-edit-application-${application.id}`}
                              >
                                <Pencil size={12} />
                              </button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <button
                                    className="grid size-6 place-items-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                                    aria-label="Delete application"
                                    data-testid={`button-delete-application-${application.id}`}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Remove this application?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      This will remove {application.jobTitle} at {application.company} from your tracker.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => deleteMutation.mutate({ id: application.id })}
                                      className="bg-destructive text-destructive-foreground hover:opacity-90"
                                      data-testid={`button-confirm-delete-application-${application.id}`}
                                    >
                                      Remove
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </div>
                          <div className="mt-2.5 text-[11px] text-muted-foreground">
                            Applied {formatDate(application.appliedDate)}
                          </div>
                          <div className="mt-3">
                            <Select
                              value={application.status}
                              onValueChange={(value) =>
                                statusMutation.mutate({
                                  id: application.id,
                                  data: { status: value as ApplicationStatus },
                                })
                              }
                            >
                              <SelectTrigger
                                className="h-7 w-full text-xs"
                                data-testid={`select-status-${application.id}`}
                              >
                                <Pill tone={statusTone[application.status]}>{application.status}</Pill>
                              </SelectTrigger>
                              <SelectContent>
                                {statuses.map((s) => (
                                  <SelectItem key={s} value={s}>
                                    {s}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </Card>
                      </HoverLift>
                    </motion.div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ApplicationDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} />
    </div>
  );
}

function ApplicationDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Application | null;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [form, setForm] = useState<ApplicationInput>(emptyForm);

  // Reset the form every time the dialog opens, so a cancelled edit or a
  // cancelled "create" doesn't leave stale text pre-filled next time.
  useEffect(() => {
    if (!open) return;
    setForm(
      editing
        ? {
            company: editing.company,
            jobTitle: editing.jobTitle,
            status: editing.status,
            appliedDate: editing.appliedDate,
            jobUrl: editing.jobUrl ?? '',
            notes: editing.notes ?? '',
          }
        : emptyForm,
    );
  }, [open, editing]);

  const createMutation = useCreateApplication({
    mutation: {
      onSuccess: () => {
        toast({ title: 'Application tracked' });
        queryClient.invalidateQueries({ queryKey: getListApplicationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
        onOpenChange(false);
      },
      onError: (error: any) => {
        toast({ title: 'Could not save', description: error?.message ?? 'Please try again.', variant: 'destructive' });
      },
    },
  });

  const updateMutation = useUpdateApplication({
    mutation: {
      onSuccess: () => {
        toast({ title: 'Application updated' });
        queryClient.invalidateQueries({ queryKey: getListApplicationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
        onOpenChange(false);
      },
      onError: (error: any) => {
        toast({ title: 'Could not save', description: error?.message ?? 'Please try again.', variant: 'destructive' });
      },
    },
  });

  const isPending = createMutation.isPending || updateMutation.isPending;
  const canSubmit = form.company.trim().length > 0 && form.jobTitle.trim().length > 0 && form.appliedDate.trim().length > 0;

  const submit = () => {
    if (editing) {
      updateMutation.mutate({ id: editing.id, data: form });
    } else {
      createMutation.mutate({ data: form });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="dialog-application">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit application' : 'Track a new application'}</DialogTitle>
          <DialogDescription>Keep your pipeline status up to date.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="app-company">Company</Label>
              <Input
                id="app-company"
                className="mt-1.5"
                value={form.company}
                onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))}
                data-testid="input-application-company"
              />
            </div>
            <div>
              <Label htmlFor="app-role">Role</Label>
              <Input
                id="app-role"
                className="mt-1.5"
                value={form.jobTitle}
                onChange={(e) => setForm((f) => ({ ...f, jobTitle: e.target.value }))}
                data-testid="input-application-role"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(value) => setForm((f) => ({ ...f, status: value as ApplicationStatus }))}>
                <SelectTrigger className="mt-1.5" data-testid="select-application-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statuses.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="app-date">Applied date</Label>
              <Input
                id="app-date"
                type="date"
                className="mt-1.5"
                value={form.appliedDate.slice(0, 10)}
                onChange={(e) => setForm((f) => ({ ...f, appliedDate: e.target.value }))}
                data-testid="input-application-date"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="app-url">Job URL (optional)</Label>
            <Input
              id="app-url"
              className="mt-1.5"
              value={form.jobUrl}
              onChange={(e) => setForm((f) => ({ ...f, jobUrl: e.target.value }))}
              data-testid="input-application-url"
            />
          </div>
          <div>
            <Label htmlFor="app-notes">Notes (optional)</Label>
            <Textarea
              id="app-notes"
              className="mt-1.5"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              data-testid="textarea-application-notes"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            disabled={!canSubmit || isPending}
            onClick={submit}
            className="bg-primary text-white"
            data-testid="button-submit-application"
          >
            {isPending ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            {editing ? 'Save changes' : 'Track application'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
