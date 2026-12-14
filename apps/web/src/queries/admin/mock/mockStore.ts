import { isFinishedJob } from "../../client";
import type {
  AdminJob,
  AdminJobCounts,
  AdminProvider,
  AdminSeeker,
} from "../types";
import { mockJobSeeds } from "./jobs";
import { mockProviderSeeds, type MockProviderSeed } from "./providers";
import { loadSampleChanges } from "./sampleChanges";
import { mockSeekerSeeds, type MockSeekerSeed } from "./seekers";

/**
 * The admin sample data, assembled: seekers, providers and jobs that refer
 * to each other, with the job counts derived from the jobs (so a table can
 * never disagree with another).
 *
 * The generated data is rebuilt when the day changes, so relative dates
 * stay believable (ids never change). Admin changes (`sampleChanges.ts`)
 * are applied on top on every read, like a database would:
 * - a deleted seeker's jobs are deleted too (`jobs.seekerId` cascades);
 * - a deleted provider leaves the jobs they finished with the family, only
 *   without the caregiver;
 * - jobs created, edited or deleted by admins replace the generated ones;
 * - jobs show the current names of their seeker, care recipient and
 *   caregiver (joined), but keep their own location (a post is a snapshot).
 */

type AdminSampleData = {
  jobs: AdminJob[];
  seekers: AdminSeeker[];
  providers: AdminProvider[];
};

type GeneratedData = {
  jobs: AdminJob[];
  seekers: MockSeekerSeed[];
  providers: MockProviderSeed[];
};

const countJobs = (jobs: AdminJob[]): AdminJobCounts => {
  const finished = jobs.filter(isFinishedJob).length;
  return { total: jobs.length, active: jobs.length - finished, finished };
};

const newestFirst = (a: string, b: string) => b.localeCompare(a);

let generated: { builtOn: string; data: GeneratedData } | null = null;

/** Today's generated sample data (built once per day). */
const generatedData = (): GeneratedData => {
  const today = new Date().toDateString();
  if (!generated || generated.builtOn !== today) {
    const providers = mockProviderSeeds();
    generated = {
      builtOn: today,
      data: {
        providers,
        seekers: mockSeekerSeeds(),
        jobs: mockJobSeeds(providers),
      },
    };
  }
  return generated.data;
};

/** Generated records with the admin changes of their kind applied. */
const withChanges = <T>(
  seeds: T[],
  changes: { created: T[]; updated: Record<string, T>; deleted: string[] },
  idOf: (seed: T) => string,
): T[] => {
  const deleted = new Set(changes.deleted);
  return [
    ...seeds.map((seed) => changes.updated[idOf(seed)] ?? seed),
    ...changes.created,
  ].filter((seed) => !deleted.has(idOf(seed)));
};

/** The sample data as it is now (generated + admin changes). */
export const adminSampleData = (): AdminSampleData => {
  const base = generatedData();
  const changes = loadSampleChanges();
  const seekerSeeds = withChanges(
    base.seekers,
    changes.seekers,
    (seed) => seed.id,
  );
  const providerSeeds = withChanges(
    base.providers,
    changes.providers,
    (seed) => seed.profile.id,
  );
  const jobSeeds = withChanges(base.jobs, changes.jobs, (job) => job.jobId);
  const seekerById = new Map(seekerSeeds.map((seed) => [seed.id, seed]));
  const providerById = new Map(
    providerSeeds.map((seed) => [seed.profile.id, seed]),
  );
  const caregiverOf = (id: string | null) =>
    id === null ? null : (providerById.get(id) ?? null);

  const jobs = jobSeeds
    .filter((job) => seekerById.has(job.seeker.id))
    .map((job): AdminJob => {
      const seeker = seekerById.get(job.seeker.id)!;
      const recipient = seeker.onboarding.careRecipient;
      // A deleted provider leaves the job without its caregiver.
      const hired = caregiverOf(job.hiredProviderId);
      const offered = caregiverOf(job.offeredProviderId);
      const fullName = (seed: MockProviderSeed) =>
        `${seed.profile.name} ${seed.profile.surname}`;
      return {
        ...job,
        hiredProviderId: hired?.profile.id ?? null,
        offeredProviderId: offered?.profile.id ?? null,
        caregiver:
          job.caregiver && hired
            ? { ...job.caregiver, name: fullName(hired), rating: hired.rating }
            : null,
        offer:
          job.offer && offered
            ? { ...job.offer, caregiverName: fullName(offered) }
            : null,
        seeker: {
          id: seeker.id,
          name: seeker.name,
          surname: seeker.surname,
          email: seeker.email,
        },
        careRecipient:
          job.careRecipient && recipient
            ? {
                id: job.careRecipient.id,
                name: recipient.name,
                surname: recipient.surname,
              }
            : job.careRecipient,
      };
    })
    .sort((a, b) => newestFirst(a.postedAt, b.postedAt));

  const seekers = seekerSeeds
    .map((seed) => ({
      ...seed,
      jobs: countJobs(jobs.filter((job) => job.seeker.id === seed.id)),
    }))
    .sort((a, b) => newestFirst(a.createdAt, b.createdAt));

  const providers = providerSeeds
    .map((seed) => ({
      ...seed,
      jobs: countJobs(
        jobs.filter((job) => job.hiredProviderId === seed.profile.id),
      ),
    }))
    .sort((a, b) => newestFirst(a.profile.createdAt, b.profile.createdAt));

  return { jobs, seekers, providers };
};

/** Whether a seeker exists in the generated data (vs. created by an admin). */
export const isGeneratedSeeker = (id: string): boolean =>
  generatedData().seekers.some((seed) => seed.id === id);

/** Whether a provider exists in the generated data. */
export const isGeneratedProvider = (id: string): boolean =>
  generatedData().providers.some((seed) => seed.profile.id === id);
