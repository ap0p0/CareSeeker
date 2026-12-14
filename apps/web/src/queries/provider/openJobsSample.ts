import dayjs from "dayjs";
import type {
  CareTask,
  ProfessionalQualification,
} from "../../utils/careOptions";
import type { ScheduleDay } from "../../utils/weeklySchedule";
import type { JobDetails } from "../client/jobs";
import type { ProviderOpenJob } from "./openJobs";

/**
 * Sample open jobs of the provider demo — the kind of posts seekers write
 * (same vocabulary and rules as `POST /seeker/jobs`). Built relative to
 * today, so "posted 2 days ago" and upcoming visit dates stay current.
 */

type SampleJob = {
  jobId: string;
  title: string;
  description: string;
  city: string;
  postalCode: string;
  /** Hours before now the job was posted. */
  postedHoursAgo: number;
  tasks: CareTask[];
  /** One-time visit: days from today, same-day hours. */
  visit?: { inDays: number; start: string; end: string; notes?: string };
  recurring?: {
    frequency: "daily" | "weekly" | "monthly";
    hoursPerWeek: number;
    days: number[];
    /** `null` = all day. */
    hours: { start: string; end: string } | null;
    duration?: "short_term" | "medium_term" | "long_term" | "not_sure";
    urgency?: "asap" | "within_a_week" | "exploring";
    liveIn?: boolean;
    emergencyCover?: boolean;
  };
  budget: { paymentType: "hourly" | "fixed_price"; amountCents: number | null };
  wheelchairVehicle?: boolean;
  homeAccessibility?: string[];
  specialRequirements?: string;
  scheduleFlexible?: boolean;
  caregiver?: {
    gender?: "female" | "male";
    language?: "spanish";
    qualifications?: ProfessionalQualification[];
    minYearsExperience?: number;
  };
};

const minutesOf = (clock: string): number => {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
};

/** Hours ending at or before they start run into the next day. */
const endsNextDay = (start: string, end: string): boolean =>
  minutesOf(end) <= minutesOf(start);

const detailsOf = (job: SampleJob, now: dayjs.Dayjs): JobDetails => {
  const { visit, recurring } = job;
  // Sorted by day of week (Sunday = 0 first), as `GET /provider/jobs` returns them.
  const scheduleDays: ScheduleDay[] = [...(recurring?.days ?? [])]
    .sort((a, b) => a - b)
    .map((dayOfWeek) => ({
      dayOfWeek,
      mode: recurring?.hours ? "available_windows" : "all_day",
      windows: recurring?.hours
        ? [
            {
              ...recurring.hours,
              endsNextDay: endsNextDay(
                recurring.hours.start,
                recurring.hours.end,
              ),
            },
          ]
        : [],
    }));

  return {
    careFrequency: recurring?.frequency ?? "one_time",
    careTasks: job.tasks,
    visit: visit
      ? {
          date: now.add(visit.inDays, "day").format("YYYY-MM-DD"),
          startTime: visit.start,
          endTime: visit.end,
          notes: visit.notes ?? null,
        }
      : null,
    recurring: recurring
      ? {
          hoursPerWeek: recurring.hoursPerWeek,
          careDuration: recurring.duration ?? "long_term",
          careUrgency: recurring.urgency ?? "within_a_week",
          scheduleDays,
          needsLiveInCare: recurring.liveIn ?? false,
          needsEmergencyCover: recurring.emergencyCover ?? false,
        }
      : null,
    scheduleFlexible: job.scheduleFlexible ?? false,
    // Derived like the API does: the overnight task or hours into the next day.
    needsOvernightCare:
      job.tasks.includes("overnight_care") ||
      scheduleDays.some((day) => day.windows.some((w) => w.endsNextDay)),
    // Derived like the API does: the driving task.
    requiresCaregiverVehicle: job.tasks.includes("transportation_driving"),
    requiresWheelchairAccessibleVehicle: job.wheelchairVehicle ?? false,
    petsInHome: job.tasks.includes("pet_care"),
    homeAccessibility: job.homeAccessibility ?? [],
    specialRequirements: job.specialRequirements ?? null,
    budget: job.budget,
    caregiverPreferences: {
      gender: job.caregiver?.gender ?? "no_preference",
      language: job.caregiver?.language ?? null,
      requiredQualifications: job.caregiver?.qualifications ?? [],
      minYearsExperience: job.caregiver?.minYearsExperience ?? null,
      culturalConsiderations: null,
    },
  };
};

const SAMPLE_JOBS: SampleJob[] = [
  {
    jobId: "3f9a1c2b7d4e8f60",
    title: "Part-time caregiver for my father in Denver, CO",
    description:
      "I am looking for a caregiver to help my 85-year-old father in Denver with mobility and transfers, bathing and personal hygiene, and driving him to appointments. Care is needed on Mondays, Wednesdays and Fridays (about 12 hours a week). He uses a wheelchair and speaks English.",
    city: "Denver",
    postalCode: "80203",
    postedHoursAgo: 26,
    tasks: ["mobility_transfers", "bathing_hygiene", "transportation_driving"],
    recurring: {
      frequency: "weekly",
      hoursPerWeek: 12,
      days: [1, 3, 5],
      hours: { start: "08:00", end: "12:00" },
      urgency: "asap",
    },
    budget: { paymentType: "hourly", amountCents: 3200 },
    wheelchairVehicle: true,
    homeAccessibility: ["parking"],
    specialRequirements: "Uses a transfer board.",
    caregiver: {
      gender: "male",
      qualifications: ["hha"],
      minYearsExperience: 1,
    },
  },
  {
    jobId: "a71c0e94b2d35f18",
    title: "One-time visit after my mother's cataract surgery",
    description:
      "My mother is having cataract surgery and needs someone with her for the morning after she comes home: a light lunch, her eye drops on time and some company.",
    city: "Aurora",
    postalCode: "80012",
    postedHoursAgo: 5,
    tasks: ["meal_preparation", "medication_reminders", "companionship"],
    visit: {
      inDays: 3,
      start: "09:00",
      end: "13:00",
      notes: "Eye drops every two hours; she should not bend over.",
    },
    budget: { paymentType: "fixed_price", amountCents: 14000 },
  },
  {
    jobId: "5be2d7a0c9f41386",
    title: "Overnight companion for my mother with dementia",
    description:
      "My mother has mid-stage dementia and gets restless at night. We need a calm, patient caregiver to stay with her Friday to Sunday nights, help her to the bathroom and settle her back to sleep.",
    city: "Lakewood",
    postalCode: "80226",
    postedHoursAgo: 50,
    tasks: ["companionship", "toileting_incontinence_care", "overnight_care"],
    recurring: {
      frequency: "weekly",
      hoursPerWeek: 30,
      days: [5, 6, 0],
      hours: { start: "21:00", end: "07:00" },
    },
    budget: { paymentType: "hourly", amountCents: 3000 },
    homeAccessibility: ["stairs"],
    caregiver: { minYearsExperience: 2 },
  },
  {
    jobId: "c40f8e1d6a2b9753",
    title: "Daily morning help with bathing and dressing",
    description:
      "My aunt lives on her own and needs a hand every morning to shower, get dressed and have breakfast. She is independent for the rest of the day.",
    city: "Boulder",
    postalCode: "80302",
    postedHoursAgo: 74,
    tasks: ["bathing_hygiene", "dressing_grooming", "feeding_assistance"],
    recurring: {
      frequency: "daily",
      hoursPerWeek: 14,
      days: [0, 1, 2, 3, 4, 5, 6],
      hours: { start: "07:00", end: "09:00" },
    },
    budget: { paymentType: "hourly", amountCents: 2800 },
    caregiver: { gender: "female" },
  },
  {
    jobId: "e8d31b5f07a6c294",
    title: "Full-time live-in caregiver for my grandparents",
    description:
      "My grandparents want to stay in their home and need a live-in caregiver during the week: personal care for my grandfather, meals, medications and keeping the house in order. A private room and bathroom are provided.",
    city: "Colorado Springs",
    postalCode: "80903",
    postedHoursAgo: 148,
    tasks: [
      "bathing_hygiene",
      "dressing_grooming",
      "meal_preparation",
      "medication_reminders",
      "light_housekeeping",
      "laundry",
    ],
    recurring: {
      frequency: "weekly",
      hoursPerWeek: 50,
      days: [1, 2, 3, 4, 5],
      hours: null,
      liveIn: true,
    },
    budget: { paymentType: "hourly", amountCents: null },
    caregiver: { qualifications: ["cna"], minYearsExperience: 3 },
  },
  {
    jobId: "19f6a4c8e3b0d27d",
    title: "Groceries and light housekeeping a few times a month",
    description:
      "My father is doing well on his own but needs help with the weekly shop, laundry and tidying up on Tuesday mornings, a few times a month.",
    city: "Denver",
    postalCode: "80211",
    postedHoursAgo: 196,
    tasks: ["shopping_errands", "light_housekeeping", "laundry"],
    recurring: {
      frequency: "monthly",
      hoursPerWeek: 3,
      days: [2],
      hours: { start: "10:00", end: "13:00" },
      urgency: "exploring",
    },
    budget: { paymentType: "fixed_price", amountCents: 7500 },
    scheduleFlexible: true,
  },
  {
    jobId: "7ac5e2f91d0b4e63",
    title: "Weekend respite care for my husband",
    description:
      "I care for my husband during the week and need someone to take over on weekends so I can rest. He needs help moving around the house, his medications and his meals.",
    city: "Littleton",
    postalCode: "80120",
    postedHoursAgo: 240,
    tasks: [
      "companionship",
      "meal_preparation",
      "medication_reminders",
      "mobility_transfers",
    ],
    recurring: {
      frequency: "weekly",
      hoursPerWeek: 16,
      days: [6, 0],
      hours: null,
      emergencyCover: true,
    },
    budget: { paymentType: "hourly", amountCents: 3400 },
  },
  {
    jobId: "b2e09d4a6f8c1357",
    title: "Ride to a medical appointment and back",
    description:
      "My mother needs a ride to her cardiology appointment and someone to stay with her during the visit and take her home afterwards.",
    city: "Englewood",
    postalCode: "80110",
    postedHoursAgo: 20,
    tasks: ["transportation_driving", "companionship"],
    visit: { inDays: 6, start: "13:00", end: "16:00" },
    budget: { paymentType: "hourly", amountCents: 3000 },
  },
  {
    jobId: "d6b18f3e2c7a0945",
    title: "Recovery help after hip surgery, about three weeks",
    description:
      "My father comes home from the hospital after a hip replacement and needs help every day for the first weeks: getting up and walking safely, washing, medications and meals.",
    city: "Denver",
    postalCode: "80206",
    postedHoursAgo: 4,
    tasks: [
      "mobility_transfers",
      "bathing_hygiene",
      "medication_reminders",
      "meal_preparation",
    ],
    recurring: {
      frequency: "daily",
      hoursPerWeek: 28,
      days: [0, 1, 2, 3, 4, 5, 6],
      hours: { start: "10:00", end: "14:00" },
      duration: "short_term",
      urgency: "asap",
    },
    budget: { paymentType: "hourly", amountCents: 3800 },
    caregiver: { qualifications: ["cna"] },
  },
  {
    jobId: "0e4c7a91f5d2b86b",
    title: "Companion for my grandmother on weekday afternoons",
    description:
      "My grandmother enjoys company, card games and walks with her dog. We would like someone kind to spend weekday afternoons with her and keep the kitchen tidy. She speaks mostly Spanish.",
    city: "Thornton",
    postalCode: "80229",
    postedHoursAgo: 290,
    tasks: ["companionship", "light_housekeeping", "pet_care"],
    recurring: {
      frequency: "weekly",
      hoursPerWeek: 15,
      days: [1, 2, 3, 4, 5],
      hours: { start: "14:00", end: "17:00" },
    },
    budget: { paymentType: "hourly", amountCents: 2400 },
    caregiver: { language: "spanish" },
  },
  {
    jobId: "f3a85c0b1e9d7264",
    title: "Medication management and meals, three days a week",
    description:
      "My mother takes several medications and has diabetes. We are looking for an experienced caregiver to manage her medications, cook balanced meals and help her eat on Tuesdays, Thursdays and Saturdays.",
    city: "Arvada",
    postalCode: "80002",
    postedHoursAgo: 98,
    tasks: ["medication_reminders", "meal_preparation", "feeding_assistance"],
    recurring: {
      frequency: "weekly",
      hoursPerWeek: 12,
      days: [2, 4, 6],
      hours: { start: "11:00", end: "15:00" },
    },
    budget: { paymentType: "fixed_price", amountCents: 13000 },
    specialRequirements: "Diabetic diet; blood sugar is checked before lunch.",
    caregiver: { qualifications: ["lpn_lvn"], minYearsExperience: 2 },
  },
  {
    jobId: "8d2f6b4e0a1c39f5",
    title: "Evening help with transfers and getting ready for bed",
    description:
      "My brother has multiple sclerosis and needs a strong, careful caregiver for evenings: transfers from his wheelchair, toileting and getting ready for bed.",
    city: "Westminster",
    postalCode: "80031",
    postedHoursAgo: 360,
    tasks: [
      "heavy_lifting",
      "mobility_transfers",
      "toileting_incontinence_care",
    ],
    recurring: {
      frequency: "weekly",
      hoursPerWeek: 12,
      days: [1, 2, 3, 4],
      hours: { start: "18:00", end: "21:00" },
    },
    budget: { paymentType: "hourly", amountCents: 3600 },
    homeAccessibility: ["elevator"],
    caregiver: { gender: "male", minYearsExperience: 1 },
  },
  {
    jobId: "4c9e1a7d3b5f0e82",
    title: "Help tidying the house before the holidays",
    description:
      "My parents are hosting the family and need help with cleaning, laundry and changing the guest beds for one day.",
    city: "Centennial",
    postalCode: "80112",
    postedHoursAgo: 46,
    tasks: ["light_housekeeping", "laundry"],
    visit: { inDays: 9, start: "10:00", end: "15:00" },
    budget: { paymentType: "fixed_price", amountCents: 10000 },
  },
];

const buildSampleOpenJobs = (now: dayjs.Dayjs): ProviderOpenJob[] =>
  SAMPLE_JOBS.map((job) => ({
    jobId: job.jobId,
    title: job.title,
    description: job.description,
    city: job.city,
    state: "CO",
    postalCode: job.postalCode,
    postedAt: now.subtract(job.postedHoursAgo, "hour").toISOString(),
    details: detailsOf(job, now),
  }));

let cache: { day: string; jobs: ProviderOpenJob[] } | null = null;

/**
 * The demo's open jobs, as `GET /provider/jobs` would return them. Built
 * once a day: the same job is the same object across requests, so the list
 * only re-renders the cards that change when a filter does.
 */
export const sampleOpenJobs = (now = dayjs()): ProviderOpenJob[] => {
  const day = now.format("YYYY-MM-DD");
  if (cache?.day !== day) cache = { day, jobs: buildSampleOpenJobs(now) };
  return cache.jobs;
};
