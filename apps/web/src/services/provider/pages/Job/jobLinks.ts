import type { MouseEvent } from "react";
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { PROVIDER_ROUTE_PATHS, ProviderRoute } from "../../../../routes/enums";

/** A job's own page: `/jobs/<jobId>` (the public job id). */
export const providerJobPath = (jobId: string): string =>
  PROVIDER_ROUTE_PATHS[ProviderRoute.JobDetails].replace(":jobId", jobId);

/**
 * Navigation state the open jobs list passes to a job page, so
 * "← Open jobs" returns to the same filters. A job opened in a new tab or
 * from a shared link has none and goes back to the unfiltered list.
 */
export type JobPageLocationState = { listSearch?: string } | null;

export const openJobsListPath = (state: JobPageLocationState): string =>
  `${PROVIDER_ROUTE_PATHS[ProviderRoute.OpenJobs]}${state?.listSearch ?? ""}`;

/**
 * `onClick` for links to a job from the list: remembers the list's filters
 * for "← Open jobs". They are read when clicked (not with `useLocation`),
 * so the memoized cards do not re-render at every filter change. Clicks
 * meant for a new tab or window are left to the browser.
 */
export const useOpenJobLinkClick = (jobId: string) => {
  const navigate = useNavigate();
  return useCallback(
    (event: MouseEvent<HTMLElement>) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      event.preventDefault();
      const state: JobPageLocationState = {
        listSearch: window.location.search,
      };
      navigate(providerJobPath(jobId), { state });
    },
    [jobId, navigate],
  );
};
