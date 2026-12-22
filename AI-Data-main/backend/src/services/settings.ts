import type { ClientSession } from "mongoose";
import { Settings } from "../models/index.js";

export async function getSettings(session?: ClientSession) {
  const found = await Settings.findById("study").session(session ?? null).lean();
  if (found) return found;
  return new Settings().toObject();
}
