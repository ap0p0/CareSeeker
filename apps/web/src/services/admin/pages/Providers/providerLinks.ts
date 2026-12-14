import { generatePath } from "react-router-dom";
import { ADMIN_ROUTE_PATHS, AdminRoute } from "../../../../routes/enums";
import {
  EMPTY_PROVIDER_FILTERS,
  withProviderFilters,
  type ProviderFilters,
} from "./providersTable";

/** Every provider account has its own page, `/care-providers/<users.id>`. */
export const providerPath = (providerId: string): string =>
  generatePath(ADMIN_ROUTE_PATHS[AdminRoute.ProviderDetails], { providerId });

export const editProviderPath = (providerId: string): string =>
  generatePath(ADMIN_ROUTE_PATHS[AdminRoute.EditProvider], { providerId });

/** Onboarding step 2: services & job interests. */
export const providerServicesPath = (providerId: string): string =>
  generatePath(ADMIN_ROUTE_PATHS[AdminRoute.ProviderServices], { providerId });

/** Onboarding step 4: availability & work preferences. */
export const providerAvailabilityPath = (providerId: string): string =>
  generatePath(ADMIN_ROUTE_PATHS[AdminRoute.ProviderAvailability], {
    providerId,
  });

export const PROVIDERS_PATH = ADMIN_ROUTE_PATHS[AdminRoute.CareProviders];

/** The providers list with `filters` applied (what the dashboard links to). */
export const providersListPath = (
  filters: Partial<ProviderFilters>,
): string => {
  const params = withProviderFilters(new URLSearchParams(), {
    ...EMPTY_PROVIDER_FILTERS,
    ...filters,
  });
  const query = params.toString();
  return query ? `${PROVIDERS_PATH}?${query}` : PROVIDERS_PATH;
};
export const NEW_PROVIDER_PATH = ADMIN_ROUTE_PATHS[AdminRoute.NewProvider];
