import mongoose from "mongoose";
import { env } from "./env.js";

mongoose.set("strictQuery", "throw");

export async function connectDatabase(options: mongoose.ConnectOptions = {}) {
  try {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000, autoIndex: false, ...options });
  } catch (error) {
    if (error instanceof mongoose.Error.MongooseServerSelectionError) {
      error.message += "\nWith MongoDB Atlas, the usual cause is Network Access: it must allow this server's address. Vercel has no fixed address, so there it must allow 0.0.0.0/0.";
    }
    throw error;
  }
  // Transactions keep answers and counters consistent, and MongoDB only offers them on a replica set.
  const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid") {
    await mongoose.disconnect();
    throw new Error(
      "MongoDB must run as a replica set because HumanVoice uses transactions. MongoDB Atlas already does. For a local server see 'Local MongoDB' in README.md.",
    );
  }
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}

/** Runs work in a transaction and retries on write conflicts. */
export async function inTransaction<T>(work: (session: mongoose.ClientSession) => Promise<T>): Promise<T> {
  return mongoose.connection.transaction(work, {
    readConcern: { level: "snapshot" },
    writeConcern: { w: "majority" },
  }) as Promise<T>;
}
