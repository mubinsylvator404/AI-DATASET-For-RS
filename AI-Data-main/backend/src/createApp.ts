import fs from "node:fs";
import path from "node:path";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import { env, projectRoot } from "./config/env.js";
import { checkOrigin, errorHandler, notFound } from "./middleware/index.js";
import { adminRoutes, importRoute } from "./routes/adminRoutes.js";
import { participantRoutes } from "./routes/participantRoutes.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", env.TRUST_PROXY);
  app.disable("x-powered-by");
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:"],
          upgradeInsecureRequests: env.isProduction ? [] : null,
        },
      },
    }),
  );

  const api = express.Router();
  api.use(cors({ origin: env.clientOrigins, credentials: true }));
  api.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  api.use(checkOrigin, cookieParser());
  api.use(importRoute);
  api.use(express.json({ limit: "64kb" }));
  api.get("/health", (_req, res) => {
    const ok = mongoose.connection.readyState === 1;
    res.status(ok ? 200 : 503).json({ ok });
  });
  api.use("/admin", adminRoutes);
  api.use(participantRoutes);
  api.use(notFound);
  app.use("/api", api);

  // In production this server also delivers the built website, so one address serves everything.
  const site = path.join(projectRoot, "frontend", "dist");
  if (fs.existsSync(path.join(site, "index.html"))) {
    app.use("/assets", express.static(path.join(site, "assets"), { immutable: true, maxAge: "1y", fallthrough: false }));
    app.use(express.static(site));
    app.get("/{*page}", (_req, res) => res.sendFile(path.join(site, "index.html")));
  }

  app.use(errorHandler);
  return app;
}
