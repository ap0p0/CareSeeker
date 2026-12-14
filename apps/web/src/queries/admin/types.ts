import type {
  CareRecipientPayload,
  ClientJobOverview,
  CreateJobPayload,
  JobPostStatus,
  RegistrantRelationship,
  SeekerOnboardingStatus,
} from "../client";
import type {
  ProviderGender,
  ProviderOverview,
  ProviderProfileAddress,
} from "../provider";

// ─── Domain objects (what admin screens read) ────────────────────────────────
//
// The admin sees the same objects the client and provider apps work with, so
// these reuse their types instead of inventing parallel ones:
//
// - a job is the seeker's `ClientJobOverview` (the API `Job` fields plus the
//   hiring overlay: pipeline, offer, caregiver, billing, closure request),
//   plus who it belongs to;
// - a seeker (client) is their `users` row plus `GET /seeker/onboarding`;
// - a provider is their `users` row plus `GET /provider/overview`.
//
// Only sample data exists for now (`mock/`); the API has no admin data
// endpoints yet. The table rows further down are derived from these
// (`rows.ts`).

/** A person referenced from another object (name as stored on `users`). */
export type AdminPersonRef = {
  id: string;
  name: string;
  surname: string;
};

/** Mirrors the API `ProviderVerificationStatus` enum (`users`), set by admins. */
export type ProviderVerificationStatus = "pending" | "approved" | "rejected";

/** Why an admin closed a job (shown to the client). */
export type AdminJobClosureReason =
  | "client_request"
  | "policy_violation"
  | "duplicate"
  | "inactive"
  | "other";

/** Something an admin did on a job (its admin history). */
export type AdminJobLogEntry = {
  /** ISO date-time */
  at: string;
  action:
    | "created"
    | "edited"
    | "paused"
    | "resumed"
    | "closed"
    | "closure_approved"
    | "closure_declined";
  /** Closing: why. */
  reason: AdminJobClosureReason | null;
  /** Optional note (shown to the client for closures and declines). */
  note: string | null;
};

export type AdminJob = ClientJobOverview & {
  /** The account holder who posted the job (`jobs.seekerId`). */
  seeker: AdminPersonRef & { email: string };
  /**
   * The person receiving care (`jobs.careRecipientId`); `null` for accounts
   * registered for oneself.
   */
  careRecipient: AdminPersonRef | null;
  /** The provider working on (`hired`) or who finished (`completed`) the job. */
  hiredProviderId: string | null;
  /** `offer_sent` only: the provider the offer went to. */
  offeredProviderId: string | null;
  /** What admins did on the job, oldest first. */
  adminLog: AdminJobLogEntry[];
};

/** Job counts of a seeker or provider, derived from the jobs. */
export type AdminJobCounts = {
  /** Every job, finished ones included. */
  total: number;
  /** Not finished (open, interviewing, offer sent, hired, paused). */
  active: number;
  /** Completed, cancelled or closed. */
  finished: number;
};

/** A care seeker (client) account. */
export type AdminSeeker = {
  /** `users.id` */
  id: string;
  email: string;
  name: string;
  surname: string;
  /** E.164 US number: the registrant's (on-behalf); `null` when not collected. */
  phone: string | null;
  /** ISO date-time */
  createdAt: string;
  updatedAt: string;
  /**
   * Exactly `GET /seeker/onboarding`: registrant, care recipient and care
   * preferences for on-behalf accounts (`careFor: "other"`), and where the
   * registration stands (`completedAt`, `profileConfirmedAt`).
   */
  onboarding: SeekerOnboardingStatus;
  /**
   * Where care takes place: the care recipient's city / state (on-behalf) or
   * the seeker's own location (self); `null` while unknown.
   */
  location: { city: string; state: string } | null;
  jobs: AdminJobCounts;
};

/** A care provider account. */
export type AdminProvider = ProviderOverview & {
  /** `users.providerVerificationStatus` */
  verificationStatus: ProviderVerificationStatus;
  /** Average review (0–5); `null` without reviews. */
  rating: number | null;
  reviewCount: number;
  /** Jobs they are hired on (`active`) or finished (`finished`). */
  jobs: AdminJobCounts;
};

// ─── Changes (what admin forms send) ─────────────────────────────────────────
//
// Shaped like the future admin API: the service validates them again and
// answers with `AdminDataError` codes, so the screens already handle what
// the backend will send.

type AdminSeekerAccountFields = {
  name: string;
  surname: string;
  /** The sign-in email (`users.email`); unique across all accounts. */
  email: string;
};

/**
 * Creates or updates a seeker (client) account. `careFor` is chosen when the
 * account is created and cannot change afterwards. There is no password:
 * the client sets it from their invitation.
 */
export type SaveAdminSeekerPayload =
  | (AdminSeekerAccountFields & {
      careFor: "self";
      /** Where they live (care takes place there). */
      location: { city: string; state: string };
    })
  | (AdminSeekerAccountFields & {
      careFor: "other";
      /** E.164 US number of the account holder (registrant). */
      phone: string;
      relationship: RegistrantRelationship;
      relationshipOther: string | null;
      /**
       * The person who needs care (`PUT /seeker/care-recipient`). `null`
       * leaves it as it is — allowed only while the account has none.
       */
      careRecipient: CareRecipientPayload | null;
    });

/**
 * Creates or updates a provider account: onboarding step 1 (personal
 * information) plus the verification admins decide on. Services, work
 * preferences and documents are saved on their own (the provider app's
 * steps 2–4). There is no password: the provider sets it from their
 * invitation.
 */
export type SaveAdminProviderPayload = {
  name: string;
  surname: string;
  /** The sign-in email (`users.email`); unique across all accounts. */
  email: string;
  /** `YYYY-MM-DD` */
  dateOfBirth: string;
  gender: ProviderGender | null;
  /** E.164 US number. */
  phone: string;
  address: ProviderProfileAddress;
  /** `users.providerVerificationStatus`; only admins set it. */
  verificationStatus: ProviderVerificationStatus;
};

/** A job posted by an admin for a client (`POST /seeker/jobs` for them). */
export type CreateAdminJobPayload = CreateJobPayload & {
  /** The client (`users.id`) the job is for. */
  seekerId: string;
};

/** The post's text only — what admins may fix on any running job. */
export type AdminJobTextPayload = { title: string; description: string };

export type CloseAdminJobPayload = {
  reason: AdminJobClosureReason;
  note: string | null;
};

/** Answer to a client's request to close a job. */
export type DecideJobClosurePayload = {
  decision: "approve" | "decline";
  /** Shown to the client; required when declining. */
  note: string | null;
};

export type AdminDataErrorCode =
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "EMAIL_TAKEN"
  /** `careFor` cannot change after the account is created. */
  | "ACCOUNT_TYPE_LOCKED"
  /** Care needs need the person who needs care first. */
  | "CARE_RECIPIENT_MISSING"
  /** Jobs in motion (interviewing, offer sent, hired) block a deletion. */
  | "DELETE_BLOCKED"
  /** The job's status does not allow this action (see `adminJobPolicies`). */
  | "JOB_ACTION_NOT_ALLOWED"
  /** Only confirmed clients can have jobs posted for them. */
  | "CLIENT_CANNOT_POST";

export class AdminDataError extends Error {
  code: AdminDataErrorCode;

  constructor(code: AdminDataErrorCode, message: string) {
    super(message);
    this.name = "AdminDataError";
    this.code = code;
  }
}

// ─── Table rows ──────────────────────────────────────────────────────────────

/** A row of the clients table (`rows.ts`). */
export type AdminClientRow = {
  /** `users.id` */
  id: string;
  /** "Name Surname" */
  name: string;
  email: string;
  careFor: "self" | "other";
  /** "For themselves" or "For Walter Carter". */
  account: string;
  /** "Denver, CO" or "—". */
  location: string;
  status: "active" | "inactive" | "pending";
  activeJobs: number;
  totalJobs: number;
  /** ISO date-time the account was created. */
  joinedAt: string;
};

/** A row of the care providers table (`rows.ts`). */
export type AdminProviderRow = {
  /** `users.id` */
  id: string;
  /** "Name Surname" */
  name: string;
  email: string;
  verificationStatus: ProviderVerificationStatus;
  /** "HHA · Elderly care", or "—" before the services are filled in. */
  specialty: string;
  /** "Denver, CO" or "—". */
  location: string;
  /** 0–100 (`GET /provider/overview`). */
  completion: number;
  activeJobs: number;
  totalJobs: number;
  /** ISO date-time the account was created. */
  joinedAt: string;
};

/** A row of the open jobs table (`rows.ts`). */
export type AdminJobRow = {
  /** Public job id (`jobId`). */
  id: string;
  title: string;
  /** The client's "Name Surname" and `users.id`. */
  client: string;
  clientId: string;
  /** "Weekly · Mon, Wed, Fri · ~12 h/week" */
  schedule: string;
  /** "Denver, CO" */
  location: string;
  status: JobPostStatus;
  /** A client asked an admin to close it. */
  closureRequested: boolean;
  /** A hired job's invoice is overdue. */
  paymentOverdue: boolean;
  /** Hired caregiver (or the one holding the offer) and their `users.id`. */
  caregiver: string | null;
  caregiverId: string | null;
  /** "$32/hr", "$120 fixed", "No budget" */
  budget: string;
  /** ISO date-time */
  postedAt: string;
};

export type AdminPaymentRow = {
  id: string;
  paidAt: string;
  amountCents: number;
  currency: string;
  payer: string;
  payee: string;
  status: "completed" | "pending" | "failed";
};

export type AdminReportRow = {
  id: string;
  name: string;
  category: string;
  generatedAt: string;
  status: "ready" | "scheduled" | "failed";
};
