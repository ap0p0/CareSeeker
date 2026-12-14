/**
 * The provider "apply to job" flow, as the provider app calls it
 * (`apps/web/src/queries/provider/applications.ts`).
 */

/** Validated `POST /provider/applications/:jobId` payload. */
export type JobApplicationInput = {
  /** A short note to the family introducing the provider for this job. */
  message: string;
  /**
   * In cents, in the job's own `paymentType` unit (per hour, or for the
   * visit / per visit). `null` = accepts the posted pay; required when the
   * job has no set budget.
   */
  proposedRateCents: number | null;
  /** UTC calendar date; `null` = as soon as possible. */
  availableFrom: Date | null;
};

/** API representation (`YYYY-MM-DD` dates, ISO timestamps). */
export type JobApplicationResponse = {
  /** The job's public id (`jobs.jobId`). */
  jobId: string;
  status: 'applied' | 'cancelled';
  message: string;
  proposedRateCents: number | null;
  availableFrom: string | null;
  submittedAt: string;
  updatedAt: string;
  cancelledAt: string | null;
};

/** One row of `GET /provider/applications` — the application with its job. */
export type JobApplicationSummary = JobApplicationResponse & {
  job: {
    title: string;
    /** Lower-cased `JobStatus`; a closed/paused job no longer takes applicants. */
    status: string;
    city: string;
    state: string;
    postalCode: string;
  };
};
