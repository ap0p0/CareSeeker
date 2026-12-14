import {
  applyOpenJobsQuery,
  jobHourlyRateCents,
  jobWeeklyHours,
} from './open-jobs.filter';
import type { OpenJobsQuery, ProviderOpenJobResponse } from './open-jobs.types';

const ALL: OpenJobsQuery = {
  search: '',
  careTasks: [],
  frequencies: [],
  paymentTypes: [],
  minRateCents: null,
  maxRateCents: null,
  includeUnrated: true,
  minHours: null,
  maxHours: null,
  sort: 'newest',
};

type Details = ProviderOpenJobResponse['details'];

const baseDetails: Details = {
  careFrequency: 'weekly',
  careTasks: ['companionship'],
  visit: null,
  recurring: {
    hoursPerWeek: 12,
    careDuration: 'long_term',
    careUrgency: 'asap',
    scheduleDays: [1, 3, 5].map((dayOfWeek) => ({
      dayOfWeek,
      mode: 'available_windows',
      windows: [{ start: '08:00', end: '12:00', endsNextDay: false }],
    })),
    needsLiveInCare: false,
    needsEmergencyCover: false,
  },
  scheduleFlexible: false,
  needsOvernightCare: false,
  requiresCaregiverVehicle: false,
  requiresWheelchairAccessibleVehicle: false,
  petsInHome: false,
  homeAccessibility: [],
  specialRequirements: null,
  budget: { paymentType: 'hourly', amountCents: 3000 },
  caregiverPreferences: {
    gender: 'no_preference',
    language: null,
    requiredQualifications: [],
    minYearsExperience: null,
    culturalConsiderations: null,
  },
};

const job = (
  jobId: string,
  postedAt: string,
  details: Partial<Details> = {},
  text: { title?: string; description?: string } = {},
): ProviderOpenJobResponse => ({
  jobId,
  title: text.title ?? 'Weekly companion',
  description: text.description ?? 'Company and a walk.',
  city: 'Denver',
  state: 'CO',
  postalCode: '80203',
  postedAt,
  details: { ...baseDetails, ...details },
});

/** $30/h, 12 h/week (M/W/F). */
const weekly = job('aaaaaaaaaaaaaaaa', '2026-08-01T10:00:00.000Z');
/** One-time 09:00–13:00 for $140 → $35/h, 4 h. */
const visit = job(
  'bbbbbbbbbbbbbbbb',
  '2026-08-03T10:00:00.000Z',
  {
    careFrequency: 'one_time',
    careTasks: ['transportation_driving'],
    visit: {
      date: '2026-08-10',
      startTime: '09:00',
      endTime: '13:00',
      notes: null,
    },
    recurring: null,
    budget: { paymentType: 'fixed_price', amountCents: 14000 },
  },
  { title: 'Ride to the doctor', description: 'Cardiology appointment.' },
);
/** Open budget, 50 h/week. */
const liveIn = job(
  'cccccccccccccccc',
  '2026-08-02T10:00:00.000Z',
  {
    careTasks: ['overnight_care', 'laundry'],
    recurring: {
      ...baseDetails.recurring!,
      hoursPerWeek: 50,
      needsLiveInCare: true,
    },
    budget: { paymentType: 'hourly', amountCents: null },
  },
  { title: 'Live-in caregiver', description: 'Dementia care, private room.' },
);
/** Fixed $130 per visit, 12 h over 3 days → 4 h/visit → $32.50/h. */
const fixedWeekly = job('dddddddddddddddd', '2026-07-30T10:00:00.000Z', {
  budget: { paymentType: 'fixed_price', amountCents: 13000 },
});
/** Fixed price without any scheduled day: no comparable rate. */
const fixedUnknownHours = job('eeeeeeeeeeeeeeee', '2026-07-29T10:00:00.000Z', {
  careFrequency: 'monthly',
  recurring: { ...baseDetails.recurring!, scheduleDays: [] },
  budget: { paymentType: 'fixed_price', amountCents: 9000 },
});

const JOBS = [weekly, visit, liveIn, fixedWeekly, fixedUnknownHours];
const ids = (query: Partial<OpenJobsQuery>) =>
  applyOpenJobsQuery(JOBS, { ...ALL, ...query }).map((item) => item.jobId[0]);

describe('open jobs filter', () => {
  it('computes hourly pay, fixed prices included', () => {
    expect(jobHourlyRateCents(weekly)).toBe(3000);
    expect(jobHourlyRateCents(visit)).toBe(3500);
    expect(jobHourlyRateCents(fixedWeekly)).toBe(3250);
    expect(jobHourlyRateCents(liveIn)).toBeNull();
    expect(jobHourlyRateCents(fixedUnknownHours)).toBeNull();
  });

  it('computes weekly hours; a visit counts its length', () => {
    expect(jobWeeklyHours(weekly)).toBe(12);
    expect(jobWeeklyHours(visit)).toBe(4);
    expect(jobWeeklyHours(liveIn)).toBe(50);
  });

  it('lists everything newest first without filters', () => {
    expect(ids({})).toEqual(['b', 'c', 'a', 'd', 'e']);
  });

  it('search needs every word, in title or description, any case', () => {
    expect(ids({ search: 'DEMENTIA live-in' })).toEqual(['c']);
    expect(ids({ search: 'ride cardiology' })).toEqual(['b']);
    expect(ids({ search: 'zebra' })).toEqual([]);
  });

  it('type of care matches any of the selected tasks', () => {
    expect(ids({ careTasks: ['laundry', 'transportation_driving'] })).toEqual([
      'b',
      'c',
    ]);
  });

  it('filters schedule and pay type', () => {
    expect(ids({ frequencies: ['one_time', 'monthly'] })).toEqual(['b', 'e']);
    expect(ids({ paymentTypes: ['fixed_price'] })).toEqual(['b', 'd', 'e']);
  });

  it('pay range keeps unrated jobs unless told otherwise', () => {
    expect(ids({ minRateCents: 3200 })).toEqual(['b', 'c', 'd', 'e']);
    expect(ids({ minRateCents: 3200, includeUnrated: false })).toEqual([
      'b',
      'd',
    ]);
    // Bounds are inclusive.
    expect(ids({ maxRateCents: 3000, includeUnrated: false })).toEqual(['a']);
  });

  it('ignores includeUnrated without a pay bound', () => {
    expect(ids({ includeUnrated: false })).toHaveLength(5);
  });

  it('hours range is inclusive', () => {
    expect(ids({ minHours: 4, maxHours: 12 })).toEqual(['b', 'a', 'd', 'e']);
    expect(ids({ minHours: 13 })).toEqual(['c']);
  });

  it('sorts by pay (unknown last) and by hours', () => {
    expect(ids({ sort: 'pay' })).toEqual(['b', 'd', 'a', 'c', 'e']);
    expect(ids({ sort: 'hours' })).toEqual(['c', 'a', 'd', 'e', 'b']);
  });

  it('does not reorder its input', () => {
    const input = [...JOBS];
    applyOpenJobsQuery(input, { ...ALL, sort: 'pay' });
    expect(input).toEqual(JOBS);
  });
});
