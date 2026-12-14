import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { formatIsoDate } from '../../common/personal-info.validation';
import { ProviderRepository } from '../provider.repository';
import {
  assertCanApply,
  assertCanCancel,
  assertJobAcceptsApplications,
} from './application-policies';
import {
  ProviderApplicationsRepository,
  type ApplicationJobRecord,
  type JobApplicationRecord,
} from './applications.repository';
import type {
  JobApplicationResponse,
  JobApplicationSummary,
} from './applications.types';
import { validateJobApplicationPayload } from './applications.validation';

/** Public job id (`jobs.jobId`): 16 lowercase hex characters. */
const JOB_ID_REGEX = /^[0-9a-f]{16}$/;

/**
 * A provider's applications to job posts: apply, cancel (withdraw) and
 * read. Every job lookup is by its public id (`jobs.jobId`); every
 * operation is scoped to the signed-in provider.
 *
 * Called by the provider app's job page and open jobs list
 * (`apps/web/src/queries/provider/applications.ts`).
 */
@Injectable()
export class ProviderApplicationsService {
  constructor(
    private readonly providerRepository: ProviderRepository,
    private readonly applicationsRepository: ProviderApplicationsRepository,
  ) {}

  /** The signed-in provider's application to this job, or `null`. */
  async get(
    userId: string,
    jobId: string,
  ): Promise<JobApplicationResponse | null> {
    await this.providerRepository.ensureByUserId(userId);
    const job = await this.findJob(jobId);
    const existing = await this.applicationsRepository.findByJobAndProvider(
      job.id,
      userId,
    );
    return existing ? this.serialize(existing) : null;
  }

  /** Every application of this provider, most recent first. */
  async listMine(userId: string): Promise<JobApplicationSummary[]> {
    await this.providerRepository.ensureByUserId(userId);
    const applications =
      await this.applicationsRepository.listByProvider(userId);
    return applications.map((application) =>
      this.serializeSummary(application),
    );
  }

  /**
   * Applies to an open job (or re-applies after cancelling): `{ message,
   * proposedRateCents?, availableFrom? }`. Rejects a second application
   * while one is already active (`ALREADY_APPLIED`).
   */
  async apply(
    userId: string,
    jobId: string,
    body: unknown,
    today = new Date(),
  ): Promise<JobApplicationResponse> {
    await this.providerRepository.ensureByUserId(userId);
    const job = await this.findJob(jobId);
    assertJobAcceptsApplications(job);

    const existing = await this.applicationsRepository.findByJobAndProvider(
      job.id,
      userId,
    );
    assertCanApply(existing);

    const input = validateJobApplicationPayload(body, job, today);
    const application = await this.applicationsRepository.apply(
      job.id,
      userId,
      input,
    );
    return this.serialize(application);
  }

  /** Withdraws the provider's application; it can be re-applied to later. */
  async cancel(userId: string, jobId: string): Promise<JobApplicationResponse> {
    await this.providerRepository.ensureByUserId(userId);
    const job = await this.findJob(jobId);

    const existing = await this.applicationsRepository.findByJobAndProvider(
      job.id,
      userId,
    );
    assertCanCancel(existing);

    const application = await this.applicationsRepository.cancel(
      job.id,
      userId,
    );
    return this.serialize(application);
  }

  /** `:jobId` is the public job id — `400` malformed, `404` unknown. */
  private async findJob(jobId: string): Promise<ApplicationJobRecord> {
    if (!JOB_ID_REGEX.test(jobId)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'jobId must be a job id (16 lowercase hex characters)',
      });
    }
    const job = await this.applicationsRepository.findJobByPublicId(jobId);
    if (!job) {
      throw new NotFoundException({
        code: 'JOB_NOT_FOUND',
        message: 'Job not found',
      });
    }
    return job;
  }

  private serialize(application: JobApplicationRecord): JobApplicationResponse {
    return {
      jobId: application.job.jobId,
      status: application.status === 'APPLIED' ? 'applied' : 'cancelled',
      message: application.message,
      proposedRateCents: application.proposedRateCents,
      availableFrom: application.availableFrom
        ? formatIsoDate(application.availableFrom)
        : null,
      submittedAt: application.submittedAt.toISOString(),
      updatedAt: application.updatedAt.toISOString(),
      cancelledAt: application.cancelledAt
        ? application.cancelledAt.toISOString()
        : null,
    };
  }

  private serializeSummary(
    application: JobApplicationRecord,
  ): JobApplicationSummary {
    return {
      ...this.serialize(application),
      job: {
        title: application.job.title,
        status: application.job.status.toLowerCase(),
        city: application.job.city ?? '',
        state: application.job.state ?? '',
        postalCode: application.job.postalCode ?? '',
      },
    };
  }
}
