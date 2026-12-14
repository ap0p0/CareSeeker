import type {
  ProfileCompletion,
  ProviderDocument,
  ProviderDocumentCategory,
  ProviderOnboardingStatus,
  ProviderProfile,
  ProviderServiceProfile,
  ProviderWorkPreferences,
  VehicleType,
  WorkType,
} from "../../provider";
import type {
  CareServiceCategory,
  CareSkill,
  CareTask,
  ClientGroup,
  ProfessionalQualification,
  SpokenLanguage,
} from "../../../utils/careOptions";
import type { Gender } from "../../../utils/gender";
import type { AdminProvider, ProviderVerificationStatus } from "../types";
import { dayFromNow, fromNow, mockUuid } from "./mockUtils";

/**
 * Sample care providers for the admin app: every provider is a complete
 * `GET /provider/overview` (profile, services, work preferences, documents,
 * onboarding, completion) plus what only admins see (verification, reviews).
 *
 * The cast covers every state an admin meets: verified providers working on
 * jobs, providers waiting for verification at each onboarding stage, and a
 * rejected one. Names match caregivers from the client app's sample data
 * where they play the same role (e.g. the hired caregivers).
 *
 * Job counts are derived from the jobs in `mockStore.ts`.
 */

export type MockProviderSeed = Omit<AdminProvider, "jobs">;

/** Stable `users.id` of a sample provider. */
export const providerId = (key: string) => mockUuid(`provider:${key}`);

// ─── Builders ────────────────────────────────────────────────────────────────

/** How far the provider got in the four onboarding steps. */
type OnboardingStage =
  /** Step 1 only (just registered). */
  | "personal_info"
  /** Steps 1–2. */
  | "services"
  /** Steps 1–3. */
  | "documents"
  /** Finished, but has not confirmed the review page yet. */
  | "completed"
  /** Finished and confirmed: uses the dashboard. */
  | "confirmed";

type ServicesSpec = {
  careServices: CareServiceCategory[];
  skills: CareSkill[];
  yearsOfExperience: number;
  previousCareExperience: string;
  qualifications: ProfessionalQualification[];
  languages: SpokenLanguage[];
  coverLetter: string;
  jobCategories: CareServiceCategory[];
  tasksWilling: CareTask[];
  tasksUnwilling: CareTask[];
  clientGroups: ClientGroup[];
};

type WorkSpec = {
  days: number[];
  /** Available hours on those days; all day when omitted. */
  hours?: { start: string; end: string; endsNextDay?: boolean };
  workType: WorkType;
  /** Dollars per hour. */
  preferredRate: number;
  minRate: number;
  weeklyHours: [min: number, max: number];
  travelMiles: number;
  vehicle?: VehicleType;
  wheelchairAccessible?: boolean;
  fixedPrice?: boolean;
  oneTime?: boolean;
  monthly?: boolean;
  overnight?: boolean;
  liveIn?: boolean;
  emergency?: boolean;
  /** `YYYY-MM-DD` offset; starts immediately when omitted. */
  availableInDays?: number;
  notes?: string;
};

type ProviderSpec = {
  key: string;
  name: string;
  surname: string;
  gender: Gender | null;
  age: number;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  photo: boolean;
  joinedDaysAgo: number;
  verification: ProviderVerificationStatus;
  stage: OnboardingStage;
  services?: ServicesSpec;
  work?: WorkSpec;
  documents?: [ProviderDocumentCategory, string][];
  rating?: number;
  reviewCount?: number;
};

const STAGE_ORDER: OnboardingStage[] = [
  "personal_info",
  "services",
  "documents",
  "completed",
  "confirmed",
];

const reached = (stage: OnboardingStage, step: OnboardingStage) =>
  STAGE_ORDER.indexOf(stage) >= STAGE_ORDER.indexOf(step);

/**
 * Profile pictures are short-lived signed URLs in the API; the sample uses
 * an inline initials avatar so it works offline.
 */
const initialsAvatar = (name: string, surname: string): string => {
  const palette = ["#1e6f5c", "#28527a", "#8a4f7d", "#b85c38", "#4a6fa5"];
  const color = palette[(name.length + surname.length) % palette.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" rx="48" fill="${color}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="36" fill="#fff">${name[0]}${surname[0]}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  png: "image/png",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/** `computeCompletion` of the API (`provider/overview/overview.service.ts`). */
export const completionOf = (
  profile: ProviderProfile,
  hasServiceProfile: boolean,
  hasWorkPreferences: boolean,
  documents: ProviderDocument[],
): ProfileCompletion => {
  const sections: ProfileCompletion["sections"] = [
    {
      key: "personal_info",
      label: "Personal information",
      weight: 20,
      complete: Boolean(
        profile.dateOfBirth && profile.phone && profile.address,
      ),
    },
    {
      key: "profile_picture",
      label: "Profile picture",
      weight: 10,
      complete: profile.profileImageUrl !== null,
    },
    {
      key: "services",
      label: "Services & job interests",
      weight: 25,
      complete: hasServiceProfile,
    },
    {
      key: "availability",
      label: "Availability & work preferences",
      weight: 25,
      complete: hasWorkPreferences,
    },
    {
      key: "cv",
      label: "CV / resume",
      weight: 10,
      complete: documents.some((document) => document.category === "cv_resume"),
    },
    {
      key: "supporting_documents",
      label: "Certificates, references or licenses",
      weight: 10,
      complete: documents.some((document) =>
        [
          "reference_letter",
          "educational_certificate",
          "professional_certificate",
          "medical_license_permit",
        ].includes(document.category),
      ),
    },
  ];
  return {
    percentage: sections.reduce(
      (total, section) => total + (section.complete ? section.weight : 0),
      0,
    ),
    sections,
  };
};

/** The API reports `active` for approved providers only. */
export const providerProfileStatus = (
  verification: ProviderVerificationStatus,
): ProviderProfile["status"] =>
  verification === "approved" ? "active" : "pending_verification";

const buildProvider = (spec: ProviderSpec): MockProviderSeed => {
  const id = providerId(spec.key);
  const joinedAt = fromNow(-spec.joinedDaysAgo, 10);
  // Each onboarding step was saved a day after the previous one.
  const stepAt = (step: number) =>
    fromNow(-spec.joinedDaysAgo + step, 11 + step);

  const profile: ProviderProfile = {
    id,
    userId: id,
    name: spec.name,
    surname: spec.surname,
    email: `${spec.name}.${spec.surname}@example.com`.toLowerCase(),
    dateOfBirth: dayFromNow(-Math.round(spec.age * 365.25) - 40),
    gender: spec.gender,
    phone: spec.phone,
    address: {
      addressLine1: spec.street,
      city: spec.city,
      state: spec.state,
      postalCode: spec.postalCode,
    },
    profileImageUrl: spec.photo
      ? initialsAvatar(spec.name, spec.surname)
      : null,
    status: providerProfileStatus(spec.verification),
    createdAt: joinedAt,
    updatedAt: joinedAt,
  };

  const serviceProfile: ProviderServiceProfile | null =
    spec.services && reached(spec.stage, "services")
      ? {
          ...spec.services,
          otherCareService: null,
          otherSkill: null,
          otherQualification: null,
          otherLanguage: null,
          createdAt: stepAt(1),
          updatedAt: stepAt(1),
        }
      : null;

  const documents: ProviderDocument[] = reached(spec.stage, "documents")
    ? (spec.documents ?? []).map(([category, originalFilename], index) => ({
        id: mockUuid(`document:${spec.key}:${index}`),
        providerId: id,
        category,
        originalFilename,
        mimeType:
          MIME_BY_EXTENSION[originalFilename.split(".").pop() ?? ""] ??
          "application/pdf",
        sizeBytes: 180_000 + ((spec.key.length * 7919 * (index + 3)) % 900_000),
        createdAt: stepAt(2),
        updatedAt: stepAt(2),
      }))
    : [];

  const work = spec.work;
  const workPreferences: ProviderWorkPreferences | null =
    work && reached(spec.stage, "completed")
      ? {
          workingDays: work.days.map((dayOfWeek) => ({
            dayOfWeek,
            mode: work.hours ? "available_windows" : "all_day",
            windows: work.hours
              ? [
                  {
                    start: work.hours.start,
                    end: work.hours.end,
                    endsNextDay: work.hours.endsNextDay ?? false,
                  },
                ]
              : [],
          })),
          workType: work.workType,
          availabilityStart:
            work.availableInDays === undefined ? "immediate" : "specific_date",
          availableFrom:
            work.availableInDays === undefined
              ? null
              : dayFromNow(work.availableInDays),
          acceptsHourly: true,
          acceptsFixedPrice: work.fixedPrice ?? false,
          acceptsOneTimeJobs: work.oneTime ?? false,
          acceptsDailyJobs: true,
          acceptsWeeklyJobs: true,
          acceptsMonthlyJobs: work.monthly ?? false,
          availableOvernight: work.overnight ?? false,
          availableLiveIn: work.liveIn ?? false,
          availableEmergency: work.emergency ?? false,
          maxTravelDistanceMiles: work.travelMiles,
          offersTransportation: Boolean(work.vehicle),
          vehicleType: work.vehicle ?? null,
          vehicleWheelchairAccessible: work.vehicle
            ? (work.wheelchairAccessible ?? false)
            : null,
          minWeeklyHours: work.weeklyHours[0],
          maxWeeklyHours: work.weeklyHours[1],
          preferredHourlyRateCents: work.preferredRate * 100,
          minHourlyRateCents: work.minRate * 100,
          matchingNotes: work.notes ?? null,
          createdAt: stepAt(3),
          updatedAt: stepAt(3),
        }
      : null;

  const onboarding: ProviderOnboardingStatus = {
    personalInfo: true,
    serviceProfile: serviceProfile !== null,
    documentsCount: documents.length,
    workPreferences: workPreferences !== null,
    completedAt: reached(spec.stage, "completed") ? stepAt(3) : null,
    profileConfirmedAt: reached(spec.stage, "confirmed") ? stepAt(4) : null,
  };

  return {
    profile,
    serviceProfile,
    workPreferences,
    documents,
    onboarding,
    completion: completionOf(
      profile,
      serviceProfile !== null,
      workPreferences !== null,
      documents,
    ),
    verificationStatus: spec.verification,
    rating: spec.rating ?? null,
    reviewCount: spec.reviewCount ?? 0,
  };
};

// ─── Sample providers ────────────────────────────────────────────────────────

const ELDER_TASKS: CareTask[] = [
  "bathing_hygiene",
  "dressing_grooming",
  "meal_preparation",
  "medication_reminders",
  "mobility_transfers",
  "companionship",
];

const PROVIDER_SPECS: ProviderSpec[] = [
  {
    key: "ana-torres",
    name: "Ana",
    surname: "Torres",
    gender: "female",
    age: 38,
    phone: "+17205550101",
    street: "1450 Logan St",
    city: "Denver",
    state: "CO",
    postalCode: "80203",
    photo: true,
    joinedDaysAgo: 240,
    verification: "approved",
    stage: "confirmed",
    services: {
      careServices: ["elderly_care", "personal_care", "companionship"],
      skills: [
        "dementia_alzheimers_care",
        "mobility_transfer_assistance",
        "personal_hygiene_assistance",
        "first_aid_cpr",
      ],
      yearsOfExperience: 8,
      previousCareExperience:
        "Eight years as a home health aide with an agency in Denver, mostly clients living with dementia.",
      qualifications: ["hha", "cpr_first_aid_certification"],
      languages: ["english", "spanish"],
      coverLetter:
        "I help older adults stay safe and comfortable at home, with patience and a sense of humor.",
      jobCategories: ["elderly_care", "personal_care"],
      tasksWilling: [...ELDER_TASKS, "toileting_incontinence_care"],
      tasksUnwilling: ["pet_care"],
      clientGroups: ["seniors", "people_with_dementia"],
    },
    work: {
      days: [1, 2, 3, 4, 5],
      hours: { start: "07:00", end: "15:00" },
      workType: "full_time",
      preferredRate: 30,
      minRate: 26,
      weeklyHours: [20, 40],
      travelMiles: 15,
      vehicle: "car",
      oneTime: true,
    },
    documents: [
      ["cv_resume", "Ana_Torres_CV.pdf"],
      ["professional_certificate", "HHA_certificate.pdf"],
      ["reference_letter", "Reference_Sunrise_Home_Care.pdf"],
    ],
    rating: 4.9,
    reviewCount: 41,
  },
  {
    key: "james-whitfield",
    name: "James",
    surname: "Whitfield",
    gender: "male",
    age: 34,
    phone: "+17205550102",
    street: "2210 S Havana St",
    city: "Aurora",
    state: "CO",
    postalCode: "80014",
    photo: true,
    joinedDaysAgo: 190,
    verification: "approved",
    stage: "confirmed",
    services: {
      careServices: ["elderly_care", "personal_care", "disability_assistance"],
      skills: [
        "mobility_transfer_assistance",
        "transportation",
        "first_aid_cpr",
      ],
      yearsOfExperience: 6,
      previousCareExperience:
        "CNA on a post-surgical ward, then private care for clients recovering at home.",
      qualifications: ["cna", "cpr_first_aid_certification"],
      languages: ["english"],
      coverLetter:
        "Strong, careful with transfers, and I drive a wheelchair-accessible van.",
      jobCategories: ["elderly_care", "disability_assistance"],
      tasksWilling: [
        "mobility_transfers",
        "heavy_lifting",
        "bathing_hygiene",
        "transportation_driving",
        "companionship",
      ],
      tasksUnwilling: ["overnight_care"],
      clientGroups: ["seniors", "post_surgery_recovery", "veterans"],
    },
    work: {
      days: [1, 3, 5],
      hours: { start: "08:00", end: "16:00" },
      workType: "part_time",
      preferredRate: 32,
      minRate: 28,
      weeklyHours: [10, 30],
      travelMiles: 20,
      vehicle: "minivan",
      wheelchairAccessible: true,
      oneTime: true,
      fixedPrice: true,
    },
    documents: [
      ["cv_resume", "James_Whitfield_Resume.pdf"],
      ["professional_certificate", "CNA_License_CO.pdf"],
    ],
    rating: 4.8,
    reviewCount: 27,
  },
  {
    key: "mei-lin",
    name: "Mei",
    surname: "Lin",
    gender: "female",
    age: 27,
    phone: "+17205550103",
    street: "845 E 17th Ave",
    city: "Denver",
    state: "CO",
    postalCode: "80218",
    photo: true,
    joinedDaysAgo: 120,
    verification: "approved",
    stage: "confirmed",
    services: {
      careServices: ["companionship", "household_assistance"],
      skills: ["meal_preparation", "companionship_emotional_support"],
      yearsOfExperience: 3,
      previousCareExperience:
        "Companion for two seniors in my neighborhood; meals, errands and outings.",
      qualifications: ["caregiver_certification"],
      languages: ["english", "chinese"],
      coverLetter: "Friendly, organized and a good cook.",
      jobCategories: ["companionship", "household_assistance"],
      tasksWilling: [
        "meal_preparation",
        "shopping_errands",
        "companionship",
        "light_housekeeping",
        "transportation_driving",
      ],
      tasksUnwilling: ["heavy_lifting", "toileting_incontinence_care"],
      clientGroups: ["seniors"],
    },
    work: {
      days: [2, 4, 6],
      workType: "flexible",
      preferredRate: 24,
      minRate: 20,
      weeklyHours: [5, 20],
      travelMiles: 10,
      vehicle: "car",
      oneTime: true,
      fixedPrice: true,
      monthly: true,
    },
    documents: [
      ["cv_resume", "Mei_Lin_CV.pdf"],
      ["educational_certificate", "Caregiver_Certification.pdf"],
    ],
    rating: 5,
    reviewCount: 12,
  },
  {
    key: "samuel-adeyemi",
    name: "Samuel",
    surname: "Adeyemi",
    gender: "male",
    age: 45,
    phone: "+13035550104",
    street: "7600 W Alameda Ave",
    city: "Lakewood",
    state: "CO",
    postalCode: "80226",
    photo: true,
    joinedDaysAgo: 300,
    verification: "approved",
    stage: "confirmed",
    services: {
      careServices: ["medical_nursing", "elderly_care"],
      skills: [
        "medication_management",
        "palliative_hospice_care",
        "first_aid_cpr",
      ],
      yearsOfExperience: 11,
      previousCareExperience:
        "Licensed practical nurse in hospice and long-term care for eleven years.",
      qualifications: ["lpn_lvn", "cpr_first_aid_certification"],
      languages: ["english", "french"],
      coverLetter:
        "Calm overnight care and careful medication management for complex needs.",
      jobCategories: ["medical_nursing", "elderly_care"],
      tasksWilling: [...ELDER_TASKS, "overnight_care"],
      tasksUnwilling: ["transportation_driving"],
      clientGroups: ["seniors", "hospice_palliative", "chronic_illness"],
    },
    work: {
      days: [0, 5, 6],
      hours: { start: "20:00", end: "08:00", endsNextDay: true },
      workType: "part_time",
      preferredRate: 38,
      minRate: 34,
      weeklyHours: [12, 36],
      travelMiles: 25,
      overnight: true,
      emergency: true,
    },
    documents: [
      ["cv_resume", "S_Adeyemi_CV.pdf"],
      ["medical_license_permit", "LPN_License_Colorado.pdf"],
      ["reference_letter", "Reference_Mercy_Hospice.pdf"],
    ],
    rating: 4.7,
    reviewCount: 33,
  },
  {
    key: "rosa-delgado",
    name: "Rosa",
    surname: "Delgado",
    gender: "female",
    age: 52,
    phone: "+17205550105",
    street: "15200 E 6th Ave",
    city: "Aurora",
    state: "CO",
    postalCode: "80011",
    photo: true,
    joinedDaysAgo: 410,
    verification: "approved",
    stage: "confirmed",
    services: {
      careServices: ["elderly_care", "personal_care", "household_assistance"],
      skills: [
        "meal_preparation",
        "housekeeping",
        "personal_hygiene_assistance",
        "companionship_emotional_support",
      ],
      yearsOfExperience: 14,
      previousCareExperience:
        "Fourteen years of live-in care for older adults, several after hip or knee surgery.",
      qualifications: ["hha", "caregiver_certification"],
      languages: ["spanish", "english"],
      coverLetter: "Bilingual, warm and patient. Live-in care is my specialty.",
      jobCategories: ["elderly_care", "personal_care"],
      tasksWilling: [...ELDER_TASKS, "light_housekeeping", "laundry"],
      tasksUnwilling: ["transportation_driving"],
      clientGroups: ["seniors", "post_surgery_recovery"],
    },
    work: {
      days: [0, 1, 2, 3, 4, 5, 6],
      workType: "full_time",
      preferredRate: 27,
      minRate: 24,
      weeklyHours: [40, 60],
      travelMiles: 30,
      liveIn: true,
      overnight: true,
    },
    documents: [
      ["cv_resume", "Rosa_Delgado_CV.docx"],
      ["professional_certificate", "HHA_Certificate_Rosa.pdf"],
      ["reference_letter", "Letter_Martinez_family.pdf"],
    ],
    rating: 4.9,
    reviewCount: 58,
  },
  {
    key: "daniel-okafor",
    name: "Daniel",
    surname: "Okafor",
    gender: "male",
    age: 31,
    phone: "+13035550106",
    street: "1900 Folsom St",
    city: "Boulder",
    state: "CO",
    postalCode: "80302",
    photo: true,
    joinedDaysAgo: 150,
    verification: "approved",
    stage: "confirmed",
    services: {
      careServices: ["elderly_care", "personal_care"],
      skills: ["mobility_transfer_assistance", "meal_preparation"],
      yearsOfExperience: 5,
      previousCareExperience:
        "CNA in assisted living, then morning routines for clients at home.",
      qualifications: ["cna"],
      languages: ["english"],
      coverLetter: "Reliable mornings: getting ready, breakfast and exercises.",
      jobCategories: ["elderly_care", "personal_care"],
      tasksWilling: [
        "dressing_grooming",
        "meal_preparation",
        "mobility_transfers",
        "companionship",
      ],
      tasksUnwilling: ["overnight_care"],
      clientGroups: ["seniors", "adults_with_disabilities"],
    },
    work: {
      days: [1, 2, 3, 4, 5],
      hours: { start: "07:00", end: "13:00" },
      workType: "part_time",
      preferredRate: 32,
      minRate: 28,
      weeklyHours: [10, 25],
      travelMiles: 12,
      vehicle: "car",
    },
    documents: [
      ["cv_resume", "Daniel_Okafor_CV.pdf"],
      ["professional_certificate", "CNA_Daniel_Okafor.pdf"],
    ],
    rating: 4.9,
    reviewCount: 19,
  },
  {
    key: "aisha-rahman",
    name: "Aisha",
    surname: "Rahman",
    gender: "female",
    age: 29,
    phone: "+17205550107",
    street: "3300 W 38th Ave",
    city: "Denver",
    state: "CO",
    postalCode: "80211",
    photo: false,
    joinedDaysAgo: 95,
    verification: "approved",
    stage: "confirmed",
    services: {
      careServices: ["disability_assistance", "companionship"],
      skills: ["special_needs_support", "companionship_emotional_support"],
      yearsOfExperience: 4,
      previousCareExperience:
        "Support worker for adults with intellectual disabilities in a day program.",
      qualifications: ["caregiver_certification"],
      languages: ["english", "arabic"],
      coverLetter: "I love outings, cooking together and building routines.",
      jobCategories: ["disability_assistance", "companionship"],
      tasksWilling: [
        "companionship",
        "shopping_errands",
        "meal_preparation",
        "transportation_driving",
      ],
      tasksUnwilling: ["heavy_lifting"],
      clientGroups: ["adults_with_disabilities", "mental_health"],
    },
    work: {
      days: [0, 6],
      hours: { start: "09:00", end: "17:00" },
      workType: "part_time",
      preferredRate: 25,
      minRate: 22,
      weeklyHours: [6, 16],
      travelMiles: 15,
      vehicle: "car",
    },
    documents: [["cv_resume", "Aisha_Rahman_Resume.pdf"]],
    rating: 4.7,
    reviewCount: 15,
  },
  {
    key: "maria-gomez",
    name: "Maria",
    surname: "Gomez",
    gender: "female",
    age: 41,
    phone: "+13035550108",
    street: "980 Wadsworth Blvd",
    city: "Lakewood",
    state: "CO",
    postalCode: "80214",
    photo: true,
    joinedDaysAgo: 210,
    verification: "approved",
    stage: "confirmed",
    services: {
      careServices: ["elderly_care", "personal_care"],
      skills: ["dementia_alzheimers_care", "personal_hygiene_assistance"],
      yearsOfExperience: 9,
      previousCareExperience:
        "Night shifts in a memory-care home; private overnight care since.",
      qualifications: ["hha"],
      languages: ["spanish", "english"],
      coverLetter: "A calm presence at night for people living with dementia.",
      jobCategories: ["elderly_care"],
      tasksWilling: [
        "overnight_care",
        "toileting_incontinence_care",
        "companionship",
      ],
      tasksUnwilling: ["transportation_driving"],
      clientGroups: ["seniors", "people_with_dementia"],
    },
    work: {
      days: [0, 5, 6],
      hours: { start: "21:00", end: "07:00", endsNextDay: true },
      workType: "part_time",
      preferredRate: 30,
      minRate: 27,
      weeklyHours: [20, 36],
      travelMiles: 20,
      overnight: true,
    },
    documents: [
      ["cv_resume", "Maria_Gomez_CV.pdf"],
      ["professional_certificate", "HHA_Maria_Gomez.pdf"],
    ],
    rating: 4.8,
    reviewCount: 22,
  },
  {
    key: "helen-parker",
    name: "Helen",
    surname: "Parker",
    gender: "female",
    age: 63,
    phone: "+13035550109",
    street: "5800 S Prince St",
    city: "Littleton",
    state: "CO",
    postalCode: "80120",
    photo: true,
    joinedDaysAgo: 365,
    verification: "approved",
    stage: "confirmed",
    services: {
      careServices: ["companionship", "medical_nursing"],
      skills: ["medication_management", "companionship_emotional_support"],
      yearsOfExperience: 30,
      previousCareExperience:
        "Retired registered nurse; now regular check-in visits for older adults.",
      qualifications: ["rn", "nursing_degree"],
      languages: ["english"],
      coverLetter: "Thoughtful check-ins and clear reports to the family.",
      jobCategories: ["companionship"],
      tasksWilling: [
        "companionship",
        "light_housekeeping",
        "medication_reminders",
      ],
      tasksUnwilling: ["heavy_lifting", "overnight_care"],
      clientGroups: ["seniors", "chronic_illness"],
    },
    work: {
      days: [2, 4],
      hours: { start: "10:00", end: "16:00" },
      workType: "flexible",
      preferredRate: 45,
      minRate: 40,
      weeklyHours: [2, 10],
      travelMiles: 10,
      vehicle: "suv",
      fixedPrice: true,
      monthly: true,
    },
    documents: [
      ["cv_resume", "Helen_Parker_CV.pdf"],
      ["medical_license_permit", "RN_License_Parker.pdf"],
    ],
    rating: 5,
    reviewCount: 8,
  },
  {
    key: "grace-kim",
    name: "Grace",
    surname: "Kim",
    gender: "female",
    age: 26,
    phone: "+17205550110",
    street: "1201 Pennsylvania St",
    city: "Denver",
    state: "CO",
    postalCode: "80203",
    photo: true,
    joinedDaysAgo: 30,
    verification: "approved",
    stage: "confirmed",
    services: {
      careServices: ["elderly_care", "companionship"],
      skills: ["meal_preparation", "medication_management"],
      yearsOfExperience: 2,
      previousCareExperience:
        "Caregiver for my grandmother for two years, then a hospital volunteer.",
      qualifications: ["cpr_first_aid_certification"],
      languages: ["english", "korean"],
      coverLetter: "Short visits and hospital discharges, on short notice.",
      jobCategories: ["elderly_care", "companionship"],
      tasksWilling: [
        "meal_preparation",
        "medication_reminders",
        "companionship",
        "light_housekeeping",
      ],
      tasksUnwilling: ["heavy_lifting"],
      clientGroups: ["seniors", "post_surgery_recovery"],
    },
    work: {
      days: [1, 2, 3, 4, 5],
      workType: "flexible",
      preferredRate: 26,
      minRate: 22,
      weeklyHours: [4, 20],
      travelMiles: 15,
      oneTime: true,
      fixedPrice: true,
      emergency: true,
    },
    documents: [
      ["cv_resume", "Grace_Kim_CV.pdf"],
      ["professional_certificate", "CPR_First_Aid_2025.pdf"],
    ],
  },
  {
    key: "lucas-moreau",
    name: "Lucas",
    surname: "Moreau",
    gender: "male",
    age: 24,
    phone: "+15125550111",
    street: "2100 Manor Rd",
    city: "Austin",
    state: "TX",
    postalCode: "78722",
    photo: true,
    joinedDaysAgo: 60,
    verification: "approved",
    stage: "confirmed",
    services: {
      careServices: ["child_care"],
      skills: ["child_development", "first_aid_cpr"],
      yearsOfExperience: 4,
      previousCareExperience:
        "After-school program leader and nanny for two families.",
      qualifications: [
        "early_childhood_education",
        "cpr_first_aid_certification",
      ],
      languages: ["english", "french"],
      coverLetter: "Homework help, board games and soccer after school.",
      jobCategories: ["child_care"],
      tasksWilling: [
        "transportation_driving",
        "meal_preparation",
        "companionship",
      ],
      tasksUnwilling: ["bathing_hygiene", "overnight_care"],
      clientGroups: ["children"],
    },
    work: {
      days: [1, 2, 3, 4, 5],
      hours: { start: "14:00", end: "19:00" },
      workType: "part_time",
      preferredRate: 22,
      minRate: 18,
      weeklyHours: [8, 25],
      travelMiles: 8,
      vehicle: "car",
    },
    documents: [
      ["cv_resume", "Lucas_Moreau_CV.pdf"],
      ["educational_certificate", "ECE_Diploma.pdf"],
    ],
    rating: 4.8,
    reviewCount: 6,
  },
  // Waiting for verification — onboarding finished and confirmed.
  {
    key: "ethan-brooks",
    name: "Ethan",
    surname: "Brooks",
    gender: "male",
    age: 30,
    phone: "+17205550112",
    street: "4400 E Evans Ave",
    city: "Denver",
    state: "CO",
    postalCode: "80222",
    photo: true,
    joinedDaysAgo: 9,
    verification: "pending",
    stage: "confirmed",
    services: {
      careServices: ["companionship", "household_assistance"],
      skills: ["transportation", "companionship_emotional_support"],
      yearsOfExperience: 4,
      previousCareExperience:
        "Drove seniors to appointments for a non-profit for four years.",
      qualifications: ["cpr_first_aid_certification"],
      languages: ["english"],
      coverLetter: "Appointments, errands and good company on the way.",
      jobCategories: ["companionship", "household_assistance"],
      tasksWilling: [
        "transportation_driving",
        "shopping_errands",
        "companionship",
      ],
      tasksUnwilling: ["bathing_hygiene", "toileting_incontinence_care"],
      clientGroups: ["seniors", "veterans"],
    },
    work: {
      days: [1, 2, 3, 4, 5, 6],
      hours: { start: "08:00", end: "18:00" },
      workType: "flexible",
      preferredRate: 26,
      minRate: 22,
      weeklyHours: [5, 30],
      travelMiles: 25,
      vehicle: "van",
      wheelchairAccessible: true,
      oneTime: true,
      fixedPrice: true,
    },
    documents: [
      ["cv_resume", "Ethan_Brooks_Resume.pdf"],
      ["professional_certificate", "CPR_Certificate_Brooks.jpg"],
      ["other", "Drivers_License_Scan.png"],
    ],
  },
  // Waiting for verification — finished onboarding, review page not confirmed.
  {
    key: "paulo-silva",
    name: "Paulo",
    surname: "Silva",
    gender: "male",
    age: 22,
    phone: "+15125550113",
    street: "6001 Airport Blvd",
    city: "Austin",
    state: "TX",
    postalCode: "78752",
    photo: false,
    joinedDaysAgo: 5,
    verification: "pending",
    stage: "completed",
    services: {
      careServices: ["companionship", "household_assistance"],
      skills: ["housekeeping", "companionship_emotional_support"],
      yearsOfExperience: 1,
      previousCareExperience: "Helped my grandparents at home for a year.",
      qualifications: [],
      languages: ["portuguese", "english", "spanish"],
      coverLetter: "Light housekeeping and company, in three languages.",
      jobCategories: ["companionship", "household_assistance"],
      tasksWilling: ["light_housekeeping", "laundry", "companionship"],
      tasksUnwilling: ["bathing_hygiene", "heavy_lifting"],
      clientGroups: ["seniors"],
    },
    work: {
      days: [1, 3, 5],
      workType: "part_time",
      preferredRate: 20,
      minRate: 17,
      weeklyHours: [5, 20],
      travelMiles: 10,
      availableInDays: 14,
    },
  },
  // Waiting for verification — stopped after step 2 (no documents yet).
  {
    key: "priya-sharma",
    name: "Priya",
    surname: "Sharma",
    gender: "female",
    age: 33,
    phone: "+15125550114",
    street: "8900 Research Blvd",
    city: "Austin",
    state: "TX",
    postalCode: "78758",
    photo: true,
    joinedDaysAgo: 3,
    verification: "pending",
    stage: "services",
    services: {
      careServices: ["personal_care", "elderly_care"],
      skills: [
        "personal_hygiene_assistance",
        "mobility_transfer_assistance",
        "meal_preparation",
      ],
      yearsOfExperience: 5,
      previousCareExperience:
        "CNA in a rehabilitation center: hygiene, feeding and mobility support.",
      qualifications: ["cna"],
      languages: ["english", "hindi"],
      coverLetter: "Gentle personal care with dignity.",
      jobCategories: ["personal_care", "elderly_care"],
      tasksWilling: [
        "bathing_hygiene",
        "feeding_assistance",
        "mobility_transfers",
      ],
      tasksUnwilling: ["pet_care"],
      clientGroups: ["seniors", "chronic_illness"],
    },
  },
  // Waiting for verification — just registered (step 1 only).
  {
    key: "olga-petrova",
    name: "Olga",
    surname: "Petrova",
    gender: null,
    age: 47,
    phone: "+17205550115",
    street: "300 W 11th Ave",
    city: "Denver",
    state: "CO",
    postalCode: "80204",
    photo: false,
    joinedDaysAgo: 1,
    verification: "pending",
    stage: "personal_info",
  },
  // Rejected: the certificate could not be verified.
  {
    key: "kevin-brandt",
    name: "Kevin",
    surname: "Brandt",
    gender: "male",
    age: 36,
    phone: "+13035550116",
    street: "120 Main St",
    city: "Longmont",
    state: "CO",
    postalCode: "80501",
    photo: true,
    joinedDaysAgo: 45,
    verification: "rejected",
    stage: "confirmed",
    services: {
      careServices: ["medical_nursing"],
      skills: ["medication_management"],
      yearsOfExperience: 7,
      previousCareExperience: "Home care nurse (license under review).",
      qualifications: ["rn"],
      languages: ["english", "russian"],
      coverLetter: "Experienced with medication schedules and wound care.",
      jobCategories: ["medical_nursing"],
      tasksWilling: ["medication_reminders", "mobility_transfers"],
      tasksUnwilling: ["light_housekeeping", "laundry"],
      clientGroups: ["chronic_illness"],
    },
    work: {
      days: [1, 2, 3, 4],
      workType: "full_time",
      preferredRate: 48,
      minRate: 42,
      weeklyHours: [30, 40],
      travelMiles: 20,
      vehicle: "truck",
    },
    documents: [
      ["cv_resume", "Kevin_Brandt_CV.pdf"],
      ["medical_license_permit", "RN_License_expired.jpg"],
    ],
  },
];

/** Every sample provider (the store orders them). */
export const mockProviderSeeds = (): MockProviderSeed[] =>
  PROVIDER_SPECS.map(buildProvider);
