import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import Papa from "papaparse";
import request from "supertest";
import { createApp } from "../src/createApp.js";
import { connectDatabase, disconnectDatabase } from "../src/config/database.js";
import { backendRoot } from "../src/config/env.js";
import { ensureIndexes } from "../src/models/index.js";
import { upsertAdmin } from "../src/services/admins.js";
import { importRecords } from "../src/services/importer.js";

export const csv = fs.readFileSync(path.join(backendRoot, "data/labels_to_review.csv"), "utf8");
export const csvRows = Papa.parse<Record<string, string>>(csv, { header: true, skipEmptyLines: true }).data;
export const app = createApp();

export async function setup() {
  await connectDatabase();
  await mongoose.connection.db!.dropDatabase();
  await ensureIndexes();
  await upsertAdmin(process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!);
  await importRecords(csv, { dataset: "HV", source: "labels_to_review.csv" });
}
export const teardown = disconnectDatabase;

export async function newParticipant() {
  const agent = request.agent(app);
  await agent.post("/api/participants/start").send({ consentGiven: true, preferredLanguage: "bn" }).expect(201);
  const { body } = await agent.post("/api/sessions/create").send({}).expect(201);
  const sessionId = body.session.sessionId as string;
  const list = await agent.get(`/api/sessions/${sessionId}/questions`).expect(200);
  const questions = list.body.questions as {
    questionId: string; questionText: string; language: "bn" | "en"; responseText: string; revision: number;
  }[];
  const save = (questionId: string, responseText: string, revision = 1) =>
    agent.post("/api/responses/save").send({ sessionId, questionId, responseText, responseTimeSeconds: 5, revision });
  const answerAll = async () => {
    for (const q of questions) await save(q.questionId, q.language === "bn" ? "আমার নিজের উত্তর।" : "My own answer.").expect(200);
  };
  return { agent, sessionId, questions, save, answerAll, raw: list.body };
}

export async function adminAgent() {
  const agent = request.agent(app);
  await agent.post("/api/admin/login").send({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }).expect(200);
  return agent;
}
