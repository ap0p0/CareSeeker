import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query";
import dayjs from "dayjs";
import {
  getApiErrorCode,
  getApiErrorMessage,
  getApiErrorStatus,
  httpClient,
} from "../../api/httpClient";
import { getAccessToken } from "../../supabase/session";
import { isProviderDemoSession, later } from "./demoMode";
import { ProviderAuthApiError, type ProviderAuthApiErrorCode } from "./errors";
import {
  PROVIDER_APPLICATIONS_INDEX_QUERY,
  PROVIDER_APPLICATION_QUERY,
  PROVIDER_APPLY_TO_JOB_MUTATION,
  PROVIDER_CANCEL_APPLICATION_MUTATION,
  PROVIDER_OPEN_JOBS_QUERY,
  PROVIDER_OPEN_JOB_QUERY,
} from "./keys";
import { formatCents } from "../../utils/formatters";
import { jobHoursPerVisit } from "./openJobsFilter";
import type { ProviderOpenJob } from "./openJobs";

/**
 * The provider "apply to a job" flow: `/provider/applications` on the API
 * (`apps/api/src/provider/applications/`), or — in a demo session — a
 * `localStorage` mock with the same statuses, fields, rules and refusal
 * codes. A provider applies at most once per job; cancelling withdraws the
 * application and applying again later is allowed.
 */

export type JobApplicationStatus = "applied" | "cancelled";

/** As `GET /provider/applications/:jobId` would return it. */
export type JobApplication = {
  jobId: string;
  status: JobApplicationStatus;
  message: string;
  /** In cents, in the job's own pay unit. `null` = accepts the posted pay. */
  proposedRateCents: number | null;
  /** `YYYY-MM-DD`; `null` = as soon as possible. */
  availableFrom: string | null;
  submittedAt: string;
  updatedAt: string;
  cancelledAt: string | null;
};

/** `POST /provider/applications/:jobId` payload. */
export type JobApplicationPayload = {
  message: string;
  proposedRateCents: number | null;
  /** `YYYY-MM-DD`, or `null` for "as soon as possible". */
  availableFrom: string | null;
};

export const MESSAGE_MIN_LENGTH = 10;
export const MESSAGE_MAX_LENGTH = 600;
/** Mirrors the API's budget bounds (same money, same unit). */
export const MAX_HOURLY_RATE_CENTS = 500 * 100;
export const MAX_FIXED_RATE_CENTS = 10_000 * 100;

export const PROVIDER_APPLICATIONS_PATH = "/provider/applications" as const;

/** An application with its job, as `GET /provider/applications` lists it. */
export type JobApplicationSummary = JobApplication & {
  job: {
    title: string;
    /** Lower-cased job status; only `open` jobs take applicants. */
    status: string;
    city: string;
    state: string;
    postalCode: string;
  };
};

/**
 * Why an application action was refused — the API's `409` / `404` codes
 * (the demo mock uses the same ones). The state shown was out of date
 * (another tab, the family paused the job…), so the UI reloads it.
 */
export type ApplicationRefusal =
  | "ALREADY_APPLIED"
  | "APPLICATION_NOT_ACTIVE"
  | "JOB_NOT_OPEN"
  | "JOB_NOT_FOUND";

const REFUSALS: readonly ApplicationRefusal[] = [
  "ALREADY_APPLIED",
  "APPLICATION_NOT_ACTIVE",
  "JOB_NOT_OPEN",
  "JOB_NOT_FOUND",
];

export class ProviderApplicationError extends ProviderAuthApiError {
  /** Set when the action was refused because of the current state. */
  reason: ApplicationRefusal | null;

  constructor(
    message: string,
    code: ProviderAuthApiErrorCode = "UNKNOWN_ERROR",
    reason: ApplicationRefusal | null = null,
  ) {
    super(message, code);
    this.name = "ProviderApplicationError";
    this.reason = reason;
  }
}

const refusal = (reason: ApplicationRefusal, message: string) =>
  new ProviderApplicationError(message, "CONFLICT", reason);

const toApplicationError = (error: unknown, fallback: string) => {
  const apiCode = getApiErrorCode(error);
  const reason = REFUSALS.find((item) => item === apiCode) ?? null;
  const code: ProviderAuthApiErrorCode =
    apiCode === "VALIDATION_ERROR"
      ? "VALIDATION_ERROR"
      : getApiErrorStatus(error) === 409
        ? "CONFLICT"
        : "UNKNOWN_ERROR";
  return new ProviderApplicationError(
    getApiErrorMessage(error, fallback),
    code,
    reason,
  );
};

const requireAuthHeaders = async () => {
  const accessToken = await getAccessToken();

  if (!accessToken) {
    throw new ProviderApplicationError(
      "Your session expired. Please sign in again.",
    );
  }

  return { Authorization: `Bearer ${accessToken}` };
};

// ─── Mock storage (one demo provider, no backend yet) ────────────────────────

const STORAGE_KEY = "careseeker.mock.providerApplications.v1";
type StoredApplications = Record<string, JobApplication>;
let cache: StoredApplications | null = null;

const readStore = (): StoredApplications => {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    cache = raw ? (JSON.parse(raw) as StoredApplications) : {};
  } catch {
    cache = {};
  }
  return cache;
};

const persist = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cache ?? {}));
  } catch {
    // Storage unavailable (private mode, quota): keep it in memory only.
  }
};

const writeApplication = (jobId: string, application: JobApplication) => {
  readStore()[jobId] = application;
  persist();
};

// ─── Validation (mirrors `applications.validation.ts`) ───────────────────────

const invalid = (message: string) =>
  new ProviderApplicationError(message, "VALIDATION_ERROR");

/**
 * The API's rules, checked before anything is sent (demo and API alike) so
 * the provider gets a plain-language message rather than the API's
 * field-named one. Returns the payload as it will be sent (trimmed).
 */
export const validateApplicationPayload = (
  payload: JobApplicationPayload,
  job: ProviderOpenJob,
): JobApplicationPayload => {
  const message = payload.message.trim();
  if (message.length < MESSAGE_MIN_LENGTH) {
    throw invalid(
      `Write a little more — at least ${MESSAGE_MIN_LENGTH} characters.`,
    );
  }
  if (message.length > MESSAGE_MAX_LENGTH) {
    throw invalid(`Keep your message under ${MESSAGE_MAX_LENGTH} characters.`);
  }

  const { paymentType, amountCents } = job.details.budget;
  const maxCents =
    paymentType === "fixed_price"
      ? MAX_FIXED_RATE_CENTS
      : MAX_HOURLY_RATE_CENTS;
  const proposedRateCents = payload.proposedRateCents;
  if (proposedRateCents === null) {
    if (amountCents === null) {
      throw invalid("This job has no set budget — propose your rate.");
    }
  } else if (
    !Number.isInteger(proposedRateCents) ||
    proposedRateCents < 1 ||
    proposedRateCents > maxCents
  ) {
    throw invalid(
      `Enter an amount between $0.01 and ${formatCents(maxCents)}.`,
    );
  }

  const availableFrom = payload.availableFrom;
  if (availableFrom && dayjs(availableFrom).isBefore(dayjs(), "day")) {
    throw invalid("The start date cannot be in the past.");
  }

  return { message, proposedRateCents, availableFrom };
};

// ─── Demo mock (same rules and refusal codes as the API) ─────────────────────

const mockApply = (
  jobId: string,
  input: JobApplicationPayload,
): JobApplication => {
  const existing = readStore()[jobId];
  if (existing?.status === "applied") {
    throw refusal("ALREADY_APPLIED", "You already applied to this job.");
  }
  const now = new Date().toISOString();
  const application: JobApplication = {
    jobId,
    status: "applied",
    ...input,
    submittedAt: now,
    updatedAt: now,
    cancelledAt: null,
  };
  writeApplication(jobId, application);
  return application;
};

const mockCancel = (jobId: string): JobApplication => {
  const existing = readStore()[jobId];
  if (!existing || existing.status !== "applied") {
    throw refusal(
      "APPLICATION_NOT_ACTIVE",
      "You have not applied to this job.",
    );
  }
  const now = new Date().toISOString();
  const application: JobApplication = {
    ...existing,
    status: "cancelled",
    cancelledAt: now,
    updatedAt: now,
  };
  writeApplication(jobId, application);
  return application;
};

// ─── Service: the API, or the mock in a demo ────────────────────────────────

/**
 * The signed-in provider's application to this job, or `null` (never
 * applied; also when the job itself is gone — the API's `404`).
 * `GET /provider/applications/:jobId`.
 */
export const fetchProviderApplication = async (
  jobId: string,
): Promise<JobApplication | null> => {
  if (isProviderDemoSession()) return later(readStore()[jobId] ?? null);

  const headers = await requireAuthHeaders();
  try {
    const { data } = await httpClient.get<{
      application: JobApplication | null;
    }>(`${PROVIDER_APPLICATIONS_PATH}/${jobId}`, { headers });
    return data.application;
  } catch (error) {
    if (getApiErrorStatus(error) === 404) return null;
    throw toApplicationError(error, "Could not load your application.");
  }
};

/**
 * Every application of the provider (cancelled ones included), keyed by
 * job id — at most one per job. `GET /provider/applications`.
 */
export const fetchProviderApplicationsIndex = async (): Promise<
  Record<string, JobApplication>
> => {
  if (isProviderDemoSession()) return later({ ...readStore() });

  const headers = await requireAuthHeaders();
  try {
    const { data } = await httpClient.get<JobApplicationSummary[]>(
      PROVIDER_APPLICATIONS_PATH,
      { headers },
    );
    // The list also carries each job's title and status; the index only
    // needs the application itself.
    return Object.fromEntries(
      data.map((summary): [string, JobApplication] => [
        summary.jobId,
        {
          jobId: summary.jobId,
          status: summary.status,
          message: summary.message,
          proposedRateCents: summary.proposedRateCents,
          availableFrom: summary.availableFrom,
          submittedAt: summary.submittedAt,
          updatedAt: summary.updatedAt,
          cancelledAt: summary.cancelledAt,
        },
      ]),
    );
  } catch (error) {
    throw toApplicationError(error, "Could not load your applications.");
  }
};

/**
 * Applies to a job (or re-applies after cancelling):
 * `POST /provider/applications/:jobId`. Validated first (nothing is sent
 * if it would be refused); refusals carry their `reason`:
 * `ALREADY_APPLIED`, `JOB_NOT_OPEN`, `JOB_NOT_FOUND`.
 */
export const applyToProviderJob = async (
  jobId: string,
  job: ProviderOpenJob,
  payload: JobApplicationPayload,
): Promise<JobApplication> => {
  const input = validateApplicationPayload(payload, job);
  if (isProviderDemoSession()) return later(mockApply(jobId, input));

  const headers = await requireAuthHeaders();
  try {
    const { data } = await httpClient.post<JobApplication>(
      `${PROVIDER_APPLICATIONS_PATH}/${jobId}`,
      input,
      { headers },
    );
    return data;
  } catch (error) {
    throw toApplicationError(
      error,
      "Could not send your application. Please try again.",
    );
  }
};

/**
 * Withdraws the application: `DELETE /provider/applications/:jobId`.
 * Applying again later is allowed. Refused with `APPLICATION_NOT_ACTIVE`
 * when there is nothing to withdraw.
 */
export const cancelProviderApplication = async (
  jobId: string,
): Promise<JobApplication> => {
  if (isProviderDemoSession()) return later(mockCancel(jobId));

  const headers = await requireAuthHeaders();
  try {
    const { data } = await httpClient.delete<JobApplication>(
      `${PROVIDER_APPLICATIONS_PATH}/${jobId}`,
      { headers },
    );
    return data;
  } catch (error) {
    throw toApplicationError(
      error,
      "Could not withdraw your application. Please try again.",
    );
  }
};

/**
 * What "Fill from my profile" puts in the form: the cover letter (with a
 * line introducing the job), the preferred rate converted to the job's pay
 * unit (like the open jobs fit check, `jobHourlyRateCents`, in reverse),
 * and a saved start date — only when it is not already in the past.
 */
export const applicationDefaultsFromProfile = (
  job: ProviderOpenJob,
  profile: {
    coverLetter: string | null;
    preferredHourlyRateCents: number;
    availabilityStart: string;
    availableFrom: string | null;
  },
): JobApplicationPayload => {
  const intro = `I'm applying for "${job.title}".`;
  const coverLetter = profile.coverLetter?.trim();
  const message = coverLetter ? `${intro}\n\n${coverLetter}` : intro;

  const proposedRateCents =
    job.details.budget.paymentType === "hourly"
      ? profile.preferredHourlyRateCents
      : (() => {
          const hours = jobHoursPerVisit(job);
          return hours
            ? Math.round(profile.preferredHourlyRateCents * hours)
            : null;
        })();

  const availableFrom =
    profile.availabilityStart === "specific_date" &&
    profile.availableFrom &&
    !dayjs(profile.availableFrom).isBefore(dayjs(), "day")
      ? profile.availableFrom
      : null;

  return { message, proposedRateCents, availableFrom };
};

// ─── React Query ───────────────────────────────────────────────────────────

export const useProviderApplicationQuery = (
  jobId: string,
  options?: Omit<
    UseQueryOptions<JobApplication | null, ProviderAuthApiError>,
    "queryKey" | "queryFn"
  >,
) =>
  useQuery({
    queryKey: [...PROVIDER_APPLICATION_QUERY, jobId],
    queryFn: () => fetchProviderApplication(jobId),
    ...options,
  });

export const useProviderApplicationsIndexQuery = (
  options?: Omit<
    UseQueryOptions<Record<string, JobApplication>, ProviderAuthApiError>,
    "queryKey" | "queryFn"
  >,
) =>
  useQuery({
    queryKey: PROVIDER_APPLICATIONS_INDEX_QUERY,
    queryFn: fetchProviderApplicationsIndex,
    ...options,
  });

/**
 * Keeps the application caches in step with a mutation: the result is
 * written straight in on success; after a refusal the state shown was out
 * of date, so the application (and, if the job stopped taking applicants,
 * the job itself) is fetched again.
 */
const useApplicationCache = () => {
  const queryClient = useQueryClient();

  const store = (jobId: string, application: JobApplication) => {
    queryClient.setQueryData(
      [...PROVIDER_APPLICATION_QUERY, jobId],
      application,
    );
    queryClient.setQueryData(
      PROVIDER_APPLICATIONS_INDEX_QUERY,
      (prev?: Record<string, JobApplication>) => ({
        ...prev,
        [jobId]: application,
      }),
    );
  };

  const refreshAfter = (jobId: string, error: unknown) => {
    if (!(error instanceof ProviderApplicationError) || !error.reason) return;
    void queryClient.invalidateQueries({
      queryKey: [...PROVIDER_APPLICATION_QUERY, jobId],
    });
    void queryClient.invalidateQueries({
      queryKey: PROVIDER_APPLICATIONS_INDEX_QUERY,
    });
    if (error.reason === "JOB_NOT_OPEN" || error.reason === "JOB_NOT_FOUND") {
      void queryClient.invalidateQueries({
        queryKey: [...PROVIDER_OPEN_JOB_QUERY, jobId],
      });
      void queryClient.invalidateQueries({
        queryKey: PROVIDER_OPEN_JOBS_QUERY,
      });
    }
  };

  return { store, refreshAfter };
};

export const useApplyToJobMutation = () => {
  const cache = useApplicationCache();

  return useMutation<
    JobApplication,
    ProviderApplicationError,
    { jobId: string; job: ProviderOpenJob; payload: JobApplicationPayload }
  >({
    mutationKey: PROVIDER_APPLY_TO_JOB_MUTATION,
    mutationFn: ({
      jobId,
      job,
      payload,
    }: {
      jobId: string;
      job: ProviderOpenJob;
      payload: JobApplicationPayload;
    }) => applyToProviderJob(jobId, job, payload),
    onSuccess: (application, { jobId }) => cache.store(jobId, application),
    onError: (error, { jobId }) => cache.refreshAfter(jobId, error),
  });
};

export const useCancelApplicationMutation = () => {
  const cache = useApplicationCache();

  return useMutation<JobApplication, ProviderApplicationError, string>({
    mutationKey: PROVIDER_CANCEL_APPLICATION_MUTATION,
    mutationFn: (jobId: string) => cancelProviderApplication(jobId),
    onSuccess: (application, jobId) => cache.store(jobId, application),
    onError: (error, jobId) => cache.refreshAfter(jobId, error),
  });
};
