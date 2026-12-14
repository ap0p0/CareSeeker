import type {
  ProviderServiceProfile,
  ProviderServiceProfilePayload,
  ProviderWorkPreferences,
  ProviderWorkPreferencesPayload,
} from "../../provider";
import { isUsStateCode } from "../../../utils/usStates";
import { providerDeletionPolicy } from "../providerPolicies";
import {
  AdminDataError,
  type AdminProvider,
  type SaveAdminProviderPayload,
} from "../types";
import { adminSampleData } from "./mockStore";
import { mockUuid } from "./mockUtils";
import {
  completionOf,
  providerProfileStatus,
  type MockProviderSeed,
} from "./providers";
import { loadSampleChanges, saveSampleChanges } from "./sampleChanges";

/**
 * Creating, editing and deleting providers in the sample data — what the
 * admin API will do. Checks are repeated here (the forms check first) so
 * the screens meet the same errors the backend will send.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const E164_US_REGEX = /^\+1\d{10}$/;
const NAME_MAX_LENGTH = 100;

const invalid = (message: string) =>
  new AdminDataError("VALIDATION_ERROR", message);

const requireName = (value: string, what: string) => {
  const text = value.trim();
  if (!text || text.length > NAME_MAX_LENGTH) {
    throw invalid(`Please enter a valid ${what}.`);
  }
  return text;
};

const findProvider = (id: string): AdminProvider => {
  const provider = adminSampleData().providers.find(
    (item) => item.profile.id === id,
  );
  if (!provider) {
    throw new AdminDataError("NOT_FOUND", "This provider does not exist.");
  }
  return provider;
};

/** Emails are unique across clients and providers (one `users` table). */
const assertEmailAvailable = (email: string, exceptId?: string) => {
  const { seekers, providers } = adminSampleData();
  const taken = [
    ...seekers.map((seeker) => seeker.email),
    ...providers
      .filter((provider) => provider.profile.id !== exceptId)
      .map((provider) => provider.profile.email),
  ].some((other) => other.toLowerCase() === email);
  if (taken) {
    throw new AdminDataError(
      "EMAIL_TAKEN",
      "Another account already uses this email address.",
    );
  }
};

/** The stored provider without the derived job counts. */
const asSeed = ({ jobs, ...seed }: AdminProvider): MockProviderSeed => {
  void jobs;
  return seed;
};

/** Stores a created or edited provider. */
const writeProvider = (seed: MockProviderSeed, created: boolean) => {
  const changes = loadSampleChanges();
  const id = seed.profile.id;
  const createdIndex = changes.providers.created.findIndex(
    (item) => item.profile.id === id,
  );
  if (created) {
    changes.providers.created.push(seed);
  } else if (createdIndex >= 0) {
    changes.providers.created[createdIndex] = seed;
  } else {
    changes.providers.updated[id] = seed;
  }
  saveSampleChanges(changes);
};

/** Recomputes what the API derives (profile completion). */
const withCompletion = (seed: MockProviderSeed): MockProviderSeed => ({
  ...seed,
  completion: completionOf(
    seed.profile,
    seed.serviceProfile !== null,
    seed.workPreferences !== null,
    seed.documents,
  ),
});

const profileFromPayload = (
  payload: SaveAdminProviderPayload,
  existing: MockProviderSeed | null,
): MockProviderSeed => {
  const now = new Date().toISOString();
  const email = payload.email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    throw invalid("Please enter a valid email address.");
  }
  assertEmailAvailable(email, existing?.profile.id);
  if (!E164_US_REGEX.test(payload.phone)) {
    throw invalid("Please enter a valid US phone number.");
  }
  if (!payload.dateOfBirth) {
    throw invalid("Please enter their date of birth.");
  }
  const { addressLine1, city, state, postalCode } = payload.address;
  if (!addressLine1.trim() || !city.trim() || !isUsStateCode(state)) {
    throw invalid("Please enter a complete US address.");
  }

  const id =
    existing?.profile.id ?? mockUuid(`created:${now}:${Math.random()}`);
  const seed: MockProviderSeed = {
    profile: {
      id,
      userId: id,
      name: requireName(payload.name, "first name"),
      surname: requireName(payload.surname, "last name"),
      email,
      dateOfBirth: payload.dateOfBirth,
      gender: payload.gender,
      phone: payload.phone,
      address: {
        addressLine1: addressLine1.trim(),
        city: city.trim(),
        state,
        postalCode: postalCode.trim(),
      },
      profileImageUrl: existing?.profile.profileImageUrl ?? null,
      status: providerProfileStatus(payload.verificationStatus),
      createdAt: existing?.profile.createdAt ?? now,
      updatedAt: now,
    },
    serviceProfile: existing?.serviceProfile ?? null,
    workPreferences: existing?.workPreferences ?? null,
    documents: existing?.documents ?? [],
    onboarding: existing?.onboarding ?? {
      personalInfo: true,
      serviceProfile: false,
      documentsCount: 0,
      workPreferences: false,
      completedAt: null,
      profileConfirmedAt: null,
    },
    completion: existing?.completion ?? {
      percentage: 0,
      sections: [],
    },
    verificationStatus: payload.verificationStatus,
    rating: existing?.rating ?? null,
    reviewCount: existing?.reviewCount ?? 0,
  };
  return withCompletion(seed);
};

export const createSampleProvider = (
  payload: SaveAdminProviderPayload,
): AdminProvider => {
  const seed = profileFromPayload(payload, null);
  writeProvider(seed, true);
  return findProvider(seed.profile.id);
};

export const updateSampleProvider = (
  id: string,
  payload: SaveAdminProviderPayload,
): AdminProvider => {
  const seed = profileFromPayload(payload, asSeed(findProvider(id)));
  writeProvider(seed, false);
  return findProvider(id);
};

/**
 * Onboarding is finished once the services and the work preferences are
 * there (`POST /provider/onboarding/complete` for the provider).
 * Confirming the profile stays with the provider.
 */
const withOnboarding = (seed: MockProviderSeed, now: string) => {
  const serviceProfile = seed.serviceProfile !== null;
  const workPreferences = seed.workPreferences !== null;
  return {
    ...seed,
    onboarding: {
      ...seed.onboarding,
      serviceProfile,
      workPreferences,
      documentsCount: seed.documents.length,
      completedAt:
        seed.onboarding.completedAt ??
        (serviceProfile && workPreferences ? now : null),
    },
  };
};

/** Onboarding step 2 (`PUT /provider/service-profile`). */
export const saveSampleProviderServiceProfile = (
  id: string,
  payload: ProviderServiceProfilePayload,
): AdminProvider => {
  const seed = asSeed(findProvider(id));
  const now = new Date().toISOString();
  if (payload.careServices.length === 0 || payload.jobCategories.length === 0) {
    throw invalid("Please choose the services and the job interests.");
  }
  const serviceProfile: ProviderServiceProfile = {
    ...payload,
    otherCareService: payload.otherCareService.trim() || null,
    otherSkill: payload.otherSkill.trim() || null,
    otherQualification: payload.otherQualification.trim() || null,
    otherLanguage: payload.otherLanguage.trim() || null,
    createdAt: seed.serviceProfile?.createdAt ?? now,
    updatedAt: now,
  };
  writeProvider(
    withCompletion(
      withOnboarding(
        {
          ...seed,
          serviceProfile,
          profile: { ...seed.profile, updatedAt: now },
        },
        now,
      ),
    ),
    false,
  );
  return findProvider(id);
};

/** Onboarding step 4 (`PUT /provider/work-preferences`). */
export const saveSampleProviderWorkPreferences = (
  id: string,
  payload: ProviderWorkPreferencesPayload,
): AdminProvider => {
  const seed = asSeed(findProvider(id));
  const now = new Date().toISOString();
  if (payload.workingDays.length === 0) {
    throw invalid("Please choose at least one working day.");
  }
  const workPreferences: ProviderWorkPreferences = {
    ...payload,
    createdAt: seed.workPreferences?.createdAt ?? now,
    updatedAt: now,
  };
  writeProvider(
    withCompletion(
      withOnboarding(
        {
          ...seed,
          workPreferences,
          profile: { ...seed.profile, updatedAt: now },
        },
        now,
      ),
    ),
    false,
  );
  return findProvider(id);
};

/**
 * Deletes the account. Jobs belong to the families, so finished jobs stay
 * and only lose their caregiver; jobs in motion refuse the deletion
 * (`providerDeletionPolicy`).
 */
export const deleteSampleProvider = (id: string): { keptJobs: number } => {
  findProvider(id);
  const policy = providerDeletionPolicy(
    adminSampleData().jobs.filter(
      (job) => job.hiredProviderId === id || job.offeredProviderId === id,
    ),
  );
  if (!policy.allowed) {
    throw new AdminDataError(
      "DELETE_BLOCKED",
      "This provider is hired or holds an offer. Resolve those jobs before deleting the account.",
    );
  }
  const changes = loadSampleChanges();
  const createdIndex = changes.providers.created.findIndex(
    (item) => item.profile.id === id,
  );
  if (createdIndex >= 0) {
    changes.providers.created.splice(createdIndex, 1);
  } else {
    delete changes.providers.updated[id];
    changes.providers.deleted.push(id);
  }
  saveSampleChanges(changes);
  return { keptJobs: policy.keptJobs.length };
};
