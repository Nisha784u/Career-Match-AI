import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UploadCloud,
  Wand2,
} from 'lucide-react';
import {
  getGetDashboardQueryKey,
  getListResumesQueryKey,
  useAnalyzeResume,
  useDeleteResume,
  useImproveResumeSection,
  useListJobs,
  useListResumes,
  useUpdateResume,
  useUploadResume,
} from '@workspace/api-client-react';
import type { Resume } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ListSidebarSkeleton } from '@/components/skeletons';
import { FadeIn, HoverLift, Stagger, StaggerItem } from '@/components/motion';
import { AnimatedScoreRing } from '@/components/animated-score-ring';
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
  DialogTrigger,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Button, Card, EmptyState, ErrorState, Input, LoadingBlock, Pill, ProgressBar, Textarea } from '@/components/ui';
import { formatDate } from '@/lib/format';

export default function Resumes() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: resumes, isLoading, isError, error, refetch } = useListResumes();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const selected = resumes?.find((r) => r.id === selectedId) ?? resumes?.[0] ?? null;

  const analyzeMutation = useAnalyzeResume({
    mutation: {
      onSuccess: () => {
        toast({ title: 'Analysis complete', description: 'Your resume has been scored.' });
        queryClient.invalidateQueries({ queryKey: getListResumesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
      },
      onError: (error: any) => {
        toast({ title: 'Analysis failed', description: error?.message ?? 'Please try again.', variant: 'destructive' });
      },
    },
  });

  const updateMutation = useUpdateResume({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListResumesQueryKey() });
      },
    },
  });

  const deleteMutation = useDeleteResume({
    mutation: {
      onSuccess: (_data, variables) => {
        toast({ title: 'Resume deleted' });
        if (selectedId === variables.id) setSelectedId(null);
        queryClient.invalidateQueries({ queryKey: getListResumesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
      },
    },
  });

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Resumes</h1>
          <p className="mt-1 text-sm text-muted-foreground">Upload, analyze, and refine your resumes with AI.</p>
        </div>
        <UploadResumeDialog open={uploadOpen} onOpenChange={setUploadOpen} onUploaded={(id) => setSelectedId(id)} />
      </div>

      {isLoading && <ListSidebarSkeleton />}

      {isError && !isLoading && (
        <div className="mt-8">
          <ErrorState onRetry={() => refetch()} error={error} />
        </div>
      )}

      {resumes && resumes.length === 0 && (
        <div className="mt-8">
          <EmptyState
            title="No resumes yet"
            detail="Upload a PDF, DOCX, or text resume to get an AI-powered ATS score and suggestions."
            action={
              <Button
                onClick={() => setUploadOpen(true)}
                className="bg-primary text-white"
                data-testid="button-empty-upload"
              >
                <Upload size={15} /> Upload resume
              </Button>
            }
          />
        </div>
      )}

      {resumes && resumes.length > 0 && (
        <div className="mt-8 grid gap-4 lg:grid-cols-[320px_1fr]">
          <Stagger className="space-y-3">
            {resumes.map((resume) => (
              <StaggerItem key={resume.id}>
                <HoverLift>
                  <button
                    onClick={() => setSelectedId(resume.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition ${
                      selected?.id === resume.id
                        ? 'border-primary/40 bg-primary/5 shadow-sm'
                        : 'border-card-border bg-card hover:border-primary/25'
                    }`}
                    data-testid={`button-resume-${resume.id}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                          <FileText size={16} />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{resume.name}</div>
                          <div className="truncate text-xs text-muted-foreground">{formatDate(resume.uploadedAt)}</div>
                        </div>
                      </div>
                      {resume.isDefault && <Pill tone="green">Default</Pill>}
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">
                        {resume.atsScore != null ? 'ATS score' : 'Not analyzed yet'}
                      </span>
                      {resume.atsScore != null && (
                        <span className="font-display text-sm font-bold text-primary">{resume.atsScore}</span>
                      )}
                    </div>
                  </button>
                </HoverLift>
              </StaggerItem>
            ))}
          </Stagger>

          {selected && (
            <ResumeDetail
              key={selected.id}
              resume={selected}
              onAnalyze={() => analyzeMutation.mutate({ id: selected.id })}
              analyzing={analyzeMutation.isPending && analyzeMutation.variables?.id === selected.id}
              onSetDefault={() => updateMutation.mutate({ id: selected.id, data: { isDefault: true } })}
              onDelete={() => deleteMutation.mutate({ id: selected.id })}
              deleting={deleteMutation.isPending}
            />
          )}
        </div>
      )}
    </div>
  );
}

function UploadResumeDialog({
  open,
  onOpenChange,
  onUploaded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUploaded: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [dragActive, setDragActive] = useState(false);

  const uploadMutation = useUploadResume({
    mutation: {
      onSuccess: (resume) => {
        toast({ title: 'Resume uploaded', description: `${resume.name} is ready to analyze.` });
        queryClient.invalidateQueries({ queryKey: getListResumesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
        onUploaded(resume.id);
        onOpenChange(false);
        setFile(null);
        setName('');
      },
      onError: (error: any) => {
        toast({
          title: 'Upload failed',
          description: error?.message ?? 'Please try a different file.',
          variant: 'destructive',
        });
      },
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          setFile(null);
          setName('');
        }
      }}
    >
      <DialogTrigger asChild>
        <Button className="bg-primary text-white shadow-lg shadow-primary/15" data-testid="button-open-upload">
          <Upload size={15} /> Upload resume
        </Button>
      </DialogTrigger>
      <DialogContent data-testid="dialog-upload-resume">
        <DialogHeader>
          <DialogTitle>Upload a resume</DialogTitle>
          <DialogDescription>PDF, DOCX, or plain text. Max 5MB.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="resume-name">Name (optional)</Label>
            <Input
              id="resume-name"
              className="mt-1.5"
              placeholder="e.g. Senior PM — 2026"
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-testid="input-resume-name"
            />
          </div>
          <div>
            <Label>File</Label>
            <motion.button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) setFile(dropped);
              }}
              animate={{
                borderColor: dragActive ? 'hsl(var(--primary))' : 'hsl(var(--border))',
                scale: dragActive ? 1.01 : 1,
              }}
              className={`mt-1.5 flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
                dragActive ? 'bg-primary/5' : 'bg-secondary/40'
              }`}
              data-testid="button-choose-file"
            >
              <div
                className={`grid size-11 place-items-center rounded-full transition-colors ${dragActive ? 'bg-primary/15 text-primary' : 'bg-secondary text-muted-foreground'}`}
              >
                <UploadCloud size={20} />
              </div>
              <span className="text-sm font-medium">
                {file ? file.name : dragActive ? 'Drop your resume here' : 'Drag & drop or click to choose a file'}
              </span>
              {file && <span className="text-xs text-muted-foreground">{Math.round(file.size / 1024)} KB</span>}
            </motion.button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.doc,.txt"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              data-testid="input-resume-file"
            />
            <AnimatePresence>
              {uploadMutation.isPending && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary"
                >
                  <motion.div
                    className="h-full w-1/3 rounded-full bg-primary"
                    animate={{ x: ['-100%', '250%'] }}
                    transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        <DialogFooter>
          <Button
            disabled={!file || uploadMutation.isPending}
            onClick={() => file && uploadMutation.mutate({ data: { file, name: name || undefined } })}
            className="bg-primary text-white"
            data-testid="button-submit-upload"
          >
            {uploadMutation.isPending ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Uploading…
              </>
            ) : (
              <>
                <Upload size={15} /> Upload
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ResumeDetail({
  resume,
  onAnalyze,
  analyzing,
  onSetDefault,
  onDelete,
  deleting,
}: {
  resume: Resume;
  onAnalyze: () => void;
  analyzing: boolean;
  onSetDefault: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  const analysis = resume.analysis;

  return (
    <FadeIn className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold" data-testid="text-resume-name">
              {resume.name}
            </h2>
            <p className="text-xs text-muted-foreground">
              {resume.fileName} · Uploaded {formatDate(resume.uploadedAt)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!resume.isDefault && (
              <Button
                onClick={onSetDefault}
                className="border border-border bg-transparent text-foreground hover:bg-secondary"
                data-testid="button-set-default"
              >
                <Star size={14} /> Set default
              </Button>
            )}
            <Button
              onClick={onAnalyze}
              disabled={analyzing}
              className="bg-primary text-white"
              data-testid="button-analyze-resume"
            >
              {analyzing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              {analysis ? 'Re-analyze' : 'Analyze with AI'}
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  className="border border-destructive/25 bg-transparent text-destructive hover:bg-destructive/10"
                  data-testid="button-delete-resume"
                >
                  <Trash2 size={14} />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this resume?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently remove "{resume.name}" and its analysis. This can't be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={onDelete}
                    disabled={deleting}
                    className="bg-destructive text-destructive-foreground hover:opacity-90"
                    data-testid="button-confirm-delete"
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </Card>

      {!analysis && !analyzing && (
        <Card>
          <EmptyState
            title="Not analyzed yet"
            detail="Run an AI analysis to get an ATS score, strengths, weaknesses, and keyword suggestions."
            action={
              <Button onClick={onAnalyze} className="bg-primary text-white" data-testid="button-empty-analyze">
                <Sparkles size={14} /> Analyze with AI
              </Button>
            }
          />
        </Card>
      )}

      {analyzing && (
        <Card>
          <LoadingBlock label="Gemini is analyzing your resume" />
        </Card>
      )}

      {analysis && !analyzing && (
        <>
          <Card>
            <div className="grid gap-6 sm:grid-cols-[auto_1fr]">
              <div className="mx-auto sm:mx-0" data-testid="score-overall">
                <AnimatedScoreRing score={analysis.score} label="ATS score" tone="primary" />
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <SubScore label="Structure" value={analysis.structureScore} />
                <SubScore label="Clarity" value={analysis.clarityScore} />
                <SubScore label="Impact" value={analysis.impactScore} />
                <SubScore label="Keywords" value={analysis.keywordScore} />
              </div>
            </div>
            {analysis.summarySuggestion && (
              <p className="mt-5 rounded-xl bg-secondary/60 p-4 text-sm leading-relaxed text-foreground">
                {analysis.summarySuggestion}
              </p>
            )}
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <ListCard title="Strengths" items={analysis.strengths} tone="green" testId="strengths" />
            <ListCard title="Weaknesses" items={analysis.weaknesses} tone="rose" testId="weaknesses" />
            <ListCard title="Missing keywords" items={analysis.missingKeywords} tone="amber" testId="missing-keywords" />
            <ListCard title="Recommended skills to add" items={analysis.recommendedSkills} tone="indigo" testId="recommended-skills" />
          </div>

          {analysis.suggestions.length > 0 && (
            <Card>
              <h3 className="font-display text-sm font-semibold">Suggestions</h3>
              <ul className="mt-3 space-y-2">
                {analysis.suggestions.map((suggestion, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-foreground" data-testid={`text-suggestion-${i}`}>
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-primary" />
                    {suggestion}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      <ImproveSectionCard resume={resume} />
    </FadeIn>
  );
}

function SubScore({ label, value }: { label: string; value: number }) {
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

function ListCard({
  title,
  items,
  tone,
  testId,
}: {
  title: string;
  items: string[];
  tone: 'green' | 'rose' | 'amber' | 'indigo';
  testId: string;
}) {
  return (
    <Card>
      <h3 className="font-display text-sm font-semibold">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">Nothing found here — nice work.</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-1.5" data-testid={`list-${testId}`}>
          {items.map((item, i) => (
            <Pill key={i} tone={tone}>
              {item}
            </Pill>
          ))}
        </div>
      )}
    </Card>
  );
}

function ImproveSectionCard({ resume }: { resume: Resume }) {
  const { toast } = useToast();
  const { data: jobs } = useListJobs();
  const [section, setSection] = useState('Professional summary');
  const [original, setOriginal] = useState('');
  const [jobId, setJobId] = useState<string>('none');
  const [result, setResult] = useState<{ improved: string; changes: string[] } | null>(null);

  const improveMutation = useImproveResumeSection({
    mutation: {
      onSuccess: (data) => {
        setResult({ improved: data.improved, changes: data.changes });
      },
      onError: (error: any) => {
        toast({ title: 'Improvement failed', description: error?.message ?? 'Please try again.', variant: 'destructive' });
      },
    },
  });

  return (
    <Card>
      <div className="flex items-center gap-2">
        <div className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
          <Wand2 size={15} />
        </div>
        <h3 className="font-display text-sm font-semibold">Improve a section with AI</h3>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        Paste a section from "{resume.name}" and get a rewritten, ATS-friendly version — grounded only in what you
        wrote.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="improve-section">Section name</Label>
          <Input
            id="improve-section"
            className="mt-1.5"
            value={section}
            onChange={(e) => setSection(e.target.value)}
            data-testid="input-improve-section"
          />
        </div>
        <div>
          <Label>Target role (optional)</Label>
          <Select value={jobId} onValueChange={setJobId}>
            <SelectTrigger className="mt-1.5" data-testid="select-improve-job">
              <SelectValue placeholder="No specific role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No specific role</SelectItem>
              {jobs?.map((job) => (
                <SelectItem key={job.id} value={job.id}>
                  {job.title} at {job.company}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="mt-3">
        <Label htmlFor="improve-original">Original text</Label>
        <Textarea
          id="improve-original"
          className="mt-1.5 min-h-28"
          placeholder="Paste the resume section you want to improve…"
          value={original}
          onChange={(e) => setOriginal(e.target.value)}
          data-testid="textarea-improve-original"
        />
      </div>

      <Button
        className="mt-3 bg-primary text-white"
        disabled={!original.trim() || improveMutation.isPending}
        onClick={() =>
          improveMutation.mutate({
            data: { section, original, jobId: jobId === 'none' ? undefined : jobId },
          })
        }
        data-testid="button-improve-section"
      >
        {improveMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
        Improve with AI
      </Button>

      {result && (
        <div className="mt-4 space-y-3 rounded-xl border border-border bg-secondary/40 p-4">
          <div>
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Improved version</div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(result.improved).then(() => {
                    toast({ title: 'Copied to clipboard' });
                  });
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                data-testid="button-copy-improved"
              >
                <Copy size={12} /> Copy
              </button>
            </div>
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed" data-testid="text-improved-result">
              {result.improved}
            </p>
          </div>
          {result.changes.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">What changed</div>
              <ul className="mt-1.5 space-y-1">
                {result.changes.map((change, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-foreground">
                    <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-primary" />
                    {change}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
