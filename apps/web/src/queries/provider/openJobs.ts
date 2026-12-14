import {
  keepPreviousData,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query";
import type { CareTask } from "../../utils/careOptions";
import type { CareFrequency, PaymentType } from "../client/carePreferences";
import type { JobDetails, JobLocation } from "../client/jobs";
import {
  getApiErrorMessage,
  getApiErrorStatus,
  httpClient,
} from "../../api/httpClient";
import { getAccessToken } from "../../supabase/session";
import { isProviderDemoSession, later } from "./demoMode";
import { ProviderAuthApiError } from "./errors";
import { PROVIDER_OPEN_JOB_QUERY, PROVIDER_OPEN_JOBS_QUERY } from "./keys";
import { applyOpenJobsQuery } from "./openJobsFilter";
import { sampleOpenJobs } from "./openJobsSample";

/** The job vocabulary shared with the seeker side. */
export type { CareFrequency, JobDetails, PaymentType };

/**
 * A job post as caregivers see it while it looks for a caregiver (status
 * `open`). Same fields as the seeker's `Job` minus what is private to the
 * seeker (status history, care recipient): the city / state / ZIP — never
 * the street address — and the care details in the API's `JobDetails`
 * shape (`serializeJobDetails`), so the vocabulary matches the provider's
 * own profile (`utils/careOptions`).
 */
export type ProviderOpenJob = JobLocation & {
  /** Public job id (16 hex characters), as in `/seeker/jobs/:jobId`. */
  jobId: string;
  title: string;
  description: string;
  /** When the job was posted (`createdAt`). */
  postedAt: string;
  details: JobDetails;
};

export type OpenJobsSort = "newest" | "pay" | "hours";

/**
 * What the open jobs page asks for. Filters are passed to the fetcher (not
 * applied by the page) so a backend can apply them server-side with the same
 * meaning; `openJobsFilter.ts` is the reference implementation.
 *
 * Location is deliberately absent: filtering by address / distance is not
 * supported yet.
 */
export type OpenJobsQuery = {
  /** Words that must all appear in the title or description. */
  search: string;
  /** Type of care: jobs needing **any** of these tasks (empty = all). */
  careTasks: CareTask[];
  /** How often care is needed (empty = all). */
  frequencies: CareFrequency[];
  /** Hourly rate or fixed price (empty = both). */
  paymentTypes: PaymentType[];
  /**
   * Pay per hour in cents (`null` = no bound). Fixed prices are compared by
   * their hourly equivalent (`jobHourlyRateCents`).
   */
  minRateCents: number | null;
  maxRateCents: number | null;
  /**
   * With a pay bound set: keep jobs whose hourly pay is unknown (open
   * budget, or a fixed price without set hours).
   */
  includeUnrated: boolean;
  /** Hours of care per week (a one-time visit counts its length). */
  minHours: number | null;
  maxHours: number | null;
  sort: OpenJobsSort;
};

export const DEFAULT_OPEN_JOBS_QUERY: OpenJobsQuery = {
  search: "",
  careTasks: [],
  frequencies: [],
  paymentTypes: [],
  minRateCents: null,
  maxRateCents: null,
  includeUnrated: true,
  minHours: null,
  maxHours: null,
  sort: "newest",
};

export const PROVIDER_JOBS_PATH = "/provider/jobs" as const;

const requireAuthHeaders = async () => {
  const accessToken = await getAccessToken();

  if (!accessToken) {
    throw new ProviderAuthApiError(
      "Your session expired. Please sign in again.",
    );
  }

  return { Authorization: `Bearer ${accessToken}` };
};

/**
 * `OpenJobsQuery` as `GET /provider/jobs` query parameters (same names;
 * lists comma-separated, money in cents). Defaults are left out, so an
 * unfiltered list is a plain `GET /provider/jobs`.
 */
export const openJobsQueryParams = (
  query: OpenJobsQuery,
): Record<string, string> => {
  const params: Record<string, string> = {};
  const search = query.search.trim();
  if (search) params.search = search;
  if (query.careTasks.length > 0) params.careTasks = query.careTasks.join(",");
  if (query.frequencies.length > 0) {
    params.frequencies = query.frequencies.join(",");
  }
  if (query.paymentTypes.length > 0) {
    params.paymentTypes = query.paymentTypes.join(",");
  }
  if (query.minRateCents !== null) {
    params.minRateCents = String(query.minRateCents);
  }
  if (query.maxRateCents !== null) {
    params.maxRateCents = String(query.maxRateCents);
  }
  if (!query.includeUnrated) params.includeUnrated = "false";
  if (query.minHours !== null) params.minHours = String(query.minHours);
  if (query.maxHours !== null) params.maxHours = String(query.maxHours);
  if (query.sort !== DEFAULT_OPEN_JOBS_QUERY.sort) params.sort = query.sort;
  return params;
};

/**
 * Open jobs matching `query`, sorted: `GET /provider/jobs`, which applies
 * the filters server-side with the same rules as `openJobsFilter.ts`. A
 * demo session uses that reference implementation on the sample jobs.
 */
export const fetchProviderOpenJobs = async (
  query: OpenJobsQuery,
): Promise<ProviderOpenJob[]> => {
  if (isProviderDemoSession()) {
    return later(applyOpenJobsQuery(sampleOpenJobs(), query));
  }

  const headers = await requireAuthHeaders();
  try {
    const { data } = await httpClient.get<ProviderOpenJob[]>(
      PROVIDER_JOBS_PATH,
      { headers, params: openJobsQueryParams(query) },
    );
    return data;
  } catch (error) {
    throw new ProviderAuthApiError(
      getApiErrorMessage(error, "Could not load open jobs."),
    );
  }
};

export const useProviderOpenJobsQuery = (
  query: OpenJobsQuery,
  options?: Omit<
    UseQueryOptions<ProviderOpenJob[], ProviderAuthApiError>,
    "queryKey" | "queryFn"
  >,
) =>
  useQuery({
    queryKey: [...PROVIDER_OPEN_JOBS_QUERY, query],
    queryFn: () => fetchProviderOpenJobs(query),
    // Changing a filter keeps the current list until the new one arrives.
    placeholderData: keepPreviousData,
    ...options,
  });

/** Public job ids: 16 lowercase hex characters (`jobs.jobId`). */
const JOB_ID_PATTERN = /^[0-9a-f]{16}$/;

export const isProviderJobId = (value: string): boolean =>
  JOB_ID_PATTERN.test(value);

/**
 * One open job by its public id (`GET /provider/jobs/:jobId`); `null` when
 * there is no such open job — never posted, or no longer looking for a
 * caregiver (the API answers `404` for both).
 */
export const fetchProviderOpenJob = async (
  jobId: string,
): Promise<ProviderOpenJob | null> => {
  if (!isProviderJobId(jobId)) return null;
  if (isProviderDemoSession()) {
    return later(sampleOpenJobs().find((job) => job.jobId === jobId) ?? null);
  }

  const headers = await requireAuthHeaders();
  try {
    const { data } = await httpClient.get<ProviderOpenJob>(
      `${PROVIDER_JOBS_PATH}/${jobId}`,
      { headers },
    );
    return data;
  } catch (error) {
    if (getApiErrorStatus(error) === 404) return null;
    throw new ProviderAuthApiError(
      getApiErrorMessage(error, "Could not load the job."),
    );
  }
};

/** The job as already loaded by an open jobs list, if any. */
const jobFromLists = (
  queryClient: QueryClient,
  jobId: string,
): ProviderOpenJob | undefined =>
  queryClient
    .getQueriesData<ProviderOpenJob[]>({ queryKey: PROVIDER_OPEN_JOBS_QUERY })
    .flatMap(([, jobs]) => jobs ?? [])
    .find((job) => job.jobId === jobId);

export const useProviderOpenJobQuery = (
  jobId: string,
  options?: Omit<
    UseQueryOptions<ProviderOpenJob | null, ProviderAuthApiError>,
    "queryKey" | "queryFn"
  >,
) => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: [...PROVIDER_OPEN_JOB_QUERY, jobId],
    queryFn: () => fetchProviderOpenJob(jobId),
    // Opened from the list: show the job right away while it is refreshed.
    placeholderData: () => jobFromLists(queryClient, jobId),
    ...options,
  });
};
