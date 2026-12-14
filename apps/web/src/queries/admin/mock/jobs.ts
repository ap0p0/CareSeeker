import type {
  JobBilling,
  JobClosureRequest,
  JobDetails,
  JobPipeline,
  JobPostStatus,
} from "../../client";
import type { AdminJob } from "../types";
import { oneTimeDetails, recurringDetails } from "./careDetails";
import { dayFromNow, fromNow, mockJobId, mockUuid } from "./mockUtils";
import { providerId, type MockProviderSeed } from "./providers";
import { seekerRefs } from "./seekers";

/**
 * Sample jobs for the admin app: the seeker's `ClientJobOverview` (same
 * fields as the API's job plus the hiring overlay) and who it belongs to.
 *
 * Every status appears, including what only admins act on: a closure
 * request waiting for approval, an overdue invoice, finished jobs. Names
 * always come from the sample seekers and providers, so a job, its seeker
 * and its caregiver agree everywhere (the hired caregiver's name and rating
 * are the provider's).
 */

// ─── Builders ────────────────────────────────────────────────────────────────

const NO_PIPELINE: JobPipeline = {
  recommended: 0,
  applied: 0,
  newApplicants: 0,
  interviewing: 0,
};

type JobSpec = {
  key: string;
  /** Sample seeker key (`seekers.ts`). */
  seeker: string;
  /**
   * Where care takes place. Defaults to the care recipient's city / state /
   * ZIP; required for accounts registered for oneself.
   */
  where?: { city: string; state: string; postalCode: string };
  status: JobPostStatus;
  title: string;
  description: string;
  details: JobDetails;
  postedDaysAgo: number;
  postedHour?: number;
  pipeline?: JobPipeline;
  unreadMessages?: number;
  /** `hired` and `completed`: the provider (sample key). */
  hired?: {
    provider: string;
    /** Days ago (0 = today). */
    startedDaysAgo: number;
    /** `[days from now, hour]` of the next visit; none when omitted. */
    nextVisit?: [number, number];
  };
  /** `offer_sent`: the provider the offer went to. */
  offer?: { provider: string; sentDaysAgo: number; expiresInDays: number };
  billing?: JobBilling;
  pausedDaysAgo?: number;
  editedDaysAgo?: number;
  closedDaysAgo?: number;
  closureRequest?: Omit<JobClosureRequest, "requestedAt"> & {
    requestedDaysAgo: number;
  };
};

const buildJob = (
  spec: JobSpec,
  providers: Map<string, MockProviderSeed>,
): AdminJob => {
  const refs = seekerRefs(spec.seeker);
  const where = spec.where ?? refs.location;
  if (!where) {
    throw new Error(`Sample job "${spec.key}" needs a location.`);
  }
  const provider = (key: string) => {
    const found = providers.get(providerId(key));
    if (!found) throw new Error(`Unknown sample provider "${key}".`);
    return found;
  };
  const fullName = (seed: MockProviderSeed) =>
    `${seed.profile.name} ${seed.profile.surname}`;

  const hiredProvider = spec.hired ? provider(spec.hired.provider) : null;
  const offeredProvider = spec.offer ? provider(spec.offer.provider) : null;

  return {
    jobId: mockJobId(spec.key),
    id: mockUuid(`job:${spec.key}`),
    status: spec.status,
    title: spec.title,
    description: spec.description,
    city: where.city,
    state: where.state,
    postalCode: where.postalCode,
    details: spec.details,
    postedAt: fromNow(-spec.postedDaysAgo, spec.postedHour ?? 9),
    pipeline: spec.pipeline ?? NO_PIPELINE,
    unreadMessages: spec.unreadMessages ?? 0,
    offer:
      spec.offer && offeredProvider
        ? {
            caregiverName: fullName(offeredProvider),
            sentAt: fromNow(-spec.offer.sentDaysAgo, 15),
            expiresAt: fromNow(spec.offer.expiresInDays, 18),
          }
        : null,
    // The overview only carries the caregiver while they are hired.
    caregiver:
      spec.status === "hired" && spec.hired && hiredProvider
        ? {
            name: fullName(hiredProvider),
            rating: hiredProvider.rating,
            startedOn: dayFromNow(-spec.hired.startedDaysAgo),
            nextVisitAt: spec.hired.nextVisit
              ? fromNow(spec.hired.nextVisit[0], spec.hired.nextVisit[1])
              : null,
          }
        : null,
    billing: spec.billing ?? null,
    pausedAt:
      spec.pausedDaysAgo === undefined
        ? null
        : fromNow(-spec.pausedDaysAgo, 18),
    editedAt:
      spec.editedDaysAgo === undefined
        ? null
        : fromNow(-spec.editedDaysAgo, 20),
    closureRequest: spec.closureRequest
      ? {
          reason: spec.closureRequest.reason,
          explanation: spec.closureRequest.explanation,
          state: spec.closureRequest.state,
          requestedAt: fromNow(-spec.closureRequest.requestedDaysAgo, 19),
        }
      : null,
    closedAt:
      spec.closedDaysAgo === undefined
        ? null
        : fromNow(-spec.closedDaysAgo, 12),
    seeker: refs.seeker,
    careRecipient: refs.careRecipient,
    hiredProviderId: hiredProvider?.profile.id ?? null,
    offeredProviderId: offeredProvider?.profile.id ?? null,
    adminLog: [],
  };
};

// ─── Sample jobs ─────────────────────────────────────────────────────────────

const JOB_SPECS: JobSpec[] = [
  // Sarah Carter (for her father Walter, Denver).
  {
    key: "carter-weekly",
    seeker: "sarah-carter",
    status: "open",
    title: "Part-time caregiver for my father in Denver, CO",
    description:
      "I am looking for a caregiver to help my 86-year-old father with moving around and transfers, bathing and personal hygiene, and driving. Care is needed on Mondays, Wednesdays, and Fridays (about 12 hours a week).",
    details: recurringDetails({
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
    }),
    postedDaysAgo: 2,
    pipeline: {
      recommended: 12,
      applied: 5,
      newApplicants: 3,
      interviewing: 0,
    },
    unreadMessages: 2,
  },
  {
    key: "carter-eye-doctor",
    seeker: "sarah-carter",
    status: "open",
    title: "One-time visit: driving & companionship for my father",
    description:
      "I am looking for a caregiver for a one-time visit to drive my father to his eye doctor and keep him company. He uses a wheelchair, so a wheelchair-accessible car is needed.",
    details: oneTimeDetails({
      tasks: ["transportation_driving", "companionship"],
      date: dayFromNow(9),
      startTime: "09:30",
      endTime: "11:30",
      paymentType: "fixed_price",
      amount: 120,
      wheelchairVehicle: true,
    }),
    postedDaysAgo: 0,
    postedHour: 8,
    pipeline: { recommended: 4, applied: 0, newApplicants: 0, interviewing: 0 },
  },
  {
    key: "carter-errands",
    seeker: "sarah-carter",
    status: "paused",
    title: "Help with errands and housekeeping",
    description:
      "A few hours every other week for groceries, laundry and tidying up for my father while I travel for work.",
    details: recurringDetails({
      frequency: "monthly",
      tasks: ["shopping_errands", "laundry", "light_housekeeping"],
      hoursPerWeek: 4,
      days: [2],
      hours: { start: "09:00", end: "13:00" },
      paymentType: "hourly",
      amount: null,
    }),
    postedDaysAgo: 20,
    pipeline: { recommended: 6, applied: 3, newApplicants: 0, interviewing: 0 },
    pausedDaysAgo: 5,
  },

  // Carmen Ruiz (for her mother Elena, Aurora).
  {
    key: "ruiz-live-in",
    seeker: "carmen-ruiz",
    status: "interviewing",
    title: "Live-in caregiver for my mother in Aurora, CO",
    description:
      "Live-in help for my 79-year-old mother after her hip surgery: meals, medication reminders, light housekeeping and company. She speaks Spanish and English.",
    details: recurringDetails({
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
    }),
    postedDaysAgo: 6,
    pipeline: {
      recommended: 9,
      applied: 14,
      newApplicants: 1,
      interviewing: 3,
    },
    unreadMessages: 4,
  },
  {
    key: "ruiz-follow-up",
    seeker: "carmen-ruiz",
    status: "open",
    title: "One-time visit: drive my mother to a follow-up appointment",
    description:
      "A ride to the orthopedic clinic and back, and help getting in and out of the car. She walks with a walker.",
    details: oneTimeDetails({
      tasks: ["transportation_driving", "mobility_transfers"],
      date: dayFromNow(6),
      startTime: "13:00",
      endTime: "16:00",
      paymentType: "fixed_price",
      amount: 95,
      caregiverLanguage: "spanish",
    }),
    postedDaysAgo: 1,
    pipeline: { recommended: 5, applied: 1, newApplicants: 1, interviewing: 0 },
  },

  // Thomas Becker (for his grandmother Ingrid, Lakewood).
  {
    key: "becker-overnight",
    seeker: "thomas-becker",
    status: "offer_sent",
    title: "Overnight caregiver for my grandmother",
    description:
      "Overnight care three nights a week for my grandmother, who has early-stage dementia: help to the bathroom, reassurance, and a calm presence until morning.",
    details: recurringDetails({
      frequency: "weekly",
      tasks: ["overnight_care", "toileting_incontinence_care", "companionship"],
      hoursPerWeek: 30,
      days: [5, 6, 0],
      hours: { start: "21:00", end: "07:00", endsNextDay: true },
      paymentType: "hourly",
      amount: 30,
    }),
    postedDaysAgo: 10,
    pipeline: { recommended: 7, applied: 8, newApplicants: 0, interviewing: 2 },
    offer: { provider: "maria-gomez", sentDaysAgo: 1, expiresInDays: 2 },
  },

  // Robert Hayes (for his wife Linda, Boulder).
  {
    key: "hayes-mornings",
    seeker: "robert-hayes",
    status: "hired",
    title: "Part-time caregiver for my wife in Boulder, CO",
    description:
      "Help at home for my wife on weekday mornings: getting ready for the day, breakfast, her exercises and a short walk.",
    details: recurringDetails({
      frequency: "weekly",
      tasks: ["dressing_grooming", "meal_preparation", "mobility_transfers"],
      hoursPerWeek: 15,
      days: [1, 2, 3, 4, 5],
      hours: { start: "08:00", end: "11:00" },
      paymentType: "hourly",
      amount: 32,
      petsInHome: true,
    }),
    postedDaysAgo: 34,
    pipeline: { ...NO_PIPELINE, recommended: 10, applied: 9 },
    unreadMessages: 1,
    hired: { provider: "daniel-okafor", startedDaysAgo: 21, nextVisit: [1, 8] },
    billing: {
      paymentType: "hourly",
      rateCents: 3200,
      hours: 12.5,
      periodStart: dayFromNow(-3),
      periodEnd: dayFromNow(3),
      state: "accruing",
      dueOn: dayFromNow(4),
      paidOn: null,
    },
  },

  // Jennifer Walsh (for her brother Eric, Denver).
  {
    key: "walsh-weekends",
    seeker: "jennifer-walsh",
    status: "hired",
    title: "Weekend companion for my brother",
    description:
      "Company and outings on weekends for my brother, who lives with a mild intellectual disability: cooking together, errands and a walk in the park.",
    details: recurringDetails({
      frequency: "weekly",
      tasks: ["companionship", "shopping_errands", "meal_preparation"],
      hoursPerWeek: 8,
      days: [6, 0],
      hours: { start: "10:00", end: "14:00" },
      paymentType: "hourly",
      amount: 25,
    }),
    postedDaysAgo: 45,
    pipeline: { ...NO_PIPELINE, recommended: 6, applied: 4 },
    hired: { provider: "aisha-rahman", startedDaysAgo: 38, nextVisit: [3, 10] },
    billing: {
      paymentType: "hourly",
      rateCents: 2500,
      hours: 8,
      periodStart: dayFromNow(-12),
      periodEnd: dayFromNow(-6),
      state: "overdue",
      dueOn: dayFromNow(-2),
      paidOn: null,
    },
    // Waiting for an admin: the job keeps running until approved.
    closureRequest: {
      reason: "caregiver_issue",
      explanation:
        "Three of the last five Saturdays were cancelled at short notice. We would like to close this job and look for someone else.",
      state: "pending",
      requestedDaysAgo: 1,
    },
  },
  {
    key: "walsh-respite",
    seeker: "jennifer-walsh",
    status: "completed",
    title: "Respite care while I was away",
    description: "Two weeks of daily visits while I was traveling.",
    details: recurringDetails({
      frequency: "daily",
      tasks: ["companionship", "meal_preparation"],
      hoursPerWeek: 20,
      days: [0, 1, 2, 3, 4, 5, 6],
      duration: "short_term",
      paymentType: "hourly",
      amount: 30,
    }),
    postedDaysAgo: 120,
    pipeline: { ...NO_PIPELINE, recommended: 8, applied: 6 },
    hired: { provider: "ana-torres", startedDaysAgo: 112 },
  },

  // Patricia Moore (for her aunt Dorothy, Littleton).
  {
    key: "moore-check-ins",
    seeker: "patricia-moore",
    status: "hired",
    title: "Monthly check-in visits for my aunt",
    description:
      "Two visits a month for my aunt: a chat over coffee, a look at the fridge and the mail, and a short report to me afterwards.",
    details: recurringDetails({
      frequency: "monthly",
      tasks: ["companionship", "light_housekeeping"],
      hoursPerWeek: 2,
      days: [4],
      hours: { start: "14:00", end: "16:00" },
      paymentType: "fixed_price",
      amount: 90,
    }),
    postedDaysAgo: 60,
    pipeline: { ...NO_PIPELINE, recommended: 3, applied: 2 },
    hired: {
      provider: "helen-parker",
      startedDaysAgo: 50,
      nextVisit: [11, 14],
    },
    billing: {
      paymentType: "fixed_price",
      amountCents: 9000,
      state: "paid",
      dueOn: null,
      paidOn: dayFromNow(-4),
    },
  },

  // Nicole Foster (for her son Jayden, Austin).
  {
    key: "foster-after-school",
    seeker: "nicole-foster",
    status: "hired",
    title: "After-school care for my son",
    description:
      "Pick-up from school, a snack, homework help and play until I get home. He is 9 and loves board games and soccer.",
    details: recurringDetails({
      frequency: "weekly",
      tasks: ["transportation_driving", "meal_preparation", "companionship"],
      hoursPerWeek: 10,
      days: [1, 2, 3, 4, 5],
      hours: { start: "15:00", end: "17:00" },
      paymentType: "hourly",
      amount: 22,
    }),
    postedDaysAgo: 9,
    pipeline: { ...NO_PIPELINE, recommended: 15, applied: 11 },
    hired: { provider: "lucas-moreau", startedDaysAgo: 0, nextVisit: [0, 15] },
    billing: {
      paymentType: "hourly",
      rateCents: 2200,
      hours: 0,
      periodStart: dayFromNow(0),
      periodEnd: dayFromNow(6),
      state: "accruing",
      dueOn: dayFromNow(7),
      paidOn: null,
    },
  },

  // Margaret Ellis (registered for herself, Denver).
  {
    key: "ellis-groceries",
    seeker: "margaret-ellis",
    where: { city: "Denver", state: "CO", postalCode: "80206" },
    status: "open",
    title: "Help with groceries and cooking in Denver, CO",
    description:
      "Two afternoons a week: a trip to the grocery store and help cooking a few meals for the days ahead.",
    details: recurringDetails({
      frequency: "weekly",
      tasks: ["shopping_errands", "meal_preparation"],
      hoursPerWeek: 6,
      days: [2, 5],
      hours: { start: "13:00", end: "16:00" },
      paymentType: "hourly",
      amount: 24,
      caregiverGender: "female",
    }),
    postedDaysAgo: 4,
    editedDaysAgo: 1,
    pipeline: { recommended: 6, applied: 2, newApplicants: 2, interviewing: 0 },
  },
  {
    key: "ellis-dentist",
    seeker: "margaret-ellis",
    where: { city: "Denver", state: "CO", postalCode: "80206" },
    status: "cancelled",
    title: "Driver for a dentist appointment",
    description: "No longer needed.",
    details: oneTimeDetails({
      tasks: ["transportation_driving"],
      date: dayFromNow(-15),
      startTime: "13:00",
      endTime: "15:00",
      paymentType: "fixed_price",
      amount: 60,
    }),
    postedDaysAgo: 25,
  },

  // George Patel (registered for himself, Denver).
  {
    key: "patel-discharge",
    seeker: "george-patel",
    where: { city: "Denver", state: "CO", postalCode: "80210" },
    status: "hired",
    title: "One-time visit: help after a hospital discharge",
    description:
      "Someone to be with me on the day I come home from the hospital: settle in, prepare a meal and organize my medication.",
    details: oneTimeDetails({
      tasks: ["meal_preparation", "medication_reminders", "companionship"],
      date: dayFromNow(-1),
      startTime: "10:00",
      endTime: "15:00",
      paymentType: "fixed_price",
      amount: 180,
    }),
    postedDaysAgo: 8,
    pipeline: { ...NO_PIPELINE, recommended: 5, applied: 6 },
    hired: { provider: "grace-kim", startedDaysAgo: 1 },
    billing: {
      paymentType: "fixed_price",
      amountCents: 18000,
      state: "due",
      dueOn: dayFromNow(2),
      paidOn: null,
    },
  },
  {
    key: "patel-physio-rides",
    seeker: "george-patel",
    where: { city: "Denver", state: "CO", postalCode: "80210" },
    status: "open",
    title: "Rides to physiotherapy twice a week",
    description:
      "Drive me to physiotherapy on Tuesdays and Thursdays and back home, for the next six weeks.",
    details: recurringDetails({
      frequency: "weekly",
      tasks: ["transportation_driving"],
      hoursPerWeek: 4,
      days: [2, 4],
      hours: { start: "09:00", end: "11:00" },
      duration: "medium_term",
      paymentType: "hourly",
      amount: 26,
    }),
    postedDaysAgo: 1,
    postedHour: 17,
    pipeline: { recommended: 3, applied: 0, newApplicants: 0, interviewing: 0 },
  },

  // Harold Simmons (registered for himself, Lakewood) — only finished jobs.
  {
    key: "simmons-overnight",
    seeker: "harold-simmons",
    where: { city: "Lakewood", state: "CO", postalCode: "80226" },
    status: "completed",
    title: "Overnight care during my recovery",
    description:
      "Overnight help for a month after my surgery: medication at night and help to the bathroom.",
    details: recurringDetails({
      frequency: "daily",
      tasks: ["overnight_care", "medication_reminders"],
      hoursPerWeek: 56,
      days: [0, 1, 2, 3, 4, 5, 6],
      hours: { start: "22:00", end: "06:00", endsNextDay: true },
      duration: "short_term",
      paymentType: "hourly",
      amount: 38,
    }),
    postedDaysAgo: 150,
    pipeline: { ...NO_PIPELINE, recommended: 6, applied: 4 },
    hired: { provider: "samuel-adeyemi", startedDaysAgo: 145 },
  },
  {
    key: "simmons-dialysis-rides",
    seeker: "harold-simmons",
    where: { city: "Lakewood", state: "CO", postalCode: "80226" },
    status: "completed",
    title: "Rides to dialysis for three weeks",
    description: "Wheelchair-accessible rides to dialysis and back home.",
    details: recurringDetails({
      frequency: "weekly",
      tasks: ["transportation_driving", "mobility_transfers"],
      hoursPerWeek: 6,
      days: [1, 3, 5],
      hours: { start: "07:00", end: "09:00" },
      duration: "short_term",
      paymentType: "fixed_price",
      amount: 70,
      wheelchairVehicle: true,
    }),
    postedDaysAgo: 140,
    pipeline: { ...NO_PIPELINE, recommended: 4, applied: 3 },
    hired: { provider: "james-whitfield", startedDaysAgo: 136 },
  },
  {
    key: "simmons-walks",
    seeker: "harold-simmons",
    where: { city: "Lakewood", state: "CO", postalCode: "80226" },
    status: "closed",
    title: "Companion for afternoon walks",
    description:
      "Short walks around the lake and a chat, three afternoons a week.",
    details: recurringDetails({
      frequency: "weekly",
      tasks: ["companionship"],
      hoursPerWeek: 3,
      days: [1, 3, 5],
      hours: { start: "15:00", end: "16:00" },
      paymentType: "hourly",
      amount: 22,
    }),
    postedDaysAgo: 110,
    pipeline: { recommended: 5, applied: 1, newApplicants: 0, interviewing: 0 },
    closedDaysAgo: 95,
  },
  {
    key: "simmons-meals",
    seeker: "harold-simmons",
    where: { city: "Lakewood", state: "CO", postalCode: "80226" },
    status: "closed",
    title: "Weekday meal preparation",
    description: "Cook lunch and dinner for the next day, Monday to Friday.",
    details: recurringDetails({
      frequency: "weekly",
      tasks: ["meal_preparation", "light_housekeeping"],
      hoursPerWeek: 10,
      days: [1, 2, 3, 4, 5],
      hours: { start: "11:00", end: "13:00" },
      paymentType: "hourly",
      amount: 25,
    }),
    postedDaysAgo: 100,
    pipeline: { ...NO_PIPELINE, recommended: 7, applied: 5 },
    // Closed after hiring, so it needed an admin's approval.
    closureRequest: {
      reason: "found_care_elsewhere",
      explanation:
        "My daughter moved back in and cooks for us now, so we no longer need this.",
      state: "approved",
      requestedDaysAgo: 70,
    },
    closedDaysAgo: 69,
  },
];

/** Every sample job (the store orders them). */
export const mockJobSeeds = (providers: MockProviderSeed[]): AdminJob[] => {
  const byId = new Map(providers.map((seed) => [seed.profile.id, seed]));
  return JOB_SPECS.map((spec) => buildJob(spec, byId));
};
