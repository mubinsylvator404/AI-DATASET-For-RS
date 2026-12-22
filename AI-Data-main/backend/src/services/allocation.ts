import { createHash } from "node:crypto";
import type { Language } from "../models/index.js";
import { HttpError } from "../utils/errors.js";

export const ALGORITHM = "balanced-seeded-v1";

export interface PoolQuestion {
  questionId: string;
  language: Language;
  textKey: string;
  /** How much attention this question has had so far. Lower is picked sooner. */
  load: number;
}

/** Repeatable random numbers in [0, 1): SHA-256 of the seed and a counter. */
export function seededRandom(seed: string) {
  let counter = 0;
  return () => createHash("sha256").update(`${seed}:${counter++}`).digest().readUIntBE(0, 6) / 2 ** 48;
}

function shuffle<T>(items: T[], random: () => number) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Mixes "least used first" with chance, then takes the best `count`. */
function pick<T>(items: T[], loadOf: (item: T) => number, count: number, randomness: number, random: () => number) {
  const loads = items.map(loadOf);
  const min = Math.min(...loads);
  const span = Math.max(...loads) - min;
  return shuffle(items, random)
    .map((item) => ({
      item,
      score: randomness * random() + (1 - randomness) * (span === 0 ? 0 : (loadOf(item) - min) / span),
    }))
    .sort((a, b) => a.score - b.score)
    .slice(0, count)
    .map((entry) => entry.item);
}

/**
 * Draws one participant's questions. A pure function: the same pool, seed and settings
 * always give the same result, so any stored session can be checked later.
 *
 * 1. Split the total evenly between Bangla and English (an odd one goes to a random side).
 * 2. In each language choose distinct question *texts*, favouring the less used ones.
 * 3. For each text choose one record, again favouring the less used ones. This only matters
 *    when several records share the same wording; a participant sees that wording once.
 * 4. Shuffle everything into a single order.
 */
export function allocateQuestions(
  input: PoolQuestion[],
  options: { total: number; seed: string; randomness: number },
): string[] {
  const random = seededRandom(options.seed);
  const pool = [...input].sort((a, b) => (a.questionId < b.questionId ? -1 : 1));
  const half = Math.floor(options.total / 2);
  const extraIsBangla = random() < 0.5;
  const odd = options.total % 2;
  const wanted: Record<Language, number> = {
    bn: half + (extraIsBangla ? odd : 0),
    en: half + (extraIsBangla ? 0 : odd),
  };

  const chosen: string[] = [];
  for (const language of ["bn", "en"] as const) {
    const texts = new Map<string, PoolQuestion[]>();
    for (const q of pool) {
      if (q.language !== language) continue;
      texts.set(q.textKey, [...(texts.get(q.textKey) ?? []), q]);
    }
    if (texts.size < wanted[language]) {
      throw new HttpError(503, "NOT_ENOUGH_QUESTIONS", "The study does not have enough active questions right now.", {
        language,
        needed: wanted[language],
        available: texts.size,
      });
    }
    const groups = pick(
      [...texts.values()],
      (group) => group.reduce((sum, q) => sum + q.load, 0),
      wanted[language],
      options.randomness,
      random,
    );
    for (const group of groups) {
      chosen.push(pick(group, (q) => q.load, 1, options.randomness, random)[0]!.questionId);
    }
  }
  return shuffle(chosen, random);
}
