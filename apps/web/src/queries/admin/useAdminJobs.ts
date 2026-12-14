import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { CreateJobPayload } from "../client";
import { adminDataService } from "./adminDataService";
import {
  ADMIN_CARE_PROVIDERS_QUERY,
  ADMIN_CARESEEKERS_QUERY,
  ADMIN_CLOSE_JOB_MUTATION,
  ADMIN_CREATE_JOB_MUTATION,
  ADMIN_DECIDE_JOB_CLOSURE_MUTATION,
  ADMIN_DELETE_JOB_MUTATION,
  ADMIN_JOB_QUERY,
  ADMIN_OPEN_JOBS_QUERY,
  ADMIN_PAUSE_JOB_MUTATION,
  ADMIN_PROVIDER_JOBS_QUERY,
  ADMIN_RESUME_JOB_MUTATION,
  ADMIN_SEEKER_JOBS_QUERY,
  ADMIN_UPDATE_JOB_MUTATION,
  ADMIN_UPDATE_JOB_TEXT_MUTATION,
} from "./keys";
import type {
  AdminDataError,
  AdminJob,
  AdminJobTextPayload,
  CloseAdminJobPayload,
  CreateAdminJobPayload,
  DecideJobClosurePayload,
} from "./types";

/**
 * Jobs for the admin open jobs pages: queries and every action an admin
 * takes on a job. They talk to `adminDataService()`, so moving from the
 * sample data to the API changes nothing here.
 */

export const adminJobQueryKey = (jobId: string) =>
  [...ADMIN_JOB_QUERY, jobId] as const;

/** Every job (`AdminJob`), newest first — finished ones included. */
export const useAdminJobsQuery = () =>
  useQuery({
    queryKey: ADMIN_OPEN_JOBS_QUERY,
    queryFn: () => adminDataService().listJobs(),
  });

/** One job by its public `jobId`; `null` when it does not exist. */
export const useAdminJobQuery = (jobId: string) =>
  useQuery({
    queryKey: adminJobQueryKey(jobId),
    queryFn: () => adminDataService().getJob(jobId),
  });

/**
 * After any change: the job lists and everything counting or listing jobs
 * (client and provider pages).
 */
const invalidateJobData = (queryClient: QueryClient) =>
  Promise.all(
    [
      ADMIN_OPEN_JOBS_QUERY,
      ADMIN_SEEKER_JOBS_QUERY,
      ADMIN_PROVIDER_JOBS_QUERY,
      ADMIN_CARESEEKERS_QUERY,
      ADMIN_CARE_PROVIDERS_QUERY,
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );

/** The changed job replaces the cached one, so its page updates at once. */
const useJobMutation = <Variables>(
  mutationKey: readonly string[],
  mutationFn: (variables: Variables) => Promise<AdminJob>,
) => {
  const queryClient = useQueryClient();
  return useMutation<AdminJob, AdminDataError, Variables>({
    mutationKey,
    mutationFn,
    onSuccess: async (job) => {
      queryClient.setQueryData(adminJobQueryKey(job.jobId), job);
      await invalidateJobData(queryClient);
    },
  });
};

export const useCreateAdminJobMutation = () =>
  useJobMutation(ADMIN_CREATE_JOB_MUTATION, (payload: CreateAdminJobPayload) =>
    adminDataService().createJob(payload),
  );

export const useUpdateAdminJobMutation = () =>
  useJobMutation(
    ADMIN_UPDATE_JOB_MUTATION,
    ({ jobId, payload }: { jobId: string; payload: CreateJobPayload }) =>
      adminDataService().updateJob(jobId, payload),
  );

export const useUpdateAdminJobTextMutation = () =>
  useJobMutation(
    ADMIN_UPDATE_JOB_TEXT_MUTATION,
    ({ jobId, payload }: { jobId: string; payload: AdminJobTextPayload }) =>
      adminDataService().updateJobText(jobId, payload),
  );

export const usePauseAdminJobMutation = () =>
  useJobMutation(
    ADMIN_PAUSE_JOB_MUTATION,
    ({ jobId, note }: { jobId: string; note: string | null }) =>
      adminDataService().pauseJob(jobId, note),
  );

export const useResumeAdminJobMutation = () =>
  useJobMutation(ADMIN_RESUME_JOB_MUTATION, (jobId: string) =>
    adminDataService().resumeJob(jobId),
  );

export const useCloseAdminJobMutation = () =>
  useJobMutation(
    ADMIN_CLOSE_JOB_MUTATION,
    ({ jobId, payload }: { jobId: string; payload: CloseAdminJobPayload }) =>
      adminDataService().closeJob(jobId, payload),
  );

export const useDecideAdminJobClosureMutation = () =>
  useJobMutation(
    ADMIN_DECIDE_JOB_CLOSURE_MUTATION,
    ({ jobId, payload }: { jobId: string; payload: DecideJobClosurePayload }) =>
      adminDataService().decideJobClosure(jobId, payload),
  );

export const useDeleteAdminJobMutation = () => {
  const queryClient = useQueryClient();
  return useMutation<void, AdminDataError, string>({
    mutationKey: ADMIN_DELETE_JOB_MUTATION,
    mutationFn: (jobId) => adminDataService().deleteJob(jobId),
    onSuccess: async (_result, jobId) => {
      // Its page (if open) is being left; a later visit finds it gone.
      await queryClient.invalidateQueries({
        queryKey: adminJobQueryKey(jobId),
        refetchType: "none",
      });
      await invalidateJobData(queryClient);
    },
  });
};
