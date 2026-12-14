import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type {
  ProviderServiceProfilePayload,
  ProviderWorkPreferencesPayload,
} from "../provider";
import { adminDataService } from "./adminDataService";
import {
  ADMIN_CARE_PROVIDERS_QUERY,
  ADMIN_CARESEEKERS_QUERY,
  ADMIN_CREATE_PROVIDER_MUTATION,
  ADMIN_DELETE_PROVIDER_MUTATION,
  ADMIN_OPEN_JOBS_QUERY,
  ADMIN_PROVIDER_JOBS_QUERY,
  ADMIN_PROVIDER_QUERY,
  ADMIN_SAVE_PROVIDER_SERVICE_PROFILE_MUTATION,
  ADMIN_SAVE_PROVIDER_WORK_PREFERENCES_MUTATION,
  ADMIN_SEEKER_JOBS_QUERY,
  ADMIN_UPDATE_PROVIDER_MUTATION,
} from "./keys";
import type {
  AdminDataError,
  AdminProvider,
  SaveAdminProviderPayload,
} from "./types";

/**
 * Provider accounts for the admin care providers pages: queries and the
 * create / edit / services / availability / delete mutations. They talk to
 * `adminDataService()`, so moving from the sample data to the API changes
 * nothing here.
 */

export const adminProviderQueryKey = (id: string) =>
  [...ADMIN_PROVIDER_QUERY, id] as const;
export const adminProviderJobsQueryKey = (id: string) =>
  [...ADMIN_PROVIDER_JOBS_QUERY, id] as const;

/** Every provider account (`AdminProvider`), newest first. */
export const useAdminProvidersQuery = () =>
  useQuery({
    queryKey: ADMIN_CARE_PROVIDERS_QUERY,
    queryFn: () => adminDataService().listProviders(),
  });

/** One account by `users.id`; `null` when it does not exist. */
export const useAdminProviderQuery = (id: string) =>
  useQuery({
    queryKey: adminProviderQueryKey(id),
    queryFn: () => adminDataService().getProvider(id),
  });

/** The jobs they are hired on, hold an offer for, or finished. */
export const useAdminProviderJobsQuery = (
  id: string,
  { enabled = true }: { enabled?: boolean } = {},
) =>
  useQuery({
    queryKey: adminProviderJobsQueryKey(id),
    queryFn: () => adminDataService().listProviderJobs(id),
    enabled,
  });

/**
 * After any change: the account lists and everything that shows provider
 * data (jobs name their caregiver; a client's jobs list shows it too).
 */
const invalidateProviderData = (queryClient: QueryClient) =>
  Promise.all(
    [
      ADMIN_CARE_PROVIDERS_QUERY,
      ADMIN_PROVIDER_JOBS_QUERY,
      ADMIN_OPEN_JOBS_QUERY,
      ADMIN_SEEKER_JOBS_QUERY,
      ADMIN_CARESEEKERS_QUERY,
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );

/** The saved account replaces the cached one, so its page updates at once. */
const useSaveProviderMutation = <Variables>(
  mutationKey: readonly string[],
  mutationFn: (variables: Variables) => Promise<AdminProvider>,
) => {
  const queryClient = useQueryClient();
  return useMutation<AdminProvider, AdminDataError, Variables>({
    mutationKey,
    mutationFn,
    onSuccess: async (provider) => {
      queryClient.setQueryData(
        adminProviderQueryKey(provider.profile.id),
        provider,
      );
      await invalidateProviderData(queryClient);
    },
  });
};

export const useCreateAdminProviderMutation = () =>
  useSaveProviderMutation(
    ADMIN_CREATE_PROVIDER_MUTATION,
    (payload: SaveAdminProviderPayload) =>
      adminDataService().createProvider(payload),
  );

export const useUpdateAdminProviderMutation = () =>
  useSaveProviderMutation(
    ADMIN_UPDATE_PROVIDER_MUTATION,
    ({ id, payload }: { id: string; payload: SaveAdminProviderPayload }) =>
      adminDataService().updateProvider(id, payload),
  );

export const useSaveAdminProviderServiceProfileMutation = () =>
  useSaveProviderMutation(
    ADMIN_SAVE_PROVIDER_SERVICE_PROFILE_MUTATION,
    ({ id, payload }: { id: string; payload: ProviderServiceProfilePayload }) =>
      adminDataService().saveProviderServiceProfile(id, payload),
  );

export const useSaveAdminProviderWorkPreferencesMutation = () =>
  useSaveProviderMutation(
    ADMIN_SAVE_PROVIDER_WORK_PREFERENCES_MUTATION,
    ({
      id,
      payload,
    }: {
      id: string;
      payload: ProviderWorkPreferencesPayload;
    }) => adminDataService().saveProviderWorkPreferences(id, payload),
  );

export const useDeleteAdminProviderMutation = () => {
  const queryClient = useQueryClient();
  return useMutation<{ keptJobs: number }, AdminDataError, string>({
    mutationKey: ADMIN_DELETE_PROVIDER_MUTATION,
    mutationFn: (id) => adminDataService().deleteProvider(id),
    onSuccess: async (_result, id) => {
      // The account's own queries are marked stale without refetching: its
      // page (if open) is being left, and a later visit finds it gone.
      await Promise.all(
        [adminProviderQueryKey(id), adminProviderJobsQueryKey(id)].map(
          (queryKey) =>
            queryClient.invalidateQueries({ queryKey, refetchType: "none" }),
        ),
      );
      await invalidateProviderData(queryClient);
    },
  });
};
