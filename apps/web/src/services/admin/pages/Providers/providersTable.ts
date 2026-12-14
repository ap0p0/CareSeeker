import {
  localDay,
  type AdminProviderRow,
  type ProviderVerificationStatus,
} from "../../../../queries/admin";
import { downloadCsv } from "../../utils/csv";
import { VERIFICATION_META } from "./providerDisplay";

export const FILTER_ALL = "all" as const;

export type VerificationFilter = typeof FILTER_ALL | ProviderVerificationStatus;
/** Whether the provider finished the onboarding (services + availability). */
export type OnboardingFilter = typeof FILTER_ALL | "complete" | "incomplete";

export type ProviderFilters = {
  search: string;
  verification: VerificationFilter;
  onboarding: OnboardingFilter;
};

export const EMPTY_PROVIDER_FILTERS: ProviderFilters = {
  search: "",
  verification: FILTER_ALL,
  onboarding: FILTER_ALL,
};

// The filters live in the URL (`?q=&verification=&onboarding=`), so the
// dashboard can link to a filtered list and coming back restores the view.
const SEARCH_PARAM = "q";
const VERIFICATION_PARAM = "verification";
const ONBOARDING_PARAM = "onboarding";
const VERIFICATIONS = ["approved", "pending", "rejected"] as const;

export const parseProviderFilters = (
  params: URLSearchParams,
): ProviderFilters => {
  const verification = params.get(
    VERIFICATION_PARAM,
  ) as ProviderVerificationStatus | null;
  const onboarding = params.get(ONBOARDING_PARAM);
  return {
    search: params.get(SEARCH_PARAM) ?? "",
    verification:
      verification && VERIFICATIONS.includes(verification)
        ? verification
        : FILTER_ALL,
    onboarding:
      onboarding === "complete" || onboarding === "incomplete"
        ? onboarding
        : FILTER_ALL,
  };
};

/** `params` with the filters applied (defaults are left out of the URL). */
export const withProviderFilters = (
  params: URLSearchParams,
  filters: ProviderFilters,
): URLSearchParams => {
  const next = new URLSearchParams(params);
  for (const [param, value, empty] of [
    [SEARCH_PARAM, filters.search.trim(), ""],
    [VERIFICATION_PARAM, filters.verification, FILTER_ALL],
    [ONBOARDING_PARAM, filters.onboarding, FILTER_ALL],
  ] as const) {
    if (value === empty) next.delete(param);
    else next.set(param, value);
  }
  return next;
};

/** Search matches name, email, specialty, location and id. */
export function filterProviderRows(
  rows: AdminProviderRow[],
  { search, verification, onboarding }: ProviderFilters,
  onboardingCompleteIds: Set<string>,
): AdminProviderRow[] {
  const q = search.trim().toLowerCase();
  return rows.filter((row) => {
    if (
      verification !== FILTER_ALL &&
      row.verificationStatus !== verification
    ) {
      return false;
    }
    if (onboarding !== FILTER_ALL) {
      const complete = onboardingCompleteIds.has(row.id);
      if (onboarding === "complete" ? !complete : complete) return false;
    }
    if (!q) return true;
    return [row.name, row.email, row.specialty, row.location, row.id].some(
      (value) => value.toLowerCase().includes(q),
    );
  });
}

export function exportProvidersCsv(rows: AdminProviderRow[], filename: string) {
  const headers = [
    "ID",
    "Name",
    "Email",
    "Verification",
    "Specialty",
    "Location",
    "Profile completion",
    "Active jobs",
    "Total jobs",
    "Joined",
  ];
  const body = rows.map((row) => [
    row.id,
    row.name,
    row.email,
    VERIFICATION_META[row.verificationStatus].label,
    row.specialty,
    row.location,
    `${row.completion}%`,
    String(row.activeJobs),
    String(row.totalJobs),
    localDay(row.joinedAt),
  ]);
  downloadCsv(filename, headers, body);
}
