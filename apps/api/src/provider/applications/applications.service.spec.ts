import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { ProviderRepository } from '../provider.repository';
import type {
  ApplicationJobRecord,
  JobApplicationRecord,
  ProviderApplicationsRepository,
} from './applications.repository';
import { ProviderApplicationsService } from './applications.service';

const USER_ID = '66666666-6666-4666-8666-666666666666';
/** Internal primary key of the job — never returned by the API. */
const JOB_PK = '88888888-8888-4888-8888-888888888888';
/** Public job id (`jobs.jobId`). */
const JOB_ID = '3f9a1c2b7d4e8f60';
const TODAY = new Date('2026-08-06T12:00:00.000Z');

const openJob = (
  overrides: Partial<ApplicationJobRecord> = {},
): ApplicationJobRecord => ({
  id: JOB_PK,
  jobId: JOB_ID,
  status: 'OPEN',
  paymentType: 'HOURLY',
  budgetCents: 3000,
  ...overrides,
});

const applicationRecord = (
  overrides: Partial<JobApplicationRecord> = {},
): JobApplicationRecord =>
  ({
    id: 'application-1',
    jobId: JOB_PK,
    providerId: USER_ID,
    status: 'APPLIED',
    message: 'I would love to help care for your father.',
    proposedRateCents: null,
    availableFrom: null,
    submittedAt: TODAY,
    cancelledAt: null,
    updatedAt: TODAY,
    job: {
      jobId: JOB_ID,
      title: 'Part-time caregiver',
      status: 'OPEN',
      city: 'Denver',
      state: 'CO',
      postalCode: '80203',
    },
    ...overrides,
  }) as unknown as JobApplicationRecord;

describe('ProviderApplicationsService', () => {
  const providerRepository = { ensureByUserId: jest.fn() };
  const applicationsRepository = {
    findJobByPublicId: jest.fn(),
    findByJobAndProvider: jest.fn(),
    listByProvider: jest.fn(),
    apply: jest.fn(),
    cancel: jest.fn(),
  };

  let service: ProviderApplicationsService;

  beforeEach(() => {
    jest.clearAllMocks();
    providerRepository.ensureByUserId.mockResolvedValue({
      id: USER_ID,
      userId: USER_ID,
      email: 'provider@example.com',
    });
    service = new ProviderApplicationsService(
      providerRepository as unknown as ProviderRepository,
      applicationsRepository as unknown as ProviderApplicationsRepository,
    );
  });

  describe('get', () => {
    it('returns null when there is no application', async () => {
      applicationsRepository.findJobByPublicId.mockResolvedValue(openJob());
      applicationsRepository.findByJobAndProvider.mockResolvedValue(null);

      await expect(service.get(USER_ID, JOB_ID)).resolves.toBeNull();
    });

    it('returns the application, serialized', async () => {
      applicationsRepository.findJobByPublicId.mockResolvedValue(openJob());
      applicationsRepository.findByJobAndProvider.mockResolvedValue(
        applicationRecord({ proposedRateCents: 3200 }),
      );

      await expect(service.get(USER_ID, JOB_ID)).resolves.toEqual({
        jobId: JOB_ID,
        status: 'applied',
        message: 'I would love to help care for your father.',
        proposedRateCents: 3200,
        availableFrom: null,
        submittedAt: TODAY.toISOString(),
        updatedAt: TODAY.toISOString(),
        cancelledAt: null,
      });
    });

    it('rejects a malformed job id without querying anything', async () => {
      await expect(service.get(USER_ID, 'not-a-job')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(applicationsRepository.findJobByPublicId).not.toHaveBeenCalled();
    });

    it('404s on an unknown job', async () => {
      applicationsRepository.findJobByPublicId.mockResolvedValue(null);

      await expect(service.get(USER_ID, JOB_ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('apply', () => {
    it('applies to an open job and stores the provider-facing fields', async () => {
      applicationsRepository.findJobByPublicId.mockResolvedValue(openJob());
      applicationsRepository.findByJobAndProvider.mockResolvedValue(null);
      applicationsRepository.apply.mockResolvedValue(
        applicationRecord({ proposedRateCents: 3200 }),
      );

      const result = await service.apply(
        USER_ID,
        JOB_ID,
        {
          message: 'I would love to help care for your father.',
          proposedRateCents: 3200,
        },
        TODAY,
      );

      expect(applicationsRepository.apply).toHaveBeenCalledWith(
        JOB_PK,
        USER_ID,
        {
          message: 'I would love to help care for your father.',
          proposedRateCents: 3200,
          availableFrom: null,
        },
      );
      expect(result.status).toBe('applied');
    });

    it('rejects a second application while one is already active', async () => {
      applicationsRepository.findJobByPublicId.mockResolvedValue(openJob());
      applicationsRepository.findByJobAndProvider.mockResolvedValue(
        applicationRecord(),
      );

      const error = await service
        .apply(USER_ID, JOB_ID, { message: 'Another note here please.' }, TODAY)
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'ALREADY_APPLIED',
      });
      expect(applicationsRepository.apply).not.toHaveBeenCalled();
    });

    it('allows applying again after a previous cancellation (reactivates the row)', async () => {
      applicationsRepository.findJobByPublicId.mockResolvedValue(openJob());
      applicationsRepository.findByJobAndProvider.mockResolvedValue(
        applicationRecord({ status: 'CANCELLED', cancelledAt: TODAY }),
      );
      applicationsRepository.apply.mockResolvedValue(applicationRecord());

      await service.apply(
        USER_ID,
        JOB_ID,
        { message: 'I would love to help care for your father.' },
        TODAY,
      );

      expect(applicationsRepository.apply).toHaveBeenCalledTimes(1);
    });

    it('refuses a job that is not open', async () => {
      applicationsRepository.findJobByPublicId.mockResolvedValue(
        openJob({ status: 'PAUSED' }),
      );
      applicationsRepository.findByJobAndProvider.mockResolvedValue(null);

      const error = await service
        .apply(USER_ID, JOB_ID, { message: 'I would love to help.' }, TODAY)
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'JOB_NOT_OPEN',
      });
    });

    it('404s on an unknown job before validating the payload', async () => {
      applicationsRepository.findJobByPublicId.mockResolvedValue(null);

      await expect(
        service.apply(USER_ID, JOB_ID, { message: 'Hi' }, TODAY),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('validates the payload against the job (400, nothing written)', async () => {
      applicationsRepository.findJobByPublicId.mockResolvedValue(openJob());
      applicationsRepository.findByJobAndProvider.mockResolvedValue(null);

      await expect(
        service.apply(USER_ID, JOB_ID, { message: 'Hi' }, TODAY),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(applicationsRepository.apply).not.toHaveBeenCalled();
    });

    it('requires a proposed rate when the job has an open budget', async () => {
      applicationsRepository.findJobByPublicId.mockResolvedValue(
        openJob({ budgetCents: null }),
      );
      applicationsRepository.findByJobAndProvider.mockResolvedValue(null);

      await expect(
        service.apply(
          USER_ID,
          JOB_ID,
          { message: 'I would love to help care for your father.' },
          TODAY,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('cancel', () => {
    it('withdraws an active application', async () => {
      applicationsRepository.findJobByPublicId.mockResolvedValue(openJob());
      applicationsRepository.findByJobAndProvider.mockResolvedValue(
        applicationRecord(),
      );
      applicationsRepository.cancel.mockResolvedValue(
        applicationRecord({ status: 'CANCELLED', cancelledAt: TODAY }),
      );

      const result = await service.cancel(USER_ID, JOB_ID);

      expect(applicationsRepository.cancel).toHaveBeenCalledWith(
        JOB_PK,
        USER_ID,
      );
      expect(result.status).toBe('cancelled');
      expect(result.cancelledAt).toBe(TODAY.toISOString());
    });

    it('refuses to cancel when there is no active application', async () => {
      applicationsRepository.findJobByPublicId.mockResolvedValue(openJob());
      applicationsRepository.findByJobAndProvider.mockResolvedValue(null);

      const error = await service
        .cancel(USER_ID, JOB_ID)
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'APPLICATION_NOT_ACTIVE',
      });
      expect(applicationsRepository.cancel).not.toHaveBeenCalled();
    });

    it('refuses to cancel an already-cancelled application', async () => {
      applicationsRepository.findJobByPublicId.mockResolvedValue(openJob());
      applicationsRepository.findByJobAndProvider.mockResolvedValue(
        applicationRecord({ status: 'CANCELLED', cancelledAt: TODAY }),
      );

      await expect(service.cancel(USER_ID, JOB_ID)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('listMine', () => {
    it('serializes every application with its job', async () => {
      applicationsRepository.listByProvider.mockResolvedValue([
        applicationRecord(),
        applicationRecord({
          status: 'CANCELLED',
          cancelledAt: TODAY,
          job: {
            jobId: 'a71c0e94b2d35f18',
            title: 'One-time visit',
            status: 'CLOSED',
            city: 'Aurora',
            state: 'CO',
            postalCode: '80012',
          },
        }),
      ]);

      const result = await service.listMine(USER_ID);

      expect(result).toHaveLength(2);
      expect(result[0].job).toEqual({
        title: 'Part-time caregiver',
        status: 'open',
        city: 'Denver',
        state: 'CO',
        postalCode: '80203',
      });
      expect(result[1].status).toBe('cancelled');
      expect(result[1].job.status).toBe('closed');
    });
  });
});
