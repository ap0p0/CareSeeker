import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { ProviderRepository } from '../provider.repository';
import type { OpenJobRecord, ProviderJobsRepository } from './jobs.repository';
import { ProviderJobsService } from './jobs.service';

const USER_ID = '66666666-6666-4666-8666-666666666666';
const SEEKER_ID = '77777777-7777-4777-8777-777777777777';
const RECIPIENT_ID = '99999999-9999-4999-8999-999999999999';

/** A job post row as `ProviderJobsRepository` returns it. */
const record = (
  jobId: string,
  overrides: Record<string, unknown> = {},
): OpenJobRecord =>
  ({
    id: `pk-${jobId}`,
    jobId,
    seekerId: SEEKER_ID,
    careRecipientId: RECIPIENT_ID,
    title: 'Weekly companion for my mother',
    description: 'Company, a walk and lunch together.',
    location: null,
    scheduledAt: null,
    hourlyRateCents: null,
    status: 'OPEN',
    deletedAt: null,
    createdAt: new Date('2026-08-01T10:00:00.000Z'),
    updatedAt: new Date('2026-08-01T10:00:00.000Z'),
    editedAt: null,
    pausedAt: null,
    closedAt: null,
    city: 'Denver',
    state: 'CO',
    postalCode: '80203',
    careFrequency: 'WEEKLY',
    careTasks: ['COMPANIONSHIP', 'MEAL_PREPARATION'],
    visitDate: null,
    visitStartTime: null,
    visitEndTime: null,
    visitNotes: null,
    hoursPerWeek: 6,
    careDuration: 'LONG_TERM',
    careUrgency: 'ASAP',
    scheduleFlexible: false,
    needsOvernightCare: false,
    needsLiveInCare: false,
    needsEmergencyCover: false,
    requiresCaregiverVehicle: false,
    requiresWheelchairAccessibleVehicle: false,
    petsInHome: false,
    homeAccessibility: [],
    specialRequirements: null,
    paymentType: 'HOURLY',
    budgetCents: 2800,
    preferredCaregiverGender: 'NO_PREFERENCE',
    preferredCaregiverLanguage: null,
    requiredQualifications: [],
    minYearsExperience: null,
    culturalConsiderations: null,
    scheduleDays: [
      { jobId: `pk-${jobId}`, dayOfWeek: 2, mode: 'AVAILABLE_WINDOWS' },
      { jobId: `pk-${jobId}`, dayOfWeek: 4, mode: 'AVAILABLE_WINDOWS' },
    ],
    scheduleWindows: [
      {
        id: 'w1',
        jobId: `pk-${jobId}`,
        dayOfWeek: 2,
        startTime: '11:00',
        endTime: '14:00',
        endsNextDay: false,
      },
      {
        id: 'w2',
        jobId: `pk-${jobId}`,
        dayOfWeek: 4,
        startTime: '11:00',
        endTime: '14:00',
        endsNextDay: false,
      },
    ],
    ...overrides,
  }) as unknown as OpenJobRecord;

describe('ProviderJobsService', () => {
  const providerRepository = { ensureByUserId: jest.fn() };
  const jobsRepository = { findOpenJobs: jest.fn(), findOpenJob: jest.fn() };
  let service: ProviderJobsService;

  beforeEach(() => {
    jest.clearAllMocks();
    providerRepository.ensureByUserId.mockResolvedValue({
      id: USER_ID,
      userId: USER_ID,
      email: 'provider@example.com',
    });
    service = new ProviderJobsService(
      providerRepository as unknown as ProviderRepository,
      jobsRepository as unknown as ProviderJobsRepository,
    );
  });

  describe('list', () => {
    it('serializes posts with only their public fields', async () => {
      jobsRepository.findOpenJobs.mockResolvedValue([
        record('3f9a1c2b7d4e8f60'),
      ]);

      const [job] = await service.list(USER_ID, {});

      expect(job).toEqual({
        jobId: '3f9a1c2b7d4e8f60',
        title: 'Weekly companion for my mother',
        description: 'Company, a walk and lunch together.',
        city: 'Denver',
        state: 'CO',
        postalCode: '80203',
        postedAt: '2026-08-01T10:00:00.000Z',
        details: expect.objectContaining({
          careFrequency: 'weekly',
          careTasks: ['companionship', 'meal_preparation'],
          budget: { paymentType: 'hourly', amountCents: 2800 },
          recurring: expect.objectContaining({
            hoursPerWeek: 6,
            scheduleDays: [
              {
                dayOfWeek: 2,
                mode: 'available_windows',
                windows: [{ start: '11:00', end: '14:00', endsNextDay: false }],
              },
              {
                dayOfWeek: 4,
                mode: 'available_windows',
                windows: [{ start: '11:00', end: '14:00', endsNextDay: false }],
              },
            ],
          }),
        }),
      });
      // Nothing identifying the seeker or the care recipient leaks out.
      const text = JSON.stringify(job);
      expect(text).not.toContain(SEEKER_ID);
      expect(text).not.toContain(RECIPIENT_ID);
      expect(text).not.toContain('pk-');
    });

    it('passes the parsed query to the repository and applies it', async () => {
      jobsRepository.findOpenJobs.mockResolvedValue([
        record('aaaaaaaaaaaaaaaa', { budgetCents: 2000 }),
        record('bbbbbbbbbbbbbbbb', {
          budgetCents: 3500,
          createdAt: new Date('2026-07-01T10:00:00.000Z'),
        }),
      ]);

      const jobs = await service.list(USER_ID, {
        minRateCents: '3000',
        sort: 'pay',
      });

      expect(jobsRepository.findOpenJobs).toHaveBeenCalledWith(
        expect.objectContaining({ minRateCents: 3000, sort: 'pay' }),
      );
      // The $20 post is in the candidates but outside the pay range.
      expect(jobs.map((job) => job.jobId)).toEqual(['bbbbbbbbbbbbbbbb']);
    });

    it('skips rows without care details (not a job post)', async () => {
      jobsRepository.findOpenJobs.mockResolvedValue([
        record('aaaaaaaaaaaaaaaa', { careFrequency: null }),
        record('bbbbbbbbbbbbbbbb'),
      ]);

      const jobs = await service.list(USER_ID, {});
      expect(jobs.map((job) => job.jobId)).toEqual(['bbbbbbbbbbbbbbbb']);
    });

    it('rejects an invalid query before reading anything', async () => {
      await expect(
        service.list(USER_ID, { sort: 'cheapest' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(jobsRepository.findOpenJobs).not.toHaveBeenCalled();
    });
  });

  describe('get', () => {
    it('returns one open post by its public id', async () => {
      jobsRepository.findOpenJob.mockResolvedValue(record('3f9a1c2b7d4e8f60'));

      const job = await service.get(USER_ID, '3f9a1c2b7d4e8f60');

      expect(jobsRepository.findOpenJob).toHaveBeenCalledWith(
        '3f9a1c2b7d4e8f60',
      );
      expect(job.jobId).toBe('3f9a1c2b7d4e8f60');
    });

    it('400s on a malformed id without querying', async () => {
      await expect(service.get(USER_ID, 'not-a-job')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(jobsRepository.findOpenJob).not.toHaveBeenCalled();
    });

    it('404s when the post does not exist or is not open', async () => {
      jobsRepository.findOpenJob.mockResolvedValue(null);

      const error = await service
        .get(USER_ID, '3f9a1c2b7d4e8f60')
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(NotFoundException);
      expect((error as NotFoundException).getResponse()).toMatchObject({
        code: 'JOB_NOT_FOUND',
      });
    });
  });
});
