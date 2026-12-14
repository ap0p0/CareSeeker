import {
  DEFAULT_OPEN_JOBS_QUERY,
  type CareFrequency,
  type OpenJobsQuery,
  type OpenJobsSort,
  type PaymentType,
  type ProviderWorkPreferences,
} from "../../../../queries/provider";
import {
  CARE_TASK_OPTIONS,
  type CareTask,
} from "../../../../utils/careOptions";

/**
 * The open jobs filters live in the URL, so a reload, a shared link or Back
 * keeps the view:
 *
 * `?q=dementia&care=companionship,overnight_care&schedule=weekly&pay=hourly
 *  &rate=25-40&unrated=0&hours=-20&sort=pay`
 *
 * Ranges are `min-max` in whole dollars / hours, either side optional.
 * Unknown values are ignored.
 */

export const FREQUENCY_VALUES: readonly CareFrequency[] = [
  "one_time",
  "daily",
  "weekly",
  "monthly",
];
export const PAYMENT_TYPE_VALUES: readonly PaymentType[] = [
  "hourly",
  "fixed_price",
];
export const SORT_VALUES: readonly OpenJobsSort[] = ["newest", "pay", "hours"];

/** Slider bounds; the ends mean "no bound" (shown as "Any" / "60+"). */
export const RATE_SLIDER = { min: 15, max: 60, step: 1 } as const;
export const HOURS_SLIDER = { min: 0, max: 60, step: 1 } as const;

const TASK_VALUES = CARE_TASK_OPTIONS.map((option) => option.value);

const listParam = <T extends string>(
  params: URLSearchParams,
  key: string,
  allowed: readonly T[],
): T[] => {
  const values = (params.get(key) ?? "").split(",");
  return allowed.filter((value) => values.includes(value));
};

const toNumber = (text: string | undefined): number | null => {
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) && value >= 0 ? value : null;
};

/**
 * What `GET /provider/jobs` accepts: $500/hour, 168 hours a week, 200
 * characters of search. A hand-edited URL beyond these is clamped rather
 * than turned into a request the API would refuse.
 */
export const MAX_RATE_DOLLARS = 500;
export const MAX_HOURS = 168;
export const SEARCH_MAX_LENGTH = 200;

const clamp = (value: number | null, max: number): number | null =>
  value === null ? null : Math.min(value, max);

const rangeParam = (
  params: URLSearchParams,
  key: string,
  maxValue: number,
): [number | null, number | null] => {
  const match = /^(\d*)-(\d*)$/.exec(params.get(key) ?? "");
  if (!match) return [null, null];
  const min = clamp(toNumber(match[1]), maxValue);
  const max = clamp(toNumber(match[2]), maxValue);
  // A reversed range is read the right way round.
  return min !== null && max !== null && min > max ? [max, min] : [min, max];
};

export const parseOpenJobsQuery = (params: URLSearchParams): OpenJobsQuery => {
  const [minRate, maxRate] = rangeParam(params, "rate", MAX_RATE_DOLLARS);
  const [minHours, maxHours] = rangeParam(params, "hours", MAX_HOURS);
  const sort = params.get("sort") as OpenJobsSort | null;

  return {
    search: (params.get("q") ?? "").slice(0, SEARCH_MAX_LENGTH),
    careTasks: listParam(params, "care", TASK_VALUES as CareTask[]),
    frequencies: listParam(params, "schedule", FREQUENCY_VALUES),
    paymentTypes: listParam(params, "pay", PAYMENT_TYPE_VALUES),
    minRateCents: minRate === null ? null : minRate * 100,
    maxRateCents: maxRate === null ? null : maxRate * 100,
    includeUnrated: params.get("unrated") !== "0",
    minHours,
    maxHours,
    sort: sort && SORT_VALUES.includes(sort) ? sort : "newest",
  };
};

const rangeText = (min: number | null, max: number | null): string | null =>
  min === null && max === null ? null : `${min ?? ""}-${max ?? ""}`;

/**
 * `current` with the open jobs parameters replaced by `query` (defaults are
 * left out; other parameters are kept).
 */
export const withOpenJobsQuery = (
  current: URLSearchParams,
  query: OpenJobsQuery,
): URLSearchParams => {
  const next = new URLSearchParams(current);
  const set = (key: string, value: string | null) => {
    if (value) next.set(key, value);
    else next.delete(key);
  };

  set("q", query.search);
  set("care", query.careTasks.join(","));
  set("schedule", query.frequencies.join(","));
  set("pay", query.paymentTypes.join(","));
  set(
    "rate",
    rangeText(
      query.minRateCents === null ? null : Math.round(query.minRateCents / 100),
      query.maxRateCents === null ? null : Math.round(query.maxRateCents / 100),
    ),
  );
  set("unrated", query.includeUnrated ? null : "0");
  set("hours", rangeText(query.minHours, query.maxHours));
  set("sort", query.sort === DEFAULT_OPEN_JOBS_QUERY.sort ? null : query.sort);
  return next;
};

const hasPayBound = (query: OpenJobsQuery): boolean =>
  query.minRateCents !== null || query.maxRateCents !== null;

/** How many filter groups are in use (sorting is not a filter). */
export const countActiveFilters = (query: OpenJobsQuery): number =>
  [
    query.search.trim() !== "",
    query.careTasks.length > 0,
    query.frequencies.length > 0,
    query.paymentTypes.length > 0,
    // "Include jobs with no hourly rate" only matters with a pay bound.
    hasPayBound(query),
    query.minHours !== null || query.maxHours !== null,
  ].filter(Boolean).length;

/** Every filter cleared; the sort order is kept. */
export const clearedFilters = (query: OpenJobsQuery): OpenJobsQuery => ({
  ...DEFAULT_OPEN_JOBS_QUERY,
  sort: query.sort,
});

/**
 * The filters a provider's work preferences (onboarding step 4) imply: the
 * job frequencies and pay types they accept, their minimum hourly rate and
 * their maximum weekly hours. Their *minimum* weekly hours are about their
 * total workload, not one job, so they are not used (a short visit can still
 * fit). Search, type of care and sorting are kept.
 */
export const queryFromWorkPreferences = (
  query: OpenJobsQuery,
  preferences: ProviderWorkPreferences,
): OpenJobsQuery => {
  const accepted: Record<CareFrequency, boolean> = {
    one_time: preferences.acceptsOneTimeJobs,
    daily: preferences.acceptsDailyJobs,
    weekly: preferences.acceptsWeeklyJobs,
    monthly: preferences.acceptsMonthlyJobs,
  };
  const frequencies = FREQUENCY_VALUES.filter((value) => accepted[value]);
  const paymentTypes = PAYMENT_TYPE_VALUES.filter((value) =>
    value === "hourly"
      ? preferences.acceptsHourly
      : preferences.acceptsFixedPrice,
  );
  // Whole dollars, within the slider (its ends mean "no bound").
  const minRate = Math.round(preferences.minHourlyRateCents / 100);
  const maxHours = preferences.maxWeeklyHours;

  return {
    ...query,
    // Accepting everything is the same as not filtering.
    frequencies:
      frequencies.length === FREQUENCY_VALUES.length ? [] : frequencies,
    paymentTypes:
      paymentTypes.length === PAYMENT_TYPE_VALUES.length ? [] : paymentTypes,
    minRateCents: minRate > RATE_SLIDER.min ? minRate * 100 : null,
    maxRateCents: null,
    minHours: null,
    maxHours: maxHours > 0 && maxHours < HOURS_SLIDER.max ? maxHours : null,
  };
};
