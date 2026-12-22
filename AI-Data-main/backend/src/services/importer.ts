import Papa from "papaparse";
import { inTransaction } from "../config/database.js";
import { ExistingAnswer, Question, type Language } from "../models/index.js";
import { HttpError } from "../utils/errors.js";
import { textKey } from "../utils/text.js";

const COLUMNS = ["id", "lang", "question", "answer", "human_label"] as const;
type Row = Record<(typeof COLUMNS)[number], string>;

export interface ImportResult {
  dataset: string;
  dryRun: boolean;
  records: number;
  bangla: number;
  english: number;
  distinctTexts: number;
  added: number;
  alreadyPresent: number;
  conflicts: string[];
  deactivated: number;
}

/** Reads the CSV and stops with a clear message at the first structural problem. */
export function parseCsv(csv: string): Row[] {
  const { data, errors, meta } = Papa.parse<Row>(csv.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: "greedy",
  });
  const missing = COLUMNS.filter((c) => !meta.fields?.includes(c));
  if (missing.length) throw new HttpError(400, "CSV_COLUMNS", `The CSV is missing these columns: ${missing.join(", ")}.`);
  const problem = errors.find((e) => e.type !== "Delimiter");
  if (problem) throw new HttpError(400, "CSV_FORMAT", `The CSV has a problem at row ${(problem.row ?? 0) + 2}: ${problem.message}`);
  if (!data.length) throw new HttpError(400, "CSV_EMPTY", "The CSV has no records.");

  const seen = new Set<string>();
  data.forEach((row, i) => {
    const line = `record ${i + 1}`;
    if (!row.id?.trim()) throw new HttpError(400, "CSV_ID", `The id is empty in ${line}.`);
    if (seen.has(row.id)) throw new HttpError(400, "CSV_ID", `The id "${row.id}" appears more than once.`);
    seen.add(row.id);
    if (row.lang !== "bn" && row.lang !== "en") throw new HttpError(400, "CSV_LANG", `lang must be bn or en in ${line}.`);
    if (!row.question?.trim()) throw new HttpError(400, "CSV_QUESTION", `The question is empty in ${line}.`);
  });
  return data;
}

/**
 * Adds every CSV record as its own question, text untouched, plus its existing answer.
 * Safe to repeat: known records are skipped and never overwritten. A record whose id is
 * known but whose content differs is reported as a conflict and left alone.
 */
export async function importRecords(
  csv: string,
  options: { dataset: string; source: string; dryRun?: boolean; deactivateOthers?: boolean },
): Promise<ImportResult> {
  const rows = parseCsv(csv);
  const { dataset, source, dryRun = false } = options;

  return inTransaction(async (session) => {
    const known = await Question.find({ dataset }).session(session).lean();
    const knownAnswers = await ExistingAnswer.find({ dataset }).session(session).lean();
    const byId = new Map(known.map((q) => [q.originalId, q]));
    const answerById = new Map(knownAnswers.map((a) => [a.originalId, a]));
    const conflicts: string[] = [];
    const fresh: Row[] = [];
    for (const row of rows) {
      const old = byId.get(row.id);
      if (!old) {
        fresh.push(row);
        continue;
      }
      const answer = answerById.get(row.id);
      if (
        old.questionText !== row.question ||
        old.language !== row.lang ||
        answer?.answerText !== (row.answer ?? "") ||
        answer?.originalHumanLabel !== (row.human_label ?? "")
      ) {
        conflicts.push(row.id);
      }
    }

    let deactivated = 0;
    if (!dryRun) {
      if (fresh.length) {
        const created = await Question.insertMany(
          fresh.map((row) => ({
            questionId: `${dataset}-${row.id.padStart(3, "0")}`,
            questionText: row.question,
            language: row.lang as Language,
            origin: "import" as const,
            dataset,
            originalId: row.id,
            textKey: textKey(row.lang, row.question),
          })),
          { session },
        );
        await ExistingAnswer.insertMany(
          fresh.map((row, i) => ({
            dataset,
            originalId: row.id,
            question: created[i]!._id,
            questionId: created[i]!.questionId,
            answerText: row.answer ?? "",
            originalHumanLabel: row.human_label ?? "",
            source,
          })),
          { session },
        );
      }
      if (options.deactivateOthers) {
        const result = await Question.updateMany(
          { dataset: { $ne: dataset }, isActive: true },
          { $set: { isActive: false } },
          { session },
        );
        deactivated = result.modifiedCount;
      }
    }

    return {
      dataset,
      dryRun,
      records: rows.length,
      bangla: rows.filter((r) => r.lang === "bn").length,
      english: rows.filter((r) => r.lang === "en").length,
      distinctTexts: new Set(rows.map((r) => textKey(r.lang, r.question))).size,
      added: fresh.length,
      alreadyPresent: rows.length - fresh.length - conflicts.length,
      conflicts,
      deactivated,
    };
  });
}
