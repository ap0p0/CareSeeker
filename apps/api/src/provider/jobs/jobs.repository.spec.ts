import type { PrismaService } from '../../prisma/prisma.service';
import { ProviderJobsRepository } from './jobs.repository';
import type { OpenJobsQuery } from './open-jobs.types';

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

describe('ProviderJobsRepository', () => {
  const prisma = { job: { findMany: jest.fn(), findFirst: jest.fn() } };
  const repository = new ProviderJobsRepository(
    prisma as unknown as PrismaService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.job.findMany.mockResolvedValue([]);
    prisma.job.findFirst.mockResolvedValue(null);
  });

  const whereOf = async (query: Partial<OpenJobsQuery>) => {
    await repository.findOpenJobs({ ...ALL, ...query });
    return prisma.job.findMany.mock.calls[0][0].where;
  };

  it('only ever reads open, non-deleted job posts', async () => {
    expect(await whereOf({})).toEqual({
      status: 'OPEN',
      deletedAt: null,
      careFrequency: { not: null },
      paymentType: { not: null },
      AND: [],
    });
    expect(prisma.job.findMany.mock.calls[0][0].orderBy).toEqual([
      { createdAt: 'desc' },
    ]);
  });

  it('narrows by schedule, pay type and care tasks in SQL (enum names)', async () => {
    expect(
      await whereOf({
        frequencies: ['one_time', 'weekly'],
        paymentTypes: ['fixed_price'],
        careTasks: ['companionship', 'pet_care'],
      }),
    ).toMatchObject({
      status: 'OPEN',
      careFrequency: { in: ['ONE_TIME', 'WEEKLY'] },
      paymentType: { in: ['FIXED_PRICE'] },
      careTasks: { hasSome: ['COMPANIONSHIP', 'PET_CARE'] },
    });
  });

  it('requires every search word in the title or the description', async () => {
    expect((await whereOf({ search: ' Dementia  weekends ' })).AND).toEqual([
      {
        OR: [
          { title: { contains: 'dementia', mode: 'insensitive' } },
          { description: { contains: 'dementia', mode: 'insensitive' } },
        ],
      },
      {
        OR: [
          { title: { contains: 'weekends', mode: 'insensitive' } },
          { description: { contains: 'weekends', mode: 'insensitive' } },
        ],
      },
    ]);
  });

  it('leaves pay and hours to the in-memory filter (computed values)', async () => {
    const where = await whereOf({
      minRateCents: 2500,
      maxHours: 20,
      includeUnrated: false,
    });
    expect(JSON.stringify(where)).not.toMatch(/budget|hoursPerWeek/);
  });

  it('finds a single post by public id among open posts only', async () => {
    await repository.findOpenJob('3f9a1c2b7d4e8f60');
    expect(prisma.job.findFirst.mock.calls[0][0].where).toEqual({
      status: 'OPEN',
      deletedAt: null,
      careFrequency: { not: null },
      paymentType: { not: null },
      jobId: '3f9a1c2b7d4e8f60',
    });
  });
});
