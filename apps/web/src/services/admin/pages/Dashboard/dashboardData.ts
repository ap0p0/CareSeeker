import {
  providerAccountStatus,
  seekerAccountStatus,
  type AdminJob,
  type AdminProvider,
  type AdminSeeker,
} from "../../../../queries/admin";
import { isFinishedJob, type JobPostStatus } from "../../../../queries/client";
import {
  CLIENT_STATUS_META,
  CLIENT_STATUS_ORDER,
} from "../Clients/clientDisplay";
import { clientPath, clientsListPath } from "../Clients/clientLinks";
import { JOB_STATUS_META, JOB_STATUS_ORDER } from "../Jobs/jobDisplay";
import { jobPath, jobsListPath } from "../Jobs/jobLinks";
import {
  VERIFICATION_META,
  VERIFICATION_ORDER,
} from "../Providers/providerDisplay";
import { providerPath, providersListPath } from "../Providers/providerLinks";

/**
 * What the dashboard shows, derived from the same clients, providers and
 * jobs the list pages show (no data of its own). Every figure carries the
 * URL of the list it stands for, filtered to exactly those records —
 * clicking a widget opens that list.
 */

export type DashboardData = {
  seekers: AdminSeeker[];
  providers: AdminProvider[];
  jobs: AdminJob[];
};

/** A chip color of the theme (the palettes the status chips use). */
export type ChipTone =
  | "default"
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "error"
  | "info";

// ─── Needs attention ─────────────────────────────────────────────────────────

export type AttentionItem = {
  key: string;
  count: number;
  /** With the count, properly pluralized: "2 providers to verify". */
  label: string;
  description: string;
  tone: "error" | "warning" | "info";
  to: string;
};

/** "1 closure request" / "3 closure requests". */
const counted = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** The admin's queue, most urgent first (empty counts are left out). */
export const attentionItems = ({
  seekers,
  providers,
  jobs,
}: DashboardData): AttentionItem[] => {
  const running = jobs.filter((job) => !isFinishedJob(job));
  const overdue = running.filter(
    (job) => job.billing?.state === "overdue",
  ).length;
  const closureRequests = running.filter(
    (job) => job.closureRequest?.state === "pending",
  ).length;
  const toVerify = providers.filter(
    (provider) => providerAccountStatus(provider) === "awaiting_review",
  ).length;
  const pendingRegistrations = seekers.filter(
    (seeker) => seekerAccountStatus(seeker) === "pending",
  ).length;
  const onboarding = providers.filter(
    (provider) => providerAccountStatus(provider) === "onboarding",
  ).length;

  const items: AttentionItem[] = [
    {
      key: "payments_overdue",
      count: overdue,
      label: counted(overdue, "overdue payment", "overdue payments"),
      description: "Hired caregivers waiting for their money.",
      tone: "error",
      to: jobsListPath({ attention: "payment_overdue" }),
    },
    {
      key: "closure_requests",
      count: closureRequests,
      label: counted(closureRequests, "closure request", "closure requests"),
      description: "Clients waiting for a decision on closing their job.",
      tone: "warning",
      to: jobsListPath({ attention: "closure_requested" }),
    },
    {
      key: "verifications",
      count: toVerify,
      label: counted(toVerify, "provider to verify", "providers to verify"),
      description: "Onboarding finished; approve or reject the account.",
      tone: "warning",
      to: providersListPath({
        verification: "pending",
        onboarding: "complete",
      }),
    },
    {
      key: "pending_registrations",
      count: pendingRegistrations,
      label: counted(
        pendingRegistrations,
        "client registration pending",
        "client registrations pending",
      ),
      description: "Not finished or not confirmed — they cannot post jobs.",
      tone: "info",
      to: clientsListPath({ status: "pending" }),
    },
    {
      key: "provider_onboarding",
      count: onboarding,
      label: counted(
        onboarding,
        "provider onboarding unfinished",
        "provider onboardings unfinished",
      ),
      description: "Services or availability missing — nothing to verify yet.",
      tone: "info",
      to: providersListPath({
        verification: "pending",
        onboarding: "incomplete",
      }),
    },
  ];
  return items.filter((item) => item.count > 0);
};

// ─── Headline numbers ────────────────────────────────────────────────────────

export type HeadlineStat = {
  key: string;
  label: string;
  value: number;
  caption: string;
  to: string;
};

export const headlineStats = ({
  seekers,
  providers,
  jobs,
}: DashboardData): HeadlineStat[] => {
  const activeClients = seekers.filter(
    (seeker) => seekerAccountStatus(seeker) === "active",
  ).length;
  const approved = providers.filter(
    (provider) => provider.verificationStatus === "approved",
  ).length;
  const running = jobs.filter((job) => !isFinishedJob(job));
  const hired = running.filter((job) => job.status === "hired").length;
  return [
    {
      key: "clients",
      label: "Clients",
      value: seekers.length,
      caption: `${activeClients} with a job in progress`,
      to: clientsListPath({}),
    },
    {
      key: "providers",
      label: "Care providers",
      value: providers.length,
      caption: `${approved} approved`,
      to: providersListPath({}),
    },
    {
      key: "jobs",
      label: "Running jobs",
      value: running.length,
      caption: `${jobs.length} posted in total`,
      to: jobsListPath({}),
    },
    {
      key: "hired",
      label: "Caregivers working",
      value: hired,
      caption: "Jobs with a hired caregiver",
      to: jobsListPath({ status: "hired" }),
    },
  ];
};

// ─── Distributions (charts) ──────────────────────────────────────────────────

/** A chart slice / bar: its count and the filtered list it stands for. */
export type Slice = {
  key: string;
  label: string;
  count: number;
  tone: ChipTone;
  to: string;
};

export const jobStatusSlices = (jobs: AdminJob[]): Slice[] =>
  JOB_STATUS_ORDER.map((status: JobPostStatus) => ({
    key: status,
    label: JOB_STATUS_META[status].label,
    count: jobs.filter((job) => job.status === status).length,
    tone: JOB_STATUS_META[status].color as ChipTone,
    to: jobsListPath({ status }),
  }));

export const providerVerificationSlices = (
  providers: AdminProvider[],
): Slice[] =>
  VERIFICATION_ORDER.map((verification) => ({
    key: verification,
    label: VERIFICATION_META[verification].label,
    count: providers.filter(
      (provider) => provider.verificationStatus === verification,
    ).length,
    tone: VERIFICATION_META[verification].color as ChipTone,
    to: providersListPath({ verification }),
  }));

export const clientStatusSlices = (seekers: AdminSeeker[]): Slice[] =>
  CLIENT_STATUS_ORDER.map((status) => ({
    key: status,
    label: CLIENT_STATUS_META[status].label,
    count: seekers.filter((seeker) => seekerAccountStatus(seeker) === status)
      .length,
    tone: CLIENT_STATUS_META[status].color as ChipTone,
    to: clientsListPath({ status }),
  }));

// ─── Jobs posted per week ────────────────────────────────────────────────────

export type WeekPoint = {
  /** First day of the week (`YYYY-MM-DD`, local Monday). */
  weekStart: string;
  /** e.g. "Sep 29" */
  label: string;
  count: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

const mondayOf = (date: Date): Date => {
  const monday = new Date(date);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
};

/** How many jobs were posted in each of the last `weeks` weeks. */
export const jobsPostedByWeek = (
  jobs: AdminJob[],
  weeks = 10,
  now = new Date(),
): WeekPoint[] => {
  const thisMonday = mondayOf(now).getTime();
  const points: WeekPoint[] = [];
  for (let index = weeks - 1; index >= 0; index -= 1) {
    const start = new Date(thisMonday - index * 7 * DAY_MS);
    const end = start.getTime() + 7 * DAY_MS;
    points.push({
      weekStart: start.toISOString().slice(0, 10),
      label: start.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      count: jobs.filter((job) => {
        const posted = new Date(job.postedAt).getTime();
        return posted >= start.getTime() && posted < end;
      }).length,
    });
  }
  return points;
};

// ─── Where care happens ──────────────────────────────────────────────────────

export type PlaceCount = {
  /** "Denver, CO" — also what the list's search filters by. */
  place: string;
  count: number;
  to: string;
};

/** Cities with running jobs, busiest first (links search the jobs list). */
export const topJobPlaces = (jobs: AdminJob[], limit = 5): PlaceCount[] => {
  const counts = new Map<string, number>();
  for (const job of jobs) {
    if (isFinishedJob(job)) continue;
    const place = `${job.city}, ${job.state}`;
    counts.set(place, (counts.get(place) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([place, count]) => ({
      place,
      count,
      to: jobsListPath({ search: place }),
    }))
    .sort((a, b) => b.count - a.count || a.place.localeCompare(b.place))
    .slice(0, limit);
};

// ─── Latest on the platform ──────────────────────────────────────────────────

export type LatestEvent = {
  key: string;
  /** ISO date-time */
  at: string;
  kind: "client" | "provider" | "job" | "hire" | "closure_request";
  text: string;
  to: string;
};

/** The newest things that happened, across all three pages. */
export const latestEvents = (
  { seekers, providers, jobs }: DashboardData,
  limit = 8,
): LatestEvent[] => {
  const events: LatestEvent[] = [
    ...seekers.map((seeker) => ({
      key: `client-${seeker.id}`,
      at: seeker.createdAt,
      kind: "client" as const,
      text: `${seeker.name} ${seeker.surname} opened a client account`,
      to: clientPath(seeker.id),
    })),
    ...providers.map((provider) => ({
      key: `provider-${provider.profile.id}`,
      at: provider.profile.createdAt,
      kind: "provider" as const,
      text: `${provider.profile.name} ${provider.profile.surname} joined as a care provider`,
      to: providerPath(provider.profile.id),
    })),
    ...jobs.map((job) => ({
      key: `job-${job.jobId}`,
      at: job.postedAt,
      kind: "job" as const,
      text: `${job.seeker.name} ${job.seeker.surname} posted “${job.title}”`,
      to: jobPath(job.jobId),
    })),
    ...jobs
      .filter((job) => job.caregiver !== null)
      .map((job) => ({
        key: `hire-${job.jobId}`,
        at: new Date(`${job.caregiver!.startedOn}T09:00:00`).toISOString(),
        kind: "hire" as const,
        text: `${job.caregiver!.name} started working on “${job.title}”`,
        to: jobPath(job.jobId),
      })),
    ...jobs
      .filter((job) => job.closureRequest?.state === "pending")
      .map((job) => ({
        key: `closure-${job.jobId}`,
        at: job.closureRequest!.requestedAt,
        kind: "closure_request" as const,
        text: `${job.seeker.name} ${job.seeker.surname} asked to close “${job.title}”`,
        to: jobPath(job.jobId),
      })),
  ];
  return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
};
