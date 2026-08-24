import crypto from "node:crypto";
import { Router, type IRouter } from "express";
import multer from "multer";
import { z } from "zod";
import { askGemini } from "../lib/gemini";
import { getMongoDb } from "../lib/mongodb";
import { extractResumeText } from "../lib/resume-parser";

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

type CareerDocument = {
  _id: string;
  userId: string;
  [key: string]: unknown;
};

function currentUserId(req: Express.Request): string | null {
  return req.isAuthenticated() ? req.user.id : null;
}

function requireUser(req: Express.Request, res: Express.Response): string | null {
  const userId = currentUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Authentication required." });
    return null;
  }
  return userId;
}

function toPublic<T extends CareerDocument>(document: T): Omit<T, "_id" | "userId"> & { id: string } {
  const { _id, userId: _userId, ...rest } = document;
  return { ...rest, id: _id };
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

function toNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : fallback;
}

async function addActivity(userId: string, type: string, title: string, detail: string): Promise<void> {
  const db = await getMongoDb();
  await db.collection("activities").insertOne({
    _id: crypto.randomUUID(),
    userId,
    type,
    title,
    detail,
    createdAt: new Date(),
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
  const db = await getMongoDb();
  const [resumes, jobs, matches, applications, interviews, activity, topMatches] = await Promise.all([
    db.collection("resumes").find({ userId }).sort({ uploadedAt: -1 }).limit(5).toArray(),
    db.collection("jobs").find({ userId }).sort({ createdAt: -1 }).limit(5).toArray(),
    db.collection("matches").find({ userId }).sort({ createdAt: -1 }).limit(100).toArray(),
    db.collection("applications").find({ userId }).sort({ appliedDate: -1 }).limit(100).toArray(),
    db.collection("interviews").find({ userId }).sort({ createdAt: -1 }).limit(100).toArray(),
    db.collection("activities").find({ userId }).sort({ createdAt: -1 }).limit(6).toArray(),
    db.collection("matches").find({ userId }).sort({ overallScore: -1 }).limit(3).toArray(),
  ]);

  const scores = matches.map((item) => toNumber(item.overallScore)).filter((score) => score > 0);
  const statusCounts = new Map<string, number>();
  for (const application of applications) {
    const status = typeof application.status === "string" ? application.status : "Wishlist";
    statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);
  }
  const missingCounts = new Map<string, number>();
  for (const match of matches) {
    for (const skill of toStringArray(match.missingSkills)) {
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
    activity: activity.map((item) => ({
      id: item._id,
      type: item.type,
      title: item.title,
      detail: item.detail,
      timestamp: item.createdAt,
    })),
    topMatches: topMatches.map((item) => ({
      id: item._id,
      title: item.jobTitle,
      company: item.company,
      score: toNumber(item.overallScore),
      matchingSkills: toStringArray(item.matchingSkills),
      missingSkills: toStringArray(item.missingSkills),
    })),
    insights: {
      matchHistory: matches.slice(0, 6).reverse().map((item) => ({
        label: new Date(item.createdAt as Date).toLocaleDateString("en", { month: "short" }),
        value: toNumber(item.overallScore),
      })),
      missingSkills: [...missingCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, value]) => ({ label, value })),
      applicationsByStatus: [...statusCounts.entries()].map(([label, value]) => ({ label, value })),
    },
  });
});

router.get("/resumes", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const db = await getMongoDb();
  const rows = await db.collection("resumes").find({ userId }).sort({ uploadedAt: -1 }).toArray();
  res.json(rows.map((row) => toPublic(row as CareerDocument)));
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
    const db = await getMongoDb();
    const id = crypto.randomUUID();
    const count = await db.collection("resumes").countDocuments({ userId });
    const row = {
      _id: id,
      userId,
      name: typeof req.body.name === "string" && req.body.name.trim() ? req.body.name.trim() : req.file.originalname.replace(/\.[^.]+$/, ""),
      fileName: req.file.originalname,
      fileType: req.file.mimetype || "application/octet-stream",
      extractedText,
      uploadedAt: new Date(),
      isDefault: count === 0,
      atsScore: null,
      skills: [],
      summary: null,
    };
    await db.collection("resumes").insertOne(row);
    await addActivity(userId, "resume", "Resume uploaded", row.name);
    res.status(201).json(toPublic(row));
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
  const db = await getMongoDb();
  const resume = await db.collection("resumes").findOne({ _id: id.data, userId });
  if (!resume) {
    res.status(404).json({ error: "Resume not found." });
    return;
  }
  try {
    const raw = await analyzeResumeWithGemini(String(resume.extractedText));
    const analysis = {
      _id: crypto.randomUUID(),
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
      createdAt: new Date(),
    };
    await db.collection("resumes").updateOne(
      { _id: id.data, userId },
      { $set: { analysis, atsScore: analysis.score, skills: analysis.recommendedSkills, summary: analysis.summarySuggestion } },
    );
    await addActivity(userId, "analysis", "Resume analysis complete", `${analysis.score}/100 ATS signal`);
    res.json({ id: analysis._id, ...analysis, resumeId: id.data });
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
  const db = await getMongoDb();
  if (parsed.data.isDefault) {
    await db.collection("resumes").updateMany({ userId }, { $set: { isDefault: false } });
  }
  const result = await db.collection("resumes").findOneAndUpdate(
    { _id: id.data, userId },
    { $set: parsed.data },
    { returnDocument: "after" },
  );
  if (!result) {
    res.status(404).json({ error: "Resume not found." });
    return;
  }
  res.json(toPublic(result as CareerDocument));
});

router.delete("/resumes/:id", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const result = await (await getMongoDb()).collection("resumes").deleteOne({ _id: req.params.id, userId });
  if (!result.deletedCount) {
    res.status(404).json({ error: "Resume not found." });
    return;
  }
  res.sendStatus(204);
});

router.get("/jobs", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const rows = await (await getMongoDb()).collection("jobs").find({ userId }).sort({ createdAt: -1 }).toArray();
  res.json(rows.map((row) => toPublic(row as CareerDocument)));
});

router.post("/jobs", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = jobInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Add a title, company, and job description." });
    return;
  }
  const row = { _id: crypto.randomUUID(), userId, ...parsed.data, createdAt: new Date() };
  await (await getMongoDb()).collection("jobs").insertOne(row);
  await addActivity(userId, "job", "Job description added", `${row.title} at ${row.company}`);
  res.status(201).json(toPublic(row));
});

router.get("/jobs/:id", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const row = await (await getMongoDb()).collection("jobs").findOne({ _id: req.params.id, userId });
  if (!row) {
    res.status(404).json({ error: "Job not found." });
    return;
  }
  res.json(toPublic(row as CareerDocument));
});

router.post("/jobs/:id/match", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = z.object({ resumeId: idSchema }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Choose a saved resume." });
    return;
  }
  const db = await getMongoDb();
  const [job, resume] = await Promise.all([
    db.collection("jobs").findOne({ _id: req.params.id, userId }),
    db.collection("resumes").findOne({ _id: parsed.data.resumeId, userId }),
  ]);
  if (!job || !resume) {
    res.status(404).json({ error: "Job or resume not found." });
    return;
  }
  try {
    const raw = await matchWithGemini(String(resume.extractedText), String(job.description));
    const row = {
      _id: crypto.randomUUID(),
      userId,
      jobId: job._id,
      resumeId: resume._id,
      jobTitle: job.title,
      company: job.company,
      overallScore: toNumber(raw.overallScore),
      skillScore: toNumber(raw.skillScore),
      experienceScore: toNumber(raw.experienceScore),
      keywordScore: toNumber(raw.keywordScore),
      educationScore: toNumber(raw.educationScore),
      matchingSkills: toStringArray(raw.matchingSkills),
      missingSkills: toStringArray(raw.missingSkills),
      recommendations: toStringArray(raw.recommendations),
      createdAt: new Date(),
    };
    await db.collection("matches").insertOne(row);
    await addActivity(userId, "match", "New job match ready", `${row.overallScore}% fit for ${row.title}`);
    res.json(toPublic(row));
  } catch (error) {
    req.log.error({ error }, "Job match failed");
    res.status(502).json({ error: "Gemini could not compare this role right now. Please try again." });
  }
});

router.get("/matches/:id", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const row = await (await getMongoDb()).collection("matches").findOne({ _id: req.params.id, userId });
  if (!row) {
    res.status(404).json({ error: "Match not found." });
    return;
  }
  res.json(toPublic(row as CareerDocument));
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
    const job = await (await getMongoDb()).collection("jobs").findOne({ _id: parsed.data.jobId, userId });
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
  const rows = await (await getMongoDb()).collection("interviews").find({ userId }).sort({ createdAt: -1 }).toArray();
  res.json(rows.map((row) => toPublic(row as CareerDocument)));
});

router.post("/interviews", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = z.object({ resumeId: idSchema, jobId: idSchema.optional(), categories: z.array(z.string()).optional() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Choose a resume to generate interview preparation." });
    return;
  }
  const db = await getMongoDb();
  const resume = await db.collection("resumes").findOne({ _id: parsed.data.resumeId, userId });
  const job = parsed.data.jobId ? await db.collection("jobs").findOne({ _id: parsed.data.jobId, userId }) : null;
  if (!resume) {
    res.status(404).json({ error: "Resume not found." });
    return;
  }
  try {
    const raw = await askGemini<{ questions: Array<{ category: string; question: string; suggestion: string }> }>(`Create 8 personalized interview questions using only this resume and optional role. Include technical, behavioral, HR, and project-based categories. Return JSON with a questions array; each item must have category, question, and suggestion. Suggestions should be guidance, not fabricated answers.

RESUME:
${String(resume.extractedText).slice(0, 35_000)}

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
    const row = {
      _id: crypto.randomUUID(),
      userId,
      title: "Interview practice",
      role: job?.title ?? "General preparation",
      progress: 0,
      questions,
      createdAt: new Date(),
    };
    await db.collection("interviews").insertOne(row);
    await addActivity(userId, "interview", "Interview prep generated", `${questions.length} questions ready`);
    res.status(201).json(toPublic(row));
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
  const db = await getMongoDb();
  const row = await db.collection("interviews").findOne({ _id: req.params.id, userId });
  if (!row) {
    res.status(404).json({ error: "Interview session not found." });
    return;
  }
  const completed = new Set(parsed.data.completedQuestionIds);
  const questions = (Array.isArray(row.questions) ? row.questions : []).map((question) => ({
    ...(question as Record<string, unknown>),
    completed: completed.has(String((question as Record<string, unknown>).id)),
  }));
  const progress = questions.length ? Math.round((questions.filter((question) => question.completed).length / questions.length) * 100) : 0;
  const updated = await db.collection("interviews").findOneAndUpdate(
    { _id: req.params.id, userId },
    { $set: { questions, progress } },
    { returnDocument: "after" },
  );
  if (!updated) {
    res.status(404).json({ error: "Interview session not found." });
    return;
  }
  res.json(toPublic(updated as CareerDocument));
});

router.get("/applications", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const rows = await (await getMongoDb()).collection("applications").find({ userId }).sort({ appliedDate: -1 }).toArray();
  res.json(rows.map((row) => toPublic(row as CareerDocument)));
});

router.post("/applications", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = applicationInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Add a company, role, status, and application date." });
    return;
  }
  const row = { _id: crypto.randomUUID(), userId, ...parsed.data };
  await (await getMongoDb()).collection("applications").insertOne(row);
  await addActivity(userId, "application", "Application tracked", `${row.jobTitle} at ${row.company}`);
  res.status(201).json(toPublic(row));
});

router.patch("/applications/:id", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const parsed = applicationInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid application update." });
    return;
  }
  const updated = await (await getMongoDb()).collection("applications").findOneAndUpdate(
    { _id: req.params.id, userId },
    { $set: parsed.data },
    { returnDocument: "after" },
  );
  if (!updated) {
    res.status(404).json({ error: "Application not found." });
    return;
  }
  res.json(toPublic(updated as CareerDocument));
});

router.delete("/applications/:id", async (req, res): Promise<void> => {
  const userId = requireUser(req, res);
  if (!userId) return;
  const result = await (await getMongoDb()).collection("applications").deleteOne({ _id: req.params.id, userId });
  if (!result.deletedCount) {
    res.status(404).json({ error: "Application not found." });
    return;
  }
  res.sendStatus(204);
});

export default router;