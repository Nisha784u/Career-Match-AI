import crypto from "node:crypto";
import { GetCurrentAuthUserResponse } from "@workspace/api-zod";
import { Router, type IRouter } from "express";
import { getMongoDb } from "../lib/mongodb";
import {
  clearSession,
  createToken,
  hashPassword,
  setSessionCookie,
  verifyPassword,
} from "../lib/auth";

const router: IRouter = Router();

function validateCredentials(body: unknown): { email: string; password: string } | null {
  if (!body || typeof body !== "object") return null;
  const { email, password } = body as { email?: unknown; password?: unknown };
  if (typeof email !== "string" || typeof password !== "string") return null;
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || password.length < 8 || password.length > 128) return null;
  return { email: normalizedEmail, password };
}

function userResponse(user: { id: string; email: string; firstName?: string | null; lastName?: string | null; profileImageUrl?: string | null }) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
    profileImageUrl: user.profileImageUrl ?? null,
  };
}

router.post("/auth/register", async (req, res): Promise<void> => {
  const credentials = validateCredentials(req.body);
  if (!credentials) {
    res.status(400).json({ error: "A valid email and password of 8-128 characters are required." });
    return;
  }

  const db = await getMongoDb();
  const existing = await db.collection<any>("users").findOne({ email: credentials.email });
  if (existing) {
    res.status(409).json({ error: "An account with that email already exists." });
    return;
  }

  const user = {
    id: crypto.randomUUID(),
    email: credentials.email,
    firstName: null,
    lastName: null,
    profileImageUrl: null,
    passwordHash: await hashPassword(credentials.password),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  await db.collection<any>("users").insertOne({ _id: user.id, ...user });
  const authUser = userResponse(user);
  setSessionCookie(res, await createToken(authUser));
  res.status(201).json({ user: authUser });
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const credentials = validateCredentials(req.body);
  if (!credentials) {
    res.status(400).json({ error: "A valid email and password are required." });
    return;
  }

  const db = await getMongoDb();
  const user = await db.collection<any>("users").findOne({ email: credentials.email });
  if (!user || typeof user.passwordHash !== "string" || !(await verifyPassword(credentials.password, user.passwordHash))) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  const authUser = userResponse(user as unknown as { id: string; email: string; firstName?: string | null; lastName?: string | null; profileImageUrl?: string | null });
  setSessionCookie(res, await createToken(authUser));
  res.json({ user: authUser });
});

router.get("/auth/user", (req, res) => {
  res.json(GetCurrentAuthUserResponse.parse({ user: req.isAuthenticated() ? req.user : null }));
});

router.post("/auth/logout", (req, res) => {
  clearSession(res);
  res.json({ success: true });
});

router.get("/login", (_req, res) => {
  res.status(405).json({ error: "Use POST /api/auth/login with email and password." });
});

router.get("/callback", (_req, res) => {
  res.status(410).json({ error: "OIDC authentication has been removed. Use POST /api/auth/login." });
});

router.get("/logout", (_req, res) => {
  clearSession(res);
  res.redirect("/");
});

router.post("/mobile-auth/logout", (req, res) => {
  clearSession(res);
  res.json({ success: true });
});

export default router;