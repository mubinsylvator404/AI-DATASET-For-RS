import { describe, expect, it } from "vitest";
import { allocateQuestions, type PoolQuestion } from "../src/services/allocation.js";

const pool = (n: number, load = (_i: number) => 0): PoolQuestion[] =>
  (["bn", "en"] as const).flatMap((language) =>
    Array.from({ length: n }, (_, i) => ({ questionId: `${language}-${i}`, language, textKey: `${language}-t${i}`, load: load(i) })));

describe("allocateQuestions", () => {
  it("gives 10 Bangla and 10 English questions without repeats", () => {
    for (let s = 0; s < 200; s++) {
      const ids = allocateQuestions(pool(50), { total: 20, seed: `s${s}`, randomness: 0.6 });
      expect(new Set(ids).size).toBe(20);
      expect(ids.filter((id) => id.startsWith("bn"))).toHaveLength(10);
    }
  });
  it("splits an odd total 7/8, with the extra on either side", () => {
    const counts = new Set<number>();
    for (let s = 0; s < 50; s++) {
      counts.add(allocateQuestions(pool(50), { total: 15, seed: `s${s}`, randomness: 1 }).filter((id) => id.startsWith("bn")).length);
    }
    expect([...counts].sort()).toEqual([7, 8]);
  });
  it("is reproducible from its seed, whatever order the pool arrives in", () => {
    const options = { total: 20, seed: "abc", randomness: 0.6 };
    expect(allocateQuestions(pool(50).reverse(), options)).toEqual(allocateQuestions(pool(50), options));
    expect(allocateQuestions(pool(50), { ...options, seed: "abd" })).not.toEqual(allocateQuestions(pool(50), options));
  });
  it("never gives two records with the same wording", () => {
    const same = pool(50).map((q, i) => ({ ...q, textKey: `${q.language}-${i % 12}` }));
    for (let s = 0; s < 100; s++) {
      const ids = allocateQuestions(same, { total: 20, seed: `s${s}`, randomness: 0.6 });
      const keys = ids.map((id) => same.find((q) => q.questionId === id)!.textKey);
      expect(new Set(keys).size).toBe(20);
    }
  });
  it("favours questions with fewer responses but still leaves room for chance", () => {
    const uneven = pool(20, (i) => (i < 10 ? 0 : 10));
    let rare = 0;
    for (let s = 0; s < 200; s++) {
      rare += allocateQuestions(uneven, { total: 20, seed: `s${s}`, randomness: 0.6 }).filter((id) => Number(id.split("-")[1]) < 10).length;
    }
    expect(rare / 4000).toBeGreaterThan(0.7);
    expect(rare / 4000).toBeLessThan(1);
  });
  it("refuses when a language has too few questions", () => {
    expect(() => allocateQuestions(pool(9), { total: 20, seed: "x", randomness: 1 })).toThrow(/enough active questions/);
  });
});
