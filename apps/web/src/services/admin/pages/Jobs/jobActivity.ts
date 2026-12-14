import type { AdminJob, AdminJobLogEntry } from "../../../../queries/admin";
import type { JobActivity, JobActivityKind } from "../../../../queries/client";
import { ADMIN_LOG_LABELS, adminClosureReasonLabel } from "./jobDisplay";

/**
 * What happened on a job, newest first, told to an admin: the client's
 * steps (from the job's dates), the hiring milestones, and what admins did
 * (`adminLog`). Shown with the client app's `ActivityCard`.
 */

const ADMIN_KIND: Record<AdminJobLogEntry["action"], JobActivityKind> = {
  created: "posted",
  edited: "edited",
  paused: "paused",
  resumed: "posted",
  closed: "closed",
  closure_approved: "closed",
  closure_declined: "closure_requested",
};

const adminText = (entry: AdminJobLogEntry): string => {
  const detail = [
    entry.reason ? adminClosureReasonLabel(entry.reason) : null,
    entry.note ? `“${entry.note}”` : null,
  ]
    .filter(Boolean)
    .join(" — ");
  return detail
    ? `${ADMIN_LOG_LABELS[entry.action]}: ${detail}`
    : ADMIN_LOG_LABELS[entry.action];
};

export const jobActivity = (job: AdminJob): JobActivity[] => {
  const client = `${job.seeker.name} ${job.seeker.surname}`;
  const byAdmin = (action: AdminJobLogEntry["action"], at: string | null) =>
    at !== null &&
    job.adminLog.some((entry) => entry.action === action && entry.at === at);
  const postedByAdmin = job.adminLog.some(
    (entry) => entry.action === "created",
  );

  const items: JobActivity[] = [];
  if (!postedByAdmin) {
    items.push({
      at: job.postedAt,
      kind: "posted",
      text: `${client} posted the job`,
    });
  }
  if (job.editedAt && !byAdmin("edited", job.editedAt)) {
    items.push({
      at: job.editedAt,
      kind: "edited",
      text: `${client} edited the job post`,
    });
  }
  if (job.offer) {
    items.push({
      at: job.offer.sentAt,
      kind: "offer",
      text: `${job.seeker.name} sent an offer to ${job.offer.caregiverName}`,
    });
  }
  if (job.caregiver) {
    items.push({
      at: new Date(`${job.caregiver.startedOn}T09:00:00`).toISOString(),
      kind: "hired",
      text: `${job.caregiver.name} started working`,
    });
  }
  if (job.billing?.paidOn) {
    items.push({
      at: new Date(`${job.billing.paidOn}T12:00:00`).toISOString(),
      kind: "payment",
      text: `${job.seeker.name} paid the caregiver`,
    });
  }
  if (job.pausedAt && !byAdmin("paused", job.pausedAt)) {
    items.push({
      at: job.pausedAt,
      kind: "paused",
      text: `${client} paused the job`,
    });
  }
  if (job.closureRequest) {
    items.push({
      at: job.closureRequest.requestedAt,
      kind: "closure_requested",
      text: `${client} asked an admin to close the job`,
    });
  }
  const closedByAdmin =
    byAdmin("closed", job.closedAt) ||
    byAdmin("closure_approved", job.closedAt);
  if (job.closedAt && !closedByAdmin) {
    items.push({
      at: job.closedAt,
      kind: "closed",
      text:
        job.closureRequest?.state === "approved"
          ? "The job was closed after the request was approved"
          : `${client} closed the job`,
    });
  }
  for (const entry of job.adminLog) {
    items.push({
      at: entry.at,
      kind: ADMIN_KIND[entry.action],
      text: adminText(entry),
    });
  }
  return items.sort((a, b) => b.at.localeCompare(a.at));
};
