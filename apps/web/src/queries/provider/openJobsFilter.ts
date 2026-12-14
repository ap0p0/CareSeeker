import type { JobDetails } from "../client/jobs";
import type { OpenJobsQuery, ProviderOpenJob } from "./openJobs";

/**
 * How the open jobs filters and sorting work — the reference for a backend
 * implementing the same query. Pure functions, no I/O.
 */

const minutesOf = (clock: string): number => {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
};

/** Length of a one-time visit in hours (same-day `HH:mm` hours). */
const visitHours = (visit: NonNullable<JobDetails["visit"]>): number =>
  Math.max(0, minutesOf(visit.endTime) - minutesOf(visit.startTime)) / 60;

/**
 * Hours of care in a week: `hoursPerWeek` for recurring care, the visit's
 * length for a one-time visit. `null` when the post does not say.
 */
export const jobWeeklyHours = (job: ProviderOpenJob): number | null => {
  const { careFrequency, visit, recurring } = job.details;
  if (careFrequency === "one_time") return visit ? visitHours(visit) : null;
  return recurring?.hoursPerWeek ?? null;
};

/**
 * Hours one visit lasts: the visit itself (one-time), or the weekly hours
 * spread over the scheduled days (recurring). `null` when unknown.
 */
export const jobHoursPerVisit = (job: ProviderOpenJob): number | null => {
  const { careFrequency, visit, recurring } = job.details;
  if (careFrequency === "one_time") return visit ? visitHours(visit) : null;
  const days = recurring?.scheduleDays.length ?? 0;
  const hours = recurring?.hoursPerWeek ?? null;
  return hours !== null && days > 0 ? hours / days : null;
};

/**
 * Pay per hour in cents: the hourly rate, or a fixed price divided by the
 * hours it covers. `null` for an open budget or a fixed price whose hours
 * are unknown — such jobs have no comparable rate.
 */
export const jobHourlyRateCents = (job: ProviderOpenJob): number | null => {
  const { paymentType, amountCents } = job.details.budget;
  if (amountCents === null) return null;
  if (paymentType === "hourly") return amountCents;
  const hours = jobHoursPerVisit(job);
  return hours ? Math.round(amountCents / hours) : null;
};

const words = (text: string): string[] =>
  text.toLowerCase().split(/\s+/).filter(Boolean);

const inRange = (
  value: number,
  min: number | null,
  max: number | null,
): boolean => (min === null || value >= min) && (max === null || value <= max);

export const matchesOpenJobsQuery = (
  job: ProviderOpenJob,
  query: OpenJobsQuery,
): boolean => {
  const { details } = job;

  const searchWords = words(query.search);
  if (searchWords.length > 0) {
    const haystack = `${job.title} ${job.description}`.toLowerCase();
    if (!searchWords.every((word) => haystack.includes(word))) return false;
  }

  if (
    query.careTasks.length > 0 &&
    !details.careTasks.some((task) => query.careTasks.includes(task))
  ) {
    return false;
  }

  if (
    query.frequencies.length > 0 &&
    !query.frequencies.includes(details.careFrequency)
  ) {
    return false;
  }

  if (
    query.paymentTypes.length > 0 &&
    !query.paymentTypes.includes(details.budget.paymentType)
  ) {
    return false;
  }

  if (query.minRateCents !== null || query.maxRateCents !== null) {
    const rate = jobHourlyRateCents(job);
    if (rate === null) {
      if (!query.includeUnrated) return false;
    } else if (!inRange(rate, query.minRateCents, query.maxRateCents)) {
      return false;
    }
  }

  if (query.minHours !== null || query.maxHours !== null) {
    const hours = jobWeeklyHours(job);
    if (hours === null || !inRange(hours, query.minHours, query.maxHours)) {
      return false;
    }
  }

  return true;
};

const newestFirst = (a: ProviderOpenJob, b: ProviderOpenJob): number =>
  b.postedAt.localeCompare(a.postedAt);

/** Highest first; jobs without a value go last; ties by newest. */
const byDescending =
  (value: (job: ProviderOpenJob) => number | null) =>
  (a: ProviderOpenJob, b: ProviderOpenJob): number => {
    const left = value(a);
    const right = value(b);
    if (left === right) return newestFirst(a, b);
    if (left === null) return 1;
    if (right === null) return -1;
    return right - left;
  };

const COMPARATORS: Record<
  OpenJobsQuery["sort"],
  (a: ProviderOpenJob, b: ProviderOpenJob) => number
> = {
  newest: newestFirst,
  pay: byDescending(jobHourlyRateCents),
  hours: byDescending(jobWeeklyHours),
};

export const applyOpenJobsQuery = (
  jobs: readonly ProviderOpenJob[],
  query: OpenJobsQuery,
): ProviderOpenJob[] =>
  jobs
    .filter((job) => matchesOpenJobsQuery(job, query))
    .sort(COMPARATORS[query.sort]);
