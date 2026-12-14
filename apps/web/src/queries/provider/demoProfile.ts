import type { ProviderDocument, ProviderDocumentList } from "./documents";
import type { ProviderOnboardingStatus } from "./onboarding";
import type { ProfileCompletion, ProviderOverview } from "./overview";
import type { ProviderProfile } from "./profile";
import type {
  ProviderServiceProfile,
  ProviderServiceProfileEnvelope,
} from "./serviceProfile";
import type {
  ProviderWorkPreferences,
  ProviderWorkPreferencesEnvelope,
} from "./workPreferences";

/**
 * The account of a provider demo session: Maya Thompson, a home health aide
 * in Denver who finished and confirmed her onboarding. Every read the app
 * makes about the signed-in provider returns this while in demo mode, in the
 * exact shape of the API responses. She has no profile picture, so profile
 * completion shows one open item.
 */

const REGISTERED_AT = "2026-01-12T15:04:00.000Z";
const CONFIRMED_AT = "2026-01-12T16:20:00.000Z";
const DEMO_PROVIDER_ID = "demo-provider-profile";

const DEMO_PROFILE: ProviderProfile = {
  id: DEMO_PROVIDER_ID,
  userId: "demo-provider",
  name: "Maya",
  surname: "Thompson",
  email: "provider.demo@careseeker.app",
  dateOfBirth: "1989-04-17",
  gender: "female",
  phone: "+17205550142",
  address: {
    addressLine1: "1550 Larimer St",
    city: "Denver",
    state: "CO",
    postalCode: "80202",
  },
  profileImageUrl: null,
  status: "active",
  createdAt: REGISTERED_AT,
  updatedAt: CONFIRMED_AT,
};

const DEMO_SERVICE_PROFILE: ProviderServiceProfile = {
  careServices: ["elderly_care", "personal_care", "companionship"],
  otherCareService: null,
  skills: [
    "first_aid_cpr",
    "medication_management",
    "mobility_transfer_assistance",
    "dementia_alzheimers_care",
    "meal_preparation",
  ],
  otherSkill: null,
  yearsOfExperience: 6,
  previousCareExperience:
    "Four years as a home health aide with a Denver agency, then two years caring privately for a client with Parkinson's.",
  qualifications: ["hha", "cpr_first_aid_certification"],
  otherQualification: null,
  languages: ["english", "spanish"],
  otherLanguage: null,
  coverLetter:
    "I help older adults stay safe and independent at home. Families tell me they value my patience, my reliability and that I keep them up to date after every visit.",
  jobCategories: ["elderly_care", "personal_care", "companionship"],
  tasksWilling: [
    "bathing_hygiene",
    "dressing_grooming",
    "meal_preparation",
    "medication_reminders",
    "mobility_transfers",
    "light_housekeeping",
    "companionship",
    "transportation_driving",
  ],
  tasksUnwilling: ["heavy_lifting"],
  clientGroups: ["seniors", "people_with_dementia", "post_surgery_recovery"],
  createdAt: REGISTERED_AT,
  updatedAt: REGISTERED_AT,
};

const DEMO_WORK_PREFERENCES: ProviderWorkPreferences = {
  workingDays: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
    dayOfWeek,
    mode: "available_windows" as const,
    windows: [{ start: "08:00", end: "17:00", endsNextDay: false }],
  })),
  workType: "part_time",
  availabilityStart: "immediate",
  availableFrom: null,
  acceptsHourly: true,
  acceptsFixedPrice: true,
  acceptsOneTimeJobs: true,
  acceptsDailyJobs: false,
  acceptsWeeklyJobs: true,
  acceptsMonthlyJobs: true,
  availableOvernight: false,
  availableLiveIn: false,
  availableEmergency: true,
  maxTravelDistanceMiles: 15,
  offersTransportation: true,
  vehicleType: "suv",
  vehicleWheelchairAccessible: false,
  minWeeklyHours: 10,
  maxWeeklyHours: 30,
  preferredHourlyRateCents: 3200,
  minHourlyRateCents: 2600,
  matchingNotes: "Prefers clients within Denver and the nearby suburbs.",
  createdAt: REGISTERED_AT,
  updatedAt: REGISTERED_AT,
};

const demoDocument = (
  id: string,
  category: ProviderDocument["category"],
  originalFilename: string,
  sizeBytes: number,
): ProviderDocument => ({
  id,
  providerId: DEMO_PROVIDER_ID,
  category,
  originalFilename,
  mimeType: "application/pdf",
  sizeBytes,
  createdAt: REGISTERED_AT,
  updatedAt: REGISTERED_AT,
});

const DEMO_DOCUMENTS: ProviderDocument[] = [
  demoDocument("demo-doc-cv", "cv_resume", "Maya-Thompson-CV.pdf", 184_320),
  demoDocument(
    "demo-doc-hha",
    "professional_certificate",
    "HHA-certificate.pdf",
    412_672,
  ),
  demoDocument(
    "demo-doc-reference",
    "reference_letter",
    "Reference-Sunrise-Home-Care.pdf",
    96_256,
  ),
];

/** Same sections and weights as the API (`provider/overview`). */
const DEMO_COMPLETION: ProfileCompletion = (() => {
  const sections: ProfileCompletion["sections"] = [
    {
      key: "personal_info",
      label: "Personal information",
      weight: 20,
      complete: true,
    },
    {
      key: "profile_picture",
      label: "Profile picture",
      weight: 10,
      complete: false,
    },
    {
      key: "services",
      label: "Services & job interests",
      weight: 25,
      complete: true,
    },
    {
      key: "availability",
      label: "Availability & work preferences",
      weight: 25,
      complete: true,
    },
    { key: "cv", label: "CV / resume", weight: 10, complete: true },
    {
      key: "supporting_documents",
      label: "Certificates, references or licenses",
      weight: 10,
      complete: true,
    },
  ];
  return {
    percentage: sections.reduce(
      (total, section) => total + (section.complete ? section.weight : 0),
      0,
    ),
    sections,
  };
})();

/** Documents a provider may keep (API `MAX_ACTIVE_DOCUMENTS`). */
const MAX_DOCUMENTS = 30;

/** `GET /provider/onboarding`: registered and confirmed. */
export const demoProviderOnboardingStatus = (): ProviderOnboardingStatus => ({
  personalInfo: true,
  serviceProfile: true,
  documentsCount: DEMO_DOCUMENTS.length,
  workPreferences: true,
  completedAt: CONFIRMED_AT,
  profileConfirmedAt: CONFIRMED_AT,
});

/** `GET /provider/profile` */
export const demoProviderProfile = (): ProviderProfile => ({
  ...DEMO_PROFILE,
  address: DEMO_PROFILE.address && { ...DEMO_PROFILE.address },
});

/** `GET /provider/service-profile` */
export const demoProviderServiceProfile =
  (): ProviderServiceProfileEnvelope => ({
    completed: true,
    profile: structuredClone(DEMO_SERVICE_PROFILE),
  });

/** `GET /provider/work-preferences` */
export const demoProviderWorkPreferences =
  (): ProviderWorkPreferencesEnvelope => ({
    completed: true,
    preferences: structuredClone(DEMO_WORK_PREFERENCES),
  });

/** `GET /provider/documents` */
export const demoProviderDocuments = (): ProviderDocumentList => ({
  documents: structuredClone(DEMO_DOCUMENTS),
  remainingSlots: MAX_DOCUMENTS - DEMO_DOCUMENTS.length,
});

/** `GET /provider/overview` */
export const demoProviderOverview = (): ProviderOverview => ({
  profile: demoProviderProfile(),
  serviceProfile: structuredClone(DEMO_SERVICE_PROFILE),
  workPreferences: structuredClone(DEMO_WORK_PREFERENCES),
  documents: structuredClone(DEMO_DOCUMENTS),
  onboarding: demoProviderOnboardingStatus(),
  completion: structuredClone(DEMO_COMPLETION),
});
