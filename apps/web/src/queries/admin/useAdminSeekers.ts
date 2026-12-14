import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { CarePreferencesPayload } from "../client";
import { adminDataService } from "./adminDataService";
import {
  ADMIN_CARE_PROVIDERS_QUERY,
  ADMIN_CARESEEKERS_QUERY,
  ADMIN_CREATE_SEEKER_MUTATION,
  ADMIN_DELETE_SEEKER_MUTATION,
  ADMIN_OPEN_JOBS_QUERY,
  ADMIN_SAVE_SEEKER_CARE_PREFERENCES_MUTATION,
  ADMIN_SEEKER_JOBS_QUERY,
  ADMIN_SEEKER_QUERY,
  ADMIN_UPDATE_SEEKER_MUTATION,
} from "./keys";
import type {
  AdminDataError,
  AdminSeeker,
  SaveAdminSeekerPayload,
} from "./types";

/**
 * Seeker (client) accounts for the admin clients pages: queries and the
 * create / edit / care needs / delete mutations. They talk to
 * `adminDataService()`, so moving from the sample data to the API changes
 * nothing here.
 */

export const adminSeekerQueryKey = (id: string) =>
  [...ADMIN_SEEKER_QUERY, id] as const;
export const adminSeekerJobsQueryKey = (id: string) =>
  [...ADMIN_SEEKER_JOBS_QUERY, id] as const;

/** Every seeker (client) account (`AdminSeeker`), newest first. */
export const useAdminSeekersQuery = () =>
  useQuery({
    queryKey: ADMIN_CARESEEKERS_QUERY,
    queryFn: () => adminDataService().listSeekers(),
  });

/** One account by `users.id`; `null` when it does not exist. */
export const useAdminSeekerQuery = (id: string) =>
  useQuery({
    queryKey: adminSeekerQueryKey(id),
    queryFn: () => adminDataService().getSeeker(id),
  });

/** The account's jobs, newest first (finished ones included). */
export const useAdminSeekerJobsQuery = (
  id: string,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  useQuery({
    queryKey: adminSeekerJobsQueryKey(id),
    queryFn: () => adminDataService().listSeekerJobs(id),
    enabled,
  });

/**
 * After any change: the account lists and everything that shows seeker
 * data (jobs carry their seeker's name; provider job counts follow jobs).
 */
const invalidateSeekerData = (queryClient: QueryClient) =>
  Promise.all(
    [
      ADMIN_CARESEEKERS_QUERY,
      ADMIN_SEEKER_JOBS_QUERY,
      ADMIN_OPEN_JOBS_QUERY,
      ADMIN_CARE_PROVIDERS_QUERY,
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );

/** The saved account replaces the cached one, so its page updates at once. */
const useSaveSeekerMutation = <Variables>(
  mutationKey: readonly string[],
  mutationFn: (variables: Variables) => Promise<AdminSeeker>,
) => {
  const queryClient = useQueryClient();
  return useMutation<AdminSeeker, AdminDataError, Variables>({
    mutationKey,
    mutationFn,
    onSuccess: async (seeker) => {
      queryClient.setQueryData(adminSeekerQueryKey(seeker.id), seeker);
      await invalidateSeekerData(queryClient);
    },
  });
};

export const useCreateAdminSeekerMutation = () =>
  useSaveSeekerMutation(
    ADMIN_CREATE_SEEKER_MUTATION,
    (payload: SaveAdminSeekerPayload) =>
      adminDataService().createSeeker(payload),
  );

export const useUpdateAdminSeekerMutation = () =>
  useSaveSeekerMutation(
    ADMIN_UPDATE_SEEKER_MUTATION,
    ({ id, payload }: { id: string; payload: SaveAdminSeekerPayload }) =>
      adminDataService().updateSeeker(id, payload),
  );

export const useSaveAdminSeekerCarePreferencesMutation = () =>
  useSaveSeekerMutation(
    ADMIN_SAVE_SEEKER_CARE_PREFERENCES_MUTATION,
    ({ id, payload }: { id: string; payload: CarePreferencesPayload }) =>
      adminDataService().saveSeekerCarePreferences(id, payload),
  );

export const useDeleteAdminSeekerMutation = () => {
  const queryClient = useQueryClient();
  return useMutation<{ deletedJobs: number }, AdminDataError, string>({
    mutationKey: ADMIN_DELETE_SEEKER_MUTATION,
    mutationFn: (id) => adminDataService().deleteSeeker(id),
    onSuccess: async (_result, id) => {
      // The account's own queries are marked stale without refetching: its
      // page (if open) is being left, and a later visit finds it gone.
      await Promise.all(
        [adminSeekerQueryKey(id), adminSeekerJobsQueryKey(id)].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey, refetchType: "none" }),
        ),
      );
      await invalidateSeekerData(queryClient);
    },
  });
};
