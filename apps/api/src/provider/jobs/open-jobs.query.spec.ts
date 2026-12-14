import { BadRequestException } from '@nestjs/common';
import { parseOpenJobsQuery } from './open-jobs.query';

const errorsOf = (raw: Record<string, unknown>): string[] => {
  try {
    parseOpenJobsQuery(raw);
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    return (
      (error as BadRequestException).getResponse() as { errors: string[] }
    ).errors;
  }
  throw new Error('expected parseOpenJobsQuery to throw');
};

describe('parseOpenJobsQuery', () => {
  it('defaults to every open job, newest first', () => {
    expect(parseOpenJobsQuery({})).toEqual({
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
    });
  });

  it('reads every filter from query strings', () => {
    expect(
      parseOpenJobsQuery({
        search: '  dementia  weekends ',
        careTasks: 'companionship,OVERNIGHT_CARE',
        frequencies: 'weekly',
        paymentTypes: 'hourly,fixed_price',
        minRateCents: '2500',
        maxRateCents: '4000',
        includeUnrated: 'false',
        minHours: '10',
        maxHours: '30',
        sort: 'pay',
      }),
    ).toEqual({
      search: 'dementia  weekends',
      careTasks: ['companionship', 'overnight_care'],
      frequencies: ['weekly'],
      paymentTypes: ['hourly', 'fixed_price'],
      minRateCents: 2500,
      maxRateCents: 4000,
      includeUnrated: false,
      minHours: 10,
      maxHours: 30,
      sort: 'pay',
    });
  });

  it('accepts repeated keys and de-duplicates', () => {
    const query = parseOpenJobsQuery({
      careTasks: ['companionship', 'laundry,companionship'],
    });
    expect(query.careTasks).toEqual(['companionship', 'laundry']);
  });

  it('ignores empty values', () => {
    const query = parseOpenJobsQuery({
      careTasks: '',
      minRateCents: '',
      includeUnrated: '',
      sort: '',
    });
    expect(query.careTasks).toEqual([]);
    expect(query.minRateCents).toBeNull();
    expect(query.includeUnrated).toBe(true);
    expect(query.sort).toBe('newest');
  });

  it('rejects unknown options instead of dropping them', () => {
    expect(errorsOf({ careTasks: 'companionship,juggling' })).toEqual([
      'careTasks contains an invalid option: juggling',
    ]);
    expect(errorsOf({ frequencies: 'yearly' })[0]).toContain('frequencies');
    expect(errorsOf({ paymentTypes: 'barter' })[0]).toContain('paymentTypes');
    expect(errorsOf({ sort: 'cheapest' })[0]).toContain('sort');
    expect(errorsOf({ includeUnrated: 'maybe' })[0]).toContain(
      'includeUnrated',
    );
  });

  it('rejects bounds that are not whole numbers in range, or reversed', () => {
    expect(errorsOf({ minRateCents: '-1' })[0]).toContain('minRateCents');
    expect(errorsOf({ maxRateCents: '25.5' })[0]).toContain('maxRateCents');
    expect(errorsOf({ maxHours: '500' })[0]).toContain('maxHours');
    expect(errorsOf({ minRateCents: '4000', maxRateCents: '2000' })).toEqual([
      'minRateCents must not be greater than maxRateCents',
    ]);
    expect(errorsOf({ minHours: '30', maxHours: '10' })).toEqual([
      'minHours must not be greater than maxHours',
    ]);
  });

  it('reports every problem at once', () => {
    expect(
      errorsOf({ careTasks: 'nope', sort: 'nope', minHours: 'x' }),
    ).toHaveLength(3);
  });

  it('limits the search length', () => {
    expect(errorsOf({ search: 'x'.repeat(201) })[0]).toContain('search');
  });
});
