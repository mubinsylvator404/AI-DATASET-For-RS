import bcrypt from "bcryptjs";
import { Admin } from "../models/index.js";

const ROUNDS = 12;

/** Creates the administrator, or changes the password when `reset` is set. */
export async function upsertAdmin(email: string, password: string, reset = false) {
  const existing = await Admin.findOne({ email: email.toLowerCase() });
  if (existing && !reset) return "unchanged" as const;
  const passwordHash = await bcrypt.hash(password, ROUNDS);
  if (existing) {
    existing.passwordHash = passwordHash;
    existing.tokenVersion += 1;
    await existing.save();
    return "reset" as const;
  }
  await Admin.create({ email, passwordHash });
  return "created" as const;
}

// Compared against when the email is unknown, so both cases take equally long.
const decoy = bcrypt.hashSync("no such administrator", ROUNDS);

export async function verifyAdmin(email: string, password: string) {
  const admin = await Admin.findOne({ email }).lean();
  const ok = await bcrypt.compare(password, admin?.passwordHash ?? decoy);
  return admin && ok ? admin : null;
}
