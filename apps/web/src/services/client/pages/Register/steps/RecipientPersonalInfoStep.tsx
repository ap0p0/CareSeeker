import type { FormEvent } from "react";
import { useState } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { focusFirstInvalidField } from "../../../../../utils/focusField";
import CareRecipientFields, {
  CARE_RECIPIENT_FIELD_ORDER,
} from "../components/CareRecipientFields";
import type { CareRecipientErrors, CareRecipientForm } from "../types";
import { validateCareRecipient } from "../validation";

type RecipientPersonalInfoStepProps = {
  value: CareRecipientForm;
  onChange: (next: CareRecipientForm) => void;
  /** Called once the step validates; the page saves it. */
  onSubmit: () => Promise<void>;
  submitting: boolean;
  /** Server / flow error shown above the form. */
  error: string | null;
  /** Success message (when editing a saved step). */
  statusMessage?: string | null;
  submitLabel?: string;
};

/**
 * Registering on behalf of someone else — step 2: the person who needs care
 * (identity, home address, daily life, care needed, background). Reuses the
 * option lists of the self-registration steps and the shared personal-info
 * inputs of provider onboarding.
 */
const RecipientPersonalInfoStep = ({
  value,
  onChange,
  onSubmit,
  submitting,
  error,
  statusMessage = null,
  submitLabel = "Save & continue",
}: RecipientPersonalInfoStepProps) => {
  const [fieldErrors, setFieldErrors] = useState<CareRecipientErrors>({});

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const errors = validateCareRecipient(value);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      focusFirstInvalidField(CARE_RECIPIENT_FIELD_ORDER, errors);
      return;
    }

    await onSubmit();
  };

  return (
    <Stack
      component="form"
      spacing={3}
      onSubmit={handleSubmit}
      noValidate
      aria-busy={submitting}
    >
      {statusMessage ? <Alert severity="success">{statusMessage}</Alert> : null}
      {error ? <Alert severity="error">{error}</Alert> : null}

      <Typography variant="body2" color="text.secondary">
        Fields marked with{" "}
        <Typography component="span" color="error.main" fontWeight={700}>
          *
        </Typography>{" "}
        are required. Everything you share stays private and is only used to
        find the right caregiver.
      </Typography>

      <CareRecipientFields
        value={value}
        onChange={onChange}
        fieldErrors={fieldErrors}
        setFieldErrors={setFieldErrors}
        submitting={submitting}
      />

      <Button
        type="submit"
        variant="contained"
        size="large"
        disabled={submitting}
        startIcon={
          submitting ? <CircularProgress size={18} color="inherit" /> : null
        }
        sx={{ borderRadius: 999, textTransform: "none", fontWeight: 700 }}
      >
        {submitting ? "Saving..." : submitLabel}
      </Button>
    </Stack>
  );
};

export default RecipientPersonalInfoStep;
