import type { CareTask, SpokenLanguage } from "../../../utils/careOptions";
import type {
  CareDuration,
  CarePreferencesPayload,
  JobDetails,
  PaymentType,
} from "../../client";
import { detailsFromPayload } from "../../client";

/**
 * Compact builders for care details — the shape shared by job posts
 * (`JobDetails`) and a seeker's saved care preferences (`CarePreferences`).
 * They go through the client's `detailsFromPayload`, so derived flags (car
 * from the driving task, overnight from the hours, pets from pet care) are
 * set exactly like the API sets them.
 */

type CommonSpec = {
  tasks: CareTask[];
  paymentType: PaymentType;
  /** Dollars: per hour (hourly) or for the visit / per visit (fixed price). */
  amount: number | null;
  caregiverGender?: "female" | "male" | "no_preference";
  caregiverLanguage?: SpokenLanguage | null;
  specialRequirements?: string | null;
  wheelchairVehicle?: boolean;
  petsInHome?: boolean;
  homeAccessibility?: ("stairs" | "elevator" | "parking")[];
  minYearsExperience?: number | null;
  requiredQualifications?: CarePreferencesPayload["caregiverPreferences"]["requiredQualifications"];
};

const commonPayload = (spec: CommonSpec) => ({
  careTasks: spec.tasks,
  scheduleFlexible: false,
  requiresWheelchairAccessibleVehicle: spec.wheelchairVehicle ?? false,
  petsInHome: spec.petsInHome ?? false,
  homeAccessibility: spec.homeAccessibility ?? [],
  specialRequirements: spec.specialRequirements ?? null,
  budget: {
    paymentType: spec.paymentType,
    amountCents: spec.amount === null ? null : Math.round(spec.amount * 100),
  },
  caregiverPreferences: {
    gender: spec.caregiverGender ?? "no_preference",
    language: spec.caregiverLanguage ?? null,
    requiredQualifications: spec.requiredQualifications ?? [],
    minYearsExperience: spec.minYearsExperience ?? null,
    culturalConsiderations: null,
  },
});

export type RecurringSpec = CommonSpec & {
  frequency: "daily" | "weekly" | "monthly";
  hoursPerWeek: number;
  /** 0 = Sunday … 6 = Saturday */
  days: number[];
  /** Same-day (or overnight) hours; all day when omitted. */
  hours?: { start: string; end: string; endsNextDay?: boolean };
  liveIn?: boolean;
  emergency?: boolean;
  duration?: CareDuration;
};

export const recurringDetails = (spec: RecurringSpec): JobDetails =>
  detailsFromPayload({
    ...commonPayload(spec),
    careFrequency: spec.frequency,
    recurring: {
      hoursPerWeek: spec.hoursPerWeek,
      careDuration: spec.duration ?? "long_term",
      careUrgency: "asap",
      scheduleDays: spec.days.map((dayOfWeek) => ({
        dayOfWeek,
        mode: spec.hours ? "available_windows" : "all_day",
        windows: spec.hours
          ? [
              {
                start: spec.hours.start,
                end: spec.hours.end,
                endsNextDay: spec.hours.endsNextDay ?? false,
              },
            ]
          : [],
      })),
      needsLiveInCare: spec.liveIn ?? false,
      needsEmergencyCover: spec.emergency ?? false,
    },
  });

export type OneTimeSpec = CommonSpec & {
  /** `YYYY-MM-DD` */
  date: string;
  startTime: string;
  endTime: string;
  notes?: string;
};

export const oneTimeDetails = (spec: OneTimeSpec): JobDetails =>
  detailsFromPayload({
    ...commonPayload(spec),
    careFrequency: "one_time",
    visit: {
      date: spec.date,
      startTime: spec.startTime,
      endTime: spec.endTime,
      notes: spec.notes ?? null,
    },
  });
