import { inTransaction } from "../config/database.js";
import {
  HumanResponse, Participant, Question, Session,
  type Language, type ParticipantDoc, type SessionDoc,
} from "../models/index.js";
import { HttpError } from "../utils/errors.js";
import { hashToken, newSeed, newToken, readableCode, sha256 } from "../utils/crypto.js";
import { countWords } from "../utils/text.js";
import { ALGORITHM, allocateQuestions, type PoolQuestion } from "./allocation.js";
import { getSettings } from "./settings.js";

const COMBINATION_ATTEMPTS = 10;

export async function createParticipant(input: {
  preferredLanguage: Language;
  ageRange?: string | null;
  educationLevel?: string | null;
}) {
  const token = newToken();
  const participant = await Participant.create({
    participantCode: `P-${readableCode(8)}`,
    preferredLanguage: input.preferredLanguage,
    ageRange: (input.ageRange ?? null) as null,
    educationLevel: (input.educationLevel ?? null) as null,
    consentGiven: true,
    consentAt: new Date(),
    tokenHash: hashToken(token),
  });
  return { participant, token };
}

/**
 * Creates the participant's only session, or returns the one they already have.
 * The draw happens here on the server. Nothing the browser sends can influence it.
 */
export async function createSession(participant: ParticipantDoc): Promise<SessionDoc> {
  return inTransaction(async (tx) => {
    // Writing to the participant first makes two simultaneous requests wait for each other.
    await Participant.updateOne({ _id: participant._id }, { $inc: { __v: 1 } }, { session: tx });
    const existing = await Session.findOne({ participantId: participant._id }).session(tx).lean();
    if (existing) return existing as SessionDoc;

    const settings = await getSettings(tx);
    const active = await Question.find({ isActive: true })
      .select("questionId language textKey assignedCount answeredCount")
      .session(tx)
      .lean();
    // An answer counts in full. An assignment still waiting for its answer counts half.
    const pool: PoolQuestion[] = active.map((q) => ({
      questionId: q.questionId,
      language: q.language,
      textKey: q.textKey,
      load: q.answeredCount + Math.max(0, q.assignedCount - q.answeredCount) / 2,
    }));

    let seed = "";
    let order: string[] = [];
    let combinationKey = "";
    for (let attempt = 0; attempt < COMBINATION_ATTEMPTS; attempt++) {
      seed = newSeed();
      order = allocateQuestions(pool, {
        total: settings.questionsPerSession,
        seed,
        randomness: settings.allocationRandomness,
      });
      combinationKey = sha256([...order].sort().join("|"));
      // Try again if somebody already has exactly this set.
      if (!(await Session.exists({ combinationKey }).session(tx))) break;
    }

    const sessionId = `S-${readableCode(12)}`;
    const [created] = await Session.create(
      [
        {
          sessionId,
          participantId: participant._id,
          assignedQuestionIds: [...order].sort(),
          questionOrder: order,
          totalQuestions: order.length,
          combinationKey,
          allocation: { algorithm: ALGORITHM, seed, randomness: settings.allocationRandomness, pool },
        },
      ],
      { session: tx },
    );
    await Question.updateMany({ questionId: { $in: order } }, { $inc: { assignedCount: 1 } }, { session: tx });
    await Participant.updateOne({ _id: participant._id }, { $set: { sessionId } }, { session: tx });
    return created!.toObject() as SessionDoc;
  });
}

export async function requireSession(participant: ParticipantDoc, sessionId: string): Promise<SessionDoc> {
  const session = await Session.findOne({ sessionId, participantId: participant._id }).lean();
  if (!session) throw new HttpError(404, "SESSION_NOT_FOUND", "We could not find that session.");
  return session as SessionDoc;
}

export async function listQuestions(session: SessionDoc) {
  const [questions, responses] = await Promise.all([
    Question.find({ questionId: { $in: session.questionOrder } }).lean(),
    HumanResponse.find({ sessionId: session.sessionId }).lean(),
  ]);
  const questionById = new Map(questions.map((q) => [q.questionId, q]));
  const responseById = new Map(responses.map((r) => [r.questionId, r]));
  return session.questionOrder.map((questionId, index) => {
    const question = questionById.get(questionId);
    if (!question) throw new HttpError(500, "QUESTION_MISSING", "A question in this session is missing.");
    const response = responseById.get(questionId);
    return {
      number: index + 1,
      questionId,
      questionText: question.questionText,
      language: question.language,
      responseText: response?.responseText ?? "",
      responseTimeSeconds: response?.responseTimeSeconds ?? 0,
      revision: response?.revision ?? 0,
    };
  });
}

export async function saveResponse(
  participant: ParticipantDoc,
  input: { sessionId: string; questionId: string; responseText: string; responseTimeSeconds: number; revision: number },
) {
  return inTransaction(async (tx) => {
    // Updating the session also blocks a save from slipping in while the session is being submitted.
    const session = await Session.findOneAndUpdate(
      { sessionId: input.sessionId, participantId: participant._id, status: { $in: ["in_progress", "abandoned"] } },
      { $set: { lastActivityAt: new Date(), status: "in_progress" } },
      { session: tx, returnDocument: "after" },
    ).lean();
    if (!session) {
      const other = await Session.findOne({ sessionId: input.sessionId, participantId: participant._id }).session(tx).lean();
      if (!other) throw new HttpError(404, "SESSION_NOT_FOUND", "We could not find that session.");
      throw new HttpError(409, "ALREADY_SUBMITTED", "These answers were already submitted and can no longer change.");
    }
    if (!session.assignedQuestionIds.includes(input.questionId)) {
      throw new HttpError(403, "QUESTION_NOT_ASSIGNED", "That question is not part of this session.");
    }

    const current = await HumanResponse.findOne({ sessionId: input.sessionId, questionId: input.questionId }).session(tx).lean();
    if (current && input.revision <= current.revision) {
      if (input.revision === current.revision && input.responseText === current.responseText) {
        return { revision: current.revision, wordCount: current.wordCount, completedQuestions: session.completedQuestions, savedAt: current.updatedAt };
      }
      throw new HttpError(409, "STALE_REVISION", "A newer version of this answer is already saved.", {
        revision: current.revision,
        responseText: current.responseText,
      });
    }

    const question = await Question.findOne({ questionId: input.questionId }).session(tx).lean();
    if (!question) throw new HttpError(500, "QUESTION_MISSING", "A question in this session is missing.");
    const wordCount = countWords(input.responseText);
    const saved = await HumanResponse.findOneAndUpdate(
      { sessionId: input.sessionId, questionId: input.questionId },
      {
        $set: {
          responseText: input.responseText,
          wordCount,
          responseTimeSeconds: Math.max(input.responseTimeSeconds, current?.responseTimeSeconds ?? 0),
          revision: input.revision,
          questionTextSnapshot: question.questionText,
          language: question.language,
        },
        $setOnInsert: { participantId: participant._id },
      },
      { session: tx, upsert: true, returnDocument: "after" },
    ).lean();

    const change = Number(isAnswered(input.responseText)) - Number(isAnswered(current?.responseText ?? ""));
    if (change !== 0) {
      await Session.updateOne({ sessionId: input.sessionId }, { $inc: { completedQuestions: change } }, { session: tx });
      await Question.updateOne({ questionId: input.questionId }, { $inc: { answeredCount: change } }, { session: tx });
    }
    return { revision: input.revision, wordCount, completedQuestions: session.completedQuestions + change, savedAt: saved!.updatedAt };
  });
}

/** At least one letter or digit, so "..." does not pass as an answer. */
const isAnswered = (text: string) => countWords(text) > 0;

/** Submits once. Repeating the call returns the first result instead of submitting again. */
export async function submitSession(participant: ParticipantDoc, sessionId: string) {
  return inTransaction(async (tx) => {
    const session = await Session.findOne({ sessionId, participantId: participant._id }).session(tx).lean();
    if (!session) throw new HttpError(404, "SESSION_NOT_FOUND", "We could not find that session.");
    if (session.status === "completed") {
      return { submissionReference: session.submissionReference!, submittedAt: session.submittedAt!, alreadySubmitted: true };
    }

    const responses = await HumanResponse.find({ sessionId }).session(tx).lean();
    const answered = new Set(responses.filter((r) => isAnswered(r.responseText)).map((r) => r.questionId));
    const missing = session.questionOrder.filter((id) => !answered.has(id));
    if (missing.length) {
      throw new HttpError(422, "INCOMPLETE", "Please answer every question before submitting.", { missingQuestionIds: missing });
    }

    const submittedAt = new Date();
    const submissionReference = `HV-${readableCode(4)}-${readableCode(4)}`;
    await Session.updateOne(
      { sessionId },
      { $set: { status: "completed", submittedAt, lastActivityAt: submittedAt, submissionReference, completedQuestions: session.totalQuestions } },
      { session: tx },
    );
    await HumanResponse.updateMany({ sessionId }, { $set: { submittedAt } }, { session: tx, timestamps: false });
    return { submissionReference, submittedAt, alreadySubmitted: false };
  });
}

/** Marks quiet sessions as abandoned. A participant who returns can still continue. */
export async function markAbandonedSessions() {
  const { abandonedAfterDays } = await getSettings();
  const cutoff = new Date(Date.now() - abandonedAfterDays * 86_400_000);
  const result = await Session.updateMany(
    { status: "in_progress", lastActivityAt: { $lt: cutoff } },
    { $set: { status: "abandoned" } },
  );
  return result.modifiedCount;
}
