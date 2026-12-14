import type { ChipProps } from "@mui/material";
import type {
  SeekerAccountStatus,
  SeekerPendingReason,
} from "../../../../queries/admin";

/** How each account status looks and what it means. */
export const CLIENT_STATUS_META: Record<
  SeekerAccountStatus,
  { label: string; color: ChipProps["color"]; hint: string }
> = {
  active: {
    label: "Active",
    color: "success",
    hint: "Has at least one job in progress.",
  },
  inactive: {
    label: "Inactive",
    color: "default",
    hint: "No jobs in progress.",
  },
  pending: {
    label: "Pending",
    color: "warning",
    hint: "The registration is not finished or not confirmed yet.",
  },
};

/** Filter order on the clients page. */
export const CLIENT_STATUS_ORDER: SeekerAccountStatus[] = [
  "active",
  "inactive",
  "pending",
];

export const PENDING_REASON_TEXT: Record<
  SeekerPendingReason,
  { title: string; text: string }
> = {
  registration_unfinished: {
    title: "Registration not finished",
    text: "The person who needs care or their care needs are missing. The client cannot post jobs until the registration is finished and confirmed.",
  },
  awaiting_confirmation: {
    title: "Waiting for the client to confirm",
    text: "Everything is filled in. The client has to review and confirm their details before they can post jobs.",
  },
};

export const ACCOUNT_TYPE_LABELS = {
  self: "For themselves",
  other: "For someone else",
} as const;
