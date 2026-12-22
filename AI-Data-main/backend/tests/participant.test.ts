import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HumanResponse, Participant, Question, Session } from "../src/models/index.js";
import { allocateQuestions } from "../src/services/allocation.js";
import { markAbandonedSessions } from "../src/services/participation.js";
import { app, csvRows, newParticipant, setup, teardown } from "./helpers.js";

beforeAll(setup);
afterAll(teardown);

describe("starting", () => {
  it("needs consent", async () => {
    await request(app).post("/api/participants/start").send({ consentGiven: false, preferredLanguage: "en" }).expect(400);
    await request(app).post("/api/participants/start").send({ preferredLanguage: "en" }).expect(400);
    expect(await Participant.countDocuments()).toBe(0);
  });

  it("gives exactly 20 distinct questions, 10 per language, saved in MongoDB with wording untouched", async () => {
    const p = await newParticipant();
    expect(p.questions).toHaveLength(20);
    expect(new Set(p.questions.map((q) => q.questionId)).size).toBe(20);
    expect(new Set(p.questions.map((q) => q.questionText)).size).toBe(20);
    expect(p.questions.filter((q) => q.language === "bn")).toHaveLength(10);
    const stored = await Session.findOne({ sessionId: p.sessionId }).lean();
    expect(stored!.questionOrder).toEqual(p.questions.map((q) => q.questionId));
    expect([...stored!.questionOrder].sort()).toEqual(stored!.assignedQuestionIds);
    for (const q of p.questions) {
      const row = csvRows.find((r) => `HV-${r.id!.padStart(3, "0")}` === q.questionId)!;
      expect(q.questionText).toBe(row.question);
    }
  });

  it("never sends existing answers or allocation details to the browser", async () => {
    const p = await newParticipant();
    const text = JSON.stringify(p.raw);
    expect(text).not.toMatch(/answerText|human_label|HumanLabel|seed|allocation|combinationKey/);
    for (const row of csvRows) expect(text).not.toContain(JSON.stringify(row.answer).slice(1, -1));
  });

  it("ignores attempts to choose questions from the browser", async () => {
    const agent = request.agent(app);
    await agent.post("/api/participants/start").send({ consentGiven: true, preferredLanguage: "en", assignedQuestionIds: ["HV-001"] }).expect(400);
    await agent.post("/api/participants/start").send({ consentGiven: true, preferredLanguage: "en" }).expect(201);
    const { body } = await agent.post("/api/sessions/create").send({ assignedQuestionIds: ["HV-001"], totalQuestions: 1 }).expect(201);
    expect(body.session.totalQuestions).toBe(20);
  });

  it("makes one session even when create is clicked five times at once", async () => {
    const agent = request.agent(app);
    await agent.post("/api/participants/start").send({ consentGiven: true, preferredLanguage: "en" }).expect(201);
    const results = await Promise.all(Array.from({ length: 5 }, () => agent.post("/api/sessions/create").send({})));
    expect(results.map((r) => r.status)).toEqual([201, 201, 201, 201, 201]);
    expect(new Set(results.map((r) => r.body.session.sessionId)).size).toBe(1);
  });

  it("handles 40 people starting together with different sets and exact counters", async () => {
    const people = await Promise.all(Array.from({ length: 40 }, newParticipant));
    const sets = people.map((p) => p.questions.map((q) => q.questionId).sort().join());
    expect(new Set(sets).size).toBe(40);
    const real = new Map<string, number>();
    for (const s of await Session.find().lean()) for (const id of s.assignedQuestionIds) real.set(id, (real.get(id) ?? 0) + 1);
    for (const q of await Question.find().lean()) expect(q.assignedCount, q.questionId).toBe(real.get(q.questionId) ?? 0);
  });

  it("stores enough to replay every draw", async () => {
    for (const s of await Session.find().lean()) {
      const a = s.allocation!;
      expect(allocateQuestions(a.pool as never, { total: s.totalQuestions, seed: a.seed, randomness: a.randomness })).toEqual(s.questionOrder);
    }
  });
});

describe("answering", () => {
  it("saves Bangla exactly as typed and returns it after a refresh", async () => {
    const p = await newParticipant();
    const q = p.questions.find((x) => x.language === "bn")!;
    const text = "  বিয়েতে শাড়ি দেওয়া ভালো।\nধন্যবাদ!  ";
    const saved = await p.save(q.questionId, text).expect(200);
    expect(saved.body).toMatchObject({ wordCount: 5, completedQuestions: 1 });
    const again = await p.agent.get(`/api/sessions/${p.sessionId}/questions`).expect(200);
    expect(again.body.questions.find((x: { questionId: string }) => x.questionId === q.questionId).responseText).toBe(text);
  });

  it("keeps one document per question and a correct answered count while editing", async () => {
    const p = await newParticipant();
    const id = p.questions[0]!.questionId;
    const before = (await Question.findOne({ questionId: id }).lean())!.answeredCount;
    await p.save(id, "first", 1).expect(200);
    await p.save(id, "second version", 2).expect(200);
    expect(await HumanResponse.countDocuments({ sessionId: p.sessionId, questionId: id })).toBe(1);
    expect((await Question.findOne({ questionId: id }).lean())!.answeredCount).toBe(before + 1);
    const cleared = await p.save(id, "", 3).expect(200);
    expect(cleared.body.completedQuestions).toBe(0);
    expect((await Question.findOne({ questionId: id }).lean())!.answeredCount).toBe(before);
  });

  it("does not let a delayed older save replace a newer one", async () => {
    const p = await newParticipant();
    const id = p.questions[0]!.questionId;
    await p.save(id, "newest", 5).expect(200);
    const late = await p.save(id, "old", 4).expect(409);
    expect(late.body.error).toMatchObject({ code: "STALE_REVISION", details: { revision: 5, responseText: "newest" } });
    await p.save(id, "newest", 5).expect(200);
    expect((await HumanResponse.findOne({ sessionId: p.sessionId, questionId: id }).lean())!.responseText).toBe("newest");
  });

  it("handles saves for many questions arriving together", async () => {
    const p = await newParticipant();
    const all = await Promise.all(p.questions.map((q) => p.save(q.questionId, "parallel answer")));
    expect(all.every((r) => r.status === 200)).toBe(true);
    expect((await Session.findOne({ sessionId: p.sessionId }).lean())!.completedQuestions).toBe(20);
  });

  it("refuses questions that were not assigned, other people's sessions and non-text input", async () => {
    const [a, b] = await Promise.all([newParticipant(), newParticipant()]);
    const foreign = (await Question.findOne({ questionId: { $nin: a.questions.map((q) => q.questionId) } }).lean())!;
    await a.save(foreign.questionId, "x").expect(403);
    await b.agent.get(`/api/sessions/${a.sessionId}/questions`).expect(404);
    await b.agent.post("/api/responses/save").send({ sessionId: a.sessionId, questionId: a.questions[0]!.questionId, responseText: "x", responseTimeSeconds: 1, revision: 1 }).expect(404);
    await b.agent.post(`/api/sessions/${a.sessionId}/submit`).expect(404);
    await request(app).get(`/api/sessions/${a.sessionId}`).expect(401);
    await a.agent.post("/api/responses/save").send({ sessionId: { $ne: "" }, questionId: "x", responseText: "x", responseTimeSeconds: 1, revision: 1 }).expect(400);
  });

  it("blocks changes sent from another website", async () => {
    const p = await newParticipant();
    await p.agent.post(`/api/sessions/${p.sessionId}/submit`).set("Origin", "https://evil.example").expect(403);
  });
});

describe("submitting", () => {
  it("refuses an incomplete session and names what is missing", async () => {
    const p = await newParticipant();
    await p.save(p.questions[0]!.questionId, "one answer").expect(200);
    await p.save(p.questions[1]!.questionId, " ... ").expect(200);
    const r = await p.agent.post(`/api/sessions/${p.sessionId}/submit`).expect(422);
    expect(r.body.error.details.missingQuestionIds).toHaveLength(19);
    expect((await p.agent.get(`/api/sessions/${p.sessionId}`)).body.session.status).toBe("in_progress");
  });

  it("submits once even when the button is pressed many times", async () => {
    const p = await newParticipant();
    await p.answerAll();
    const results = await Promise.all(Array.from({ length: 6 }, () => p.agent.post(`/api/sessions/${p.sessionId}/submit`)));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(new Set(results.map((r) => r.body.submissionReference)).size).toBe(1);
    expect(results.filter((r) => !r.body.alreadySubmitted)).toHaveLength(1);
    await p.save(p.questions[0]!.questionId, "too late", 9).expect(409);
    expect(await HumanResponse.countDocuments({ sessionId: p.sessionId, submittedAt: { $ne: null } })).toBe(20);
  });

  it("lets the same browser take part again as a new participant", async () => {
    const p = await newParticipant();
    await p.answerAll();
    await p.agent.post(`/api/sessions/${p.sessionId}/submit`).expect(200);
    const again = await p.agent.post("/api/participants/start").send({ consentGiven: true, preferredLanguage: "en" }).expect(201);
    expect(again.body.resumed).toBe(false);
    const session = await p.agent.post("/api/sessions/create").send({}).expect(201);
    expect(session.body.session.sessionId).not.toBe(p.sessionId);
  });

  it("marks quiet sessions as abandoned and lets people come back", async () => {
    const p = await newParticipant();
    await Session.updateOne({ sessionId: p.sessionId }, { lastActivityAt: new Date(Date.now() - 8 * 86_400_000) });
    expect(await markAbandonedSessions()).toBe(1);
    expect((await p.agent.get(`/api/sessions/${p.sessionId}`)).body.session.status).toBe("abandoned");
    await p.save(p.questions[0]!.questionId, "I am back").expect(200);
    expect((await p.agent.get(`/api/sessions/${p.sessionId}`)).body.session.status).toBe("in_progress");
  });
});
