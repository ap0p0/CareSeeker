import { generatePath } from "react-router-dom";
import { ADMIN_ROUTE_PATHS, AdminRoute } from "../../../../routes/enums";
import {
  DEFAULT_JOB_FILTERS,
  withJobFilters,
  type JobFilters,
} from "./jobsTable";

/** Every job has its own page, `/open-jobs/<jobId>` (the public id). */
export const jobPath = (jobId: string): string =>
  generatePath(ADMIN_ROUTE_PATHS[AdminRoute.JobDetails], { jobId });

export const editJobPath = (jobId: string): string =>
  generatePath(ADMIN_ROUTE_PATHS[AdminRoute.EditJob], { jobId });

/** New job; `clientId` preselects the client (e.g. from their page). */
export const newJobPath = (clientId?: string): string =>
  clientId
    ? `${ADMIN_ROUTE_PATHS[AdminRoute.NewJob]}?client=${encodeURIComponent(clientId)}`
    : ADMIN_ROUTE_PATHS[AdminRoute.NewJob];

export const JOBS_PATH = ADMIN_ROUTE_PATHS[AdminRoute.OpenJobs];

/** The jobs list with `filters` applied (what the dashboard links to). */
export const jobsListPath = (filters: Partial<JobFilters>): string => {
  const params = withJobFilters(new URLSearchParams(), {
    ...DEFAULT_JOB_FILTERS,
    ...filters,
  });
  const query = params.toString();
  return query ? `${JOBS_PATH}?${query}` : JOBS_PATH;
};
