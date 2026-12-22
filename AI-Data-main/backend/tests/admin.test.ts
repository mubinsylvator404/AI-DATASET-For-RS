import Papa from "papaparse";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ExistingAnswer, HumanResponse, Question, RateLimit } from "../src/models/index.js";
import { importRecords } from "../src/services/importer.js";
import { adminAgent, app, csv, csvRows, newParticipant, setup, teardown } from "./helpers.js";

beforeAll(setup);
afterAll(teardown);
const HV = { dataset: "HV", source: "labels_to_review.csv" };

describe("CSV import", () => {
  it("keeps all 100 questions and all 100 existing answers byte for byte", async () => {
    expect(csvRows).toHaveLength(100);
    expect(await Question.countDocuments()).toBe(100);
    expect(await ExistingAnswer.countDocuments()).toBe(100);
    for (const row of csvRows) {
      const q = (await Question.findOne({ dataset: "HV", originalId: row.id }).lean())!;
      const a = (await ExistingAnswer.findOne({ dataset: "HV", originalId: row.id }).lean())!;
      expect([q.questionText, q.language, a.answerText, a.originalHumanLabel]).toEqual([row.question, row.lang, row.answer, row.human_label]);
      expect(String(a.question)).toBe(String(q._id));
    }
  });
  it("adds nothing when repeated", async () => {
    expect(await importRecords(csv, HV)).toMatchObject({ added: 0, alreadyPresent: 100, conflicts: [], distinctTexts: 30 });
    expect(await Question.countDocuments()).toBe(100);
  });
  it("reports changed content as a conflict and leaves the stored text alone", async () => {
    const changed = csv.replace(csvRows[0]!.question!, "বদলানো প্রশ্ন?");
    const result = await importRecords(changed, HV);
    expect(result.conflicts).toEqual(["1"]);
    expect((await Question.findOne({ originalId: "1" }).lean())!.questionText).toBe(csvRows[0]!.question);
  });
  it("rejects a file with missing columns or a bad language", async () => {
    await expect(importRecords("id,question\n1,Hi?", HV)).rejects.toThrow(/missing these columns/);
    await expect(importRecords("id,lang,question,answer,human_label\n1,fr,Hi?,x,", HV)).rejects.toThrow(/bn or en/);
  });
});

describe("access", () => {
  it.each([
    ["get", "/me"], ["get", "/dashboard"], ["get", "/analytics"], ["get", "/questions"], ["post", "/questions"],
    ["put", "/questions/1"], ["delete", "/questions/1"], ["get", "/responses"], ["get", "/participants"],
    ["get", "/export/csv?type=responses"], ["get", "/export/json?type=responses"], ["post", "/import"], ["get", "/settings"], ["put", "/settings"],
  ] as const)("%s %s needs an administrator", async (method, path) => {
    await request(app)[method](`/api/admin${path}`).expect(401);
    await request(app)[method](`/api/admin${path}`).set("Cookie", "hv_admin=eyJhbGciOiJub25lIn0.e30.").expect(401);
  });
  it("rejects a wrong password and limits guessing", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await request(app).post("/api/admin/login").set("X-Test", "1").send({ email: "admin@example.org", password: `wrong${i}` })).status);
    expect(statuses[0]).toBe(401);
    expect(statuses[10]).toBe(429);
    const [stored] = await RateLimit.find({ hits: { $gt: 10 } }).lean();
    expect(stored!._id).toMatch(/^login:[0-9a-f]{64}$/);
  });
});

describe("dashboard work", () => {
  let admin: Awaited<ReturnType<typeof adminAgent>>;
  beforeAll(async () => {
    await RateLimit.deleteMany({});
    admin = await adminAgent();
  });

  it("shows numbers that match the database", async () => {
    const done = await newParticipant();
    await done.answerAll();
    await done.agent.post(`/api/sessions/${done.sessionId}/submit`).expect(200);
    const half = await newParticipant();
    await half.save(half.questions.find((q) => q.language === "bn")!.questionId, "একটি উত্তর").expect(200);
    const { body } = await admin.get("/api/admin/dashboard").expect(200);
    expect(body).toMatchObject({ totalParticipants: 2, sessionsStarted: 2, completedSessions: 1, incompleteSessions: 1, totalResponses: 21, banglaResponses: 11, englishResponses: 10, averageAnswered: 10.5, completionRate: 50, totalQuestions: 100, distinctActiveTexts: 30 });
    const charts = (await admin.get("/api/admin/analytics?days=7").expect(200)).body;
    expect(charts.daily.at(-1)).toMatchObject({ started: 2, completed: 1, bangla: 11, english: 10 });
    expect(charts.questions).toHaveLength(100);
    expect(charts.completion.at(-1).sessions).toBe(1);
  });

  it("filters responses", async () => {
    const get = async (query: string) => (await admin.get(`/api/admin/responses?${query}`).expect(200)).body;
    expect((await get("language=bn")).total).toBe(11);
    expect((await get("status=in_progress")).total).toBe(1);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
    expect((await get(`from=${today}&to=${today}`)).total).toBe(21);
    expect((await get("to=2020-01-01")).total).toBe(0);
    const one = (await get("status=in_progress")).items[0];
    expect((await get(`participant=${one.participantCode}`)).total).toBe(1);
    expect((await admin.get(`/api/admin/responses/${one._id}`).expect(200)).body.responseText).toBe("একটি উত্তর");
  });

  it("exports Bangla correctly and guards spreadsheet formulas unless asked not to", async () => {
    const p = await newParticipant();
    const id = p.questions[0]!.questionId;
    const text = '=1+1, "উক্তি"\nদ্বিতীয় লাইন';
    await p.save(id, text).expect(200);
    const read = async (query: string) => {
      const r = await admin.get(`/api/admin/export/csv?${query}`).buffer(true).parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c)).on("end", () => cb(null, Buffer.concat(chunks)));
      }).expect(200);
      expect([...(r.body as Buffer).subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
      return Papa.parse<Record<string, string>>((r.body as Buffer).toString("utf8").slice(1), { header: true });
    };
    const safe = await read("type=responses");
    expect(safe.meta.fields!.slice(0, 8)).toEqual(["participant_id", "session_id", "question_id", "language", "question", "human_response", "word_count", "submission_date"]);
    expect(safe.data.find((r) => r.session_id === p.sessionId)!.human_response).toBe(`'${text}`);
    const exact = await read("type=responses&exact=true");
    expect(exact.data.find((r) => r.session_id === p.sessionId)!.human_response).toBe(text);
    expect((await read("type=responses-bn")).data.every((r) => r.language === "bn")).toBe(true);
    expect((await read("type=responses&submittedOnly=true")).data).toHaveLength(20);
    expect((await read("type=participants")).data).toHaveLength(3);
    expect((await read("type=questions")).data).toHaveLength(100);
    const session = (await read("type=sessions")).data.find((r) => r.session_id === p.sessionId)!;
    expect(session.missing_question_ids!.split(" ")).toHaveLength(19);
    const json = (await admin.get("/api/admin/export/json?type=responses").expect(200)).body as { human_response: string }[];
    expect(json.some((r) => r.human_response === text)).toBe(true);
  });

  it("locks research wording but allows turning questions on and off", async () => {
    const q = (await Question.findOne({ questionId: "HV-001" }).lean())!;
    const url = `/api/admin/questions/${q._id}`;
    await admin.put(url).send({ questionText: "Something else entirely?" }).expect(409);
    await admin.delete(url).expect(409);
    await admin.put(url).send({ isActive: false, category: "wedding" }).expect(200);
    for (let i = 0; i < 5; i++) expect((await newParticipant()).questions.map((x) => x.questionId)).not.toContain("HV-001");
    await admin.put(url).send({ isActive: true }).expect(200);
    expect((await Question.findById(q._id).lean())!.questionText).toBe(q.questionText);
  });

  it("adds, edits and deletes its own questions", async () => {
    const made = (await admin.post("/api/admin/questions").send({ questionText: "A new one?", language: "en" }).expect(201)).body;
    expect(made.isActive).toBe(false);
    await admin.put(`/api/admin/questions/${made._id}`).send({ questionText: "A better one?" }).expect(200);
    expect((await admin.get("/api/admin/questions?search=better").expect(200)).body.total).toBe(1);
    await admin.delete(`/api/admin/questions/${made._id}`).expect(200);
    expect(await Question.countDocuments()).toBe(100);
  });

  it("refuses a session length the questions cannot fill, and applies a valid one", async () => {
    const settings = { questionsPerSession: 20, allocationRandomness: 0.6, abandonedAfterDays: 7, contactDetails: "", retentionPolicy: "" };
    await admin.put("/api/admin/settings").send({ ...settings, questionsPerSession: 32 }).expect(422);
    await admin.put("/api/admin/settings").send({ ...settings, questionsPerSession: 15 }).expect(200);
    const bn = (await newParticipant()).questions.filter((q) => q.language === "bn").length;
    expect([7, 8]).toContain(bn);
    await admin.put("/api/admin/settings").send(settings).expect(200);
  });

  it("takes a replacement CSV: preview first, then switch over without deleting anything", async () => {
    const lines = (["bn", "en"] as const).flatMap((l) => Array.from({ length: 50 }, (_, i) => `${l}${i},${l},Question ${l} ${i}?,,`));
    const file = Buffer.from(`id,lang,question,answer,human_label\n${lines.join("\n")}`);
    const body = { dataset: "V2", fileName: "v2.csv", contentBase64: file.toString("base64"), deactivateOthers: true };
    const send = (dryRun: boolean) => admin.post("/api/admin/import").send({ ...body, dryRun }).expect(200);
    const wrongEncoding = Buffer.from([0x69, 0x64, 0xff, 0xfe]).toString("base64");
    expect((await admin.post("/api/admin/import").send({ ...body, contentBase64: wrongEncoding }).expect(400)).body.error.code).toBe("CSV_ENCODING");
    // Larger than every other route allows, as a real question file can be.
    await admin.post("/api/admin/import").send({ ...body, contentBase64: Buffer.alloc(200_000, "x").toString("base64") }).expect(400);
    expect((await send(true)).body).toMatchObject({ dryRun: true, records: 100, distinctTexts: 100, added: 100 });
    expect(await Question.countDocuments()).toBe(100);
    expect((await send(false)).body).toMatchObject({ added: 100, deactivated: 100 });
    expect(await Question.countDocuments()).toBe(200);
    expect((await newParticipant()).questions.every((q) => q.questionId.startsWith("V2-"))).toBe(true);
    expect(await HumanResponse.countDocuments()).toBeGreaterThan(20);
  });

  it("signs out", async () => {
    await admin.post("/api/admin/logout").expect(200);
    await admin.get("/api/admin/me").expect(401);
  });
});
