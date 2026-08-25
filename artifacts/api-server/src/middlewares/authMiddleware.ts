import type { AuthUser } from "@workspace/api-zod";
import { type NextFunction, type Request, type Response } from "express";
import { clearSession, getToken, getUserFromToken } from "../lib/auth.js";

declare global {
  namespace Express {
    interface User extends AuthUser {}
    interface Request {
      isAuthenticated(): this is AuthedRequest;
      user?: User | undefined;
    }
    interface AuthedRequest {
      user: User;
    }
  }
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  req.isAuthenticated = function (this: Request) {
    return this.user != null;
  } as Request["isAuthenticated"];

  const token = getToken(req);
  if (!token) {
    next();
    return;
  }

  const user = await getUserFromToken(token);
  if (!user?.id) {
    clearSession(res);
    next();
    return;
  }

  req.user = user;
  next();
}