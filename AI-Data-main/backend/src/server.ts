import { createApp } from "./createApp.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import { Admin, Question, ensureIndexes } from "./models/index.js";
import { markAbandonedSessions } from "./services/participation.js";

async function main() {
  await connectDatabase();
  await ensureIndexes();
  if (!(await Question.exists({})) || !(await Admin.exists({}))) {
    console.warn("The database has no questions or no administrator yet. Run: npm run db:init");
  }

  const server = createApp().listen(env.PORT, () => console.log(`HumanVoice is running on http://localhost:${env.PORT}`));
  server.on("error", (error) => {
    console.error(`Could not start on port ${env.PORT}:`, error.message);
    process.exit(1);
  });

  const sweep = () => markAbandonedSessions().catch((error) => console.error("Abandoned-session check failed:", error));
  void sweep();
  const timer = setInterval(sweep, 60 * 60_000);

  const stop = () => {
    clearInterval(timer);
    // Let requests in progress finish so no answer is cut off.
    server.close(() => void disconnectDatabase().then(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}

main().catch((error) => {
  console.error("HumanVoice could not start:", error instanceof Error ? error.message : error);
  process.exit(1);
});
