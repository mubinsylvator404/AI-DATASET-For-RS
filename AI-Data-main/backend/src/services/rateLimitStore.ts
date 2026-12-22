import type { ClientRateLimitInfo, Options, Store } from "express-rate-limit";
import { RateLimit } from "../models/index.js";
import { hashToken } from "../utils/crypto.js";

/** Counts requests in MongoDB. Each counter disappears by itself soon after its time window ends. */
export class MongoRateLimitStore implements Store {
  localKeys = false;
  private windowMs = 60_000;
  constructor(public prefix: string) {}

  init(options: Options) {
    this.windowMs = options.windowMs;
  }
  private id(key: string) {
    return `${this.prefix}:${hashToken(key)}`;
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const now = new Date();
    const fresh = { $lte: [{ $ifNull: ["$resetAt", now] }, now] };
    const update = [
      {
        $set: {
          hits: { $cond: [fresh, 1, { $add: ["$hits", 1] }] },
          resetAt: { $cond: [fresh, new Date(now.getTime() + this.windowMs), "$resetAt"] },
        },
      },
    ];
    const run = () =>
      RateLimit.findOneAndUpdate({ _id: this.id(key) }, update, { upsert: true, returnDocument: "after", updatePipeline: true }).lean();
    // Two first requests at the same moment can both try to insert. The second try then finds the counter.
    const counter = await run().catch((error: { code?: number }) => (error.code === 11000 ? run() : Promise.reject(error)));
    return { totalHits: counter!.hits, resetTime: counter!.resetAt };
  }
  async decrement(key: string) {
    await RateLimit.updateOne({ _id: this.id(key), hits: { $gt: 0 } }, { $inc: { hits: -1 } });
  }
  async resetKey(key: string) {
    await RateLimit.deleteOne({ _id: this.id(key) });
  }
}
