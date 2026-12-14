import type { JobPostStatus } from "../client";
import type { AdminJob, AdminSeeker } from "./types";

/**
 * What a seeker (client) account is and what an admin may do with it. Used
 * by the admin screens (what to show and offer) and by the sample data
 * service (which refuses the rest), so the backend can adopt the same rules
 * — like the client app's `jobPolicies.ts`.
 */

// ─── Status ──────────────────────────────────────────────────────────────────

export type SeekerAccountStatus = "active" | "inactive" | "pending";

/**
 * Why an account is pending:
 * - `registration_unfinished`: an on-behalf registration without the person
 *   who needs care or their care needs yet;
 * - `awaiting_confirmation`: everything is filled in, but the client has
 *   not reviewed and confirmed it (the client app lets them post jobs only
 *   afterwards).
 */
export type SeekerPendingReason =
  | "registration_unfinished"
  | "awaiting_confirmation";

export const seekerPendingReason = (
  seeker: Pick<AdminSeeker, "onboarding">,
): SeekerPendingReason | null => {
  const { onboarding } = seeker;
  if (onboarding.careFor !== "other" || onboarding.profileConfirmedAt) {
    return null;
  }
  return onboarding.careRecipient && onboarding.carePreferences
    ? "awaiting_confirmation"
    : "registration_unfinished";
};

/**
 * The account status on the clients pages (the API has no such field; it is
 * read from the registration and the jobs):
 * - `pending`: see `seekerPendingReason`;
 * - `active`: has at least one job that is not finished;
 * - `inactive`: everything else (no jobs, or only finished ones).
 */
export const seekerAccountStatus = (
  seeker: Pick<AdminSeeker, "onboarding" | "jobs">,
): SeekerAccountStatus => {
  if (seekerPendingReason(seeker)) return "pending";
  return seeker.jobs.active > 0 ? "active" : "inactive";
};

// ─── Registration steps (on-behalf accounts) ─────────────────────────────────

/** Care needs can only be added once the person who needs care is known. */
export const canEditCareNeeds = (
  seeker: Pick<AdminSeeker, "onboarding">,
): boolean =>
  seeker.onboarding.careFor === "other" &&
  seeker.onboarding.careRecipient !== null;

// ─── Deletion ────────────────────────────────────────────────────────────────

/**
 * Jobs that are in motion — candidates are being interviewed, an offer is
 * out or a caregiver is hired. Like closing such a job, deleting the account
 * behind it would leave caregivers stranded, so these jobs have to be
 * resolved (closed, completed or cancelled) first.
 */
export const DELETE_BLOCKING_JOB_STATUSES: readonly JobPostStatus[] = [
  "interviewing",
  "offer_sent",
  "hired",
];

export type SeekerDeletionPolicy = {
  allowed: boolean;
  /** Jobs that prevent the deletion. */
  blockingJobs: AdminJob[];
  /** Jobs deleted together with the account (open, paused, finished). */
  deletedJobs: AdminJob[];
};

/** `jobs`: the seeker's jobs (any order). */
export const seekerDeletionPolicy = (
  jobs: AdminJob[],
): SeekerDeletionPolicy => {
  const blockingJobs = jobs.filter((job) =>
    DELETE_BLOCKING_JOB_STATUSES.includes(job.status),
  );
  return {
    allowed: blockingJobs.length === 0,
    blockingJobs,
    deletedJobs: jobs.filter((job) => !blockingJobs.includes(job)),
  };
};
