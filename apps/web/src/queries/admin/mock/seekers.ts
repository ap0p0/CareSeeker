import type {
  CarePreferences,
  CareRecipient,
  MobilityLevel,
  RegistrantRelationship,
  SeekerOnboardingStatus,
} from "../../client";
import type { SpokenLanguage } from "../../../utils/careOptions";
import type { Gender } from "../../../utils/gender";
import type { AdminSeeker } from "../types";
import {
  oneTimeDetails,
  recurringDetails,
  type OneTimeSpec,
  type RecurringSpec,
} from "./careDetails";
import { dayFromNow, fromNow, mockUuid } from "./mockUtils";

/**
 * Sample care seekers (clients) for the admin app. Each is a `users` row plus
 * exactly what `GET /seeker/onboarding` returns for it:
 *
 * - **self** accounts (registered for oneself): no registrant, recipient or
 *   care preferences — like the API, everything in `onboarding` is `null`;
 * - **on-behalf** accounts (`careFor: "other"`): registrant, care recipient
 *   and care preferences, at every stage of the registration (just
 *   registered, recipient saved, finished but not confirmed, confirmed).
 *
 * Sarah Carter is the account of the client app's demo ("Explore with
 * sample data"), with the same father (Walter) and address.
 *
 * Only confirmed accounts have jobs (the client app does not let others
 * post); job counts are derived from the jobs in `mockStore.ts`.
 */

export type MockSeekerSeed = Omit<AdminSeeker, "jobs">;

/** Stable `users.id` of a sample seeker. */
export const seekerId = (key: string) => mockUuid(`seeker:${key}`);

/** Stable `care_recipients.id` of the care recipient of an account. */
export const recipientIdFor = (seekerUserId: string) =>
  mockUuid(`recipient:${seekerUserId}`);

/** Stable `care_recipients.id` of a sample seeker's care recipient. */
export const careRecipientId = (key: string) => recipientIdFor(seekerId(key));

// ─── Builders ────────────────────────────────────────────────────────────────

type SelfSpec = {
  careFor: "self";
  key: string;
  name: string;
  surname: string;
  joinedDaysAgo: number;
  city: string;
  state: string;
};

/** How far an on-behalf registration got. */
type OnBehalfStage =
  /** Step 1 (the account) only. */
  | "registrant"
  /** Steps 1–2: care needs missing. */
  | "recipient"
  /** Finished; the review page is not confirmed yet. */
  | "completed"
  /** Confirmed: uses the dashboard and can post jobs. */
  | "confirmed";

type RecipientSpec = {
  name: string;
  surname: string;
  age: number;
  gender: Gender;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  livingSituation: string;
  mobilityLevel: MobilityLevel;
  languages: SpokenLanguage[];
  ethnicBackground: string;
  additionalInfo?: string;
};

type OnBehalfSpec = {
  careFor: "other";
  key: string;
  name: string;
  surname: string;
  /** Defaults to `name.surname@example.com`. */
  email?: string;
  phone: string;
  relationship: RegistrantRelationship;
  joinedDaysAgo: number;
  stage: OnBehalfStage;
  recipient: RecipientSpec;
  preferences:
    | ({ kind: "recurring" } & RecurringSpec)
    | ({ kind: "one_time" } & OneTimeSpec);
};

type SeekerSpec = SelfSpec | OnBehalfSpec;

const STAGE_ORDER: OnBehalfStage[] = [
  "registrant",
  "recipient",
  "completed",
  "confirmed",
];

const reached = (stage: OnBehalfStage, step: OnBehalfStage) =>
  STAGE_ORDER.indexOf(stage) >= STAGE_ORDER.indexOf(step);

const emailOf = (name: string, surname: string) =>
  `${name}.${surname}@example.com`.toLowerCase().replace(/[^a-z.@]/g, "");

const buildSeeker = (spec: SeekerSpec): MockSeekerSeed => {
  const id = seekerId(spec.key);
  const joinedAt = fromNow(-spec.joinedDaysAgo, 10);
  const base = {
    id,
    email:
      spec.careFor === "other" && spec.email
        ? spec.email
        : emailOf(spec.name, spec.surname),
    name: spec.name,
    surname: spec.surname,
    createdAt: joinedAt,
  };

  if (spec.careFor === "self") {
    return {
      ...base,
      phone: null,
      updatedAt: joinedAt,
      // `GET /seeker/onboarding` of an account registered for oneself.
      onboarding: {
        careFor: "self",
        registrant: null,
        careRecipient: null,
        carePreferences: null,
        completedAt: null,
        profileConfirmedAt: null,
      },
      location: { city: spec.city, state: spec.state },
    };
  }

  // Each registration step was saved shortly after the previous one.
  const stepAt = (step: number) => fromNow(-spec.joinedDaysAgo, 10 + step);
  const { recipient } = spec;

  const careRecipient: CareRecipient | null = reached(spec.stage, "recipient")
    ? {
        name: recipient.name,
        surname: recipient.surname,
        dateOfBirth: dayFromNow(-Math.round(recipient.age * 365.25) - 90),
        gender: recipient.gender,
        addressLine1: recipient.street,
        city: recipient.city,
        state: recipient.state,
        postalCode: recipient.postalCode,
        livingSituation: recipient.livingSituation,
        mobilityLevel: recipient.mobilityLevel,
        languagesSpoken: recipient.languages,
        otherLanguage: null,
        ethnicBackground: recipient.ethnicBackground,
        additionalInfo: recipient.additionalInfo ?? null,
        updatedAt: stepAt(1),
      }
    : null;

  const { kind, ...preferencesSpec } = spec.preferences;
  const carePreferences: CarePreferences | null = reached(
    spec.stage,
    "completed",
  )
    ? {
        ...(kind === "one_time"
          ? oneTimeDetails(preferencesSpec as OneTimeSpec)
          : recurringDetails(preferencesSpec as RecurringSpec)),
        updatedAt: stepAt(2),
      }
    : null;

  const onboarding: SeekerOnboardingStatus = {
    careFor: "other",
    registrant: {
      name: spec.name,
      surname: spec.surname,
      email: base.email,
      phone: spec.phone,
      relationship: spec.relationship,
      relationshipOther: null,
      consentConfirmedAt: joinedAt,
      updatedAt: joinedAt,
    },
    careRecipient,
    carePreferences,
    completedAt: reached(spec.stage, "completed") ? stepAt(2) : null,
    profileConfirmedAt: reached(spec.stage, "confirmed") ? stepAt(3) : null,
  };

  return {
    ...base,
    phone: spec.phone,
    updatedAt:
      carePreferences?.updatedAt ?? careRecipient?.updatedAt ?? joinedAt,
    onboarding,
    location: careRecipient
      ? { city: careRecipient.city, state: careRecipient.state }
      : null,
  };
};

// ─── Sample seekers ──────────────────────────────────────────────────────────

const SEEKER_SPECS: SeekerSpec[] = [
  {
    // The client app's demo account (`queries/client/demoProfile.ts`).
    careFor: "other",
    key: "sarah-carter",
    name: "Sarah",
    surname: "Carter",
    email: "demo@careseeker.app",
    phone: "+15125550188",
    relationship: "child",
    joinedDaysAgo: 75,
    stage: "confirmed",
    recipient: {
      name: "Walter",
      surname: "Carter",
      age: 86,
      gender: "male",
      street: "42 Oak Lane",
      city: "Denver",
      state: "CO",
      postalCode: "80203",
      livingSituation: "with_spouse_partner",
      mobilityLevel: "wheelchair",
      languages: ["english"],
      ethnicBackground: "prefer_not_to_say",
    },
    preferences: {
      kind: "recurring",
      frequency: "weekly",
      tasks: [
        "mobility_transfers",
        "bathing_hygiene",
        "transportation_driving",
      ],
      hoursPerWeek: 12,
      days: [1, 3, 5],
      hours: { start: "08:00", end: "12:00" },
      paymentType: "hourly",
      amount: 32,
      caregiverGender: "male",
      caregiverLanguage: "english",
      wheelchairVehicle: true,
      homeAccessibility: ["parking"],
      specialRequirements: "Uses a transfer board.",
      requiredQualifications: ["hha"],
      minYearsExperience: 1,
    },
  },
  {
    careFor: "other",
    key: "carmen-ruiz",
    name: "Carmen",
    surname: "Ruiz",
    phone: "+17205550141",
    relationship: "child",
    joinedDaysAgo: 40,
    stage: "confirmed",
    recipient: {
      name: "Elena",
      surname: "Ruiz",
      age: 79,
      gender: "female",
      street: "1820 Moline St",
      city: "Aurora",
      state: "CO",
      postalCode: "80010",
      livingSituation: "live_alone",
      mobilityLevel: "walking_aid",
      languages: ["spanish", "english"],
      ethnicBackground: "latino",
      additionalInfo: "Recovering from hip surgery; walks with a walker.",
    },
    preferences: {
      kind: "recurring",
      frequency: "daily",
      tasks: [
        "meal_preparation",
        "medication_reminders",
        "light_housekeeping",
        "companionship",
      ],
      hoursPerWeek: 60,
      days: [0, 1, 2, 3, 4, 5, 6],
      liveIn: true,
      duration: "medium_term",
      paymentType: "hourly",
      amount: 28,
      caregiverGender: "female",
      caregiverLanguage: "spanish",
    },
  },
  {
    careFor: "other",
    key: "thomas-becker",
    name: "Thomas",
    surname: "Becker",
    phone: "+13035550142",
    relationship: "grandchild",
    joinedDaysAgo: 33,
    stage: "confirmed",
    recipient: {
      name: "Ingrid",
      surname: "Becker",
      age: 91,
      gender: "female",
      street: "2450 Kipling St",
      city: "Lakewood",
      state: "CO",
      postalCode: "80215",
      livingSituation: "with_family",
      mobilityLevel: "needs_assistance",
      languages: ["english"],
      ethnicBackground: "caucasian",
      additionalInfo: "Early-stage dementia; restless at night.",
    },
    preferences: {
      kind: "recurring",
      frequency: "weekly",
      tasks: ["overnight_care", "toileting_incontinence_care", "companionship"],
      hoursPerWeek: 30,
      days: [5, 6, 0],
      hours: { start: "21:00", end: "07:00", endsNextDay: true },
      paymentType: "hourly",
      amount: 30,
    },
  },
  {
    careFor: "other",
    key: "robert-hayes",
    name: "Robert",
    surname: "Hayes",
    phone: "+13035550143",
    relationship: "spouse_partner",
    joinedDaysAgo: 70,
    stage: "confirmed",
    recipient: {
      name: "Linda",
      surname: "Hayes",
      age: 74,
      gender: "female",
      street: "3100 Table Mesa Dr",
      city: "Boulder",
      state: "CO",
      postalCode: "80305",
      livingSituation: "with_spouse_partner",
      mobilityLevel: "needs_assistance",
      languages: ["english"],
      ethnicBackground: "caucasian",
      additionalInfo: "Parkinson's; physiotherapy exercises every morning.",
    },
    preferences: {
      kind: "recurring",
      frequency: "weekly",
      tasks: ["dressing_grooming", "meal_preparation", "mobility_transfers"],
      hoursPerWeek: 15,
      days: [1, 2, 3, 4, 5],
      hours: { start: "08:00", end: "11:00" },
      paymentType: "hourly",
      amount: 32,
      petsInHome: true,
    },
  },
  {
    careFor: "other",
    key: "jennifer-walsh",
    name: "Jennifer",
    surname: "Walsh",
    phone: "+17205550144",
    relationship: "sibling",
    joinedDaysAgo: 130,
    stage: "confirmed",
    recipient: {
      name: "Eric",
      surname: "Walsh",
      age: 35,
      gender: "male",
      street: "560 S Pearl St",
      city: "Denver",
      state: "CO",
      postalCode: "80209",
      livingSituation: "with_roommates",
      mobilityLevel: "independent",
      languages: ["english"],
      ethnicBackground: "caucasian",
      additionalInfo: "Mild intellectual disability; loves cooking and parks.",
    },
    preferences: {
      kind: "recurring",
      frequency: "weekly",
      tasks: ["companionship", "shopping_errands", "meal_preparation"],
      hoursPerWeek: 8,
      days: [6, 0],
      hours: { start: "10:00", end: "14:00" },
      paymentType: "hourly",
      amount: 25,
    },
  },
  {
    careFor: "other",
    key: "patricia-moore",
    name: "Patricia",
    surname: "Moore",
    phone: "+13035550145",
    relationship: "other_relative",
    joinedDaysAgo: 85,
    stage: "confirmed",
    recipient: {
      name: "Dorothy",
      surname: "Moore",
      age: 88,
      gender: "female",
      street: "6900 S Broadway",
      city: "Littleton",
      state: "CO",
      postalCode: "80122",
      livingSituation: "live_alone",
      mobilityLevel: "walking_aid",
      languages: ["english"],
      ethnicBackground: "prefer_not_to_say",
    },
    preferences: {
      kind: "recurring",
      frequency: "monthly",
      tasks: ["companionship", "light_housekeeping"],
      hoursPerWeek: 2,
      days: [4],
      hours: { start: "14:00", end: "16:00" },
      paymentType: "fixed_price",
      amount: 90,
    },
  },
  {
    careFor: "other",
    key: "nicole-foster",
    name: "Nicole",
    surname: "Foster",
    phone: "+15125550146",
    relationship: "parent",
    joinedDaysAgo: 20,
    stage: "confirmed",
    recipient: {
      name: "Jayden",
      surname: "Foster",
      age: 9,
      gender: "male",
      street: "4700 Duval St",
      city: "Austin",
      state: "TX",
      postalCode: "78751",
      livingSituation: "with_family",
      mobilityLevel: "independent",
      languages: ["english"],
      ethnicBackground: "african_american",
    },
    preferences: {
      kind: "recurring",
      frequency: "weekly",
      tasks: ["transportation_driving", "meal_preparation", "companionship"],
      hoursPerWeek: 10,
      days: [1, 2, 3, 4, 5],
      hours: { start: "15:00", end: "17:00" },
      paymentType: "hourly",
      amount: 22,
    },
  },
  {
    careFor: "self",
    key: "margaret-ellis",
    name: "Margaret",
    surname: "Ellis",
    joinedDaysAgo: 50,
    city: "Denver",
    state: "CO",
  },
  {
    careFor: "self",
    key: "george-patel",
    name: "George",
    surname: "Patel",
    joinedDaysAgo: 14,
    city: "Denver",
    state: "CO",
  },
  {
    // Only finished jobs: inactive.
    careFor: "self",
    key: "harold-simmons",
    name: "Harold",
    surname: "Simmons",
    joinedDaysAgo: 160,
    city: "Lakewood",
    state: "CO",
  },
  {
    // Confirmed, but never posted a job: inactive.
    careFor: "other",
    key: "angela-price",
    name: "Angela",
    surname: "Price",
    phone: "+15125550147",
    relationship: "child",
    joinedDaysAgo: 26,
    stage: "confirmed",
    recipient: {
      name: "Ruth",
      surname: "Price",
      age: 82,
      gender: "female",
      street: "1100 S Lamar Blvd",
      city: "Austin",
      state: "TX",
      postalCode: "78704",
      livingSituation: "assisted_living",
      mobilityLevel: "wheelchair",
      languages: ["english"],
      ethnicBackground: "african_american",
    },
    preferences: {
      kind: "recurring",
      frequency: "weekly",
      tasks: ["companionship", "shopping_errands"],
      hoursPerWeek: 4,
      days: [3],
      hours: { start: "13:00", end: "17:00" },
      paymentType: "hourly",
      amount: 24,
    },
  },
  {
    // Finished registering; has not confirmed the review page.
    careFor: "other",
    key: "laura-bennett",
    name: "Laura",
    surname: "Bennett",
    phone: "+17205550148",
    relationship: "child",
    joinedDaysAgo: 2,
    stage: "completed",
    recipient: {
      name: "Frank",
      surname: "Bennett",
      age: 80,
      gender: "male",
      street: "2900 W 44th Ave",
      city: "Denver",
      state: "CO",
      postalCode: "80211",
      livingSituation: "live_alone",
      mobilityLevel: "walking_aid",
      languages: ["english"],
      ethnicBackground: "caucasian",
    },
    preferences: {
      kind: "one_time",
      tasks: ["transportation_driving", "companionship"],
      date: dayFromNow(12),
      startTime: "10:00",
      endTime: "13:00",
      paymentType: "fixed_price",
      amount: 110,
    },
  },
  {
    // Stopped after step 2: care needs missing.
    careFor: "other",
    key: "brian-oconnor",
    name: "Brian",
    surname: "O'Connor",
    phone: "+13035550149",
    relationship: "child",
    joinedDaysAgo: 4,
    stage: "recipient",
    recipient: {
      name: "Patrick",
      surname: "O'Connor",
      age: 77,
      gender: "male",
      street: "1500 Ogden St",
      city: "Denver",
      state: "CO",
      postalCode: "80218",
      livingSituation: "live_alone",
      mobilityLevel: "independent",
      languages: ["english"],
      ethnicBackground: "caucasian",
    },
    preferences: {
      kind: "recurring",
      frequency: "weekly",
      tasks: ["companionship"],
      hoursPerWeek: 6,
      days: [2, 4],
      paymentType: "hourly",
      amount: null,
    },
  },
  {
    // Just opened the account (step 1 only).
    careFor: "other",
    key: "marcus-webb",
    name: "Marcus",
    surname: "Webb",
    phone: "+15125550150",
    relationship: "friend_neighbor",
    joinedDaysAgo: 0,
    stage: "registrant",
    recipient: {
      name: "Alma",
      surname: "Jensen",
      age: 84,
      gender: "female",
      street: "3400 Guadalupe St",
      city: "Austin",
      state: "TX",
      postalCode: "78705",
      livingSituation: "live_alone",
      mobilityLevel: "walking_aid",
      languages: ["english"],
      ethnicBackground: "caucasian",
    },
    preferences: {
      kind: "recurring",
      frequency: "weekly",
      tasks: ["shopping_errands"],
      hoursPerWeek: 3,
      days: [1],
      paymentType: "hourly",
      amount: null,
    },
  },
];

/** Every sample seeker (the store orders them). */
export const mockSeekerSeeds = (): MockSeekerSeed[] =>
  SEEKER_SPECS.map(buildSeeker);

/** Seeker reference data the jobs need (account holder + care recipient). */
export const seekerRefs = (key: string) => {
  const spec = SEEKER_SPECS.find((item) => item.key === key);
  if (!spec) throw new Error(`Unknown sample seeker "${key}".`);
  return {
    seeker: {
      id: seekerId(key),
      name: spec.name,
      surname: spec.surname,
      email:
        spec.careFor === "other" && spec.email
          ? spec.email
          : emailOf(spec.name, spec.surname),
    },
    careRecipient:
      spec.careFor === "other"
        ? {
            id: careRecipientId(key),
            name: spec.recipient.name,
            surname: spec.recipient.surname,
          }
        : null,
    location:
      spec.careFor === "other"
        ? {
            city: spec.recipient.city,
            state: spec.recipient.state,
            postalCode: spec.recipient.postalCode,
          }
        : null,
  };
};
