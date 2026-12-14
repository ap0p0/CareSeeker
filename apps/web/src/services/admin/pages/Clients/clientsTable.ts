import {
  localDay,
  type AdminClientRow,
  type SeekerAccountStatus,
} from "../../../../queries/admin";
import { downloadCsv } from "../../utils/csv";
import { CLIENT_STATUS_META } from "./clientDisplay";

export const FILTER_ALL = "all" as const;

export type ClientStatusFilter = typeof FILTER_ALL | SeekerAccountStatus;
export type ClientAccountFilter = typeof FILTER_ALL | AdminClientRow["careFor"];

export type ClientFilters = {
  search: string;
  status: ClientStatusFilter;
  account: ClientAccountFilter;
};

export const EMPTY_CLIENT_FILTERS: ClientFilters = {
  search: "",
  status: FILTER_ALL,
  account: FILTER_ALL,
};

// The filters live in the URL (`?q=&status=&account=`), so the dashboard
// can link to a filtered list and coming back restores the view.
const SEARCH_PARAM = "q";
const STATUS_PARAM = "status";
const ACCOUNT_PARAM = "account";
const STATUSES = ["active", "inactive", "pending"] as const;

export const parseClientFilters = (params: URLSearchParams): ClientFilters => {
  const status = params.get(STATUS_PARAM) as SeekerAccountStatus | null;
  const account = params.get(ACCOUNT_PARAM);
  return {
    search: params.get(SEARCH_PARAM) ?? "",
    status: status && STATUSES.includes(status) ? status : FILTER_ALL,
    account: account === "self" || account === "other" ? account : FILTER_ALL,
  };
};

/** `params` with the filters applied (defaults are left out of the URL). */
export const withClientFilters = (
  params: URLSearchParams,
  filters: ClientFilters,
): URLSearchParams => {
  const next = new URLSearchParams(params);
  for (const [param, value, empty] of [
    [SEARCH_PARAM, filters.search.trim(), ""],
    [STATUS_PARAM, filters.status, FILTER_ALL],
    [ACCOUNT_PARAM, filters.account, FILTER_ALL],
  ] as const) {
    if (value === empty) next.delete(param);
    else next.set(param, value);
  }
  return next;
};

/** Search matches name, email, who the account is for, location and id. */
export function filterClientRows(
  rows: AdminClientRow[],
  { search, status, account }: ClientFilters,
): AdminClientRow[] {
  const q = search.trim().toLowerCase();
  return rows.filter((row) => {
    if (status !== FILTER_ALL && row.status !== status) return false;
    if (account !== FILTER_ALL && row.careFor !== account) return false;
    if (!q) return true;
    return [row.name, row.email, row.account, row.location, row.id].some(
      (value) => value.toLowerCase().includes(q),
    );
  });
}

export function exportClientsCsv(rows: AdminClientRow[], filename: string) {
  const headers = [
    "ID",
    "Name",
    "Email",
    "Account",
    "Location",
    "Status",
    "Active jobs",
    "Total jobs",
    "Joined",
  ];
  const body = rows.map((row) => [
    row.id,
    row.name,
    row.email,
    row.account,
    row.location,
    CLIENT_STATUS_META[row.status].label,
    String(row.activeJobs),
    String(row.totalJobs),
    localDay(row.joinedAt),
  ]);
  downloadCsv(filename, headers, body);
}
