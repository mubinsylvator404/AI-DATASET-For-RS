import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const here = path.dirname(fileURLToPath(import.meta.url));
export const backendRoot = path.resolve(here, "../..");
export const projectRoot = path.resolve(backendRoot, "..");

// The project keeps one .env at its root. backend/.env also works and wins when both exist.
dotenv.config({ path: path.join(backendRoot, ".env"), quiet: true });
dotenv.config({ path: path.join(projectRoot, ".env"), quiet: true });

const secret = z
  .string()
  .min(32, "must be at least 32 characters (generate one with: npm run secret)");

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, "must start with mongodb:// or mongodb+srv://"),
  JWT_SECRET: secret,
  SESSION_SECRET: secret,
  ADMIN_EMAIL: z.union([z.literal(""), z.email()]).optional(),
  ADMIN_PASSWORD: z
    .union([z.literal(""), z.string().min(10, "must be at least 10 characters").max(72)])
    .optional(),
  CLIENT_URL: z.string().default(process.env.NODE_ENV === "production" ? "" : "http://localhost:5173"),
  PORT: z.coerce.number().int().positive().default(5000),
  // "lax" when the site and API share a domain (recommended); "none" only if they do not.
  COOKIE_SAMESITE: z.enum(["lax", "none"]).default("lax"),
  // Number of reverse proxies in front of the app (1 on Render, Railway, Fly and similar; set by itself on Vercel).
  TRUST_PROXY: z.coerce.number().int().min(0).default(process.env.VERCEL ? 1 : 0),
  // Time zone used to group the daily charts.
  ANALYTICS_TIMEZONE: z
    .string()
    .default("Asia/Dhaka")
    .refine((tz) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, "is not a known time zone"),
  // Session starts allowed per IP address every 15 minutes. Generous, since a class may share one address.
  START_LIMIT: z.coerce.number().int().positive().default(300),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
  console.error(`Configuration problem. Check your .env file, or the environment variables on your host:\n${lines.join("\n")}`);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === "production",
  clientOrigins: parsed.data.CLIENT_URL.split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean),
};
