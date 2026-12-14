import type { ChipProps } from "@mui/material";
import type {
  ProviderAccountStatus,
  ProviderVerificationStatus,
} from "../../../../queries/admin";

/** How each verification status looks and what it means. */
export const VERIFICATION_META: Record<
  ProviderVerificationStatus,
  { label: string; color: ChipProps["color"]; hint: string }
> = {
  approved: {
    label: "Approved",
    color: "success",
    hint: "Verified by an admin; families can hire them.",
  },
  pending: {
    label: "Pending",
    color: "warning",
    hint: "Waiting for an admin to verify the account.",
  },
  rejected: {
    label: "Rejected",
    color: "error",
    hint: "Verification was refused; they cannot be hired.",
  },
};

/** Filter order on the care providers page. */
export const VERIFICATION_ORDER: ProviderVerificationStatus[] = [
  "approved",
  "pending",
  "rejected",
];

/** What the account state means for the admin, beyond the verification. */
export const ACCOUNT_STATUS_TEXT: Record<
  ProviderAccountStatus,
  { title: string; text: string }
> = {
  onboarding: {
    title: "Onboarding not finished",
    text: "Services and availability are needed before this provider can be verified and matched with families.",
  },
  awaiting_review: {
    title: "Waiting for verification",
    text: "The onboarding is finished. Review the profile and documents, then approve or reject the account.",
  },
  approved: {
    title: "Approved",
    text: "Verified by an admin; families can hire them.",
  },
  rejected: {
    title: "Rejected",
    text: "Verification was refused. The provider cannot be matched with families.",
  },
};
