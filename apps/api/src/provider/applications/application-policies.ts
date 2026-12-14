import { ConflictException } from '@nestjs/common';
import {
  JobApplicationStatus,
  JobStatus,
} from '../../../generated/prisma/client.js';

/**
 * What a provider may do with an application. The provider app checks the
 * same rules before sending and its demo mock enforces them with the same
 * refusal codes (`apps/web/src/queries/provider/applications.ts`):
 *
 * - apply — only to an `OPEN` job, and only once at a time (no existing
 *   `APPLIED` row for the pair);
 * - cancel — only an `APPLIED` application (no application, or already
 *   cancelled, is a no-op the caller should not have offered).
 *
 * Applying again after a cancellation is allowed (it reactivates the same
 * row) — cancelling is a withdrawal, not a one-time, irreversible decision.
 *
 * Every refusal is a `409` with a code and a message the client can show.
 */

const conflict = (code: string, message: string) =>
  new ConflictException({ code, message });

export function assertJobAcceptsApplications(job: { status: JobStatus }) {
  if (job.status !== JobStatus.OPEN) {
    throw conflict(
      'JOB_NOT_OPEN',
      'This job is no longer accepting applications.',
    );
  }
}

export function assertCanApply(
  existing: { status: JobApplicationStatus } | null,
) {
  if (existing?.status === JobApplicationStatus.APPLIED) {
    throw conflict('ALREADY_APPLIED', 'You already applied to this job.');
  }
}

export function assertCanCancel(
  existing: { status: JobApplicationStatus } | null,
) {
  if (!existing || existing.status !== JobApplicationStatus.APPLIED) {
    throw conflict(
      'APPLICATION_NOT_ACTIVE',
      'You have not applied to this job.',
    );
  }
}
