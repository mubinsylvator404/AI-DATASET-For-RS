import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import mongoose, { type PipelineStage } from "mongoose";
import { env } from "../config/env.js";
import { ExistingAnswer, HumanResponse, Participant, Question, Session, Settings } from "../models/index.js";
import { ADMIN_COOKIE, ADMIN_SESSION_HOURS, cookieOptions } from "../middleware/index.js";
import { verifyAdmin } from "../services/admins.js";
import * as analytics from "../services/analytics.js";
import { columnsFor, exportRows, toCsv } from "../services/exporter.js";
import { importRecords } from "../services/importer.js";
import { markAbandonedSessions } from "../services/participation.js";
import { getSettings } from "../services/settings.js";
import { readableCode } from "../utils/crypto.js";
import { HttpError } from "../utils/errors.js";
import { escapeRegex, textKey } from "../utils/text.js";
import {
  exportQuerySchema, importSchema, loginSchema, participantQuerySchema, questionCreateSchema,
  questionQuerySchema, questionUpdateSchema, responseQuerySchema, settingsSchema,
} from "../validators/index.js";

/* ---------- Sign in ---------- */
export async function login(req: Request, res: Response) {
  const { email, password } = loginSchema.parse(req.body);
  const admin = await verifyAdmin(email, password);
  if (!admin) throw new HttpError(401, "BAD_LOGIN", "The email or password is not correct.");
  const token = jwt.sign({ v: admin.tokenVersion }, env.JWT_SECRET, {
    algorithm: "HS256", subject: String(admin._id), audience: "humanvoice-admin", expiresIn: `${ADMIN_SESSION_HOURS}h`,
  });
  res.cookie(ADMIN_COOKIE, token, cookieOptions(ADMIN_SESSION_HOURS * 3_600_000, "/api/admin"));
  res.json({ email: admin.email });
}

export function logout(_req: Request, res: Response) {
  const { maxAge: _maxAge, ...options } = cookieOptions(0, "/api/admin");
  res.clearCookie(ADMIN_COOKIE, options);
  res.json({ ok: true });
}

export const me = (_req: Request, res: Response) => void res.json({ email: res.locals.admin!.email });

/* ---------- Numbers ---------- */
export const dashboard = async (_req: Request, res: Response) => void res.json(await analytics.overview());
export async function analyticsCharts(req: Request, res: Response) {
  const days = Math.min(365, Math.max(7, Number(req.query.days) || 30));
  res.json(await analytics.charts(days));
}

/* ---------- Questions ---------- */
export async function listQuestions(req: Request, res: Response) {
  const { page, limit, search, language, active } = questionQuerySchema.parse(req.query);
  const filter: Record<string, unknown> = {};
  if (language) filter.language = language;
  if (active) filter.isActive = active === "true";
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ questionText: pattern }, { questionId: pattern }, { category: pattern }];
  }
  const [items, total] = await Promise.all([
    Question.find(filter).sort({ questionId: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    Question.countDocuments(filter),
  ]);
  res.json({ items, total, page, limit });
}

async function findQuestion(id: unknown) {
  const question = mongoose.isValidObjectId(id) ? await Question.findById(String(id)) : null;
  if (!question) throw new HttpError(404, "QUESTION_NOT_FOUND", "That question does not exist.");
  return question;
}

/** One question with its existing CSV answers and the latest human answers, side by side. */
export async function getQuestion(req: Request, res: Response) {
  const question = await findQuestion(req.params.id);
  const same = await Question.find({ textKey: question.textKey }).select("questionId").sort({ questionId: 1 }).lean();
  const ids = same.map((q) => q.questionId);
  const [existingAnswers, humanAnswers] = await Promise.all([
    ExistingAnswer.find({ questionId: { $in: ids } }).sort({ questionId: 1 }).lean(),
    HumanResponse.find({ questionId: { $in: ids }, wordCount: { $gt: 0 } }).sort({ updatedAt: -1 }).limit(50).lean(),
  ]);
  res.json({ question, sameText: ids.filter((id) => id !== question.questionId), existingAnswers, humanAnswers });
}

export async function createQuestion(req: Request, res: Response) {
  const input = questionCreateSchema.parse(req.body);
  const question = await Question.create({
    ...input,
    questionId: `ADM-${readableCode(6)}`,
    origin: "admin",
    textKey: textKey(input.language, input.questionText),
  });
  res.status(201).json(question);
}

export async function updateQuestion(req: Request, res: Response) {
  const input = questionUpdateSchema.parse(req.body);
  const question = await findQuestion(req.params.id);
  const changesText =
    (input.questionText !== undefined && input.questionText !== question.questionText.trim()) ||
    (input.language !== undefined && input.language !== question.language);
  if (changesText) {
    if (question.origin === "import") {
      throw new HttpError(409, "TEXT_LOCKED", "This question came from the research CSV, so its wording is locked.");
    }
    if (question.assignedCount > 0) {
      throw new HttpError(409, "TEXT_LOCKED", "Participants already have this question, so its wording is locked. Deactivate it and add a new one.");
    }
    if (input.questionText !== undefined) question.questionText = input.questionText;
    if (input.language !== undefined) question.language = input.language;
    question.textKey = textKey(question.language, question.questionText);
  }
  if (input.category !== undefined) question.category = input.category;
  if (input.difficulty !== undefined) question.difficulty = input.difficulty;
  if (input.isActive !== undefined) question.isActive = input.isActive;
  await question.save();
  res.json(question);
}

export async function deleteQuestion(req: Request, res: Response) {
  const question = await findQuestion(req.params.id);
  // The condition is repeated in the delete itself in case a session is created at this moment.
  const result = await Question.deleteOne({ _id: question._id, origin: "admin", assignedCount: 0 });
  if (!result.deletedCount) {
    throw new HttpError(409, "QUESTION_IN_USE", "Research CSV questions and questions already given to participants cannot be deleted. Deactivate the question instead.");
  }
  res.json({ ok: true });
}

/* ---------- Responses ---------- */
const withPeople: PipelineStage[] = [
  { $lookup: { from: "participants", localField: "participantId", foreignField: "_id", as: "participant", pipeline: [{ $project: { participantCode: 1 } }] } },
  { $lookup: { from: "sessions", localField: "sessionId", foreignField: "sessionId", as: "session", pipeline: [{ $project: { status: 1, submissionReference: 1 } }] } },
  { $set: { participantCode: { $first: "$participant.participantCode" }, sessionStatus: { $first: "$session.status" }, submissionReference: { $first: "$session.submissionReference" } } },
  { $project: { participant: 0, session: 0, participantId: 0 } },
];

/** Midnight at the start of a calendar day in the study's time zone. */
function startOfDay(date: string, plusDays = 0) {
  const utc = new Date(`${date}T00:00:00Z`).getTime() + plusDays * 86_400_000;
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: env.ANALYTICS_TIMEZONE, timeZoneName: "longOffset" }).formatToParts(new Date(utc));
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(parts.find((p) => p.type === "timeZoneName")?.value ?? "");
  const minutes = match ? (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) : 0;
  return new Date(utc - minutes * 60_000);
}

export async function listResponses(req: Request, res: Response) {
  const f = responseQuerySchema.parse(req.query);
  await markAbandonedSessions();
  const match: Record<string, unknown> = { wordCount: { $gt: 0 } };
  if (f.language) match.language = f.language;
  if (f.questionId) match.questionId = f.questionId;
  if (f.search) match.responseText = new RegExp(escapeRegex(f.search), "i");
  if (f.from || f.to) {
    match.updatedAt = {
      ...(f.from ? { $gte: startOfDay(f.from) } : {}),
      ...(f.to ? { $lt: startOfDay(f.to, 1) } : {}),
    };
  }
  if (f.participant) {
    const people = await Participant.find({ participantCode: new RegExp(escapeRegex(f.participant), "i") }).select("_id").lean();
    match.participantId = { $in: people.map((p) => p._id) };
  }
  if (f.status) match.sessionId = { $in: await Session.distinct("sessionId", { status: f.status }) };
  const [items, total] = await Promise.all([
    HumanResponse.aggregate([{ $match: match }, { $sort: { updatedAt: -1, _id: 1 } }, { $skip: (f.page - 1) * f.limit }, { $limit: f.limit }, ...withPeople]),
    HumanResponse.countDocuments(match),
  ]);
  res.json({ items, total, page: f.page, limit: f.limit });
}

export async function getResponse(req: Request, res: Response) {
  const id = String(req.params.id);
  const [item] = mongoose.isValidObjectId(id)
    ? await HumanResponse.aggregate([{ $match: { _id: new mongoose.Types.ObjectId(id) } }, ...withPeople])
    : [];
  if (!item) throw new HttpError(404, "RESPONSE_NOT_FOUND", "That response does not exist.");
  res.json(item);
}

/* ---------- Participants ---------- */
export async function listParticipants(req: Request, res: Response) {
  const f = participantQuerySchema.parse(req.query);
  await markAbandonedSessions();
  const match: Record<string, unknown> = {};
  if (f.search) match.participantCode = new RegExp(escapeRegex(f.search), "i");
  if (f.status === "not_started") match.sessionId = null;
  else if (f.status) match.sessionId = { $in: await Session.distinct("sessionId", { status: f.status }) };
  const [items, total] = await Promise.all([
    Participant.aggregate([
      { $match: match }, { $sort: { createdAt: -1, _id: 1 } }, { $skip: (f.page - 1) * f.limit }, { $limit: f.limit },
      { $lookup: { from: "sessions", localField: "sessionId", foreignField: "sessionId", as: "session", pipeline: [{ $project: { _id: 0, allocation: 0, combinationKey: 0, participantId: 0 } }] } },
      { $set: { session: { $ifNull: [{ $first: "$session" }, null] } } },
      { $project: { tokenHash: 0, __v: 0 } },
    ]),
    Participant.countDocuments(match),
  ]);
  res.json({ items, total, page: f.page, limit: f.limit });
}

/* ---------- Export ---------- */
function fileName(type: string, extension: string) {
  return `humanvoice-${type}-${new Date().toISOString().slice(0, 10)}.${extension}`;
}
/** Streams the file. Some hosts, Vercel among them, refuse large replies sent in one piece. */
async function sendInPieces(res: Response, text: string) {
  const bytes = Buffer.from(text, "utf8");
  const size = 64 * 1024;
  await pipeline(
    Readable.from((function* () {
      for (let i = 0; i < bytes.length; i += size) yield bytes.subarray(i, i + size);
    })()),
    res,
  );
}
export async function exportCsv(req: Request, res: Response) {
  const { type, submittedOnly, exact } = exportQuerySchema.parse(req.query);
  await markAbandonedSessions();
  const rows = await exportRows(type, submittedOnly === "true");
  res.attachment(fileName(type, "csv")).type("text/csv; charset=utf-8");
  await sendInPieces(res, toCsv(rows, columnsFor(type), exact === "true"));
}
export async function exportJson(req: Request, res: Response) {
  const { type, submittedOnly } = exportQuerySchema.parse(req.query);
  await markAbandonedSessions();
  const rows = await exportRows(type, submittedOnly === "true");
  res.attachment(fileName(type, "json")).type("application/json; charset=utf-8");
  await sendInPieces(res, JSON.stringify(rows, null, 2));
}

/* ---------- Import and settings ---------- */
export async function importCsv(req: Request, res: Response) {
  const { fileName, contentBase64, dataset, dryRun, deactivateOthers } = importSchema.parse(req.body);
  let csv: string;
  try {
    csv = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.from(contentBase64, "base64"));
  } catch {
    throw new HttpError(400, "CSV_ENCODING", "The file is not saved as UTF-8, so Bangla text would be damaged. Save it as 'CSV UTF-8' and try again.");
  }
  res.json(await importRecords(csv, {
    dataset, source: fileName, dryRun, deactivateOthers,
  }));
}

export const readSettings = async (_req: Request, res: Response) => void res.json(await getSettings());
export async function updateSettings(req: Request, res: Response) {
  const input = settingsSchema.parse(req.body);
  // Refuse a length the active questions cannot fill, so no participant meets an error.
  const need = Math.ceil(input.questionsPerSession / 2);
  for (const [language, name] of [["bn", "Bangla"], ["en", "English"]] as const) {
    const available = (await Question.distinct("textKey", { isActive: true, language })).length;
    if (available < need) {
      throw new HttpError(422, "NOT_ENOUGH_QUESTIONS", `${input.questionsPerSession} questions need ${need} different ${name} questions, but only ${available} are active.`);
    }
  }
  res.json(await Settings.findByIdAndUpdate("study", { $set: input }, { upsert: true, returnDocument: "after" }).lean());
}
