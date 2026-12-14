import dayjs from "dayjs";
import {
  jobHourlyRateCents,
  jobWeeklyHours,
  type CareFrequency,
  type JobDetails,
  type PaymentType,
  type ProviderOpenJob,
} from "../../../../queries/provider";
import { formatCents, formatClock } from "../../../../utils/formatters";
import { DAY_OPTIONS } from "../../../../utils/weeklySchedule";

/** How the open jobs page words a job post. */

export const FREQUENCY_LABELS: Record<CareFrequency, string> = {
  one_time: "One-time visit",
  daily: "Every day",
  weekly: "Weekly",
  monthly: "A few times a month",
};

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  hourly: "Hourly rate",
  fixed_price: "Fixed price",
};

const URGENCY_LABELS: Record<string, string> = {
  asap: "As soon as possible",
  within_a_week: "Within a week",
  exploring: "Flexible start",
};

const DURATION_LABELS: Record<string, string> = {
  short_term: "Less than a month",
  medium_term: "1 to 6 months",
  long_term: "More than 6 months / ongoing",
  not_sure: "Length not decided yet",
};

const GENDER_LABELS: Record<string, string> = {
  female: "Female caregiver preferred",
  male: "Male caregiver preferred",
};

const HOME_ACCESS_LABELS: Record<string, string> = {
  stairs: "Stairs",
  elevator: "Elevator",
  parking: "Parking",
};

/** `4` → "4", `2.5` → "2.5". */
export const formatHours = (hours: number): string =>
  Number.isInteger(hours) ? String(hours) : hours.toFixed(1);

/** "Mon, Wed, Fri" (Monday first), "Weekdays", "Weekends", "Every day". */
export const daysLabel = (days: readonly number[]): string => {
  const set = new Set(days);
  if (set.size === 7) return "Every day";
  const key = [...set].sort().join(",");
  if (key === "1,2,3,4,5") return "Weekdays";
  if (key === "0,6") return "Weekends";
  return DAY_OPTIONS.filter((day) => set.has(day.value))
    .map((day) => day.short)
    .join(", ");
};

const windowLabel = (window: {
  start: string;
  end: string;
  endsNextDay: boolean;
}): string =>
  `${formatClock(window.start)} – ${formatClock(window.end)}${
    window.endsNextDay ? " (overnight)" : ""
  }`;

/**
 * "Thu, Mar 5 · 9:00 AM – 1:00 PM", "Mon, Wed, Fri · 8:00 AM – 12:00 PM",
 * "Weekends · All day", "Live-in · Weekdays".
 */
export const scheduleLabel = ({ details }: ProviderOpenJob): string => {
  const { visit, recurring } = details;
  if (details.careFrequency === "one_time") {
    return visit
      ? `${dayjs(visit.date).format("ddd, MMM D")} · ${formatClock(
          visit.startTime,
        )} – ${formatClock(visit.endTime)}`
      : "Date to be agreed";
  }
  const days = recurring?.scheduleDays ?? [];
  const when = daysLabel(days.map((day) => day.dayOfWeek));
  if (recurring?.needsLiveInCare) return `Live-in · ${when}`;
  const windows = days.map((day) =>
    day.mode === "all_day"
      ? "All day"
      : day.windows.map(windowLabel).join(", "),
  );
  // Same hours every day: say them once. Otherwise the details list them.
  const sameHours =
    windows.length > 0 && windows.every((w) => w === windows[0]);
  return sameHours ? `${when} · ${windows[0]}` : `${when} · Varying hours`;
};

/** One line per scheduled day, Monday first (the details section). */
export const scheduleByDay = (
  details: JobDetails,
): { day: string; hours: string }[] =>
  DAY_OPTIONS.flatMap((option) => {
    const day = details.recurring?.scheduleDays.find(
      (item) => item.dayOfWeek === option.value,
    );
    if (!day) return [];
    return [
      {
        day: option.label,
        hours:
          day.mode === "all_day"
            ? "All day"
            : day.windows.map(windowLabel).join(", "),
      },
    ];
  });

/** The pay as posted: "$32 / hour", "$140 for the visit", "Budget open". */
export const payLabel = ({ details }: ProviderOpenJob): string => {
  const { paymentType, amountCents } = details.budget;
  if (amountCents === null) return "Budget open";
  if (paymentType === "hourly") return `${formatCents(amountCents)} / hour`;
  return `${formatCents(amountCents)} ${
    details.careFrequency === "one_time" ? "for the visit" : "per visit"
  }`;
};

/** For fixed prices: "≈ $35 / hour" when the hours are known. */
export const hourlyEquivalentLabel = (job: ProviderOpenJob): string | null => {
  if (job.details.budget.paymentType !== "fixed_price") return null;
  const rate = jobHourlyRateCents(job);
  return rate === null ? null : `≈ ${formatCents(rate)} / hour`;
};

/** "12 h / week", "4 h visit". */
export const hoursLabel = (job: ProviderOpenJob): string => {
  const hours = jobWeeklyHours(job);
  if (hours === null) return "Hours to be agreed";
  return job.details.careFrequency === "one_time"
    ? `${formatHours(hours)} h visit`
    : `${formatHours(hours)} h / week`;
};

const daysFromToday = (isoDate: string, now: dayjs.Dayjs): number =>
  dayjs(isoDate).startOf("day").diff(now.startOf("day"), "day");

/** When the work starts: "Today", "In 3 days", "As soon as possible". */
export const startLabel = (
  { details }: ProviderOpenJob,
  now = dayjs(),
): string => {
  if (details.careFrequency === "one_time") {
    if (!details.visit) return "Date to be agreed";
    const days = daysFromToday(details.visit.date, now);
    if (days === 0) return "Today";
    if (days === 1) return "Tomorrow";
    return days > 1 ? `In ${days} days` : "Date passed";
  }
  const urgency = details.recurring?.careUrgency;
  return (
    (urgency ? URGENCY_LABELS[urgency] : undefined) ?? "Start to be agreed"
  );
};

export const durationLabel = (details: JobDetails): string | null => {
  const duration = details.recurring?.careDuration;
  return duration ? (DURATION_LABELS[duration] ?? null) : null;
};

/** "Posted 4 hours ago", "Posted yesterday", "Posted 12 days ago". */
export const postedLabel = (iso: string, now = dayjs()): string => {
  const posted = dayjs(iso);
  const hours = now.diff(posted, "hour");
  if (hours < 1) return "Posted just now";
  if (hours < 24) return `Posted ${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = now.startOf("day").diff(posted.startOf("day"), "day");
  if (days <= 1) return "Posted yesterday";
  if (days < 14) return `Posted ${days} days ago`;
  if (days < 56) return `Posted ${Math.floor(days / 7)} weeks ago`;
  return `Posted ${posted.format("MMM D")}`;
};

/** Things a caregiver should know before applying, as short chips. */
export const jobHighlights = (details: JobDetails): string[] =>
  [
    details.recurring?.needsLiveInCare ? "Live-in" : null,
    details.needsOvernightCare ? "Overnight" : null,
    details.recurring?.needsEmergencyCover ? "Emergency cover" : null,
    details.requiresCaregiverVehicle ? "Car needed" : null,
    details.requiresWheelchairAccessibleVehicle
      ? "Wheelchair-accessible vehicle"
      : null,
    details.petsInHome ? "Pets in the home" : null,
    details.scheduleFlexible ? "Flexible schedule" : null,
  ].filter((item): item is string => item !== null);

export const genderPreferenceLabel = (gender: string | null): string | null =>
  gender ? (GENDER_LABELS[gender] ?? null) : null;

export const homeAccessLabels = (values: readonly string[]): string[] =>
  values.map((value) => HOME_ACCESS_LABELS[value] ?? value);

/** A `[min, max]` filter range; `null` = no bound. */
export type Range = [number | null, number | null];

/** Pay range in whole dollars: "Any pay", "$25+ / hour", "$25 – $40 / hour". */
export const describeRate = ([min, max]: Range): string => {
  if (min === null && max === null) return "Any pay";
  if (max === null) return `$${min}+ / hour`;
  if (min === null) return `Up to $${max} / hour`;
  return `$${min} – $${max} / hour`;
};

/** Hours range: "Any hours", "10+ h / week", "Up to 20 h / week". */
export const describeHours = ([min, max]: Range): string => {
  if (min === null && max === null) return "Any hours";
  if (max === null) return `${min}+ h / week`;
  if (min === null) return `Up to ${max} h / week`;
  return `${min} – ${max} h / week`;
};

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;
