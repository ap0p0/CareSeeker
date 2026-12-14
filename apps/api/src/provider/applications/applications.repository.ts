import { Injectable } from '@nestjs/common';
import {
  JobApplicationStatus,
  type PaymentType,
  Prisma,
} from '../../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service';
import type { JobApplicationInput } from './applications.types';

/** An application with just enough of its job to show it in a list. */
const jobApplicationInclude = {
  job: {
    select: {
      jobId: true,
      title: true,
      status: true,
      city: true,
      state: true,
      postalCode: true,
    },
  },
} satisfies Prisma.JobApplicationInclude;

export type JobApplicationRecord = Prisma.JobApplicationGetPayload<{
  include: typeof jobApplicationInclude;
}>;

/** The job fields an application needs: existence, status, and its budget. */
const applicationJobSelect = {
  id: true,
  jobId: true,
  status: true,
  paymentType: true,
  budgetCents: true,
} satisfies Prisma.JobSelect;

/**
 * Rows created before job posts existed have no `paymentType` /
 * `careFrequency` (`jobDetailsFromJob` treats them the same way: not a
 * real post). `findJobByPublicId` excludes them, so this type — unlike the
 * raw Prisma payload — can say `paymentType` is always set.
 */
export type ApplicationJobRecord = Omit<
  Prisma.JobGetPayload<{ select: typeof applicationJobSelect }>,
  'paymentType'
> & { paymentType: PaymentType };

@Injectable()
export class ProviderApplicationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * A job by its public id, regardless of which seeker posted it — this
   * module validates and stores applications, it does not own jobs.
   */
  async findJobByPublicId(jobId: string): Promise<ApplicationJobRecord | null> {
    const job = await this.prisma.job.findFirst({
      // Only real job posts (see `ApplicationJobRecord`) can be applied to.
      where: { jobId, deletedAt: null, paymentType: { not: null } },
      select: applicationJobSelect,
    });
    return job as ApplicationJobRecord | null;
  }

  findByJobAndProvider(
    jobRowId: string,
    providerId: string,
  ): Promise<JobApplicationRecord | null> {
    return this.prisma.jobApplication.findUnique({
      where: { jobId_providerId: { jobId: jobRowId, providerId } },
      include: jobApplicationInclude,
    });
  }

  /** Every application of this provider, including past (cancelled) ones. */
  listByProvider(providerId: string): Promise<JobApplicationRecord[]> {
    return this.prisma.jobApplication.findMany({
      where: { providerId },
      orderBy: { submittedAt: 'desc' },
      include: jobApplicationInclude,
    });
  }

  /**
   * Creates the application, or reactivates a previously cancelled one for
   * the same (job, provider) pair — one row either way.
   */
  apply(
    jobRowId: string,
    providerId: string,
    input: JobApplicationInput,
  ): Promise<JobApplicationRecord> {
    const data = {
      status: JobApplicationStatus.APPLIED,
      message: input.message,
      proposedRateCents: input.proposedRateCents,
      availableFrom: input.availableFrom,
      submittedAt: new Date(),
      cancelledAt: null,
    };

    return this.prisma.jobApplication.upsert({
      where: { jobId_providerId: { jobId: jobRowId, providerId } },
      create: { jobId: jobRowId, providerId, ...data },
      update: data,
      include: jobApplicationInclude,
    });
  }

  /** Withdraws the application; the row is kept (history), not deleted. */
  cancel(jobRowId: string, providerId: string): Promise<JobApplicationRecord> {
    return this.prisma.jobApplication.update({
      where: { jobId_providerId: { jobId: jobRowId, providerId } },
      data: {
        status: JobApplicationStatus.CANCELLED,
        cancelledAt: new Date(),
      },
      include: jobApplicationInclude,
    });
  }
}
