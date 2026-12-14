import type { CarePreferencesPayload, CreateJobPayload } from "../client";
import type {
  ProviderServiceProfilePayload,
  ProviderWorkPreferencesPayload,
} from "../provider";
import { delay } from "./mock/mockUtils";
import { adminSampleData } from "./mock/mockStore";
import {
  createSampleSeeker,
  deleteSampleSeeker,
  saveSampleSeekerCarePreferences,
  updateSampleSeeker,
} from "./mock/sampleSeekers";
import {
  closeSampleJob,
  createSampleJob,
  decideSampleJobClosure,
  deleteSampleJob,
  pauseSampleJob,
  resumeSampleJob,
  updateSampleJob,
  updateSampleJobText,
} from "./mock/sampleJobs";
import {
  createSampleProvider,
  deleteSampleProvider,
  saveSampleProviderServiceProfile,
  saveSampleProviderWorkPreferences,
  updateSampleProvider,
} from "./mock/sampleProviders";
import type {
  AdminJob,
  AdminJobTextPayload,
  AdminProvider,
  AdminSeeker,
  CloseAdminJobPayload,
  CreateAdminJobPayload,
  DecideJobClosurePayload,
  SaveAdminProviderPayload,
  SaveAdminSeekerPayload,
} from "./types";

/**
 * Everything the admin screens read and change about jobs, clients
 * (seekers) and providers, behind one interface — the same pattern as the
 * client app's `jobsService()`:
 *
 * - `sampleAdminDataService` — the sample data (`mock/`), entirely in the
 *   browser; changes are kept in `localStorage` (`mock/sampleChanges.ts`);
 * - an API implementation will join it once the backend has admin data
 *   endpoints (today it only has `GET /admin/me`).
 *
 * Until then every session uses the sample data, mock login or not. When
 * the API implementation lands, `adminDataService()` should keep returning
 * the sample service for mock-login sessions (`isAdminMockSession()`), which
 * have no token to call the API with.
 *
 * Failures are `AdminDataError`s (`types.ts`). Results are copies: callers
 * may not change the sample data by accident.
 */
export type AdminDataService = {
  source: "api" | "sample";
  /** Every job, newest first (finished ones included). */
  listJobs: () => Promise<AdminJob[]>;
  /** One job by its public `jobId`; `null` when it does not exist. */
  getJob: (jobId: string) => Promise<AdminJob | null>;
  /** Posts a job for a confirmed client (status `open`). */
  createJob: (payload: CreateAdminJobPayload) => Promise<AdminJob>;
  /** The whole post — open or paused jobs only (`adminJobPolicies.ts`). */
  updateJob: (jobId: string, payload: CreateJobPayload) => Promise<AdminJob>;
  /** Title and description — any job that is not finished. */
  updateJobText: (
    jobId: string,
    payload: AdminJobTextPayload,
  ) => Promise<AdminJob>;
  /** Hides an open job from caregivers. */
  pauseJob: (jobId: string, note: string | null) => Promise<AdminJob>;
  resumeJob: (jobId: string) => Promise<AdminJob>;
  /** Closes a running job directly, with a reason for the client. */
  closeJob: (jobId: string, payload: CloseAdminJobPayload) => Promise<AdminJob>;
  /** Approves or declines a client's request to close a job. */
  decideJobClosure: (
    jobId: string,
    payload: DecideJobClosurePayload,
  ) => Promise<AdminJob>;
  /** Deletes a job that is not in motion (soft delete). */
  deleteJob: (jobId: string) => Promise<void>;
  /** Every seeker (client) account, newest first. */
  listSeekers: () => Promise<AdminSeeker[]>;
  /** One seeker by `users.id`; `null` when it does not exist. */
  getSeeker: (id: string) => Promise<AdminSeeker | null>;
  /** A seeker's jobs, newest first (finished ones included). */
  listSeekerJobs: (id: string) => Promise<AdminJob[]>;
  /** Opens a client account (no password: the client gets an invitation). */
  createSeeker: (payload: SaveAdminSeekerPayload) => Promise<AdminSeeker>;
  updateSeeker: (
    id: string,
    payload: SaveAdminSeekerPayload,
  ) => Promise<AdminSeeker>;
  /** Care needs of an on-behalf account (needs its care recipient). */
  saveSeekerCarePreferences: (
    id: string,
    payload: CarePreferencesPayload,
  ) => Promise<AdminSeeker>;
  /**
   * Deletes the account with its jobs; refused (`DELETE_BLOCKED`) while
   * jobs are in motion (`seekerPolicies.ts`).
   */
  deleteSeeker: (id: string) => Promise<{ deletedJobs: number }>;
  /** Every provider account, newest first. */
  listProviders: () => Promise<AdminProvider[]>;
  /** One provider by `users.id`; `null` when it does not exist. */
  getProvider: (id: string) => Promise<AdminProvider | null>;
  /** The jobs they are hired on, hold an offer for, or finished. */
  listProviderJobs: (id: string) => Promise<AdminJob[]>;
  /** Opens a provider account (no password: they get an invitation). */
  createProvider: (payload: SaveAdminProviderPayload) => Promise<AdminProvider>;
  updateProvider: (
    id: string,
    payload: SaveAdminProviderPayload,
  ) => Promise<AdminProvider>;
  /** Onboarding step 2: services & job interests. */
  saveProviderServiceProfile: (
    id: string,
    payload: ProviderServiceProfilePayload,
  ) => Promise<AdminProvider>;
  /** Onboarding step 4: availability & work preferences. */
  saveProviderWorkPreferences: (
    id: string,
    payload: ProviderWorkPreferencesPayload,
  ) => Promise<AdminProvider>;
  /**
   * Deletes the account; refused (`DELETE_BLOCKED`) while they are hired or
   * hold an offer (`providerPolicies.ts`). Finished jobs stay with the
   * family, without their caregiver.
   */
  deleteProvider: (id: string) => Promise<{ keptJobs: number }>;
};

/** Resolves like a request would (copies, after a short delay). */
const respond = async <T>(value: T, ms = 250): Promise<T> => {
  await delay(ms);
  return structuredClone(value);
};

/** Runs a change like a request would (after a delay; errors reject). */
const change = async <T>(run: () => T, ms = 450): Promise<T> => {
  await delay(ms);
  return structuredClone(run());
};

export const sampleAdminDataService: AdminDataService = {
  source: "sample",
  listJobs: () => respond(adminSampleData().jobs),
  getJob: (jobId) =>
    respond(adminSampleData().jobs.find((job) => job.jobId === jobId) ?? null),
  createJob: (payload) => change(() => createSampleJob(payload)),
  updateJob: (jobId, payload) => change(() => updateSampleJob(jobId, payload)),
  updateJobText: (jobId, payload) =>
    change(() => updateSampleJobText(jobId, payload)),
  pauseJob: (jobId, note) => change(() => pauseSampleJob(jobId, note)),
  resumeJob: (jobId) => change(() => resumeSampleJob(jobId)),
  closeJob: (jobId, payload) => change(() => closeSampleJob(jobId, payload)),
  decideJobClosure: (jobId, payload) =>
    change(() => decideSampleJobClosure(jobId, payload)),
  deleteJob: (jobId) => change(() => deleteSampleJob(jobId)),
  listSeekers: () => respond(adminSampleData().seekers),
  getSeeker: (id) =>
    respond(
      adminSampleData().seekers.find((seeker) => seeker.id === id) ?? null,
    ),
  listSeekerJobs: (id) =>
    respond(adminSampleData().jobs.filter((job) => job.seeker.id === id)),
  createSeeker: (payload) => change(() => createSampleSeeker(payload)),
  updateSeeker: (id, payload) => change(() => updateSampleSeeker(id, payload)),
  saveSeekerCarePreferences: (id, payload) =>
    change(() => saveSampleSeekerCarePreferences(id, payload)),
  deleteSeeker: (id) => change(() => deleteSampleSeeker(id)),
  listProviders: () => respond(adminSampleData().providers),
  getProvider: (id) =>
    respond(
      adminSampleData().providers.find(
        (provider) => provider.profile.id === id,
      ) ?? null,
    ),
  listProviderJobs: (id) =>
    respond(
      adminSampleData().jobs.filter(
        (job) => job.hiredProviderId === id || job.offeredProviderId === id,
      ),
    ),
  createProvider: (payload) => change(() => createSampleProvider(payload)),
  updateProvider: (id, payload) =>
    change(() => updateSampleProvider(id, payload)),
  saveProviderServiceProfile: (id, payload) =>
    change(() => saveSampleProviderServiceProfile(id, payload)),
  saveProviderWorkPreferences: (id, payload) =>
    change(() => saveSampleProviderWorkPreferences(id, payload)),
  deleteProvider: (id) => change(() => deleteSampleProvider(id)),
};

/** The data service of the current session (sample data for now). */
export const adminDataService = (): AdminDataService => sampleAdminDataService;
