import { z } from "zod";
import { AGE_RANGES, EDUCATION_LEVELS, LANGUAGES, SESSION_STATUSES } from "../models/index.js";

// Every schema only accepts plain strings and numbers, so query operators can never reach MongoDB.
const language = z.enum(LANGUAGES);
const optionalText = (max: number) => z.string().trim().max(max).optional();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => !Number.isNaN(Date.parse(d)), "is not a valid date");
// Query strings: treat "" as absent.
const q = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === "" ? undefined : v), schema.optional());

export const MAX_ANSWER_LENGTH = 5000;

export const startSchema = z.strictObject({
  consentGiven: z.literal(true, "Consent is needed before taking part."),
  preferredLanguage: language,
  ageRange: z.enum(AGE_RANGES).nullish(),
  educationLevel: z.enum(EDUCATION_LEVELS).nullish(),
  startFresh: z.boolean().default(false),
});

export const saveResponseSchema = z.strictObject({
  sessionId: z.string().min(1).max(40),
  questionId: z.string().min(1).max(100),
  responseText: z.string().max(MAX_ANSWER_LENGTH, `Please keep answers under ${MAX_ANSWER_LENGTH} characters.`),
  responseTimeSeconds: z.number().min(0).max(86_400),
  revision: z.number().int().min(1).max(1_000_000_000),
});

export const loginSchema = z.strictObject({ email: z.string().trim().toLowerCase().max(254), password: z.string().min(1).max(200) });

export const questionCreateSchema = z.strictObject({
  questionText: z.string().trim().min(3).max(2000),
  language,
  category: optionalText(80),
  difficulty: z.enum(["", "easy", "medium", "hard"]).optional(),
  isActive: z.boolean().default(false),
});
export const questionUpdateSchema = z.strictObject({
  questionText: z.string().trim().min(3).max(2000).optional(),
  language: language.optional(),
  category: optionalText(80),
  difficulty: z.enum(["", "easy", "medium", "hard"]).optional(),
  isActive: z.boolean().optional(),
});

const paging = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
};
export const questionQuerySchema = z.object({
  ...paging,
  search: q(z.string().max(200)),
  language: q(language),
  active: q(z.enum(["true", "false"])),
});
export const responseQuerySchema = z.object({
  ...paging,
  language: q(language),
  questionId: q(z.string().max(100)),
  participant: q(z.string().max(40)),
  status: q(z.enum(SESSION_STATUSES)),
  search: q(z.string().max(200)),
  from: q(day),
  to: q(day),
});
export const participantQuerySchema = z.object({
  ...paging,
  search: q(z.string().max(40)),
  status: q(z.enum([...SESSION_STATUSES, "not_started"])),
});
export const EXPORT_TYPES = ["responses", "responses-bn", "responses-en", "participants", "sessions", "questions"] as const;
export const exportQuerySchema = z.object({
  type: z.enum(EXPORT_TYPES),
  submittedOnly: z.enum(["true", "false"]).default("false"),
  exact: z.enum(["true", "false"]).default("false"),
});
export const settingsSchema = z.strictObject({
  questionsPerSession: z.number().int().min(2).max(100),
  allocationRandomness: z.number().min(0.1).max(1),
  abandonedAfterDays: z.number().int().min(1).max(365),
  contactDetails: z.string().trim().max(500),
  retentionPolicy: z.string().trim().max(2000),
});
export const importSchema = z.strictObject({
  fileName: z.string().trim().min(1).max(200),
  /** The file's bytes, so the server can check the encoding itself. */
  contentBase64: z.base64().min(1, "Please choose a CSV file."),
  dataset: z.string().trim().regex(/^[A-Za-z0-9_-]{1,30}$/, "Use letters, numbers, - and _ only (up to 30)."),
  dryRun: z.boolean().default(true),
  deactivateOthers: z.boolean().default(false),
});
