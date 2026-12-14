import dayjs, { type Dayjs } from "dayjs";
import type {
  AdminProvider,
  ProviderVerificationStatus,
  SaveAdminProviderPayload,
} from "../../../../queries/admin";
import type { ProviderGender } from "../../../../queries/provider";
import { DATE_OF_BIRTH_FORMAT } from "../../../../utils/dateOfBirth";
import { formatUsPhone, normalizeUsPhone } from "../../../../utils/usPhone";
import type { UsAddressForm } from "../../../../utils/usAddress";
import { validateUsAddress } from "../../../../utils/usAddress";
import {
  MAX_PROVIDER_AGE,
  MIN_PROVIDER_AGE,
} from "../../../provider/pages/Register/validation";
import { validateDateOfBirth } from "../../../../utils/dateOfBirth";

/**
 * The admin provider form (create and edit): onboarding step 1 (personal
 * information) plus the verification only admins set. Services, documents
 * and availability are saved on their own pages, like the provider app's
 * steps 2–4.
 *
 * The rules mirror the provider app's `validateProviderPersonalInfo` (same
 * age limits, US phone and address) in the admin's voice ("their", not
 * "your"). The profile picture is not part of it: providers upload their
 * own.
 */

export type ProviderAccountForm = UsAddressForm & {
  name: string;
  surname: string;
  email: string;
  /** Date picker value; `null` until chosen. */
  dateOfBirth: Dayjs | null;
  gender: ProviderGender | "";
  phone: string;
  verificationStatus: ProviderVerificationStatus;
};

export type ProviderAccountField = keyof ProviderAccountForm;

export type ProviderAccountErrors = Partial<
  Record<ProviderAccountField, string>
>;

/** On-screen order, to focus the first invalid field. */
export const PROVIDER_ACCOUNT_FIELD_ORDER: ProviderAccountField[] = [
  "name",
  "surname",
  "dateOfBirth",
  "gender",
  "email",
  "phone",
  "addressLine1",
  "city",
  "state",
  "postalCode",
  "verificationStatus",
];

export const PROVIDER_AGE_RULES = {
  minAge: MIN_PROVIDER_AGE,
  maxAge: MAX_PROVIDER_AGE,
};

export const NAME_MAX_LENGTH = 100;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const EMPTY_PROVIDER_FORM: ProviderAccountForm = {
  name: "",
  surname: "",
  email: "",
  dateOfBirth: null,
  gender: "",
  phone: "",
  addressLine1: "",
  city: "",
  state: "",
  postalCode: "",
  verificationStatus: "pending",
};

const requiredText = (
  value: string,
  emptyMessage: string,
  maxLength = NAME_MAX_LENGTH,
): string | undefined => {
  const text = value.trim();
  if (!text) return emptyMessage;
  if (text.length > maxLength) {
    return `Please keep it under ${maxLength} characters.`;
  }
  return undefined;
};

/** One message per invalid field (empty object when valid). */
export const validateProviderForm = (
  form: ProviderAccountForm,
  today: Dayjs = dayjs(),
): ProviderAccountErrors => {
  const errors: ProviderAccountErrors = {};
  const set = (field: ProviderAccountField, message: string | undefined) => {
    if (message) errors[field] = message;
  };

  set("name", requiredText(form.name, "Enter their first name."));
  set("surname", requiredText(form.surname, "Enter their last name."));

  const dateOfBirth = validateDateOfBirth(
    form.dateOfBirth,
    PROVIDER_AGE_RULES,
    {
      missing: "Enter their date of birth.",
      tooYoung: `Providers must be at least ${MIN_PROVIDER_AGE} years old.`,
    },
    today,
  );
  if (dateOfBirth) errors.dateOfBirth = dateOfBirth;

  if (!form.email.trim()) {
    set("email", "Enter their email address.");
  } else if (!EMAIL_REGEX.test(form.email.trim())) {
    set("email", "Enter a valid email address.");
  }

  if (!form.phone.trim()) {
    set("phone", "Enter their phone number.");
  } else if (!normalizeUsPhone(form.phone)) {
    set("phone", "Enter a valid US phone number (10 digits).");
  }

  // The provider app's address rules, worded for the admin.
  Object.assign(errors, validateUsAddress(form, "their"));

  return errors;
};

/** A saved account → form (edit). */
export const providerFormFromProvider = (
  provider: AdminProvider,
): ProviderAccountForm => {
  const { profile } = provider;
  return {
    name: profile.name,
    surname: profile.surname,
    email: profile.email,
    dateOfBirth: profile.dateOfBirth ? dayjs(profile.dateOfBirth) : null,
    gender: profile.gender ?? "",
    phone: profile.phone ? formatUsPhone(profile.phone) : "",
    addressLine1: profile.address?.addressLine1 ?? "",
    city: profile.address?.city ?? "",
    state: profile.address?.state ?? "",
    postalCode: profile.address?.postalCode ?? "",
    verificationStatus: provider.verificationStatus,
  };
};

/** Form → payload (validated by `validateProviderForm` first). */
export const toSaveProviderPayload = (
  form: ProviderAccountForm,
): SaveAdminProviderPayload => ({
  name: form.name.trim(),
  surname: form.surname.trim(),
  email: form.email.trim().toLowerCase(),
  dateOfBirth: form.dateOfBirth?.format(DATE_OF_BIRTH_FORMAT) ?? "",
  gender: form.gender || null,
  phone: normalizeUsPhone(form.phone) ?? "",
  address: {
    addressLine1: form.addressLine1.trim(),
    city: form.city.trim(),
    state: form.state,
    postalCode: form.postalCode.trim(),
  },
  verificationStatus: form.verificationStatus,
});
