import crypto from "node:crypto";
import { GetCurrentAuthUserResponse } from "@workspace/api-zod";
import { Router, type IRouter } from "express";
import { getSupabase } from "../lib/supabase.js";
import {
  clearSession,
  createToken,
  hashPassword,
  setSessionCookie,
  verifyPassword,
} from "../lib/auth.js";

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

  const supabase = getSupabase();
  const { data: existing } = await supabase
    .from("users")
    .select("id")
    .eq("email", credentials.email)
    .maybeSingle();

  if (existing) {
    res.status(409).json({ error: "An account with that email already exists." });
    return;
  }

  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(credentials.password);
  const { data: user, error: insertError } = await supabase
    .from("users")
    .insert({
      id,
      email: credentials.email,
      first_name: null,
      last_name: null,
      profile_image_url: null,
      password_hash: passwordHash,
    })
    .select("id, email, first_name, last_name, profile_image_url")
    .single();

  if (insertError || !user) {
    req.log.error({ error: insertError }, "Failed to create user");
    res.status(500).json({ error: "Failed to create user account." });
    return;
  }

  const authUser = userResponse({
    id: user.id,
    email: user.email,
    firstName: user.first_name,
    lastName: user.last_name,
    profileImageUrl: user.profile_image_url,
  });
  setSessionCookie(res, await createToken(authUser));
  res.status(201).json({ user: authUser });
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const credentials = validateCredentials(req.body);
  if (!credentials) {
    res.status(400).json({ error: "A valid email and password are required." });
    return;
  }

  const supabase = getSupabase();
  const { data: user, error } = await supabase
    .from("users")
    .select("id, email, first_name, last_name, profile_image_url, password_hash")
    .eq("email", credentials.email)
    .maybeSingle();

  if (error || !user || typeof user.password_hash !== "string" || !(await verifyPassword(credentials.password, user.password_hash))) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  const authUser = userResponse({
    id: user.id,
    email: user.email,
    firstName: user.first_name,
    lastName: user.last_name,
    profileImageUrl: user.profile_image_url,
  });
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