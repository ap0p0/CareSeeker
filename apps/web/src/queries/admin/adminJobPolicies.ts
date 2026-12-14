import {
  canPauseJob,
  canResumeJob,
  closureCompensationRisk,
  isFinishedJob,
  type CompensationRisk,
} from "../client";
import { DELETE_BLOCKING_JOB_STATUSES } from "./seekerPolicies";
import type { AdminJob, AdminJobClosureReason } from "./types";

/**
 * What an admin may do with a job, by status. Used by the admin screens
 * (which actions to offer) and by the sample data service (which refuses
 * the rest), so the backend can adopt the same rules. Where the seeker's
 * rules fit an admin too they are reused (`jobPolicies.ts` of the client
 * app); admins can do more in two places: fixing a post's text and closing
 * a running job.
 */

type JobLike = Pick<AdminJob, "status" | "closureRequest" | "pipeline">;

// ─── Editing ─────────────────────────────────────────────────────────────────

/**
 * The post's text (title, description) can be fixed on any job that is not
 * finished — moderation: removing contact details, correcting mistakes.
 */
export const canEditJobText = (job: Pick<AdminJob, "status">): boolean =>
  !isFinishedJob(job);

/**
 * The requirements (care details, place, budget) only while nobody is in
 * the hiring process yet: candidates, an offer or a hired caregiver agreed
 * to the job as it was — the same reason the client app locks them.
 */
export const canEditJobRequirements = (
  job: Pick<AdminJob, "status">,
): boolean => job.status === "open" || job.status === "paused";

/** Why the requirements are locked, in the admin's words; `null` if not. */
export const requirementsLockedReason = (
  job: Pick<AdminJob, "status">,
): string | null => {
  switch (job.status) {
    case "open":
    case "paused":
      return null;
    case "interviewing":
    case "offer_sent":
      return "Candidates are being interviewed, so the requirements are locked. The title and description can still be fixed.";
    case "hired":
      return "A caregiver is hired, so the requirements are locked. The title and description can still be fixed.";
    default:
      return "The job is finished and can no longer be changed.";
  }
};

// ─── Visibility ──────────────────────────────────────────────────────────────

/** Hiding a job from caregivers follows the client app's rule (open only). */
export const canAdminPauseJob = (job: Pick<AdminJob, "status">): boolean =>
  canPauseJob(job);

export const canAdminResumeJob = (job: Pick<AdminJob, "status">): boolean =>
  canResumeJob(job);

// ─── Closing ─────────────────────────────────────────────────────────────────

/**
 * How an admin ends a running job:
 * - `decide_request`: the client asked to close it — approve or decline;
 * - `close`: close it directly (admins approve closures, so no request);
 * - `not_allowed`: it is finished already.
 */
export type AdminClosePolicy = "decide_request" | "close" | "not_allowed";

export const adminClosePolicy = (job: JobLike): AdminClosePolicy => {
  if (isFinishedJob(job)) return "not_allowed";
  if (job.closureRequest?.state === "pending") return "decide_request";
  return "close";
};

/**
 * Who may ask for compensation when the job is closed early (candidates in
 * interviews, the offer holder, the hired caregiver) — the client app's
 * rule, shown as a warning before closing.
 */
export const adminCloseRisk = (job: JobLike): CompensationRisk =>
  closureCompensationRisk(job);

export const ADMIN_JOB_CLOSURE_REASONS: {
  value: AdminJobClosureReason;
  label: string;
}[] = [
  { value: "client_request", label: "The client asked for it" },
  { value: "policy_violation", label: "Breaks the community guidelines" },
  { value: "duplicate", label: "Duplicate of another job" },
  { value: "inactive", label: "No activity from the client" },
  { value: "other", label: "Something else" },
];

/** Reasons that need a note so the client understands what happened. */
export const closureReasonNeedsNote = (
  reason: AdminJobClosureReason,
): boolean => reason === "policy_violation" || reason === "other";

export const ADMIN_JOB_NOTE_MIN_LENGTH = 10;
export const ADMIN_JOB_NOTE_MAX_LENGTH = 1000;

// ─── Deleting ────────────────────────────────────────────────────────────────

/**
 * Deleting removes a job for good (spam, test posts, duplicates). Like
 * deleting the client's account, it is refused while the job is in motion
 * (interviewing, offer sent, hired): close it first.
 */
export const canDeleteJob = (job: Pick<AdminJob, "status">): boolean =>
  !DELETE_BLOCKING_JOB_STATUSES.includes(job.status);

export const deleteLockedReason = (
  job: Pick<AdminJob, "status">,
): string | null =>
  canDeleteJob(job)
    ? null
    : "Candidates or a caregiver are involved. Close the job before deleting it.";
