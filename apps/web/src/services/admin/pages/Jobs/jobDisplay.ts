import type { ChipProps } from "@mui/material";
import type {
  AdminJobClosureReason,
  AdminJobLogEntry,
} from "../../../../queries/admin";
import { ADMIN_JOB_CLOSURE_REASONS } from "../../../../queries/admin";
import type { JobPostStatus } from "../../../../queries/client";
import { JOB_CLOSURE_REASONS } from "../../../../queries/client";

/**
 * How jobs read in the admin app. Labels are the client app's; the hints
 * describe the status for an admin (the client app's speak to the seeker).
 */
export const JOB_STATUS_META: Record<
  JobPostStatus,
  { label: string; color: ChipProps["color"]; hint: string }
> = {
  open: {
    label: "Open",
    color: "success",
    hint: "Caregivers can find the job and apply.",
  },
  interviewing: {
    label: "Interviewing",
    color: "info",
    hint: "The client is talking to candidates.",
  },
  offer_sent: {
    label: "Offer sent",
    color: "secondary",
    hint: "Waiting for the caregiver to accept the client's offer.",
  },
  hired: {
    label: "Hired",
    color: "primary",
    hint: "A caregiver is working on this job.",
  },
  paused: {
    label: "Paused",
    color: "warning",
    hint: "Hidden from caregivers until it is resumed.",
  },
  completed: { label: "Completed", color: "default", hint: "Finished." },
  cancelled: { label: "Cancelled", color: "default", hint: "Cancelled." },
  closed: {
    label: "Closed",
    color: "default",
    hint: "Closed and moved to the archive.",
  },
};

/** Labels only (tables, lists, CSV). */
export const JOB_STATUS_LABELS = Object.fromEntries(
  Object.entries(JOB_STATUS_META).map(([status, meta]) => [status, meta.label]),
) as Record<JobPostStatus, string>;

/** Filter order on the open jobs page. */
export const JOB_STATUS_ORDER: JobPostStatus[] = [
  "open",
  "interviewing",
  "offer_sent",
  "hired",
  "paused",
  "completed",
  "cancelled",
  "closed",
];

export const adminClosureReasonLabel = (reason: AdminJobClosureReason) =>
  ADMIN_JOB_CLOSURE_REASONS.find((option) => option.value === reason)?.label ??
  reason;

/** The reason a client gave when asking to close a job. */
export const clientClosureReasonLabel = (reason: string) =>
  JOB_CLOSURE_REASONS.find((option) => option.value === reason)?.label ??
  reason;

export const ADMIN_LOG_LABELS: Record<AdminJobLogEntry["action"], string> = {
  created: "An admin posted the job for the client",
  edited: "An admin edited the job post",
  paused: "An admin paused the job",
  resumed: "An admin resumed the job",
  closed: "An admin closed the job",
  closure_approved: "An admin approved the closure request",
  closure_declined: "An admin declined the closure request",
};
