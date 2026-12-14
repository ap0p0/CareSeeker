import type { AdminJob } from "../types";
import type { MockProviderSeed } from "./providers";
import type { MockSeekerSeed } from "./seekers";

/**
 * What admins changed in the sample data, kept in `localStorage`: created,
 * edited and deleted seekers (clients), providers and jobs. The sample data itself is rebuilt every day
 * (so its relative dates stay believable) and these changes are applied on
 * top, so they survive reloads, show in every tab and never expire.
 * `resetSampleChanges()` brings back the original sample data.
 *
 * Storage errors (private mode, quota) keep changes in memory only.
 */

/** Created, edited and deleted accounts of one kind. */
export type SampleRecordChanges<T> = {
  /** Accounts created by admins, oldest first. */
  created: T[];
  /** Edited sample accounts, by `users.id`. */
  updated: Record<string, T>;
  /** Deleted sample accounts (`users.id`). */
  deleted: string[];
};

export type SampleChanges = {
  seekers: SampleRecordChanges<MockSeekerSeed>;
  providers: SampleRecordChanges<MockProviderSeed>;
  /** By public `jobId`; deleting a job is a soft delete (`jobs.deletedAt`). */
  jobs: SampleRecordChanges<AdminJob>;
};

const STORAGE_KEY = "careseeker.admin.mock.changes.v1";

const emptyRecordChanges = <T>(): SampleRecordChanges<T> => ({
  created: [],
  updated: {},
  deleted: [],
});

const emptyChanges = (): SampleChanges => ({
  seekers: emptyRecordChanges(),
  providers: emptyRecordChanges(),
  jobs: emptyRecordChanges(),
});

let memory: SampleChanges | null = null;

export const loadSampleChanges = (): SampleChanges => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      // Older entries may not have every kind yet.
      return { ...emptyChanges(), ...(JSON.parse(raw) as SampleChanges) };
    }
  } catch {
    // Unreadable: fall back to what this tab has.
  }
  return memory ?? emptyChanges();
};

export const saveSampleChanges = (changes: SampleChanges): void => {
  memory = changes;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(changes));
  } catch {
    // Storage unavailable: the changes last until the page is reloaded.
  }
};

/** Forgets every change: the sample data is as generated again. */
export const resetSampleChanges = (): void => {
  memory = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing stored.
  }
};

const isChanged = (changes: SampleRecordChanges<unknown>): boolean =>
  changes.created.length > 0 ||
  changes.deleted.length > 0 ||
  Object.keys(changes.updated).length > 0;

/** Whether anything was changed (e.g. to offer a reset). */
export const hasSampleChanges = (): boolean => {
  const { seekers, providers, jobs } = loadSampleChanges();
  return isChanged(seekers) || isChanged(providers) || isChanged(jobs);
};
