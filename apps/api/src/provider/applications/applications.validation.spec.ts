import { BadRequestException } from '@nestjs/common';
import { PaymentType } from '../../../generated/prisma/client.js';
import { validateJobApplicationPayload } from './applications.validation';

const TODAY = new Date('2026-08-04T12:00:00.000Z');

const hourlyJob = { paymentType: PaymentType.HOURLY, budgetCents: 3000 };
const openBudgetJob = { paymentType: PaymentType.HOURLY, budgetCents: null };
const fixedJob = { paymentType: PaymentType.FIXED_PRICE, budgetCents: 15000 };

describe('validateJobApplicationPayload', () => {
  it('accepts a message-only application when the job has a set budget', () => {
    const result = validateJobApplicationPayload(
      { message: 'I would love to help care for your father.' },
      hourlyJob,
      TODAY,
    );

    expect(result).toEqual({
      message: 'I would love to help care for your father.',
      proposedRateCents: null,
      availableFrom: null,
    });
  });

  it('trims the message and keeps a proposed rate within bounds', () => {
    const result = validateJobApplicationPayload(
      {
        message: '  Happy to discuss the schedule.  ',
        proposedRateCents: 3500,
      },
      hourlyJob,
      TODAY,
    );

    expect(result.message).toBe('Happy to discuss the schedule.');
    expect(result.proposedRateCents).toBe(3500);
  });

  it('requires a proposed rate when the job has no set budget', () => {
    expect(() =>
      validateJobApplicationPayload(
        { message: 'I would love to help care for your father.' },
        openBudgetJob,
        TODAY,
      ),
    ).toThrow(BadRequestException);

    const result = validateJobApplicationPayload(
      {
        message: 'I would love to help care for your father.',
        proposedRateCents: 2600,
      },
      openBudgetJob,
      TODAY,
    );
    expect(result.proposedRateCents).toBe(2600);
  });

  it('rejects a rate above the fixed-price bound but allows it for hourly', () => {
    expect(() =>
      validateJobApplicationPayload(
        {
          message: 'I would love to help care for your father.',
          proposedRateCents: 1_000_001,
        },
        fixedJob,
        TODAY,
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects a message that is too short', () => {
    expect(() =>
      validateJobApplicationPayload({ message: 'Hi' }, hourlyJob, TODAY),
    ).toThrow(BadRequestException);
  });

  it('rejects a missing message', () => {
    expect(() => validateJobApplicationPayload({}, hourlyJob, TODAY)).toThrow(
      BadRequestException,
    );
  });

  it('accepts availableFrom as a future date, defaults to "as soon as possible"', () => {
    const withDate = validateJobApplicationPayload(
      {
        message: 'I would love to help care for your father.',
        availableFrom: '2026-09-01',
      },
      hourlyJob,
      TODAY,
    );
    expect(withDate.availableFrom).toEqual(
      new Date('2026-09-01T00:00:00.000Z'),
    );

    const withoutDate = validateJobApplicationPayload(
      { message: 'I would love to help care for your father.' },
      hourlyJob,
      TODAY,
    );
    expect(withoutDate.availableFrom).toBeNull();
  });

  it('rejects a past availableFrom date and a malformed one', () => {
    expect(() =>
      validateJobApplicationPayload(
        {
          message: 'I would love to help care for your father.',
          availableFrom: '2020-01-01',
        },
        hourlyJob,
        TODAY,
      ),
    ).toThrow(BadRequestException);

    expect(() =>
      validateJobApplicationPayload(
        {
          message: 'I would love to help care for your father.',
          availableFrom: 'next monday',
        },
        hourlyJob,
        TODAY,
      ),
    ).toThrow(BadRequestException);
  });

  it('allows one day of slack for time zones behind UTC, not more', () => {
    // 02:00 UTC on Aug 5 is still Aug 4 in Denver: "today" there is Aug 4.
    const earlyUtc = new Date('2026-08-05T02:00:00.000Z');
    const body = (availableFrom: string) => ({
      message: 'I would love to help care for your father.',
      availableFrom,
    });

    expect(
      validateJobApplicationPayload(body('2026-08-04'), hourlyJob, earlyUtc)
        .availableFrom,
    ).toEqual(new Date('2026-08-04T00:00:00.000Z'));
    expect(() =>
      validateJobApplicationPayload(body('2026-08-03'), hourlyJob, earlyUtc),
    ).toThrow(BadRequestException);
  });

  it('reports every problem at once', () => {
    try {
      validateJobApplicationPayload(
        { message: 'Hi', availableFrom: 'nope' },
        openBudgetJob,
        TODAY,
      );
      throw new Error('expected validateJobApplicationPayload to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      const response = (error as BadRequestException).getResponse() as {
        errors: string[];
      };
      expect(response.errors.length).toBeGreaterThanOrEqual(3);
    }
  });
});
