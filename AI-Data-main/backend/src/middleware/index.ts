import type { NextFunction, Request, Response } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { MongoRateLimitStore } from "../services/rateLimitStore.js";
import { Admin, Participant, type ParticipantDoc } from "../models/index.js";
import { hashToken } from "../utils/crypto.js";
import { HttpError } from "../utils/errors.js";

export const PARTICIPANT_COOKIE = "hv_resume";
export const ADMIN_COOKIE = "hv_admin";
export const ADMIN_SESSION_HOURS = 8;

declare module "express-serve-static-core" {
  interface Locals {
    participant?: ParticipantDoc;
    admin?: { id: string; email: string };
  }
}

export const cookieOptions = (maxAgeMs: number, path = "/api") => ({
  httpOnly: true,
  secure: env.isProduction || env.COOKIE_SAMESITE === "none",
  sameSite: env.COOKIE_SAMESITE,
  path,
  maxAge: maxAgeMs,
});

/** Finds the participant from the resume cookie. IDs sent by the browser are never trusted for this. */
export async function findParticipant(req: Request) {
  const token: unknown = req.cookies?.[PARTICIPANT_COOKIE];
  if (typeof token !== "string" || token.length > 200) return null;
  return Participant.findOne({ tokenHash: hashToken(token) });
}

export async function requireParticipant(req: Request, res: Response, next: NextFunction) {
  const participant = await findParticipant(req);
  if (!participant) throw new HttpError(401, "NO_SESSION", "Please start the study first.");
  res.locals.participant = participant;
  next();
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const denied = new HttpError(401, "ADMIN_REQUIRED", "Please sign in as an administrator.");
  const token: unknown = req.cookies?.[ADMIN_COOKIE];
  if (typeof token !== "string") throw denied;
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"], audience: "humanvoice-admin" }) as jwt.JwtPayload;
  } catch {
    throw denied;
  }
  const admin = await Admin.findById(payload.sub).lean();
  if (!admin || admin.tokenVersion !== payload.v) throw denied;
  res.locals.admin = { id: String(admin._id), email: admin.email };
  next();
}

/** Rejects changes sent from other websites, on top of the SameSite cookie rule. */
export function checkOrigin(req: Request, _res: Response, next: NextFunction) {
  const origin = req.get("origin");
  if (["GET", "HEAD", "OPTIONS"].includes(req.method) || !origin) return next();
  const own = `${req.protocol}://${req.get("host")}`;
  if (origin === own || env.clientOrigins.includes(origin)) return next();
  throw new HttpError(403, "BAD_ORIGIN", "This request came from an unknown website.");
}

const limited = { statusCode: 429, message: { error: { code: "TOO_MANY_REQUESTS", message: "Too many requests. Please wait a little and try again." } } };
const common = { standardHeaders: "draft-8" as const, legacyHeaders: false, ...limited };

// These two protect against guessing and flooding, so their counts live in MongoDB. Hosts such as
// Vercel run several copies of the server, and counts in memory would start again in each one.
export const startLimiter = rateLimit({ ...common, store: new MongoRateLimitStore("start"), windowMs: 15 * 60_000, limit: env.START_LIMIT });
export const loginLimiter = rateLimit({ ...common, store: new MongoRateLimitStore("login"), windowMs: 15 * 60_000, limit: 10, skipSuccessfulRequests: true });
/** Counted per participant, because many participants can share one network address. */
export const saveLimiter = rateLimit({
  ...common,
  windowMs: 60_000,
  limit: 240,
  keyGenerator: (req, res) => String((res as Response).locals.participant?._id ?? ipKeyGenerator(req.ip ?? "")),
});
export const adminLimiter = rateLimit({ ...common, windowMs: 60_000, limit: 300 });

export function notFound(_req: Request, _res: Response) {
  throw new HttpError(404, "NOT_FOUND", "That address does not exist.");
}

export function errorHandler(error: unknown, req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(error);
  let known: HttpError | null = null;
  if (error instanceof HttpError) known = error;
  else if (error instanceof ZodError) {
    known = new HttpError(400, "INVALID_INPUT", error.issues[0]?.message ?? "Some of the input is not valid.",
      error.issues.map((i) => ({ field: i.path.join("."), message: i.message })));
  } else if (error instanceof mongoose.Error.MongooseServerSelectionError) {
    known = new HttpError(503, "DATABASE_UNAVAILABLE", "The database cannot be reached right now. Please try again.");
  } else if (typeof error === "object" && error && "type" in error && "status" in error) {
    // Errors from Express body parsing.
    const status = Number(error.status);
    known = new HttpError(status, "BAD_REQUEST", status === 413 ? "This is too large to send." : "The request could not be read.");
  }
  if (!known) {
    // Log what failed without logging request bodies, which can hold participants' answers.
    console.error(`${req.method} ${req.path} failed:`, error);
    known = new HttpError(500, "SERVER_ERROR", "Something went wrong on our side. Please try again.");
  }
  res.status(known.status).json({ error: { code: known.code, message: known.message, details: known.details } });
}
