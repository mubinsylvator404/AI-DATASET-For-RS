/**
 * Prepares a database: indexes, administrator and the 100 research questions.
 * Safe to run again. Add --reset-admin to change the administrator's password to ADMIN_PASSWORD.
 */
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { backendRoot, env } from "../config/env.js";
import { Settings, ensureIndexes } from "../models/index.js";
import { upsertAdmin } from "../services/admins.js";
import { importRecords } from "../services/importer.js";

try {
  await connectDatabase();
  await ensureIndexes();
  await Settings.updateOne({ _id: "study" }, { $setOnInsert: { questionsPerSession: 20 } }, { upsert: true });

  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    const outcome = await upsertAdmin(env.ADMIN_EMAIL, env.ADMIN_PASSWORD, process.argv.includes("--reset-admin"));
    console.log(`Administrator ${env.ADMIN_EMAIL}: ${outcome}`);
  } else {
    console.warn("No administrator was created. Set ADMIN_EMAIL and ADMIN_PASSWORD in .env and run this again.");
  }

  const file = path.join(backendRoot, "data", "labels_to_review.csv");
  if (!existsSync(file)) throw new Error(`The question file is missing. Put labels_to_review.csv in ${path.dirname(file)} and run this again.`);
  console.log("Questions:", await importRecords(await fs.readFile(file, "utf8"), { dataset: "HV", source: "labels_to_review.csv" }));
} catch (error) {
  console.error("Setup failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
