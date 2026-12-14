import { BadRequestException } from '@nestjs/common';
import {
  CareFrequency,
  CareTask,
  PaymentType,
} from '../../../generated/prisma/client.js';
import { parseOptionalInteger } from '../../common/field-parsers';
import type { OpenJobsQuery, OpenJobsSort } from './open-jobs.types';

/** Upper bounds, aligned with what job posts can hold (`care-preferences`). */
export const MAX_RATE_FILTER_CENTS = 500 * 100;
export const MAX_HOURS_FILTER = 168;
export const SEARCH_MAX_LENGTH = 200;

const SORTS: readonly OpenJobsSort[] = ['newest', 'pay', 'hours'];

const lowerValues = (values: Record<string, string>): string[] =>
  Object.values(values).map((value) => value.toLowerCase());

const TASKS = lowerValues(CareTask);
const FREQUENCIES = lowerValues(CareFrequency);
const PAYMENT_TYPES = lowerValues(PaymentType);

/** One query parameter as Express hands it over (repeated keys → array). */
type RawValue = string | string[] | undefined;

const firstValue = (value: unknown): string | undefined => {
  if (Array.isArray(value)) return firstValue(value[0]);
  return typeof value === 'string' ? value : undefined;
};

/**
 * A list parameter: `a,b`, or the key repeated. Values are lower-cased and
 * de-duplicated; unknown ones are rejected (not silently dropped) so API
 * clients notice typos, like `parseSelection` does for request bodies.
 */
function parseList(
  value: unknown,
  field: string,
  allowed: readonly string[],
  errors: string[],
): string[] {
  const raw = (Array.isArray(value) ? value : [value])
    .filter((item): item is string => typeof item === 'string')
    .flatMap((item) => item.split(','))
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const unknown = raw.filter((item) => !allowed.includes(item));
  if (unknown.length > 0) {
    errors.push(`${field} contains an invalid option: ${unknown.join(', ')}`);
    return [];
  }
  return [...new Set(raw)];
}

function parseBound(
  value: unknown,
  field: string,
  max: number,
  errors: string[],
): number | null {
  return parseOptionalInteger(firstValue(value), field, errors, 0, max);
}

function parseIncludeUnrated(value: unknown, errors: string[]): boolean {
  const text = firstValue(value)?.trim().toLowerCase();
  if (text === undefined || text === '') return true;
  if (text === 'true') return true;
  if (text === 'false') return false;
  errors.push('includeUnrated must be true or false');
  return true;
}

/**
 * `GET /provider/jobs` query: `search`, `careTasks`, `frequencies`,
 * `paymentTypes`, `minRateCents` / `maxRateCents`, `includeUnrated`,
 * `minHours` / `maxHours`, `sort` — all optional (no parameters = every
 * open job, newest first). Every problem is reported at once as
 * `400 VALIDATION_ERROR`.
 */
export function parseOpenJobsQuery(
  raw: Record<string, RawValue | unknown>,
): OpenJobsQuery {
  const errors: string[] = [];

  const search = (firstValue(raw.search) ?? '').trim();
  if (search.length > SEARCH_MAX_LENGTH) {
    errors.push(`search must be at most ${SEARCH_MAX_LENGTH} characters`);
  }

  const careTasks = parseList(raw.careTasks, 'careTasks', TASKS, errors);
  const frequencies = parseList(
    raw.frequencies,
    'frequencies',
    FREQUENCIES,
    errors,
  );
  const paymentTypes = parseList(
    raw.paymentTypes,
    'paymentTypes',
    PAYMENT_TYPES,
    errors,
  );

  const minRateCents = parseBound(
    raw.minRateCents,
    'minRateCents',
    MAX_RATE_FILTER_CENTS,
    errors,
  );
  const maxRateCents = parseBound(
    raw.maxRateCents,
    'maxRateCents',
    MAX_RATE_FILTER_CENTS,
    errors,
  );
  if (
    minRateCents !== null &&
    maxRateCents !== null &&
    minRateCents > maxRateCents
  ) {
    errors.push('minRateCents must not be greater than maxRateCents');
  }

  const minHours = parseBound(
    raw.minHours,
    'minHours',
    MAX_HOURS_FILTER,
    errors,
  );
  const maxHours = parseBound(
    raw.maxHours,
    'maxHours',
    MAX_HOURS_FILTER,
    errors,
  );
  if (minHours !== null && maxHours !== null && minHours > maxHours) {
    errors.push('minHours must not be greater than maxHours');
  }

  const includeUnrated = parseIncludeUnrated(raw.includeUnrated, errors);

  const sortText = firstValue(raw.sort)?.trim().toLowerCase() || 'newest';
  if (!(SORTS as readonly string[]).includes(sortText)) {
    errors.push(`sort must be one of: ${SORTS.join(', ')}`);
  }

  if (errors.length > 0) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Invalid open jobs query',
      errors,
    });
  }

  return {
    search,
    careTasks,
    frequencies,
    paymentTypes,
    minRateCents,
    maxRateCents,
    includeUnrated,
    minHours,
    maxHours,
    sort: sortText as OpenJobsSort,
  };
}
