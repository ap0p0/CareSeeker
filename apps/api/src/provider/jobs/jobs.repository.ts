import { Injectable } from '@nestjs/common';
import {
  JobStatus,
  type CareFrequency,
  type CareTask,
  type PaymentType,
  Prisma,
} from '../../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service';
import { searchWords } from './open-jobs.filter';
import type { OpenJobsQuery } from './open-jobs.types';

/** A job with its weekly schedule — what `jobDetailsFromJob` reads. */
const openJobInclude = {
  scheduleDays: { orderBy: { dayOfWeek: 'asc' } },
  scheduleWindows: {
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  },
} satisfies Prisma.JobInclude;

export type OpenJobRecord = Prisma.JobGetPayload<{
  include: typeof openJobInclude;
}>;

/**
 * Open job posts: status `OPEN`, not deleted, and real posts (rows from
 * before job posts existed have no `careFrequency` / `paymentType`).
 */
const openPostWhere = {
  status: JobStatus.OPEN,
  deletedAt: null,
  careFrequency: { not: null },
  paymentType: { not: null },
} satisfies Prisma.JobWhereInput;

const upper = <T extends string>(values: string[]): T[] =>
  values.map((value) => value.toUpperCase() as T);

/**
 * Job posts as providers browse them. Read-only: posts are written by
 * seekers (`seeker/jobs`); this module never changes them.
 */
@Injectable()
export class ProviderJobsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Open posts narrowed by the filters SQL can express (schedule, pay type,
   * care tasks, search words), newest first. The result may still contain
   * posts outside the pay / hours ranges: those depend on computed values
   * and are applied by `applyOpenJobsQuery`, which re-checks every filter —
   * so this only has to return a superset of the matches.
   */
  findOpenJobs(query: OpenJobsQuery): Promise<OpenJobRecord[]> {
    const where: Prisma.JobWhereInput = {
      ...openPostWhere,
      ...(query.frequencies.length > 0
        ? { careFrequency: { in: upper<CareFrequency>(query.frequencies) } }
        : {}),
      ...(query.paymentTypes.length > 0
        ? { paymentType: { in: upper<PaymentType>(query.paymentTypes) } }
        : {}),
      ...(query.careTasks.length > 0
        ? { careTasks: { hasSome: upper<CareTask>(query.careTasks) } }
        : {}),
      AND: searchWords(query.search).map((word) => ({
        OR: [
          { title: { contains: word, mode: 'insensitive' } },
          { description: { contains: word, mode: 'insensitive' } },
        ],
      })),
    };

    return this.prisma.job.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      include: openJobInclude,
    });
  }

  /** One open post by its public id (`null` if unknown or not open). */
  findOpenJob(jobId: string): Promise<OpenJobRecord | null> {
    return this.prisma.job.findFirst({
      where: { ...openPostWhere, jobId },
      include: openJobInclude,
    });
  }
}
