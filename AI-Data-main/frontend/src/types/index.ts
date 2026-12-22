export type Lang = "bn" | "en";
export type SessionStatus = "in_progress" | "completed" | "abandoned";

export interface SessionView {
  sessionId: string;
  status: SessionStatus;
  totalQuestions: number;
  completedQuestions: number;
  startedAt: string;
  submittedAt: string | null;
  submissionReference: string | null;
}
export interface Current { participantCode: string | null; preferredLanguage: Lang | null; session: SessionView | null }
export interface StudyInfo { questionsPerSession: number; contactDetails: string; retentionPolicy: string }
export interface AssignedQuestion {
  number: number; questionId: string; questionText: string; language: Lang;
  responseText: string; responseTimeSeconds: number; revision: number;
}

/* Admin */
export interface Paged<T> { items: T[]; total: number; page: number; limit: number }
export interface AdminQuestion {
  _id: string; questionId: string; questionText: string; language: Lang; category: string;
  difficulty: "" | "easy" | "medium" | "hard"; isActive: boolean; origin: "import" | "admin";
  assignedCount: number; answeredCount: number;
}
export interface AdminResponse {
  _id: string; participantCode: string; sessionId: string; questionId: string; questionTextSnapshot: string;
  language: Lang; responseText: string; wordCount: number; responseTimeSeconds: number;
  createdAt: string; updatedAt: string; submittedAt: string | null; sessionStatus: SessionStatus; submissionReference?: string;
}
export interface QuestionDetail {
  question: AdminQuestion; sameText: string[];
  existingAnswers: { _id: string; questionId: string; answerText: string; originalHumanLabel: string }[];
  humanAnswers: AdminResponse[];
}
export interface AdminParticipant {
  _id: string; participantCode: string; preferredLanguage: Lang; ageRange: string | null; educationLevel: string | null;
  createdAt: string; session: (SessionView & { questionOrder: string[]; lastActivityAt: string }) | null;
}
export interface Overview {
  totalParticipants: number; sessionsStarted: number; completedSessions: number; inProgressSessions: number;
  abandonedSessions: number; incompleteSessions: number; totalResponses: number; banglaResponses: number;
  englishResponses: number; averageAnswered: number; completionRate: number; totalQuestions: number;
  activeQuestions: number; distinctActiveTexts: number;
}
export interface Charts {
  timezone: string; days: number;
  daily: { date: string; started: number; completed: number; bangla: number; english: number }[];
  completion: { label: string; sessions: number }[];
  questions: Pick<AdminQuestion, "questionId" | "questionText" | "language" | "isActive" | "assignedCount" | "answeredCount">[];
  allocation: { neverAssigned: number; min: number; max: number; mean: number };
}
export interface StudySettings {
  questionsPerSession: number; allocationRandomness: number; abandonedAfterDays: number; contactDetails: string; retentionPolicy: string;
}
export interface ImportResult {
  dataset: string; dryRun: boolean; records: number; bangla: number; english: number; distinctTexts: number;
  added: number; alreadyPresent: number; conflicts: string[]; deactivated: number;
}
