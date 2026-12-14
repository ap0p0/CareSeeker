/**
 * Helpers shared by the admin sample data (`mock/`).
 *
 * Dates are relative to now (like the client's sample jobs), so the data
 * never ages: "posted 2 days ago" stays true. Ids are deterministic, so the
 * same sample object keeps the same id across reloads and tabs (links to
 * future detail pages keep working).
 */

export const delay = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * ISO date-time `days` from now (negative = past) at `hour`:00 local time.
 * Past and today's times never lie in the future: "today at 10:00" is now
 * when it is only 9:47.
 */
export const fromNow = (days: number, hour = 9): string => {
  const now = Date.now();
  const date = new Date(now + days * DAY_MS);
  date.setHours(hour, 0, 0, 0);
  if (days <= 0 && date.getTime() > now) return new Date(now).toISOString();
  return date.toISOString();
};

/** `YYYY-MM-DD` `days` from today (local calendar). */
export const dayFromNow = (days: number): string => {
  const date = new Date(Date.now() + days * DAY_MS);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** 32-bit FNV-1a, as 8 hex characters. */
const fnv1aHex = (text: string): string => {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return (value >>> 0).toString(16).padStart(8, "0");
};

/** A stable UUID-shaped id (v4 layout) for a sample key, like `users.id`. */
export const mockUuid = (key: string): string => {
  const hex = [1, 2, 3, 4].map((round) => fnv1aHex(`${round}:${key}`)).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `${((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16)}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
};

/** A stable public job id in the API's `jobs.jobId` format (16 hex). */
export const mockJobId = (key: string): string =>
  `${fnv1aHex(`job:${key}`)}${fnv1aHex(`${key}:job`)}`;
