import { generatePath } from "react-router-dom";
import { ADMIN_ROUTE_PATHS, AdminRoute } from "../../../../routes/enums";
import {
  EMPTY_CLIENT_FILTERS,
  withClientFilters,
  type ClientFilters,
} from "./clientsTable";

/** Every client account has its own page, `/clients/<users.id>`. */
export const clientPath = (clientId: string): string =>
  generatePath(ADMIN_ROUTE_PATHS[AdminRoute.ClientDetails], { clientId });

export const editClientPath = (clientId: string): string =>
  generatePath(ADMIN_ROUTE_PATHS[AdminRoute.EditClient], { clientId });

export const clientCareNeedsPath = (clientId: string): string =>
  generatePath(ADMIN_ROUTE_PATHS[AdminRoute.ClientCareNeeds], { clientId });

export const CLIENTS_PATH = ADMIN_ROUTE_PATHS[AdminRoute.Clients];

/** The clients list with `filters` applied (what the dashboard links to). */
export const clientsListPath = (filters: Partial<ClientFilters>): string => {
  const params = withClientFilters(new URLSearchParams(), {
    ...EMPTY_CLIENT_FILTERS,
    ...filters,
  });
  const query = params.toString();
  return query ? `${CLIENTS_PATH}?${query}` : CLIENTS_PATH;
};
export const NEW_CLIENT_PATH = ADMIN_ROUTE_PATHS[AdminRoute.NewClient];
