import {
  CARE_SERVICE_OPTIONS,
  type ProfessionalQualification,
} from "../../utils/careOptions";
import { formatCents, labelFor } from "../../utils/formatters";
import { seekerAccountStatus } from "./seekerPolicies";
import type {
  AdminClientRow,
  AdminJob,
  AdminProvider,
  AdminProviderRow,
  AdminSeeker,
} from "./types";

/**
 * Table rows of the admin overview pages, derived from the domain objects
 * (`types.ts`). Dates are local `YYYY-MM-DD` so they read and sort well.
 */

export const localDay = (iso: string): string => {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const fullName = (person: { name: string; surname: string }) =>
  `${person.name} ${person.surname}`;

// ─── Jobs ────────────────────────────────────────────────────────────────────

/** "$32/hr", "$120 fixed", or "No budget". */
export const jobBudgetLabel = (job: AdminJob): string => {
  const { paymentType, amountCents } = job.details.budget;
  if (amountCents === null) return "No budget";
  return paymentType === "hourly"
    ? `${formatCents(amountCents)}/hr`
    : `${formatCents(amountCents)} fixed`;
};

// ─── Seekers (clients) ───────────────────────────────────────────────────────

/** Who the account is for: "For themselves", "For Walter Carter". */
export const seekerAccountLabel = (seeker: AdminSeeker): string => {
  if (seeker.onboarding.careFor === "self") return "For themselves";
  const recipient = seeker.onboarding.careRecipient;
  return recipient
    ? `For ${fullName(recipient)}`
    : "For someone else (not added yet)";
};

export const toClientRow = (seeker: AdminSeeker): AdminClientRow => ({
  id: seeker.id,
  name: fullName(seeker),
  email: seeker.email,
  careFor: seeker.onboarding.careFor,
  account: seekerAccountLabel(seeker),
  location: seeker.location
    ? `${seeker.location.city}, ${seeker.location.state}`
    : "—",
  status: seekerAccountStatus(seeker),
  activeJobs: seeker.jobs.active,
  totalJobs: seeker.jobs.total,
  joinedAt: seeker.createdAt,
});

// ─── Providers ───────────────────────────────────────────────────────────────

/**
 * Qualifications for the specialty column, most telling first, with short
 * names (the full ones are in `QUALIFICATION_OPTIONS`).
 */
const QUALIFICATION_PRIORITY: [ProfessionalQualification, string][] = [
  ["rn", "RN"],
  ["lpn_lvn", "LPN/LVN"],
  ["nursing_degree", "Nursing degree"],
  ["cna", "CNA"],
  ["hha", "HHA"],
  ["caregiver_certification", "Certified caregiver"],
  ["early_childhood_education", "Early childhood educator"],
  ["social_work", "Social work"],
  ["cpr_first_aid_certification", "CPR / First aid"],
];

/**
 * "HHA · Elderly care": the most telling qualification and the first care
 * service; "—" before step 2 of the onboarding.
 */
export const providerSpecialty = (provider: AdminProvider): string => {
  const profile = provider.serviceProfile;
  if (!profile) return "—";
  const qualification = QUALIFICATION_PRIORITY.find(([value]) =>
    profile.qualifications.includes(value),
  )?.[1];
  const service = labelFor(CARE_SERVICE_OPTIONS, profile.careServices[0]);
  return [qualification, service].filter(Boolean).join(" · ") || "—";
};

export const toProviderRow = (provider: AdminProvider): AdminProviderRow => ({
  id: provider.profile.id,
  name: fullName(provider.profile),
  email: provider.profile.email,
  verificationStatus: provider.verificationStatus,
  specialty: providerSpecialty(provider),
  location: provider.profile.address
    ? `${provider.profile.address.city}, ${provider.profile.address.state}`
    : "—",
  completion: provider.completion.percentage,
  activeJobs: provider.jobs.active,
  totalJobs: provider.jobs.total,
  joinedAt: provider.profile.createdAt,
});
