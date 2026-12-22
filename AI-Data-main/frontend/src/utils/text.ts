/** The same rule the server uses, so the counter on screen matches the stored count. */
export const countWords = (text: string) => text.split(/\s+/u).filter((c) => /[\p{L}\p{N}]/u.test(c)).length;
export const isAnswered = (text: string) => countWords(text) > 0;
