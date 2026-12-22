import mongoose, { Schema, type HydratedDocument, type InferSchemaType, type Types } from "mongoose";

export const LANGUAGES = ["bn", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

/* ---------- Questions ---------- */
const questionSchema = new Schema(
  {
    questionId: { type: String, required: true, unique: true },
    questionText: { type: String, required: true },
    language: { type: String, enum: LANGUAGES, required: true },
    category: { type: String, default: "" },
    difficulty: { type: String, enum: ["", "easy", "medium", "hard"], default: "" },
    isActive: { type: Boolean, default: true },
    /** "import" records keep their supplied wording for good. */
    origin: { type: String, enum: ["import", "admin"], required: true },
    dataset: { type: String, default: null },
    originalId: { type: String, default: null },
    /** Equal for records with identical wording. Stops one participant from seeing a text twice. */
    textKey: { type: String, required: true },
    assignedCount: { type: Number, default: 0 },
    answeredCount: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "questions" },
);
questionSchema.index({ language: 1, isActive: 1 });
questionSchema.index({ textKey: 1 });
questionSchema.index(
  { dataset: 1, originalId: 1 },
  { unique: true, partialFilterExpression: { originalId: { $type: "string" } } },
);

/* ---------- Existing answers (from the CSV, never shown to participants) ---------- */
const existingAnswerSchema = new Schema(
  {
    dataset: { type: String, required: true },
    originalId: { type: String, required: true },
    question: { type: Schema.Types.ObjectId, ref: "Question", required: true, index: true },
    questionId: { type: String, required: true },
    answerText: { type: String, default: "" },
    originalHumanLabel: { type: String, default: "" },
    source: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "existing_answers" },
);
existingAnswerSchema.index({ dataset: 1, originalId: 1 }, { unique: true });

/* ---------- Participants ---------- */
export const AGE_RANGES = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"] as const;
export const EDUCATION_LEVELS = [
  "school", "secondary", "higher_secondary", "bachelor", "master", "doctorate", "other",
] as const;

const participantSchema = new Schema(
  {
    participantCode: { type: String, required: true, unique: true },
    preferredLanguage: { type: String, enum: LANGUAGES, required: true },
    ageRange: { type: String, enum: [...AGE_RANGES, null], default: null },
    educationLevel: { type: String, enum: [...EDUCATION_LEVELS, null], default: null },
    consentGiven: { type: Boolean, required: true },
    consentAt: { type: Date, required: true },
    sessionId: { type: String, default: null },
    /** Keyed hash of the resume token. The token itself is only in the participant's cookie. */
    tokenHash: { type: String, required: true, unique: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "participants" },
);

/* ---------- Sessions ---------- */
export const SESSION_STATUSES = ["in_progress", "completed", "abandoned"] as const;

const sessionSchema = new Schema(
  {
    sessionId: { type: String, required: true, unique: true },
    participantId: { type: Schema.Types.ObjectId, ref: "Participant", required: true, unique: true },
    /** Exact question IDs given to this participant, sorted. */
    assignedQuestionIds: { type: [String], required: true },
    /** The same IDs in the order this participant sees them. */
    questionOrder: { type: [String], required: true },
    totalQuestions: { type: Number, required: true },
    completedQuestions: { type: Number, default: 0 },
    status: { type: String, enum: SESSION_STATUSES, default: "in_progress" },
    startedAt: { type: Date, default: Date.now },
    lastActivityAt: { type: Date, default: Date.now },
    submittedAt: { type: Date, default: null },
    submissionReference: { type: String },
    combinationKey: { type: String, required: true, index: true },
    /** Everything needed to replay the draw with allocateQuestions(). */
    allocation: {
      algorithm: { type: String, required: true },
      seed: { type: String, required: true },
      randomness: { type: Number, required: true },
      pool: { type: [{ _id: false, questionId: String, language: String, textKey: String, load: Number }] },
    },
  },
  { collection: "sessions" },
);
sessionSchema.index({ status: 1, lastActivityAt: 1 });
sessionSchema.index({ startedAt: 1 });
sessionSchema.index(
  { submissionReference: 1 },
  { unique: true, partialFilterExpression: { submissionReference: { $type: "string" } } },
);

/* ---------- Human responses ---------- */
const humanResponseSchema = new Schema(
  {
    participantId: { type: Schema.Types.ObjectId, ref: "Participant", required: true, index: true },
    sessionId: { type: String, required: true },
    questionId: { type: String, required: true, index: true },
    questionTextSnapshot: { type: String, required: true },
    language: { type: String, enum: LANGUAGES, required: true },
    /** Stored exactly as typed. */
    responseText: { type: String, default: "" },
    wordCount: { type: Number, required: true },
    responseTimeSeconds: { type: Number, default: 0 },
    /** Grows with each save, so a delayed older save can never replace a newer one. */
    revision: { type: Number, required: true },
    submittedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "human_responses" },
);
humanResponseSchema.index({ sessionId: 1, questionId: 1 }, { unique: true });
humanResponseSchema.index({ language: 1, updatedAt: -1 });
humanResponseSchema.index({ submittedAt: 1 });
humanResponseSchema.index({ updatedAt: -1 });

/* ---------- Admins and settings ---------- */
const adminSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    /** Raised when the password changes, which signs out every older login. */
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "admins" },
);

const settingsSchema = new Schema(
  {
    _id: { type: String, default: "study" },
    questionsPerSession: { type: Number, default: 20 },
    allocationRandomness: { type: Number, default: 0.6 },
    abandonedAfterDays: { type: Number, default: 7 },
    contactDetails: { type: String, default: "" },
    retentionPolicy: { type: String, default: "" },
  },
  { timestamps: true, collection: "settings" },
);

/* ---------- Rate limits: short-lived counters shared by every server instance ---------- */
const rateLimitSchema = new Schema(
  {
    /** Keyed hash, so no network address is stored. */
    _id: { type: String, required: true },
    hits: { type: Number, required: true },
    resetAt: { type: Date, required: true },
  },
  { collection: "rate_limits" },
);
rateLimitSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimit = mongoose.model("RateLimit", rateLimitSchema);
export const Question = mongoose.model("Question", questionSchema);
export const ExistingAnswer = mongoose.model("ExistingAnswer", existingAnswerSchema);
export const Participant = mongoose.model("Participant", participantSchema);
export const Session = mongoose.model("Session", sessionSchema);
export const HumanResponse = mongoose.model("HumanResponse", humanResponseSchema);
export const Admin = mongoose.model("Admin", adminSchema);
export const Settings = mongoose.model("Settings", settingsSchema);

export type QuestionDoc = InferSchemaType<typeof questionSchema> & { _id: Types.ObjectId };
export type ParticipantDoc = HydratedDocument<InferSchemaType<typeof participantSchema>>;
export type SessionDoc = InferSchemaType<typeof sessionSchema> & { _id: Types.ObjectId };

export async function ensureIndexes() {
  for (const model of [Question, ExistingAnswer, Participant, Session, HumanResponse, Admin, Settings, RateLimit]) {
    await model.createCollection();
    await model.createIndexes();
  }
}
