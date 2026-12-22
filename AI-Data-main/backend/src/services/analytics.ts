import { env } from "../config/env.js";
import { HumanResponse, Participant, Question, Session } from "../models/index.js";
import { markAbandonedSessions } from "./participation.js";

const answered = { wordCount: { $gt: 0 } };

export async function overview() {
  await markAbandonedSessions();
  const [participants, sessions, byLanguage, questions, activeQuestions, texts] = await Promise.all([
    Participant.countDocuments(),
    Session.aggregate<{ _id: string; count: number; answered: number }>([
      { $group: { _id: "$status", count: { $sum: 1 }, answered: { $sum: "$completedQuestions" } } },
    ]),
    HumanResponse.aggregate<{ _id: string; count: number }>([
      { $match: answered },
      { $group: { _id: "$language", count: { $sum: 1 } } },
    ]),
    Question.countDocuments(),
    Question.countDocuments({ isActive: true }),
    Question.distinct("textKey", { isActive: true }),
  ]);
  const status = (name: string) => sessions.find((s) => s._id === name)?.count ?? 0;
  const lang = (name: string) => byLanguage.find((l) => l._id === name)?.count ?? 0;
  const started = sessions.reduce((sum, s) => sum + s.count, 0);
  const totalAnswered = sessions.reduce((sum, s) => sum + s.answered, 0);
  return {
    totalParticipants: participants,
    sessionsStarted: started,
    completedSessions: status("completed"),
    inProgressSessions: status("in_progress"),
    abandonedSessions: status("abandoned"),
    incompleteSessions: started - status("completed"),
    totalResponses: lang("bn") + lang("en"),
    banglaResponses: lang("bn"),
    englishResponses: lang("en"),
    averageAnswered: started ? Math.round((totalAnswered / started) * 10) / 10 : 0,
    completionRate: started ? Math.round((status("completed") / started) * 1000) / 10 : 0,
    totalQuestions: questions,
    activeQuestions,
    distinctActiveTexts: texts.length,
  };
}

export async function charts(days: number) {
  const timezone = env.ANALYTICS_TIMEZONE;
  const dayOf = (date: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date(date));
  const since = new Date(Date.now() - days * 86_400_000);
  const perDay = (field: string) =>
    Session.aggregate<{ _id: string; count: number }>([
      { $match: { [field]: { $gte: since } } },
      { $group: { _id: { $dateToString: { date: `$${field}`, format: "%Y-%m-%d", timezone } }, count: { $sum: 1 } } },
    ]);

  const [started, submitted, answersPerDay, questions, progress] = await Promise.all([
    perDay("startedAt"),
    perDay("submittedAt"),
    HumanResponse.aggregate<{ _id: { day: string; language: string }; count: number }>([
      { $match: { ...answered, createdAt: { $gte: since } } },
      { $group: { _id: { day: { $dateToString: { date: "$createdAt", format: "%Y-%m-%d", timezone } }, language: "$language" }, count: { $sum: 1 } } },
    ]),
    Question.find().sort({ questionId: 1 }).select("questionId questionText language isActive assignedCount answeredCount").lean(),
    Session.aggregate<{ _id: { answered: number; total: number }; count: number }>([
      { $group: { _id: { answered: "$completedQuestions", total: "$totalQuestions" }, count: { $sum: 1 } } },
    ]),
  ]);

  const dates: string[] = [];
  for (let i = days - 1; i >= 0; i--) dates.push(dayOf(new Date(Date.now() - i * 86_400_000)));
  const daily = [...new Set(dates)].map((date) => ({
    date,
    started: started.find((d) => d._id === date)?.count ?? 0,
    completed: submitted.find((d) => d._id === date)?.count ?? 0,
    bangla: answersPerDay.find((d) => d._id.day === date && d._id.language === "bn")?.count ?? 0,
    english: answersPerDay.find((d) => d._id.day === date && d._id.language === "en")?.count ?? 0,
  }));

  // How far sessions got, as a share, so it still works if the session length changes.
  const buckets = [
    { label: "None", test: (p: number) => p === 0 },
    { label: "1–25%", test: (p: number) => p > 0 && p <= 0.25 },
    { label: "26–50%", test: (p: number) => p > 0.25 && p <= 0.5 },
    { label: "51–75%", test: (p: number) => p > 0.5 && p <= 0.75 },
    { label: "76–99%", test: (p: number) => p > 0.75 && p < 1 },
    { label: "All", test: (p: number) => p >= 1 },
  ];
  const completion = buckets.map(({ label, test }) => ({
    label,
    sessions: progress.filter((p) => test(p._id.answered / p._id.total)).reduce((sum, p) => sum + p.count, 0),
  }));

  const assigned = questions.filter((q) => q.isActive).map((q) => q.assignedCount);
  return {
    timezone,
    days,
    daily,
    completion,
    questions: questions.map(({ _id, ...q }) => q),
    allocation: {
      neverAssigned: assigned.filter((n) => n === 0).length,
      min: assigned.length ? Math.min(...assigned) : 0,
      max: assigned.length ? Math.max(...assigned) : 0,
      mean: assigned.length ? Math.round((assigned.reduce((a, b) => a + b, 0) / assigned.length) * 10) / 10 : 0,
    },
  };
}
