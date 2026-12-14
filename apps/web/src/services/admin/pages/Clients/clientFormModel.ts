import type {
  AdminSeeker,
  SaveAdminSeekerPayload,
} from "../../../../queries/admin";
import type { RegistrantRelationship } from "../../../../queries/client";
import { formatUsPhone, normalizeUsPhone } from "../../../../utils/usPhone";
import { isUsStateCode } from "../../../../utils/usStates";
import {
  careRecipientFormFromSaved,
  EMPTY_CARE_RECIPIENT,
  toCareRecipientPayload,
  type CareRecipientErrors,
  type CareRecipientForm,
} from "../../../client/pages/Register/types";
import {
  NAME_MAX_LENGTH,
  RELATIONSHIP_OTHER_MAX_LENGTH,
  validateCareRecipient,
} from "../../../client/pages/Register/validation";

/**
 * The admin client form (create and edit): the account holder, who the
 * account is for and — for accounts opened on behalf of someone — the
 * person who needs care. The care recipient part is the client app's own
 * form model and rules (`validateCareRecipient`), so both apps accept the
 * same data; the account part mirrors the registration rules in the
 * admin's voice ("their", not "your").
 *
 * Account field keys double as the inputs' `name`s, which is how the first
 * invalid field gets focused; they must not clash with the care recipient's
 * (`name`, `surname`, `city`, …), which share the form.
 */

export type ClientAccountForm = {
  careFor: "self" | "other" | "";
  accountName: string;
  accountSurname: string;
  email: string;
  /** On-behalf accounts: the account holder's US phone. */
  phone: string;
  relationship: RegistrantRelationship | "";
  relationshipOther: string;
  /** Accounts for oneself: where they live. */
  locationCity: string;
  locationState: string;
  /**
   * Whether the person who needs care is part of the form. Always on once
   * the account has one (it cannot be removed).
   */
  includeRecipient: boolean;
  recipient: CareRecipientForm;
};

export type ClientAccountField = Exclude<
  keyof ClientAccountForm,
  "includeRecipient" | "recipient"
>;

export type ClientAccountErrors = Partial<Record<ClientAccountField, string>>;

/** On-screen order, to focus the first invalid field. */
export const CLIENT_ACCOUNT_FIELD_ORDER: ClientAccountField[] = [
  "careFor",
  "accountName",
  "accountSurname",
  "email",
  "phone",
  "locationCity",
  "locationState",
  "relationship",
  "relationshipOther",
];

export const EMPTY_CLIENT_FORM: ClientAccountForm = {
  careFor: "",
  accountName: "",
  accountSurname: "",
  email: "",
  phone: "",
  relationship: "",
  relationshipOther: "",
  locationCity: "",
  locationState: "",
  includeRecipient: true,
  recipient: EMPTY_CARE_RECIPIENT,
};

export const CITY_MAX_LENGTH = 100;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const requiredText = (
  value: string,
  emptyMessage: string,
  maxLength: number,
): string | undefined => {
  const text = value.trim();
  if (!text) return emptyMessage;
  if (text.length > maxLength) {
    return `Please keep it under ${maxLength} characters.`;
  }
  return undefined;
};

export type ClientFormErrors = {
  account: ClientAccountErrors;
  recipient: CareRecipientErrors;
};

export const hasClientFormErrors = (errors: ClientFormErrors): boolean =>
  Object.keys(errors.account).length > 0 ||
  Object.keys(errors.recipient).length > 0;

/** One message per invalid field (empty objects when valid). */
export const validateClientForm = (
  form: ClientAccountForm,
): ClientFormErrors => {
  const account: ClientAccountErrors = {};
  const set = (field: ClientAccountField, message: string | undefined) => {
    if (message) account[field] = message;
  };

  if (!form.careFor) {
    set("careFor", "Choose who the account is for.");
  }
  set(
    "accountName",
    requiredText(form.accountName, "Enter their first name.", NAME_MAX_LENGTH),
  );
  set(
    "accountSurname",
    requiredText(
      form.accountSurname,
      "Enter their last name.",
      NAME_MAX_LENGTH,
    ),
  );
  if (!form.email.trim()) {
    set("email", "Enter their email address.");
  } else if (!EMAIL_REGEX.test(form.email.trim())) {
    set("email", "Enter a valid email address.");
  }

  if (form.careFor === "self") {
    set(
      "locationCity",
      requiredText(
        form.locationCity,
        "Enter the city they live in.",
        CITY_MAX_LENGTH,
      ),
    );
    if (!form.locationState) {
      set("locationState", "Select the state they live in.");
    } else if (!isUsStateCode(form.locationState)) {
      set("locationState", "Select a US state.");
    }
  }

  if (form.careFor === "other") {
    if (!form.phone.trim()) {
      set("phone", "Enter their phone number.");
    } else if (!normalizeUsPhone(form.phone)) {
      set("phone", "Enter a valid US phone number (10 digits).");
    }
    if (!form.relationship) {
      set(
        "relationship",
        "Choose how they are related to the person who needs care.",
      );
    } else if (form.relationship === "other") {
      set(
        "relationshipOther",
        requiredText(
          form.relationshipOther,
          "Describe the relationship.",
          RELATIONSHIP_OTHER_MAX_LENGTH,
        ),
      );
    }
  }

  return {
    account,
    recipient:
      form.careFor === "other" && form.includeRecipient
        ? validateCareRecipient(form.recipient)
        : {},
  };
};

/** A saved account → form (edit). */
export const clientFormFromSeeker = (
  seeker: AdminSeeker,
): ClientAccountForm => {
  const { registrant, careRecipient } = seeker.onboarding;
  return {
    ...EMPTY_CLIENT_FORM,
    careFor: seeker.onboarding.careFor,
    accountName: seeker.name,
    accountSurname: seeker.surname,
    email: seeker.email,
    phone: seeker.phone ? formatUsPhone(seeker.phone) : "",
    relationship: registrant?.relationship ?? "",
    relationshipOther: registrant?.relationshipOther ?? "",
    locationCity:
      seeker.onboarding.careFor === "self" ? (seeker.location?.city ?? "") : "",
    locationState:
      seeker.onboarding.careFor === "self"
        ? (seeker.location?.state ?? "")
        : "",
    includeRecipient: careRecipient !== null,
    recipient: careRecipient
      ? careRecipientFormFromSaved(careRecipient)
      : EMPTY_CARE_RECIPIENT,
  };
};

/** Form → payload (validated by `validateClientForm` first). */
export const toSaveSeekerPayload = (
  form: ClientAccountForm,
): SaveAdminSeekerPayload => {
  const account = {
    name: form.accountName.trim(),
    surname: form.accountSurname.trim(),
    email: form.email.trim().toLowerCase(),
  };
  if (form.careFor === "self") {
    return {
      ...account,
      careFor: "self",
      location: { city: form.locationCity.trim(), state: form.locationState },
    };
  }
  return {
    ...account,
    careFor: "other",
    phone: normalizeUsPhone(form.phone) ?? "",
    relationship: form.relationship || "other",
    relationshipOther:
      form.relationship === "other" ? form.relationshipOther.trim() : null,
    careRecipient: form.includeRecipient
      ? toCareRecipientPayload(form.recipient)
      : null,
  };
};
