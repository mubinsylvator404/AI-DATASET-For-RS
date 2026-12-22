import { sha256 } from "./crypto.js";

/** Counts whitespace-separated chunks holding a letter or digit in any script. */
export function countWords(text: string) {
  return text.split(/\s+/u).filter((chunk) => /[\p{L}\p{N}]/u.test(chunk)).length;
}

/** Same key for texts that read the same. Used only for comparison; the stored text is untouched. */
export function textKey(language: string, text: string) {
  return sha256(`${language}:${text.normalize("NFC").replace(/\s+/gu, " ").trim().toLowerCase()}`);
}

export const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
