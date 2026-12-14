import { detailsFromPayload, type CreateJobPayload } from "../../client";
import { isUsStateCode } from "../../../utils/usStates";
import {
  adminClosePolicy,
  ADMIN_JOB_NOTE_MAX_LENGTH,
  ADMIN_JOB_NOTE_MIN_LENGTH,
  canAdminPauseJob,
  canAdminResumeJob,
  canDeleteJob,
  canEditJobRequirements,
  canEditJobText,
  closureReasonNeedsNote,
} from "../adminJobPolicies";
import { seekerPendingReason } from "../seekerPolicies";
import {
  AdminDataError,
  type AdminJob,
  type AdminJobLogEntry,
  type AdminJobTextPayload,
  type CloseAdminJobPayload,
  type CreateAdminJobPayload,
  type DecideJobClosurePayload,
} from "../types";
import { adminSampleData } from "./mockStore";
import { mockJobId, mockUuid } from "./mockUtils";
import { loadSampleChanges, saveSampleChanges } from "./sampleChanges";
import { recipientIdFor } from "./seekers";

/**
 * What admins do with jobs in the sample data — what the admin API will
 * do. Every action checks `adminJobPolicies.ts` (the screens only offer
 * what is allowed, the service refuses the rest) and validates like the
 * API, so the screens meet the same errors the backend will send.
 */

/** Mirrors the API (`apps/api/src/seeker/jobs/jobs.validation.ts`). */
const TITLE_LENGTH = { min: 5, max: 100 };
const DESCRIPTION_LENGTH = { min: 20, max: 2000 };
const ZIP_REGEX = /^\d{5}(-\d{4})?$/;

const invalid = (message: string) =>
  new AdminDataError("VALIDATION_ERROR", message);

const notAllowed = (message: string) =>
  new AdminDataError("JOB_ACTION_NOT_ALLOWED", message);

const findJob = (jobId: string): AdminJob => {
  const job = adminSampleData().jobs.find((item) => item.jobId === jobId);
  if (!job) throw new AdminDataError("NOT_FOUND", "This job does not exist.");
  return job;
};

const checkText = ({ title, description }: AdminJobTextPayload) => {
  const cleanTitle = title.trim();
  const cleanDescription = description.trim();
  if (
    cleanTitle.length < TITLE_LENGTH.min ||
    cleanTitle.length > TITLE_LENGTH.max
  ) {
    throw invalid(
      `The title needs ${TITLE_LENGTH.min}–${TITLE_LENGTH.max} characters.`,
    );
  }
  if (
    cleanDescription.length < DESCRIPTION_LENGTH.min ||
    cleanDescription.length > DESCRIPTION_LENGTH.max
  ) {
    throw invalid(
      `The description needs ${DESCRIPTION_LENGTH.min}–${DESCRIPTION_LENGTH.max} characters.`,
    );
  }
  return { title: cleanTitle, description: cleanDescription };
};

const checkPost = (payload: CreateJobPayload) => {
  const text = checkText(payload);
  if (
    !payload.city.trim() ||
    !isUsStateCode(payload.state) ||
    !ZIP_REGEX.test(payload.postalCode.trim())
  ) {
    throw invalid("Please enter the city, state and ZIP code of the job.");
  }
  if (payload.details.careTasks.length === 0) {
    throw invalid("Please choose what the caregiver should help with.");
  }
  return {
    ...text,
    city: payload.city.trim(),
    state: payload.state,
    postalCode: payload.postalCode.trim(),
    details: detailsFromPayload(payload.details),
  };
};

/** A note for the client: optional unless `required`, always bounded. */
const checkNote = (note: string | null, required: boolean): string | null => {
  const text = note?.trim() ?? "";
  if (!text) {
    if (required) {
      throw invalid(
        "Please add a note for the client explaining the decision.",
      );
    }
    return null;
  }
  if (text.length < ADMIN_JOB_NOTE_MIN_LENGTH) {
    throw invalid(
      `Please write at least ${ADMIN_JOB_NOTE_MIN_LENGTH} characters.`,
    );
  }
  if (text.length > ADMIN_JOB_NOTE_MAX_LENGTH) {
    throw invalid(
      `Please keep it under ${ADMIN_JOB_NOTE_MAX_LENGTH} characters.`,
    );
  }
  return text;
};

const logEntry = (
  action: AdminJobLogEntry["action"],
  at: string,
  extra: Partial<Pick<AdminJobLogEntry, "reason" | "note">> = {},
): AdminJobLogEntry => ({
  at,
  action,
  reason: extra.reason ?? null,
  note: extra.note ?? null,
});

/** Stores a created or changed job. */
const writeJob = (job: AdminJob, created: boolean) => {
  const changes = loadSampleChanges();
  const createdIndex = changes.jobs.created.findIndex(
    (item) => item.jobId === job.jobId,
  );
  if (created) {
    changes.jobs.created.push(job);
  } else if (createdIndex >= 0) {
    changes.jobs.created[createdIndex] = job;
  } else {
    changes.jobs.updated[job.jobId] = job;
  }
  saveSampleChanges(changes);
};

/** Applies a change to a job and returns it as stored. */
const changeJob = (
  jobId: string,
  change: (job: AdminJob, now: string) => AdminJob,
): AdminJob => {
  const now = new Date().toISOString();
  writeJob(change(findJob(jobId), now), false);
  return findJob(jobId);
};

/**
 * Archives a running job (closed): nobody is linked to it any more — the
 * caregiver, the offer and open billing belong to running jobs only.
 */
const archived = (job: AdminJob, now: string): AdminJob => ({
  ...job,
  status: "closed",
  closedAt: now,
  pausedAt: null,
  offer: null,
  caregiver: null,
  billing: null,
  hiredProviderId: null,
  offeredProviderId: null,
});

/** Posts a job for a client, like they would (status `open`). */
export const createSampleJob = (payload: CreateAdminJobPayload): AdminJob => {
  const seeker = adminSampleData().seekers.find(
    (item) => item.id === payload.seekerId,
  );
  if (!seeker) {
    throw new AdminDataError("NOT_FOUND", "This client does not exist.");
  }
  if (seekerPendingReason(seeker)) {
    throw new AdminDataError(
      "CLIENT_CANNOT_POST",
      "This client has not finished or confirmed their registration yet, so jobs cannot be posted for them.",
    );
  }
  const post = checkPost(payload);
  const now = new Date().toISOString();
  const recipient = seeker.onboarding.careRecipient;
  const job: AdminJob = {
    jobId: mockJobId(`created:${now}:${Math.random()}`),
    id: mockUuid(`job:created:${now}:${Math.random()}`),
    status: "open",
    ...post,
    postedAt: now,
    pipeline: {
      recommended: 0,
      applied: 0,
      newApplicants: 0,
      interviewing: 0,
    },
    unreadMessages: 0,
    offer: null,
    caregiver: null,
    billing: null,
    pausedAt: null,
    editedAt: null,
    closureRequest: null,
    closedAt: null,
    seeker: {
      id: seeker.id,
      name: seeker.name,
      surname: seeker.surname,
      email: seeker.email,
    },
    careRecipient: recipient
      ? {
          id: recipientIdFor(seeker.id),
          name: recipient.name,
          surname: recipient.surname,
        }
      : null,
    hiredProviderId: null,
    offeredProviderId: null,
    adminLog: [logEntry("created", now)],
  };
  writeJob(job, true);
  return findJob(job.jobId);
};

/** The whole post: text, place and requirements (open or paused jobs). */
export const updateSampleJob = (
  jobId: string,
  payload: CreateJobPayload,
): AdminJob =>
  changeJob(jobId, (job, now) => {
    if (!canEditJobRequirements(job)) {
      throw notAllowed(
        "The requirements of this job are locked. Only its title and description can change.",
      );
    }
    return {
      ...job,
      ...checkPost(payload),
      editedAt: now,
      adminLog: [...job.adminLog, logEntry("edited", now)],
    };
  });

/** The post's text only (any job that is not finished). */
export const updateSampleJobText = (
  jobId: string,
  payload: AdminJobTextPayload,
): AdminJob =>
  changeJob(jobId, (job, now) => {
    if (!canEditJobText(job)) {
      throw notAllowed("Finished jobs can no longer be changed.");
    }
    return {
      ...job,
      ...checkText(payload),
      editedAt: now,
      adminLog: [...job.adminLog, logEntry("edited", now)],
    };
  });

export const pauseSampleJob = (jobId: string, note: string | null): AdminJob =>
  changeJob(jobId, (job, now) => {
    if (!canAdminPauseJob(job)) {
      throw notAllowed("Only open jobs can be paused.");
    }
    return {
      ...job,
      status: "paused",
      pausedAt: now,
      adminLog: [
        ...job.adminLog,
        logEntry("paused", now, { note: checkNote(note, false) }),
      ],
    };
  });

export const resumeSampleJob = (jobId: string): AdminJob =>
  changeJob(jobId, (job, now) => {
    if (!canAdminResumeJob(job)) {
      throw notAllowed("This job is not paused.");
    }
    return {
      ...job,
      status: "open",
      pausedAt: null,
      adminLog: [...job.adminLog, logEntry("resumed", now)],
    };
  });

/** Closes a running job directly (admins approve closures themselves). */
export const closeSampleJob = (
  jobId: string,
  { reason, note }: CloseAdminJobPayload,
): AdminJob =>
  changeJob(jobId, (job, now) => {
    const policy = adminClosePolicy(job);
    if (policy === "decide_request") {
      throw notAllowed(
        "The client asked to close this job: approve or decline their request instead.",
      );
    }
    if (policy === "not_allowed") {
      throw notAllowed("This job is already finished.");
    }
    const checkedNote = checkNote(note, closureReasonNeedsNote(reason));
    return {
      ...archived(job, now),
      adminLog: [
        ...job.adminLog,
        logEntry("closed", now, { reason, note: checkedNote }),
      ],
    };
  });

/** Approves (the job is closed) or declines (it keeps running) a request. */
export const decideSampleJobClosure = (
  jobId: string,
  { decision, note }: DecideJobClosurePayload,
): AdminJob =>
  changeJob(jobId, (job, now) => {
    if (adminClosePolicy(job) !== "decide_request" || !job.closureRequest) {
      throw notAllowed("There is no closure request waiting for a decision.");
    }
    const checkedNote = checkNote(note, decision === "decline");
    if (decision === "approve") {
      return {
        ...archived(job, now),
        closureRequest: { ...job.closureRequest, state: "approved" },
        adminLog: [
          ...job.adminLog,
          logEntry("closure_approved", now, { note: checkedNote }),
        ],
      };
    }
    return {
      ...job,
      closureRequest: { ...job.closureRequest, state: "declined" },
      adminLog: [
        ...job.adminLog,
        logEntry("closure_declined", now, { note: checkedNote }),
      ],
    };
  });

/** Deletes a job for good (soft delete, `jobs.deletedAt`). */
export const deleteSampleJob = (jobId: string): void => {
  const job = findJob(jobId);
  if (!canDeleteJob(job)) {
    throw new AdminDataError(
      "DELETE_BLOCKED",
      "Candidates or a caregiver are involved. Close the job before deleting it.",
    );
  }
  const changes = loadSampleChanges();
  const createdIndex = changes.jobs.created.findIndex(
    (item) => item.jobId === jobId,
  );
  if (createdIndex >= 0) {
    changes.jobs.created.splice(createdIndex, 1);
  } else {
    delete changes.jobs.updated[jobId];
    changes.jobs.deleted.push(jobId);
  }
  saveSampleChanges(changes);
};
