import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { env } from "../config/env.js";

// No 0/O or 1/I/L, so codes are easy to read aloud and copy by hand.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function readableCode(length: number) {
  return Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

export const newToken = () => randomBytes(32).toString("base64url");
export const newSeed = () => randomBytes(16).toString("hex");
export const hashToken = (token: string) => createHmac("sha256", env.SESSION_SECRET).update(token).digest("hex");
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
