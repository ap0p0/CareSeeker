import { BadRequestException } from '@nestjs/common';
import { PaymentType } from '../../../generated/prisma/client.js';
import { parseText } from '../../common/field-parsers';
import type { JobApplicationInput } from './applications.types';

/** Mirrors `seeker/care-preferences`'s budget bounds (same money, same unit). */
export const MAX_HOURLY_RATE_CENTS = 500 * 100;
export const MAX_FIXED_RATE_CENTS = 10_000 * 100;

export const MESSAGE_MIN_LENGTH = 10;
export const MESSAGE_MAX_LENGTH = 600;

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function validationError(errors: string[]) {
  return new BadRequestException({
    code: 'VALIDATION_ERROR',
    message: 'Invalid job application',
    errors,
  });
}

/** Whole number of cents within bounds; required exactly when `required`. */
function parseProposedRate(
  value: unknown,
  required: boolean,
  maxCents: number,
  errors: string[],
): number | null {
  if (typeof value === 'undefined' || value === null || value === '') {
    if (required) {
      errors.push('proposedRateCents is required: this job has no set budget');
    }
    return null;
  }

  const amount = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(amount) || amount < 1 || amount > maxCents) {
    errors.push(
      `proposedRateCents must be a whole number between 1 and ${maxCents}`,
    );
    return null;
  }
  return amount;
}

/**
 * `YYYY-MM-DD`, today or later; absent/empty = as soon as possible. The
 * provider picks a date in their own time zone, so one day of slack is
 * allowed for zones behind UTC (like `visit.date` in job posts): "today" in
 * Denver at 6 pm is already tomorrow in UTC.
 */
function parseAvailableFrom(
  value: unknown,
  errors: string[],
  today: Date,
): Date | null {
  if (typeof value === 'undefined' || value === null || value === '') {
    return null;
  }

  const raw = typeof value === 'string' ? value.trim() : '';
  if (!ISO_DATE_REGEX.test(raw)) {
    errors.push('availableFrom must be a date in YYYY-MM-DD format');
    return null;
  }

  const date = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    errors.push('availableFrom must be a valid calendar date');
    return null;
  }

  const todayUtc = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate(),
  );
  if (date.getTime() < todayUtc - DAY_MS) {
    errors.push('availableFrom cannot be in the past');
    return null;
  }

  return date;
}

/**
 * `POST /provider/applications/:jobId`: `{ message, proposedRateCents?,
 * availableFrom? }`. `proposedRateCents` is required when the job being
 * applied to has no set budget (`job.budgetCents === null`); otherwise
 * omitting it means "I accept the posted pay". Every problem is reported at
 * once as `400 VALIDATION_ERROR`.
 */
export function validateJobApplicationPayload(
  payload: unknown,
  job: { paymentType: PaymentType; budgetCents: number | null },
  today = new Date(),
): JobApplicationInput {
  const body = isRecord(payload) ? payload : {};
  const errors: string[] = [];

  const message = parseText(body.message, 'message', errors, {
    required: true,
    min: MESSAGE_MIN_LENGTH,
    max: MESSAGE_MAX_LENGTH,
  });

  const maxCents =
    job.paymentType === PaymentType.FIXED_PRICE
      ? MAX_FIXED_RATE_CENTS
      : MAX_HOURLY_RATE_CENTS;
  const proposedRateCents = parseProposedRate(
    body.proposedRateCents,
    job.budgetCents === null,
    maxCents,
    errors,
  );

  const availableFrom = parseAvailableFrom(body.availableFrom, errors, today);

  if (errors.length > 0 || !message) {
    throw validationError(errors);
  }

  return { message, proposedRateCents, availableFrom };
}
