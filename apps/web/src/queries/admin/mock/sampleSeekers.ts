import {
  detailsFromPayload,
  type CarePreferencesPayload,
  type CareRecipient,
  type CareRecipientPayload,
} from "../../client";
import { US_STATE_OPTIONS } from "../../../utils/usStates";
import { seekerDeletionPolicy } from "../seekerPolicies";
import {
  AdminDataError,
  type AdminSeeker,
  type SaveAdminSeekerPayload,
} from "../types";
import { adminSampleData } from "./mockStore";
import { mockUuid } from "./mockUtils";
import { loadSampleChanges, saveSampleChanges } from "./sampleChanges";
import type { MockSeekerSeed } from "./seekers";

/**
 * Creating, editing and deleting seekers in the sample data — what the admin
 * API will do. Checks are repeated here (the forms check first) so the
 * screens meet the same errors the backend will send.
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

const findSeeker = (id: string): AdminSeeker => {
  const seeker = adminSampleData().seekers.find((item) => item.id === id);
  if (!seeker) {
    throw new AdminDataError("NOT_FOUND", "This client does not exist.");
  }
  return seeker;
};

/** Emails are unique across clients and providers (one `users` table). */
const assertEmailAvailable = (email: string, exceptId?: string) => {
  const { seekers, providers } = adminSampleData();
  const taken = [
    ...seekers
      .filter((seeker) => seeker.id !== exceptId)
      .map((seeker) => seeker.email),
    ...providers.map((provider) => provider.profile.email),
  ].some((other) => other.toLowerCase() === email);
  if (taken) {
    throw new AdminDataError(
      "EMAIL_TAKEN",
      "Another account already uses this email address.",
    );
  }
};

const toCareRecipient = (
  payload: CareRecipientPayload,
  now: string,
): CareRecipient => {
  requireName(payload.name, "first name for the person who needs care");
  requireName(payload.surname, "last name for the person who needs care");
  if (!payload.dateOfBirth || !payload.city.trim() || !payload.state) {
    throw invalid("Please complete the details of the person who needs care.");
  }
  return {
    name: payload.name.trim(),
    surname: payload.surname.trim(),
    dateOfBirth: payload.dateOfBirth,
    gender: payload.gender,
    addressLine1: payload.addressLine1.trim(),
    city: payload.city.trim(),
    state: payload.state,
    postalCode: payload.postalCode.trim(),
    livingSituation: payload.livingSituation,
    mobilityLevel: payload.mobilityLevel,
    languagesSpoken: [...payload.languagesSpoken],
    otherLanguage: payload.otherLanguage?.trim() || null,
    ethnicBackground: payload.ethnicBackground,
    additionalInfo: payload.additionalInfo?.trim() || null,
    updatedAt: now,
  };
};

/**
 * The seeker a payload describes. `existing` is the saved account when
 * editing (its id, creation date and registration progress are kept).
 */
const seekerFromPayload = (
  payload: SaveAdminSeekerPayload,
  existing: MockSeekerSeed | null,
): MockSeekerSeed => {
  const now = new Date().toISOString();
  const email = payload.email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    throw invalid("Please enter a valid email address.");
  }
  assertEmailAvailable(email, existing?.id);

  if (existing && existing.onboarding.careFor !== payload.careFor) {
    throw new AdminDataError(
      "ACCOUNT_TYPE_LOCKED",
      "Who the account is for cannot change after it is created.",
    );
  }

  const account = {
    id: existing?.id ?? mockUuid(`created:${now}:${Math.random()}`),
    email,
    name: requireName(payload.name, "first name"),
    surname: requireName(payload.surname, "last name"),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  if (payload.careFor === "self") {
    const city = payload.location.city.trim();
    if (
      !city ||
      !US_STATE_OPTIONS.some((state) => state.value === payload.location.state)
    ) {
      throw invalid("Please enter the city and state they live in.");
    }
    return {
      ...account,
      phone: null,
      // `GET /seeker/onboarding` of an account registered for oneself.
      onboarding: {
        careFor: "self",
        registrant: null,
        careRecipient: null,
        carePreferences: null,
        completedAt: null,
        profileConfirmedAt: null,
      },
      location: { city, state: payload.location.state },
    };
  }

  if (!E164_US_REGEX.test(payload.phone)) {
    throw invalid("Please enter a valid US phone number.");
  }
  const relationshipOther =
    payload.relationship === "other"
      ? payload.relationshipOther?.trim() || null
      : null;
  if (payload.relationship === "other" && !relationshipOther) {
    throw invalid("Please describe the relationship.");
  }

  const previous = existing?.onboarding;
  if (!payload.careRecipient && previous?.careRecipient) {
    throw invalid("The person who needs care cannot be removed.");
  }
  const careRecipient = payload.careRecipient
    ? toCareRecipient(payload.careRecipient, now)
    : null;

  return {
    ...account,
    phone: payload.phone,
    onboarding: {
      careFor: "other",
      registrant: {
        name: account.name,
        surname: account.surname,
        email,
        phone: payload.phone,
        relationship: payload.relationship,
        relationshipOther,
        // Accounts opened by an admin record the consent given at intake.
        consentConfirmedAt: previous?.registrant?.consentConfirmedAt ?? now,
        updatedAt: now,
      },
      careRecipient,
      carePreferences: previous?.carePreferences ?? null,
      completedAt: previous?.completedAt ?? null,
      profileConfirmedAt: previous?.profileConfirmedAt ?? null,
    },
    location: careRecipient
      ? { city: careRecipient.city, state: careRecipient.state }
      : null,
  };
};

/** Stores a created or edited seeker. */
const writeSeeker = (seed: MockSeekerSeed, created: boolean) => {
  const changes = loadSampleChanges();
  const createdIndex = changes.seekers.created.findIndex(
    (item) => item.id === seed.id,
  );
  if (created) {
    changes.seekers.created.push(seed);
  } else if (createdIndex >= 0) {
    changes.seekers.created[createdIndex] = seed;
  } else {
    changes.seekers.updated[seed.id] = seed;
  }
  saveSampleChanges(changes);
};

/** The stored seeker without the derived job counts. */
const asSeed = ({ jobs, ...seed }: AdminSeeker): MockSeekerSeed => {
  void jobs;
  return seed;
};

export const createSampleSeeker = (
  payload: SaveAdminSeekerPayload,
): AdminSeeker => {
  const seed = seekerFromPayload(payload, null);
  writeSeeker(seed, true);
  return findSeeker(seed.id);
};

export const updateSampleSeeker = (
  id: string,
  payload: SaveAdminSeekerPayload,
): AdminSeeker => {
  const seed = seekerFromPayload(payload, asSeed(findSeeker(id)));
  writeSeeker(seed, false);
  return findSeeker(id);
};

/**
 * Saves the care needs (`PUT /seeker/care-preferences` for the client). The
 * first save finishes the registration (`completedAt`); confirming it stays
 * with the client.
 */
export const saveSampleSeekerCarePreferences = (
  id: string,
  payload: CarePreferencesPayload,
): AdminSeeker => {
  const seed = asSeed(findSeeker(id));
  if (seed.onboarding.careFor !== "other" || !seed.onboarding.careRecipient) {
    throw new AdminDataError(
      "CARE_RECIPIENT_MISSING",
      "Add the person who needs care before their care needs.",
    );
  }
  const now = new Date().toISOString();
  writeSeeker(
    {
      ...seed,
      updatedAt: now,
      onboarding: {
        ...seed.onboarding,
        carePreferences: { ...detailsFromPayload(payload), updatedAt: now },
        completedAt: seed.onboarding.completedAt ?? now,
      },
    },
    false,
  );
  return findSeeker(id);
};

/**
 * Deletes the account and, like the database, its jobs. Refused while jobs
 * are in motion (`seekerDeletionPolicy`).
 */
export const deleteSampleSeeker = (id: string): { deletedJobs: number } => {
  findSeeker(id);
  const policy = seekerDeletionPolicy(
    adminSampleData().jobs.filter((job) => job.seeker.id === id),
  );
  if (!policy.allowed) {
    throw new AdminDataError(
      "DELETE_BLOCKED",
      "This client has jobs in progress. Resolve them before deleting the account.",
    );
  }
  const changes = loadSampleChanges();
  const createdIndex = changes.seekers.created.findIndex(
    (item) => item.id === id,
  );
  if (createdIndex >= 0) {
    changes.seekers.created.splice(createdIndex, 1);
  } else {
    delete changes.seekers.updated[id];
    changes.seekers.deleted.push(id);
  }
  saveSampleChanges(changes);
  return { deletedJobs: policy.deletedJobs.length };
};
