import { Router, type IRouter, type Request, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import { askGemini } from "../lib/gemini.js";
import { getSupabase } from "../lib/supabase.js";
import { extractResumeText } from "../lib/resume-parser.js";

const router: IRouter = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

const idSchema = z.string().min(1);
const jobInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  company: z.string().trim().min(1).max(160),
  description: z.string().trim().min(20).max(40_000),
});
const applicationInputSchema = z.object({
  company: z.string().trim().min(1).max(160),
  jobTitle: z.string().trim().min(1).max(160),
  status: z.enum(["Wishlist", "Applied", "Assessment", "Interview", "Offer", "Rejected"]),
  appliedDate: z.string().min(1),
  jobUrl: z.string().trim().max(500).optional().or(z.literal("")),
  notes: z.string().trim().max(4_000).optional().or(z.literal("")),
});

function currentUserId(req: Request): string | null {
  return req.isAuthenticated() ? req.user.id : null;
}

function requireUser(req: Request, res: Response): string | null {
  const userId = currentUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return null;
  }
  return userId;
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

function toNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : fallback;
}

function formatResume(row: any) {
  return {
    id: row.id,
    name: row.name,
    fileName: row.file_name,
    fileType: row.file_type,
    extractedText: row.extracted_text,
    uploadedAt: row.uploaded_at,
    isDefault: Boolean(row.is_default),
    atsScore: row.ats_score != null ? row.ats_score : null,
    skills: Array.isArray(row.skills) ? row.skills : [],
    summary: row.summary ?? null,
    analysis: row.analysis ?? null,
  };
}

function formatJob(row: any) {
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    description: row.description,
    createdAt: row.created_at,
  };
}

function formatMatch(row: any) {
  return {
    id: row.id,
    jobId: row.job_id,
    resumeId: row.resume_id,
    jobTitle: row.job_title,
    company: row.company,
    overallScore: toNumber(row.overall_score),
    skillScore: toNumber(row.skill_score),
    experienceScore: toNumber(row.experience_score),
    keywordScore: toNumber(row.keyword_score),
    educationScore: toNumber(row.education_score),
    matchingSkills: toStringArray(row.matching_skills),
    missingSkills: toStringArray(row.missing_skills),
    recommendations: toStringArray(row.recommendations),
    createdAt: row.created_at,
  };
}

function formatApplication(row: any) {
  return {
    id: row.id,
    company: row.company,
    jobTitle: row.job_title,
    status: row.status,
    appliedDate: row.applied_date,
    jobUrl: row.job_url ?? undefined,
    notes: row.notes ?? undefined,
  };
}

function formatInterview(row: any) {
  return {
    id: row.id,
    title: row.title,
    role: row.role,
    progress: toNumber(row.progress),
    questions: Array.isArray(row.questions) ? row.questions : [],
    createdAt: row.created_at,
  };
}

function formatActivity(row: any) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    detail: row.detail,
    timestamp: row.created_at,
  };
}

async function addActivity(userId: string, type: string, title: string, detail: string): Promise<void> {
  const supabase = getSupabase();
  await supabase.from("activities").insert({
    id: crypto.randomUUID(),
    user_id: userId,
    type,
    title,
    detail,
  });
}

async function analyzeResumeWithGemini(text: string) {
  return askGemini<{
    score: number;
    structureScore: number;
    clarityScore: number;
    impactScore: number;
    keywordScore: number;
    strengths: string[];
    weaknesses: string[];
    missingKeywords: string[];
    suggestions: string[];
    recommendedSkills: string[];
    summarySuggestion: string;
  }>(`You are an evidence-based ATS resume reviewer. Analyze only the resume text below. Never invent experience, education, skills, employers, metrics, or achievements. Return valid JSON with exactly these keys: score, structureScore, clarityScore, impactScore, keywordScore (integers 0-100), strengths (array of concise strings), weaknesses (array), missingKeywords (array), suggestions (array), recommendedSkills (array), summarySuggestion (string). Keep suggestions actionable and grounded in the text.

RESUME:
${text.slice(0, 45_000)}`);
}

async function matchWithGemini(resumeText: string, jobDescription: string) {
  return askGemini<{
    overallScore: number;
    skillScore: number;
    experienceScore: number;
    keywordScore: number;
    educationScore: number;
    matchingSkills: string[];
    missingSkills: string[];
    recommendations: string[];
  }>(`Compare this resume to this job description. Be conservative and evidence-based. Never claim a skill or experience is present unless it appears in the resume. Return valid JSON with exactly these keys: overallScore, skillScore, experienceScore, keywordScore, educationScore (integers 0-100), matchingSkills (array), missingSkills (array), recommendations (array of specific actions).

RESUME:
${resumeText.slice(0, 35_000)}

JOB DESCRIPTION:
${jobDescription.slice(0, 35_000)}`);
}

router.get("/dashboard", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const supabase = getSupabase();

  const [resumesRes, jobsRes, matchesRes, applicationsRes, interviewsRes, activityRes, topMatchesRes] = await Promise.all([
    supabase.from("resumes").select("*").eq("user_id", userId).order("uploaded_at", { ascending: false }).limit(5),
    supabase.from("jobs").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(5),
    supabase.from("matches").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
    supabase.from("applications").select("*").eq("user_id", userId).order("applied_date", { ascending: false }).limit(100),
    supabase.from("interviews").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
    supabase.from("activities").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(6),
    supabase.from("matches").select("*").eq("user_id", userId).order("overall_score", { ascending: false }).limit(3),
  ]);

  const resumes = resumesRes.data ?? [];
  const jobs = jobsRes.data ?? [];
  const matches = matchesRes.data ?? [];
  const applications = applicationsRes.data ?? [];
  const interviews = interviewsRes.data ?? [];
  const activity = activityRes.data ?? [];
  const topMatches = topMatchesRes.data ?? [];

  const scores = matches.map((item) => toNumber(item.overall_score)).filter((score) => score > 0);
  const statusCounts = new Map<string, number>();
  for (const application of applications) {
    const status = typeof application.status === "string" ? application.status : "Wishlist";
    statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);
  }
  const missingCounts = new Map<string, number>();
  for (const match of matches) {
    for (const skill of toStringArray(match.missing_skills)) {
      missingCounts.set(skill, (missingCounts.get(skill) ?? 0) + 1);
    }
  }

  res.json({
    user: req.user,
    stats: {
      resumesAnalyzed: resumes.filter((resume) => resume.analysis).length,
      jobsMatched: matches.length,
      averageMatchScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
      applicationsTracked: applications.length,
      interviewSessions: interviews.length,
    },
    activity: activity.map(formatActivity),
    topMatches: topMatches.map((item) => ({
      id: item.id,
      title: item.job_title,
      company: item.company,
      score: toNumber(item.overall_score),
      matchingSkills: toStringArray(item.matching_skills),
      missingSkills: toStringArray(item.missing_skills),
    })),
    insights: {
      matchHistory: matches.slice(0, 6).reverse().map((item) => ({
        label: new Date(item.created_at).toLocaleDateString("en", { month: "short" }),
        value: toNumber(item.overall_score),
      })),
      missingSkills: [...missingCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, value]) => ({ label, value })),
      applicationsByStatus: [...statusCounts.entries()].map(([label, value]) => ({ label, value })),
    },
  });
});

router.get("/resumes", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const supabase = getSupabase();
  const { data: rows, error } = await supabase
    .from("resumes")
    .select("*")
    .eq("user_id", userId)
    .order("uploaded_at", { ascending: false });

  if (error) {
    req.log.error({ error }, "Failed to fetch resumes");
    res.status(500).json({ error: "Failed to fetch resumes." });
    return;
  }
  res.json((rows ?? []).map(formatResume));
});

router.post("/resumes/upload", upload.single("file"), async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  if (!req.file) {
    res.status(400).json({ error: "Please upload a PDF, DOCX, or text resume." });
    return;
  }
  try {
    const extractedText = await extractResumeText(req.file.buffer, req.file.originalname, req.file.mimetype);
    if (extractedText.length < 40) {
      res.status(400).json({ error: "We could not find enough readable text in that file." });
      return;
    }
    const supabase = getSupabase();
    const id = crypto.randomUUID();

    const { count } = await supabase
      .from("resumes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);

    const isDefault = count === 0 || count == null;
    const name = typeof req.body.name === "string" && req.body.name.trim() ? req.body.name.trim() : req.file.originalname.replace(/\.[^.]+$/, "");

    const insertData = {
      id,
      user_id: userId,
      name,
      file_name: req.file.originalname,
      file_type: req.file.mimetype || "application/octet-stream",
      extracted_text: extractedText,
      is_default: isDefault,
      ats_score: null,
      skills: [],
      summary: null,
      analysis: null,
    };

    const { data: row, error: insertError } = await supabase
      .from("resumes")
      .insert(insertData)
      .select("*")
      .single();

    if (insertError || !row) {
      req.log.error({ error: insertError }, "Failed to insert resume");
      res.status(500).json({ error: "Failed to save resume." });
      return;
    }

    await addActivity(userId, "resume", "Resume uploaded", row.name);
    res.status(201).json(formatResume(row));
  } catch (error) {
    req.log.error({ error }, "Resume parsing failed");
    res.status(400).json({ error: error instanceof Error ? error.message : "Resume parsing failed." });
  }
});

router.post("/resumes/:id/analyze", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ error: "Invalid resume id." });
    return;
  }
  const supabase = getSupabase();
  const { data: resume, error: findError } = await supabase
    .from("resumes")
    .select("*")
    .eq("id", id.data)
    .eq("user_id", userId)
    .maybeSingle();

  if (findError || !resume) {
    res.status(404).json({ error: "Resume not found." });
    return;
  }
  try {
    const raw = await analyzeResumeWithGemini(String(resume.extracted_text));
    const analysis = {
      id: crypto.randomUUID(),
      userId,
      resumeId: id.data,
      score: toNumber(raw.score),
      structureScore: toNumber(raw.structureScore),
      clarityScore: toNumber(raw.clarityScore),
      impactScore: toNumber(raw.impactScore),
      keywordScore: toNumber(raw.keywordScore),
      strengths: toStringArray(raw.strengths),
      weaknesses: toStringArray(raw.weaknesses),
      missingKeywords: toStringArray(raw.missingKeywords),
      suggestions: toStringArray(raw.suggestions),
      recommendedSkills: toStringArray(raw.recommendedSkills),
      summarySuggestion: typeof raw.summarySuggestion === "string" ? raw.summarySuggestion : "",
      createdAt: new Date().toISOString(),
    };

    const { error: updateError } = await supabase
      .from("resumes")
      .update({
        analysis,
        ats_score: analysis.score,
        skills: analysis.recommendedSkills,
        summary: analysis.summarySuggestion,
      })
      .eq("id", id.data)
      .eq("user_id", userId);

    if (updateError) {
      req.log.error({ error: updateError }, "Failed to update resume analysis");
      res.status(500).json({ error: "Failed to save analysis." });
      return;
    }

    await addActivity(userId, "analysis", "Resume analysis complete", `${analysis.score}/100 ATS signal`);
    res.json(analysis);
  } catch (error) {
    req.log.error({ error }, "Resume analysis failed");
    res.status(502).json({ error: "Gemini could not analyze this resume right now. Please try again." });
  }
});

router.patch("/resumes/:id", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = z.object({ name: z.string().trim().min(1).max(160).optional(), isDefault: z.boolean().optional() }).safeParse(req.body);
  const id = idSchema.safeParse(req.params.id);
  if (!parsed.success || !id.success) {
    res.status(400).json({ error: "Invalid resume update." });
    return;
  }
  const supabase = getSupabase();
  if (parsed.data.isDefault) {
    await supabase.from("resumes").update({ is_default: false }).eq("user_id", userId);
  }

  const updateFields: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updateFields.name = parsed.data.name;
  if (parsed.data.isDefault !== undefined) updateFields.is_default = parsed.data.isDefault;

  const { data: updated, error } = await supabase
    .from("resumes")
    .update(updateFields)
    .eq("id", id.data)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error || !updated) {
    res.status(404).json({ error: "Resume not found." });
    return;
  }
  res.json(formatResume(updated));
});

router.delete("/resumes/:id", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("resumes")
    .delete()
    .eq("id", req.params.id)
    .eq("user_id", userId)
    .select("id");

  if (error || !data || data.length === 0) {
    res.status(404).json({ error: "Resume not found." });
    return;
  }
  res.sendStatus(204);
});

router.get("/jobs", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const supabase = getSupabase();
  const { data: rows, error } = await supabase
    .from("jobs")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    req.log.error({ error }, "Failed to fetch jobs");
    res.status(500).json({ error: "Failed to fetch jobs." });
    return;
  }
  res.json((rows ?? []).map(formatJob));
});

router.post("/jobs", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = jobInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Add a title, company, and job description." });
    return;
  }
  const supabase = getSupabase();
  const id = crypto.randomUUID();
  const rowData = {
    id,
    user_id: userId,
    title: parsed.data.title,
    company: parsed.data.company,
    description: parsed.data.description,
  };

  const { data: row, error } = await supabase
    .from("jobs")
    .insert(rowData)
    .select("*")
    .single();

  if (error || !row) {
    req.log.error({ error }, "Failed to create job");
    res.status(500).json({ error: "Failed to save job." });
    return;
  }

  await addActivity(userId, "job", "Job description added", `${row.title} at ${row.company}`);
  res.status(201).json(formatJob(row));
});

router.get("/jobs/:id", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const supabase = getSupabase();
  const { data: row, error } = await supabase
    .from("jobs")
    .select("*")
    .eq("id", req.params.id)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !row) {
    res.status(404).json({ error: "Job not found." });
    return;
  }
  res.json(formatJob(row));
});

router.post("/jobs/:id/match", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = z.object({ resumeId: idSchema }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Choose a saved resume." });
    return;
  }
  const supabase = getSupabase();
  const [jobRes, resumeRes] = await Promise.all([
    supabase.from("jobs").select("*").eq("id", req.params.id).eq("user_id", userId).maybeSingle(),
    supabase.from("resumes").select("*").eq("id", parsed.data.resumeId).eq("user_id", userId).maybeSingle(),
  ]);

  const job = jobRes.data;
  const resume = resumeRes.data;

  if (!job || !resume) {
    res.status(404).json({ error: "Job or resume not found." });
    return;
  }
  try {
    const raw = await matchWithGemini(String(resume.extracted_text), String(job.description));
    const rowData = {
      id: crypto.randomUUID(),
      user_id: userId,
      job_id: job.id,
      resume_id: resume.id,
      job_title: job.title,
      company: job.company,
      overall_score: toNumber(raw.overallScore),
      skill_score: toNumber(raw.skillScore),
      experience_score: toNumber(raw.experienceScore),
      keyword_score: toNumber(raw.keywordScore),
      education_score: toNumber(raw.educationScore),
      matching_skills: toStringArray(raw.matchingSkills),
      missing_skills: toStringArray(raw.missingSkills),
      recommendations: toStringArray(raw.recommendations),
    };

    const { data: row, error: insertError } = await supabase
      .from("matches")
      .insert(rowData)
      .select("*")
      .single();

    if (insertError || !row) {
      req.log.error({ error: insertError }, "Failed to create match");
      res.status(500).json({ error: "Failed to save match." });
      return;
    }

    await addActivity(userId, "match", "New job match ready", `${row.overall_score}% fit for ${row.job_title}`);
    res.json(formatMatch(row));
  } catch (error) {
    req.log.error({ error }, "Job match failed");
    res.status(502).json({ error: "Gemini could not compare this role right now. Please try again." });
  }
});

router.get("/matches/:id", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const supabase = getSupabase();
  const { data: row, error } = await supabase
    .from("matches")
    .select("*")
    .eq("id", req.params.id)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !row) {
    res.status(404).json({ error: "Match not found." });
    return;
  }
  res.json(formatMatch(row));
});

router.post("/ai/improve", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = z.object({ section: z.string().min(1).max(80), original: z.string().min(1).max(10_000), jobId: z.string().optional().nullable() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Provide a resume section to improve." });
    return;
  }
  let jobContext = "";
  if (parsed.data.jobId) {
    const supabase = getSupabase();
    const { data: job } = await supabase
      .from("jobs")
      .select("*")
      .eq("id", parsed.data.jobId)
      .eq("user_id", userId)
      .maybeSingle();

    if (job) jobContext = `\nTARGET ROLE:\n${job.title} at ${job.company}\n${job.description}`;
  }
  try {
    const raw = await askGemini<{ improved: string; changes: string[] }>(`Rewrite this resume ${parsed.data.section} to be clearer, more professional, achievement-oriented, ATS-friendly, and relevant to the target role. Do not fabricate facts, metrics, employers, or skills. Preserve only claims supported by the original. Return JSON with keys improved (string) and changes (array of concise strings).

ORIGINAL:
${parsed.data.original}${jobContext}`);
    res.json({
      original: parsed.data.original,
      improved: typeof raw.improved === "string" ? raw.improved : "",
      changes: toStringArray(raw.changes),
    });
  } catch (error) {
    req.log.error({ error }, "Resume improvement failed");
    res.status(502).json({ error: "Gemini could not improve this section right now. Please try again." });
  }
});

router.get("/interviews", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const supabase = getSupabase();
  const { data: rows, error } = await supabase
    .from("interviews")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    req.log.error({ error }, "Failed to fetch interviews");
    res.status(500).json({ error: "Failed to fetch interviews." });
    return;
  }
  res.json((rows ?? []).map(formatInterview));
});

router.post("/interviews", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = z.object({ resumeId: idSchema, jobId: idSchema.optional(), categories: z.array(z.string()).optional() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Choose a resume to generate interview preparation." });
    return;
  }
  const supabase = getSupabase();
  const [resumeRes, jobRes] = await Promise.all([
    supabase.from("resumes").select("*").eq("id", parsed.data.resumeId).eq("user_id", userId).maybeSingle(),
    parsed.data.jobId ? supabase.from("jobs").select("*").eq("id", parsed.data.jobId).eq("user_id", userId).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const resume = resumeRes.data;
  const job = jobRes.data;

  if (!resume) {
    res.status(404).json({ error: "Resume not found." });
    return;
  }
  try {
    const raw = await askGemini<{ questions: Array<{ category: string; question: string; suggestion: string }> }>(`Create 8 personalized interview questions using only this resume and optional role. Include technical, behavioral, HR, and project-based categories. Return JSON with a questions array; each item must have category, question, and suggestion. Suggestions should be guidance, not fabricated answers.

RESUME:
${String(resume.extracted_text).slice(0, 35_000)}

ROLE:
${job ? `${job.title} at ${job.company}\n${job.description}` : "No role selected"}`);
    const questions = Array.isArray(raw.questions) ? raw.questions.slice(0, 12).map((question, index) => ({
      id: crypto.randomUUID(),
      category: typeof question.category === "string" ? question.category : "Behavioral",
      question: typeof question.question === "string" ? question.question : `Tell me about a project from your resume.`,
      suggestion: typeof question.suggestion === "string" ? question.suggestion : "Answer with a specific example from your experience.",
      completed: false,
      order: index,
    })) : [];
    const rowData = {
      id: crypto.randomUUID(),
      user_id: userId,
      title: "Interview practice",
      role: job?.title ?? "General preparation",
      progress: 0,
      questions,
    };

    const { data: row, error: insertError } = await supabase
      .from("interviews")
      .insert(rowData)
      .select("*")
      .single();

    if (insertError || !row) {
      req.log.error({ error: insertError }, "Failed to create interview");
      res.status(500).json({ error: "Failed to save interview session." });
      return;
    }

    await addActivity(userId, "interview", "Interview prep generated", `${questions.length} questions ready`);
    res.status(201).json(formatInterview(row));
  } catch (error) {
    req.log.error({ error }, "Interview generation failed");
    res.status(502).json({ error: "Gemini could not generate interview prep right now. Please try again." });
  }
});

router.patch("/interviews/:id", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = z.object({ completedQuestionIds: z.array(z.string()) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid interview progress." });
    return;
  }
  const supabase = getSupabase();
  const { data: row, error: findError } = await supabase
    .from("interviews")
    .select("*")
    .eq("id", req.params.id)
    .eq("user_id", userId)
    .maybeSingle();

  if (findError || !row) {
    res.status(404).json({ error: "Interview session not found." });
    return;
  }
  const completed = new Set(parsed.data.completedQuestionIds);
  const questions = (Array.isArray(row.questions) ? row.questions : []).map((question: any) => ({
    ...question,
    completed: completed.has(String(question.id)),
  }));
  const progress = questions.length ? Math.round((questions.filter((question: any) => question.completed).length / questions.length) * 100) : 0;

  const { data: updated, error: updateError } = await supabase
    .from("interviews")
    .update({ questions, progress })
    .eq("id", req.params.id)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (updateError || !updated) {
    res.status(404).json({ error: "Interview session not found." });
    return;
  }
  res.json(formatInterview(updated));
});

router.get("/applications", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const supabase = getSupabase();
  const { data: rows, error } = await supabase
    .from("applications")
    .select("*")
    .eq("user_id", userId)
    .order("applied_date", { ascending: false });

  if (error) {
    req.log.error({ error }, "Failed to fetch applications");
    res.status(500).json({ error: "Failed to fetch applications." });
    return;
  }
  res.json((rows ?? []).map(formatApplication));
});

router.post("/applications", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = applicationInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Add a company, role, status, and application date." });
    return;
  }
  const supabase = getSupabase();
  const rowData = {
    id: crypto.randomUUID(),
    user_id: userId,
    company: parsed.data.company,
    job_title: parsed.data.jobTitle,
    status: parsed.data.status,
    applied_date: parsed.data.appliedDate,
    job_url: parsed.data.jobUrl || null,
    notes: parsed.data.notes || null,
  };

  const { data: row, error } = await supabase
    .from("applications")
    .insert(rowData)
    .select("*")
    .single();

  if (error || !row) {
    req.log.error({ error }, "Failed to create application");
    res.status(500).json({ error: "Failed to save application." });
    return;
  }

  await addActivity(userId, "application", "Application tracked", `${row.job_title} at ${row.company}`);
  res.status(201).json(formatApplication(row));
});

router.patch("/applications/:id", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = applicationInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid application update." });
    return;
  }
  const supabase = getSupabase();
  const updateFields: Record<string, unknown> = {};
  if (parsed.data.company !== undefined) updateFields.company = parsed.data.company;
  if (parsed.data.jobTitle !== undefined) updateFields.job_title = parsed.data.jobTitle;
  if (parsed.data.status !== undefined) updateFields.status = parsed.data.status;
  if (parsed.data.appliedDate !== undefined) updateFields.applied_date = parsed.data.appliedDate;
  if (parsed.data.jobUrl !== undefined) updateFields.job_url = parsed.data.jobUrl || null;
  if (parsed.data.notes !== undefined) updateFields.notes = parsed.data.notes || null;

  const { data: updated, error } = await supabase
    .from("applications")
    .update(updateFields)
    .eq("id", req.params.id)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error || !updated) {
    res.status(404).json({ error: "Application not found." });
    return;
  }
  res.json(formatApplication(updated));
});

router.delete("/applications/:id", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("applications")
    .delete()
    .eq("id", req.params.id)
    .eq("user_id", userId)
    .select("id");

  if (error || !data || data.length === 0) {
    res.status(404).json({ error: "Application not found." });
    return;
  }
  res.sendStatus(204);
});

export default router;