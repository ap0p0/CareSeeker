import {
  jobBudgetLabel,
  localDay,
  type AdminJob,
  type AdminJobRow,
} from "../../../../queries/admin";
import { isFinishedJob, type JobPostStatus } from "../../../../queries/client";
import { scheduleLabel } from "../../../client/pages/OpenJobs/jobOverviewDisplay";
import { downloadCsv } from "../../utils/csv";
import { JOB_STATUS_LABELS } from "./jobDisplay";

/** A job as a row of the open jobs table. */
export const toJobRow = (job: AdminJob): AdminJobRow => {
  const caregiver = job.caregiver?.name ?? job.offer?.caregiverName ?? null;
  return {
    id: job.jobId,
    title: job.title,
    client: `${job.seeker.name} ${job.seeker.surname}`,
    clientId: job.seeker.id,
    schedule: scheduleLabel(job),
    location: `${job.city}, ${job.state}`,
    status: job.status,
    closureRequested: job.closureRequest?.state === "pending",
    paymentOverdue: job.billing?.state === "overdue",
    caregiver,
    caregiverId: caregiver
      ? (job.hiredProviderId ?? job.offeredProviderId)
      : null,
    budget: jobBudgetLabel(job),
    postedAt: job.postedAt,
  };
};

/** `active`: everything not finished (the default — "open jobs"). */
export type JobStatusFilter = "active" | "all" | JobPostStatus;
export type JobAttentionFilter =
  | "all"
  | "closure_requested"
  | "payment_overdue";

export type JobFilters = {
  search: string;
  status: JobStatusFilter;
  attention: JobAttentionFilter;
};

export const DEFAULT_JOB_FILTERS: JobFilters = {
  search: "",
  status: "active",
  attention: "all",
};

// The filters live in the URL (`?q=&status=&attention=`), so the dashboard
// can link to a filtered list and coming back restores the view. The
// default ("running jobs") stays out of the URL.
const SEARCH_PARAM = "q";
const STATUS_PARAM = "status";
const ATTENTION_PARAM = "attention";
const STATUS_VALUES: JobStatusFilter[] = [
  "active",
  "all",
  "open",
  "interviewing",
  "offer_sent",
  "hired",
  "paused",
  "completed",
  "cancelled",
  "closed",
];

export const parseJobFilters = (params: URLSearchParams): JobFilters => {
  const status = params.get(STATUS_PARAM) as JobStatusFilter | null;
  const attention = params.get(ATTENTION_PARAM);
  return {
    search: params.get(SEARCH_PARAM) ?? "",
    status: status && STATUS_VALUES.includes(status) ? status : "active",
    attention:
      attention === "closure_requested" || attention === "payment_overdue"
        ? attention
        : "all",
  };
};

/** `params` with the filters applied (defaults are left out of the URL). */
export const withJobFilters = (
  params: URLSearchParams,
  filters: JobFilters,
): URLSearchParams => {
  const next = new URLSearchParams(params);
  for (const [param, value, empty] of [
    [SEARCH_PARAM, filters.search.trim(), ""],
    [STATUS_PARAM, filters.status, "active"],
    [ATTENTION_PARAM, filters.attention, "all"],
  ] as const) {
    if (value === empty) next.delete(param);
    else next.set(param, value);
  }
  return next;
};

/** Search matches title, client, caregiver, location and the job id. */
export function filterJobRows(
  rows: AdminJobRow[],
  { search, status, attention }: JobFilters,
): AdminJobRow[] {
  const q = search.trim().toLowerCase();
  return rows.filter((row) => {
    if (status === "active" && isFinishedJob(row)) return false;
    if (status !== "active" && status !== "all" && row.status !== status) {
      return false;
    }
    if (attention === "closure_requested" && !row.closureRequested) {
      return false;
    }
    if (attention === "payment_overdue" && !row.paymentOverdue) return false;
    if (!q) return true;
    return [row.title, row.client, row.caregiver ?? "", row.location, row.id]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}

export function exportJobsCsv(rows: AdminJobRow[], filename: string) {
  const headers = [
    "Job ID",
    "Title",
    "Client",
    "Schedule",
    "Location",
    "Status",
    "Closure requested",
    "Payment overdue",
    "Caregiver",
    "Budget",
    "Posted",
  ];
  const body = rows.map((row) => [
    row.id,
    row.title,
    row.client,
    row.schedule,
    row.location,
    JOB_STATUS_LABELS[row.status],
    row.closureRequested ? "yes" : "no",
    row.paymentOverdue ? "yes" : "no",
    row.caregiver ?? "",
    row.budget,
    localDay(row.postedAt),
  ]);
  downloadCsv(filename, headers, body);
}
