import dayjs from "dayjs";
import {
  jobHourlyRateCents,
  jobWeeklyHours,
  type CareFrequency,
  type ProviderOpenJob,
  type ProviderServiceProfile,
  type ProviderWorkPreferences,
  type WorkingDay,
} from "../../../../queries/provider";
import { formatCents } from "../../../../utils/formatters";
import { DAY_OPTIONS } from "../../../../utils/weeklySchedule";
import {
  languageLabels,
  qualificationLabels,
  taskLabels,
  vehicleTypeLabel,
} from "../Overview/labels";
import { formatHours, plural } from "../OpenJobs/openJobDisplay";

/**
 * "How this job fits you": the job post checked against the provider's own
 * profile and work preferences, one topic at a time. Each item is a
 * `match`, something `to check` (negotiable or unknown) or a `mismatch`.
 * Plain rules on saved data — not a ranking or a prediction.
 */

export type FitStatus = "match" | "check" | "mismatch";

export type FitItem = {
  key: string;
  /** The topic, e.g. "Pay". */
  label: string;
  status: FitStatus;
  text: string;
};

export type JobFit = {
  items: FitItem[];
  matches: number;
  checks: number;
  mismatches: number;
};

/** What the fit is checked against (`GET /provider/overview`). */
export type ProviderFitProfile = {
  gender: string | null;
  serviceProfile: ProviderServiceProfile;
  workPreferences: ProviderWorkPreferences;
};

const FREQUENCY_TEXT: Record<CareFrequency, string> = {
  one_time: "one-time visits",
  daily: "daily care",
  weekly: "weekly care",
  monthly: "care a few times a month",
};

const ACCEPTS: Record<CareFrequency, keyof ProviderWorkPreferences> = {
  one_time: "acceptsOneTimeJobs",
  daily: "acceptsDailyJobs",
  weekly: "acceptsWeeklyJobs",
  monthly: "acceptsMonthlyJobs",
};

const DAY_SHORT = Object.fromEntries(
  DAY_OPTIONS.map((day) => [day.value, day.short]),
) as Record<number, string>;

const minutesOf = (clock: string): number => {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
};

/** `[start, end)` in minutes from the start of the day; overnight ends past 1440. */
type Span = [number, number];

const spanOf = (window: {
  start: string;
  end: string;
  endsNextDay: boolean;
}): Span => {
  const start = minutesOf(window.start);
  const end = minutesOf(window.end) + (window.endsNextDay ? 24 * 60 : 0);
  return [start, end];
};

const WHOLE_DAY: Span = [0, 24 * 60];

/**
 * Whether the provider usually works all of `needed` on that day:
 * all day, inside one of their available windows, or clear of their
 * blocked hours.
 */
const covers = (day: WorkingDay | undefined, needed: Span[]): boolean => {
  if (!day) return false;
  if (day.mode === "all_day") return true;
  const windows = day.windows.map(spanOf);
  if (day.mode === "available_windows") {
    return needed.every(([start, end]) =>
      windows.some(([from, to]) => from <= start && end <= to),
    );
  }
  // blocked_windows: working, except during the blocked hours.
  return needed.every(([start, end]) =>
    windows.every(([from, to]) => end <= from || to <= start),
  );
};

/** The days (0 = Sunday) and hours the job needs care. */
const neededDays = (job: ProviderOpenJob): { day: number; spans: Span[] }[] => {
  const { visit, recurring } = job.details;
  if (job.details.careFrequency === "one_time") {
    if (!visit) return [];
    return [
      {
        day: dayjs(visit.date).day(),
        spans: [[minutesOf(visit.startTime), minutesOf(visit.endTime)]],
      },
    ];
  }
  return (recurring?.scheduleDays ?? []).map((day) => ({
    day: day.dayOfWeek,
    spans: day.mode === "all_day" ? [WHOLE_DAY] : day.windows.map(spanOf),
  }));
};

const scheduleItem = (
  job: ProviderOpenJob,
  preferences: ProviderWorkPreferences,
): FitItem | null => {
  const needed = neededDays(job);
  if (needed.length === 0) return null;
  const outside = needed
    .filter(
      ({ day, spans }) =>
        !covers(
          preferences.workingDays.find((item) => item.dayOfWeek === day),
          spans,
        ),
    )
    .map(({ day }) => day);
  // Monday first, like everywhere else.
  const ordered = DAY_OPTIONS.map((day) => day.value).filter((day) =>
    outside.includes(day),
  );

  return ordered.length === 0
    ? {
        key: "schedule",
        label: "Days & hours",
        status: "match",
        text: "Within the days and hours you usually work.",
      }
    : {
        key: "schedule",
        label: "Days & hours",
        status: "check",
        text: `Outside your usual days or hours on ${ordered
          .map((day) => DAY_SHORT[day])
          .join(", ")}.`,
      };
};

const payItem = (
  job: ProviderOpenJob,
  preferences: ProviderWorkPreferences,
): FitItem => {
  const { paymentType } = job.details.budget;
  const base = { key: "pay", label: "Pay" };
  const acceptsType =
    paymentType === "hourly"
      ? preferences.acceptsHourly
      : preferences.acceptsFixedPrice;
  if (!acceptsType) {
    return {
      ...base,
      status: "mismatch",
      text: `Paid ${paymentType === "hourly" ? "by the hour" : "at a fixed price"}, which you don't take.`,
    };
  }

  const rate = jobHourlyRateCents(job);
  const minimum = formatCents(preferences.minHourlyRateCents);
  if (rate === null) {
    return {
      ...base,
      status: "check",
      text: `No set hourly rate — you can propose yours (your minimum is ${minimum} / hour).`,
    };
  }
  const shown = `${job.details.budget.paymentType === "fixed_price" ? "About " : ""}${formatCents(rate)} / hour`;
  if (rate >= preferences.preferredHourlyRateCents) {
    return {
      ...base,
      status: "match",
      text: `${shown} — at or above your preferred ${formatCents(preferences.preferredHourlyRateCents)}.`,
    };
  }
  if (rate >= preferences.minHourlyRateCents) {
    return {
      ...base,
      status: "match",
      text: `${shown} — meets your minimum of ${minimum}.`,
    };
  }
  return {
    ...base,
    status: "mismatch",
    text: `${shown} — below your minimum of ${minimum}.`,
  };
};

const hoursItem = (
  job: ProviderOpenJob,
  preferences: ProviderWorkPreferences,
): FitItem | null => {
  const hours = jobWeeklyHours(job);
  if (hours === null) return null;
  const base = { key: "hours", label: "Hours" };
  const amount =
    job.details.careFrequency === "one_time"
      ? `A ${formatHours(hours)}-hour visit`
      : `${formatHours(hours)} h / week`;
  return hours > preferences.maxWeeklyHours
    ? {
        ...base,
        status: "mismatch",
        text: `${amount} — more than your maximum of ${preferences.maxWeeklyHours} h / week.`,
      }
    : {
        ...base,
        status: "match",
        text: `${amount} — within your maximum of ${preferences.maxWeeklyHours} h / week.`,
      };
};

const tasksItem = (
  job: ProviderOpenJob,
  profile: ProviderServiceProfile,
): FitItem | null => {
  const tasks = job.details.careTasks;
  if (tasks.length === 0) return null;
  const base = { key: "tasks", label: "Tasks" };
  const unwilling = tasks.filter((task) =>
    profile.tasksUnwilling.includes(task),
  );
  if (unwilling.length > 0) {
    return {
      ...base,
      status: "mismatch",
      text: `Includes tasks you prefer not to do: ${taskLabels(unwilling).join(", ")}.`,
    };
  }
  const unlisted = tasks.filter((task) => !profile.tasksWilling.includes(task));
  if (unlisted.length > 0) {
    return {
      ...base,
      status: "check",
      text: `Not among the tasks you listed: ${taskLabels(unlisted).join(", ")}.`,
    };
  }
  return {
    ...base,
    status: "match",
    text: `You do all ${plural(tasks.length, "task")} needed.`,
  };
};

const CAREGIVER_GENDER: Record<string, string> = {
  female: "female",
  male: "male",
};

export const jobFit = (
  job: ProviderOpenJob,
  me: ProviderFitProfile,
): JobFit => {
  const { details } = job;
  const { serviceProfile: profile, workPreferences: preferences } = me;
  const wanted = details.caregiverPreferences;
  const items: (FitItem | null)[] = [];

  items.push(
    preferences[ACCEPTS[details.careFrequency]]
      ? {
          key: "frequency",
          label: "Job type",
          status: "match",
          text: `You take ${FREQUENCY_TEXT[details.careFrequency]}.`,
        }
      : {
          key: "frequency",
          label: "Job type",
          status: "mismatch",
          text: `You don't take ${FREQUENCY_TEXT[details.careFrequency]}.`,
        },
  );
  items.push(scheduleItem(job, preferences));
  items.push(payItem(job, preferences));
  items.push(hoursItem(job, preferences));
  items.push(tasksItem(job, profile));

  const missing = wanted.requiredQualifications.filter(
    (qualification) => !profile.qualifications.includes(qualification),
  );
  if (wanted.requiredQualifications.length > 0) {
    items.push(
      missing.length === 0
        ? {
            key: "qualifications",
            label: "Qualifications",
            status: "match",
            text: `You have the required ${qualificationLabels(wanted.requiredQualifications).join(", ")}.`,
          }
        : {
            key: "qualifications",
            label: "Qualifications",
            status: "mismatch",
            text: `Requires ${qualificationLabels(missing).join(", ")}.`,
          },
    );
  }

  if (wanted.minYearsExperience) {
    const required = plural(wanted.minYearsExperience, "year");
    items.push(
      profile.yearsOfExperience >= wanted.minYearsExperience
        ? {
            key: "experience",
            label: "Experience",
            status: "match",
            text: `${plural(profile.yearsOfExperience, "year")} — at least ${required} asked.`,
          }
        : {
            key: "experience",
            label: "Experience",
            status: "mismatch",
            text: `At least ${required} asked; you have ${plural(profile.yearsOfExperience, "year")}.`,
          },
    );
  }

  if (wanted.language) {
    const language = languageLabels([wanted.language]).join("");
    items.push(
      profile.languages.includes(wanted.language)
        ? {
            key: "language",
            label: "Language",
            status: "match",
            text: `You speak ${language}.`,
          }
        : {
            key: "language",
            label: "Language",
            status: "mismatch",
            text: `The family would like a caregiver who speaks ${language}.`,
          },
    );
  }

  const preferredGender = wanted.gender
    ? CAREGIVER_GENDER[wanted.gender]
    : undefined;
  if (preferredGender) {
    const text = `The family prefers a ${preferredGender} caregiver.`;
    items.push({
      key: "gender",
      label: "Caregiver",
      // Not shared on the profile: the provider knows, the app does not.
      status:
        me.gender === wanted.gender
          ? "match"
          : me.gender === "female" || me.gender === "male"
            ? "mismatch"
            : "check",
      text,
    });
  }

  if (details.requiresCaregiverVehicle) {
    const vehicle = vehicleTypeLabel(preferences.vehicleType);
    items.push(
      preferences.offersTransportation
        ? {
            key: "vehicle",
            label: "Transportation",
            status: "match",
            text: `Driving needed — you offer transportation${vehicle ? ` (${vehicle})` : ""}.`,
          }
        : {
            key: "vehicle",
            label: "Transportation",
            status: "mismatch",
            text: "Driving needed — you don't offer transportation.",
          },
    );
  }
  if (details.requiresWheelchairAccessibleVehicle) {
    items.push(
      preferences.offersTransportation &&
        preferences.vehicleWheelchairAccessible
        ? {
            key: "wheelchair_vehicle",
            label: "Accessible vehicle",
            status: "match",
            text: "Your vehicle is wheelchair accessible.",
          }
        : {
            key: "wheelchair_vehicle",
            label: "Accessible vehicle",
            status: "mismatch",
            text: "A wheelchair-accessible vehicle is needed.",
          },
    );
  }

  const availability: [boolean, string, string, boolean][] = [
    [
      details.needsOvernightCare,
      "overnight",
      "Overnight care",
      preferences.availableOvernight,
    ],
    [
      details.recurring?.needsLiveInCare ?? false,
      "live_in",
      "Live-in care",
      preferences.availableLiveIn,
    ],
    [
      details.recurring?.needsEmergencyCover ?? false,
      "emergency",
      "Emergency cover",
      preferences.availableEmergency,
    ],
  ];
  for (const [needed, key, label, available] of availability) {
    if (!needed) continue;
    items.push({
      key,
      label,
      status: available ? "match" : "mismatch",
      text: available
        ? `Needed — you are available for ${label.toLowerCase()}.`
        : `Needed — you said you are not available for ${label.toLowerCase()}.`,
    });
  }

  const present = items.filter((item): item is FitItem => item !== null);
  const count = (status: FitStatus) =>
    present.filter((item) => item.status === status).length;
  return {
    items: present,
    matches: count("match"),
    checks: count("check"),
    mismatches: count("mismatch"),
  };
};

/** One line for the whole fit. */
export const fitHeadline = (fit: JobFit): string => {
  if (fit.mismatches > 0) {
    return `${plural(fit.mismatches, "thing")} ${fit.mismatches === 1 ? "doesn't" : "don't"} match your profile`;
  }
  if (fit.checks > 0) return "A good fit — a few things to check";
  return "A great fit for your profile";
};
