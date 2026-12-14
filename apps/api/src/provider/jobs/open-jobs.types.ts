import type { JobDetailsResponse } from '../../seeker/jobs/jobs.types';

export type OpenJobsSort = 'newest' | 'pay' | 'hours';

/**
 * Validated `GET /provider/jobs` query. Enum values are lower-cased (as on
 * the wire and in `JobDetailsResponse`), money in cents. Mirrors the
 * provider app's `OpenJobsQuery` (`apps/web/src/queries/provider/openJobs.ts`)
 * field for field. There is deliberately no location filter (not supported
 * yet).
 */
export type OpenJobsQuery = {
  /** Words that must all appear in the title or description. */
  search: string;
  /** Type of care: jobs needing **any** of these tasks (empty = all). */
  careTasks: string[];
  /** `one_time` | `daily` | `weekly` | `monthly` (empty = all). */
  frequencies: string[];
  /** `hourly` | `fixed_price` (empty = both). */
  paymentTypes: string[];
  /** Pay per hour in cents; fixed prices compare by their hourly equivalent. */
  minRateCents: number | null;
  maxRateCents: number | null;
  /** With a pay bound: keep jobs whose hourly pay is unknown. */
  includeUnrated: boolean;
  /** Hours of care per week (a one-time visit counts its length). */
  minHours: number | null;
  maxHours: number | null;
  sort: OpenJobsSort;
};

/**
 * A job post as caregivers see it while it looks for a caregiver. Only
 * the post's public fields: never the seeker, the care recipient or the
 * street address (job posts only carry city / state / ZIP).
 */
export type ProviderOpenJobResponse = {
  /** Public job id (16 hex characters). */
  jobId: string;
  title: string;
  description: string;
  city: string;
  state: string;
  postalCode: string;
  /** When the job was posted (`createdAt`, ISO). */
  postedAt: string;
  details: JobDetailsResponse;
};
