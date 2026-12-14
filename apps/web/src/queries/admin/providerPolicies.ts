import type { JobPostStatus } from "../client";
import type { AdminJob, AdminProvider } from "./types";

/**
 * What a provider account is and what an admin may do with it. Used by the
 * admin screens (what to show and offer) and by the sample data service
 * (which refuses the rest), so the backend can adopt the same rules — like
 * `seekerPolicies.ts` for clients.
 */

// ─── Status ──────────────────────────────────────────────────────────────────

/**
 * Where a provider stands, from the admin's point of view:
 * - `onboarding`: they have not finished the onboarding (services,
 *   availability), so there is nothing to verify yet;
 * - `awaiting_review`: onboarding finished, verification still pending;
 * - `approved`: verified — they can be hired;
 * - `rejected`: verification refused.
 */
export type ProviderAccountStatus =
  | "onboarding"
  | "awaiting_review"
  | "approved"
  | "rejected";

export const providerAccountStatus = (
  provider: Pick<AdminProvider, "verificationStatus" | "onboarding">,
): ProviderAccountStatus => {
  if (provider.verificationStatus === "approved") return "approved";
  if (provider.verificationStatus === "rejected") return "rejected";
  return provider.onboarding.completedAt ? "awaiting_review" : "onboarding";
};

/** Onboarding steps that are still missing (for the admin to chase). */
export const providerMissingSteps = (
  provider: Pick<AdminProvider, "onboarding">,
): string[] =>
  [
    provider.onboarding.serviceProfile ? null : "Services & job interests",
    provider.onboarding.documentsCount > 0 ? null : "Documents",
    provider.onboarding.workPreferences
      ? null
      : "Availability & work preferences",
  ].filter((step): step is string => step !== null);

// ─── Deletion ────────────────────────────────────────────────────────────────

/**
 * Jobs that tie a provider to a family right now: they hold an offer or are
 * hired. Deleting the account would leave that job without a caregiver, so
 * those jobs have to be resolved first.
 */
export const PROVIDER_DELETE_BLOCKING_JOB_STATUSES: readonly JobPostStatus[] = [
  "offer_sent",
  "hired",
];

export type ProviderDeletionPolicy = {
  allowed: boolean;
  /** Jobs that prevent the deletion. */
  blockingJobs: AdminJob[];
  /**
   * Finished jobs they worked on. These stay with the family (jobs belong
   * to the client) and only lose the link to the caregiver.
   */
  keptJobs: AdminJob[];
};

/** `jobs`: the jobs this provider is hired on, offered or finished. */
export const providerDeletionPolicy = (
  jobs: AdminJob[],
): ProviderDeletionPolicy => {
  const blockingJobs = jobs.filter((job) =>
    PROVIDER_DELETE_BLOCKING_JOB_STATUSES.includes(job.status),
  );
  return {
    allowed: blockingJobs.length === 0,
    blockingJobs,
    keptJobs: jobs.filter((job) => !blockingJobs.includes(job)),
  };
};
