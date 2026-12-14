import type { AdminJob, AdminSeeker } from "../../../../queries/admin";
import { CARE_TASK_OPTIONS } from "../../../../utils/careOptions";
import { labelsFor } from "../../../../utils/formatters";
import {
  carePreferencesFormFromSaved,
  EMPTY_CARE_PREFERENCES,
} from "../../../client/pages/Register/carePreferencesForm";
import {
  EMPTY_JOB_POST_FORM,
  JOB_DESCRIPTION_MAX_LENGTH,
  JOB_TITLE_MAX_LENGTH,
  type JobPostForm,
} from "../../../client/pages/NewJob/jobPostForm";

/**
 * The admin job form is the client app's job post form model
 * (`jobPostForm.ts`: text, place, care details — same rules and payload),
 * started from what the admin is doing:
 * - a new job for a client starts from their saved care needs and the
 *   care recipient's city / state / ZIP, like the client app's draft;
 * - editing starts from the saved job.
 */

export { JOB_DESCRIPTION_MAX_LENGTH, JOB_TITLE_MAX_LENGTH, type JobPostForm };

/** The saved job → form (edit). */
export const jobFormFromJob = (job: AdminJob): JobPostForm => ({
  title: job.title,
  description: job.description,
  city: job.city,
  state: job.state,
  postalCode: job.postalCode,
  details: carePreferencesFormFromSaved(job.details),
});

/** Who the care is for, by first name ("Walter"; the client themself). */
const careForName = (seeker: AdminSeeker): string =>
  seeker.onboarding.careRecipient?.name ?? seeker.name;

const joinAnd = (items: string[]): string =>
  items.length <= 2
    ? items.join(" and ")
    : `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;

/**
 * A first title and description from the client's care needs — a compact,
 * third-person version of the templates the API writes for clients
 * (`job-text.generator.ts`). Only a start: the admin edits them.
 */
export const suggestJobText = (
  seeker: AdminSeeker,
): Pick<JobPostForm, "title" | "description"> => {
  const preferences = seeker.onboarding.carePreferences;
  const name = careForName(seeker);
  const place = seeker.location
    ? ` in ${seeker.location.city}, ${seeker.location.state}`
    : "";
  if (!preferences) {
    return {
      title: `Caregiver for ${name}${place}`.slice(0, JOB_TITLE_MAX_LENGTH),
      description: "",
    };
  }

  const recurring = preferences.recurring;
  const hours = recurring?.hoursPerWeek ?? null;
  const kind =
    preferences.careFrequency === "one_time"
      ? "One-time care visit"
      : recurring?.needsLiveInCare
        ? "Live-in caregiver"
        : preferences.careFrequency === "monthly"
          ? "Occasional caregiver"
          : hours !== null && hours >= 35
            ? "Full-time caregiver"
            : "Part-time caregiver";
  const tasks = labelsFor(CARE_TASK_OPTIONS, preferences.careTasks).map(
    (task) => task.toLowerCase().replace(" & ", " and "),
  );

  return {
    title: `${kind} for ${name}${place}`.slice(0, JOB_TITLE_MAX_LENGTH),
    description: [
      `${name} needs a caregiver${tasks.length > 0 ? ` to help with ${joinAnd(tasks)}` : ""}.`,
      hours ? `About ${hours} hours a week.` : null,
      preferences.specialRequirements,
    ]
      .filter(Boolean)
      .join(" ")
      .slice(0, JOB_DESCRIPTION_MAX_LENGTH),
  };
};

/** A new job for `seeker`, prefilled from their profile. */
export const jobFormForClient = (seeker: AdminSeeker): JobPostForm => {
  const recipient = seeker.onboarding.careRecipient;
  const preferences = seeker.onboarding.carePreferences;
  return {
    ...EMPTY_JOB_POST_FORM,
    ...suggestJobText(seeker),
    // Only city, state and ZIP: the street address is never part of a post.
    city: recipient?.city ?? seeker.location?.city ?? "",
    state: recipient?.state ?? seeker.location?.state ?? "",
    postalCode: recipient?.postalCode ?? "",
    details: preferences
      ? carePreferencesFormFromSaved(preferences)
      : EMPTY_CARE_PREFERENCES,
  };
};
