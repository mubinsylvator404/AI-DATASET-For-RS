/**
 * Imports another question CSV.
 *   npm run db:import -- path/to/file.csv DATASET [--replace] [--dry-run]
 * --replace turns off every question from other datasets. Nothing is ever deleted.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { importRecords } from "../services/importer.js";

const args = process.argv.slice(2);
const [file, dataset] = args.filter((a) => !a.startsWith("--"));
if (!file || !dataset || !/^[\w-]{1,30}$/.test(dataset)) {
  console.error("Usage: npm run db:import -- path/to/file.csv DATASET [--replace] [--dry-run]");
  process.exit(1);
}
try {
  await connectDatabase();
  // npm runs this inside backend/, so read the path from where the person typed the command.
  const bytes = await fs.readFile(path.resolve(process.env.INIT_CWD ?? process.cwd(), file));
  const csv = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  console.log(await importRecords(csv, {
    dataset, source: path.basename(file),
    deactivateOthers: args.includes("--replace"), dryRun: args.includes("--dry-run"),
  }));
} catch (error) {
  console.error("Import failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
