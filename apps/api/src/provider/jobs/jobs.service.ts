import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  jobDetailsFromJob,
  serializeJobDetails,
} from '../../seeker/jobs/job-details';
import { ProviderRepository } from '../provider.repository';
import { applyOpenJobsQuery } from './open-jobs.filter';
import { parseOpenJobsQuery } from './open-jobs.query';
import type { ProviderOpenJobResponse } from './open-jobs.types';
import { ProviderJobsRepository, type OpenJobRecord } from './jobs.repository';

/** Public job id (`jobs.jobId`): 16 lowercase hex characters. */
const JOB_ID_REGEX = /^[0-9a-f]{16}$/;

/**
 * Open job posts for providers: the list (with the filters and sorting of
 * the open jobs page) and a single post. Read-only — seekers write posts
 * through `seeker/jobs`.
 */
@Injectable()
export class ProviderJobsService {
  constructor(
    private readonly providerRepository: ProviderRepository,
    private readonly jobsRepository: ProviderJobsRepository,
  ) {}

  /** `GET /provider/jobs` — open posts matching the query, sorted. */
  async list(
    userId: string,
    rawQuery: Record<string, unknown>,
  ): Promise<ProviderOpenJobResponse[]> {
    await this.providerRepository.ensureByUserId(userId);
    const query = parseOpenJobsQuery(rawQuery);
    const records = await this.jobsRepository.findOpenJobs(query);
    const jobs = records.flatMap((record) => {
      const job = this.serialize(record);
      return job ? [job] : [];
    });
    return applyOpenJobsQuery(jobs, query);
  }

  /**
   * `GET /provider/jobs/:jobId` — one open post. `400` for a malformed id,
   * `404 JOB_NOT_FOUND` when there is no such post or it no longer takes
   * applicants (paused, closed, …): providers only ever see open posts.
   */
  async get(userId: string, jobId: string): Promise<ProviderOpenJobResponse> {
    await this.providerRepository.ensureByUserId(userId);
    if (!JOB_ID_REGEX.test(jobId)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'jobId must be a job id (16 lowercase hex characters)',
      });
    }

    const record = await this.jobsRepository.findOpenJob(jobId);
    const job = record ? this.serialize(record) : null;
    if (!job) {
      throw new NotFoundException({
        code: 'JOB_NOT_FOUND',
        message: 'This job is no longer open.',
      });
    }
    return job;
  }

  /**
   * The post's public fields only — never `seekerId`, `careRecipientId` or
   * the internal id. `null` for rows without care details (not a post).
   */
  private serialize(record: OpenJobRecord): ProviderOpenJobResponse | null {
    const details = jobDetailsFromJob(record);
    if (!details) return null;

    return {
      jobId: record.jobId,
      title: record.title,
      description: record.description,
      city: record.city ?? '',
      state: record.state ?? '',
      postalCode: record.postalCode ?? '',
      postedAt: record.createdAt.toISOString(),
      details: serializeJobDetails(details),
    };
  }
}
