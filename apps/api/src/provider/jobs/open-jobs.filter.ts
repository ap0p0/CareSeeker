import type { OpenJobsQuery, ProviderOpenJobResponse } from './open-jobs.types';

/**
 * What the open jobs filters and sorting mean. Pure functions, no I/O —
 * the same rules as the provider app's reference implementation
 * (`apps/web/src/queries/provider/openJobsFilter.ts`), which the demo uses
 * on sample data. Keep the two in step.
 *
 * Some filters depend on values computed from several columns (the hourly
 * equivalent of a fixed price, a visit's length), so they are applied here
 * on serialized posts rather than in SQL; the repository only narrows the
 * candidates with the filters SQL can express.
 */

type Job = ProviderOpenJobResponse;
type Visit = NonNullable<Job['details']['visit']>;

const minutesOf = (clock: string): number => {
  const [hours, minutes] = clock.split(':').map(Number);
  return hours * 60 + minutes;
};

/** Length of a one-time visit in hours (same-day `HH:mm` hours). */
const visitHours = (visit: Visit): number =>
  Math.max(0, minutesOf(visit.endTime) - minutesOf(visit.startTime)) / 60;

/**
 * Hours of care in a week: `hoursPerWeek` for recurring care, the visit's
 * length for a one-time visit. `null` when the post does not say.
 */
export const jobWeeklyHours = (job: Job): number | null => {
  const { careFrequency, visit, recurring } = job.details;
  if (careFrequency === 'one_time') return visit ? visitHours(visit) : null;
  return recurring?.hoursPerWeek ?? null;
};

/**
 * Hours one visit lasts: the visit itself (one-time), or the weekly hours
 * spread over the scheduled days (recurring). `null` when unknown.
 */
export const jobHoursPerVisit = (job: Job): number | null => {
  const { careFrequency, visit, recurring } = job.details;
  if (careFrequency === 'one_time') return visit ? visitHours(visit) : null;
  const days = recurring?.scheduleDays.length ?? 0;
  const hours = recurring?.hoursPerWeek ?? null;
  return hours !== null && days > 0 ? hours / days : null;
};

/**
 * Pay per hour in cents: the hourly rate, or a fixed price divided by the
 * hours it covers. `null` for an open budget or a fixed price whose hours
 * are unknown — such jobs have no comparable rate.
 */
export const jobHourlyRateCents = (job: Job): number | null => {
  const { paymentType, amountCents } = job.details.budget;
  if (amountCents === null) return null;
  if (paymentType === 'hourly') return amountCents;
  const hours = jobHoursPerVisit(job);
  return hours ? Math.round(amountCents / hours) : null;
};

/** Lower-cased, non-empty words of a search. */
export const searchWords = (text: string): string[] =>
  text.toLowerCase().split(/\s+/).filter(Boolean);

const inRange = (
  value: number,
  min: number | null,
  max: number | null,
): boolean => (min === null || value >= min) && (max === null || value <= max);

export const matchesOpenJobsQuery = (
  job: Job,
  query: OpenJobsQuery,
): boolean => {
  const { details } = job;

  const words = searchWords(query.search);
  if (words.length > 0) {
    const haystack = `${job.title} ${job.description}`.toLowerCase();
    if (!words.every((word) => haystack.includes(word))) return false;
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

const newestFirst = (a: Job, b: Job): number =>
  b.postedAt.localeCompare(a.postedAt);

/** Highest first; jobs without a value go last; ties by newest. */
const byDescending =
  (value: (job: Job) => number | null) =>
  (a: Job, b: Job): number => {
    const left = value(a);
    const right = value(b);
    if (left === right) return newestFirst(a, b);
    if (left === null) return 1;
    if (right === null) return -1;
    return right - left;
  };

const COMPARATORS: Record<OpenJobsQuery['sort'], (a: Job, b: Job) => number> = {
  newest: newestFirst,
  pay: byDescending(jobHourlyRateCents),
  hours: byDescending(jobWeeklyHours),
};

/** The jobs matching `query`, sorted (a new array; the input is untouched). */
export const applyOpenJobsQuery = (
  jobs: readonly Job[],
  query: OpenJobsQuery,
): Job[] =>
  jobs
    .filter((job) => matchesOpenJobsQuery(job, query))
    .sort(COMPARATORS[query.sort]);
