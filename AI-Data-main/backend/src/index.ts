/**
 * Entry point for Vercel (the "backend" service in vercel.json). Vercel looks for the name index.ts.
 * src/server.ts is the entry point for a normal, always-running server.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { attachDatabasePool } from "@vercel/functions";
import mongoose from "mongoose";
import { createApp } from "./createApp.js";
import { connectDatabase } from "./config/database.js";

const app = createApp();
let connecting: Promise<void> | null = null;

/** One connection pool per running instance, shared by all its requests. */
function ensureDatabase() {
  if (mongoose.connection.readyState === mongoose.ConnectionStates.connected) return Promise.resolve();
  // Idle connections close quickly, so paused instances do not use up the database limit.
  connecting ??= connectDatabase({ maxPoolSize: 10, maxIdleTimeMS: 5000 })
    .then(() => attachDatabasePool(mongoose.connection.getClient()))
    .finally(() => { connecting = null; });
  return connecting;
}

/**
 * Vercel adds shortcuts such as res.json and req.query to every request. They would hide the
 * Express versions, so they are removed first. req.body stays only if the body was already read.
 */
function removeHostShortcuts(req: IncomingMessage, res: ServerResponse) {
  const request = req as unknown as Record<string, unknown>;
  const response = res as unknown as Record<string, unknown>;
  for (const name of ["status", "send", "json", "redirect"]) if (Object.hasOwn(res, name)) delete response[name];
  for (const name of ["query", "cookies"]) if (Object.hasOwn(req, name)) delete request[name];
  if (!Object.hasOwn(req, "body")) return;
  if (!req.readableEnded) delete request.body;
  else {
    try {
      void request.body;
    } catch {
      request.body = undefined; // Not valid JSON. The input checks answer with a clear 400.
    }
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  removeHostShortcuts(req, res);
  try {
    await ensureDatabase();
  } catch (error) {
    console.error("Database connection failed:", error instanceof Error ? error.message : error);
    res.writeHead(503, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify({ error: { code: "DATABASE_UNAVAILABLE", message: "The database cannot be reached right now. Please try again." } }));
    return;
  }
  app(req, res);
}
