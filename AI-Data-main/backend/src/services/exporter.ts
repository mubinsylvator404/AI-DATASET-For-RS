import Papa from "papaparse";
import { ExistingAnswer, HumanResponse, Participant, Question, Session } from "../models/index.js";
import type { EXPORT_TYPES } from "../validators/index.js";

export type ExportType = (typeof EXPORT_TYPES)[number];
type Cell = string | number | boolean | null;

const COLUMNS: Record<string, string[]> = {
  responses: ["participant_id", "session_id", "question_id", "language", "question", "human_response", "word_count", "submission_date", "session_status", "response_time_seconds", "last_saved_at"],
  participants: ["participant_id", "preferred_language", "age_range", "education_level", "consent_given", "consent_at", "session_id", "created_at"],
  sessions: ["session_id", "participant_id", "status", "total_questions", "completed_questions", "started_at", "last_activity_at", "submitted_at", "submission_reference", "question_order", "missing_question_ids", "allocation_algorithm", "allocation_seed", "allocation_randomness"],
  questions: ["question_id", "original_id", "dataset", "language", "question", "is_active", "times_assigned", "times_answered", "submitted_answers", "average_word_count", "average_response_time_seconds", "existing_answer", "existing_human_label"],
};
export const columnsFor = (type: ExportType) => COLUMNS[type.startsWith("responses") ? "responses" : type]!;

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
const round = (n: number | null | undefined) => (n == null ? null : Math.round(n * 10) / 10);

export async function exportRows(type: ExportType, submittedOnly: boolean): Promise<Record<string, Cell>[]> {
  if (type === "questions") {
    const [questions, stats, existing] = await Promise.all([
      Question.find().sort({ questionId: 1 }).lean(),
      HumanResponse.aggregate<{ _id: string; words: number; seconds: number; submitted: number }>([
        { $match: { wordCount: { $gt: 0 } } },
        { $group: { _id: "$questionId", words: { $avg: "$wordCount" }, seconds: { $avg: "$responseTimeSeconds" }, submitted: { $sum: { $cond: [{ $ne: ["$submittedAt", null] }, 1, 0] } } } },
      ]),
      ExistingAnswer.find().lean(),
    ]);
    const statById = new Map(stats.map((s) => [s._id, s]));
    const existingById = new Map(existing.map((e) => [e.questionId, e]));
    return questions.map((q) => ({
      question_id: q.questionId, original_id: q.originalId ?? null, dataset: q.dataset ?? null, language: q.language,
      question: q.questionText, is_active: q.isActive, times_assigned: q.assignedCount, times_answered: q.answeredCount,
      submitted_answers: statById.get(q.questionId)?.submitted ?? 0,
      average_word_count: round(statById.get(q.questionId)?.words),
      average_response_time_seconds: round(statById.get(q.questionId)?.seconds),
      existing_answer: existingById.get(q.questionId)?.answerText ?? null,
      existing_human_label: existingById.get(q.questionId)?.originalHumanLabel ?? null,
    }));
  }

  if (type === "participants") {
    const people = await Participant.find().sort({ createdAt: 1 }).lean();
    return people.map((p) => ({
      participant_id: p.participantCode, preferred_language: p.preferredLanguage, age_range: p.ageRange ?? null,
      education_level: p.educationLevel ?? null, consent_given: p.consentGiven, consent_at: iso(p.consentAt),
      session_id: p.sessionId ?? null, created_at: iso(p.createdAt),
    }));
  }

  const people = await Participant.find().select("participantCode").lean();
  const codeOf = new Map(people.map((p) => [String(p._id), p.participantCode]));

  if (type === "sessions") {
    const [sessions, answers] = await Promise.all([
      Session.find().select("-allocation.pool").sort({ startedAt: 1 }).lean(),
      HumanResponse.find({ wordCount: { $gt: 0 } }).select("sessionId questionId").lean(),
    ]);
    const done = new Set(answers.map((a) => `${a.sessionId}|${a.questionId}`));
    return sessions.map((s) => ({
      session_id: s.sessionId, participant_id: codeOf.get(String(s.participantId)) ?? "", status: s.status,
      total_questions: s.totalQuestions, completed_questions: s.completedQuestions, started_at: iso(s.startedAt),
      last_activity_at: iso(s.lastActivityAt), submitted_at: iso(s.submittedAt), submission_reference: s.submissionReference ?? null,
      question_order: s.questionOrder.join(" "),
      missing_question_ids: s.questionOrder.filter((id) => !done.has(`${s.sessionId}|${id}`)).join(" "),
      allocation_algorithm: s.allocation!.algorithm, allocation_seed: s.allocation!.seed, allocation_randomness: s.allocation!.randomness,
    }));
  }

  const language = type === "responses-bn" ? "bn" : type === "responses-en" ? "en" : null;
  const [responses, sessions] = await Promise.all([
    HumanResponse.find({
      wordCount: { $gt: 0 },
      ...(language ? { language } : {}),
      ...(submittedOnly ? { submittedAt: { $ne: null } } : {}),
    }).sort({ createdAt: 1 }).lean(),
    Session.find().select("sessionId status").lean(),
  ]);
  const statusOf = new Map(sessions.map((s) => [s.sessionId, s.status]));
  return responses.map((r) => ({
    participant_id: codeOf.get(String(r.participantId)) ?? "", session_id: r.sessionId, question_id: r.questionId,
    language: r.language, question: r.questionTextSnapshot, human_response: r.responseText, word_count: r.wordCount,
    submission_date: iso(r.submittedAt), session_status: statusOf.get(r.sessionId) ?? "",
    response_time_seconds: r.responseTimeSeconds, last_saved_at: iso(r.updatedAt),
  }));
}

/**
 * UTF-8 with a byte order mark, so Excel shows Bangla correctly.
 * Unless `exact` is set, text that a spreadsheet would run as a formula gets a leading apostrophe.
 */
export function toCsv(rows: Record<string, Cell>[], columns: string[], exact: boolean) {
  const guard = (v: Cell) => (!exact && typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
  const data = rows.map((row) => columns.map((c) => guard(row[c] ?? "")));
  return `\uFEFF${Papa.unparse({ fields: columns, data })}`;
}
