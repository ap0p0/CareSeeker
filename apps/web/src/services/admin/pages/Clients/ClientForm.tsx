import {
  Alert,
  Button,
  CircularProgress,
  Divider,
  FormControl,
  FormControlLabel,
  FormHelperText,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import type { FormEvent } from "react";
import { useState } from "react";
import { FieldRow, FormSection } from "../../../../components/FormLayout";
import DescribedRadioGroup from "../../../../components/DescribedRadioGroup";
import type { RegistrantRelationship } from "../../../../queries/client";
import { focusFirstInvalidField } from "../../../../utils/focusField";
import { US_STATE_OPTIONS } from "../../../../utils/usStates";
import CareRecipientFields, {
  CARE_RECIPIENT_FIELD_ORDER,
} from "../../../client/pages/Register/components/CareRecipientFields";
import {
  REGISTRANT_RELATIONSHIP_OPTIONS,
  type CareRecipientErrors,
} from "../../../client/pages/Register/types";
import { RELATIONSHIP_OTHER_MAX_LENGTH } from "../../../client/pages/Register/validation";
import {
  CITY_MAX_LENGTH,
  CLIENT_ACCOUNT_FIELD_ORDER,
  hasClientFormErrors,
  validateClientForm,
  type ClientAccountErrors,
  type ClientAccountField,
  type ClientAccountForm,
} from "./clientFormModel";

const CARE_FOR_OPTIONS: {
  value: "self" | "other";
  label: string;
  description: string;
}[] = [
  {
    value: "self",
    label: "For themselves",
    description: "The account holder is the person who needs care.",
  },
  {
    value: "other",
    label: "For someone else",
    description:
      "A family member or friend arranges care for another person (e.g. a parent).",
  },
];

type ClientFormProps = {
  mode: "create" | "edit";
  value: ClientAccountForm;
  onChange: (next: ClientAccountForm) => void;
  /** Called once the form validates. */
  onSubmit: () => Promise<void>;
  onCancel: () => void;
  submitting: boolean;
  /** Server error shown above the form. */
  error: string | null;
  /**
   * Field errors from the server (e.g. the email is taken), merged with the
   * form's own.
   */
  serverFieldErrors?: ClientAccountErrors;
  /** Edit mode: the account already has a care recipient (cannot remove it). */
  recipientLocked?: boolean;
};

/**
 * Creates or edits a client account: who it is for, the account holder and
 * — for accounts opened on behalf of someone — the person who needs care
 * (the client app's own fields and rules). Care needs have their own page.
 */
const ClientForm = ({
  mode,
  value,
  onChange,
  onSubmit,
  onCancel,
  submitting,
  error,
  serverFieldErrors = {},
  recipientLocked = false,
}: ClientFormProps) => {
  const [accountErrors, setAccountErrors] = useState<ClientAccountErrors>({});
  const [recipientErrors, setRecipientErrors] = useState<CareRecipientErrors>(
    {},
  );
  const errors: ClientAccountErrors = {
    ...serverFieldErrors,
    ...accountErrors,
  };
  const editing = mode === "edit";

  const update = <K extends ClientAccountField>(
    field: K,
    fieldValue: ClientAccountForm[K],
  ) => {
    onChange({ ...value, [field]: fieldValue });
    if (accountErrors[field]) {
      setAccountErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = validateClientForm(value);
    setAccountErrors(result.account);
    setRecipientErrors(result.recipient);
    if (hasClientFormErrors(result)) {
      if (Object.keys(result.account).length > 0) {
        focusFirstInvalidField(CLIENT_ACCOUNT_FIELD_ORDER, result.account);
      } else {
        focusFirstInvalidField(CARE_RECIPIENT_FIELD_ORDER, result.recipient);
      }
      return;
    }
    await onSubmit();
  };

  const textFieldProps = (field: ClientAccountField) => ({
    name: field,
    error: Boolean(errors[field]),
    helperText: errors[field],
    fullWidth: true,
    disabled: submitting,
  });

  const onBehalf = value.careFor === "other";

  return (
    <Paper
      variant="outlined"
      component="form"
      onSubmit={handleSubmit}
      noValidate
      aria-busy={submitting}
      sx={{ p: { xs: 2, md: 3 }, borderRadius: 2 }}
    >
      <Stack spacing={3}>
        {error ? <Alert severity="error">{error}</Alert> : null}

        <Typography variant="body2" color="text.secondary">
          Fields marked with{" "}
          <Typography component="span" color="error.main" fontWeight={700}>
            *
          </Typography>{" "}
          are required.
        </Typography>

        <FormSection
          title="Who is the account for?"
          description={
            editing
              ? "This cannot change after the account is created."
              : undefined
          }
        >
          {editing ? (
            <Typography variant="body1" fontWeight={600}>
              {CARE_FOR_OPTIONS.find((option) => option.value === value.careFor)
                ?.label ?? "—"}
            </Typography>
          ) : (
            <DescribedRadioGroup
              name="careFor"
              label="Account type"
              options={CARE_FOR_OPTIONS}
              value={value.careFor}
              onChange={(next) => update("careFor", next)}
              error={errors.careFor}
              required
              disabled={submitting}
            />
          )}
        </FormSection>

        {value.careFor ? (
          <>
            <Divider />

            <FormSection
              title="Account holder"
              description={
                onBehalf
                  ? "The person who signs in and whom caregivers contact."
                  : "The person who signs in and receives care."
              }
            >
              <FieldRow>
                <TextField
                  {...textFieldProps("accountName")}
                  label="First name"
                  autoComplete="off"
                  value={value.accountName}
                  onChange={(event) =>
                    update("accountName", event.target.value)
                  }
                  required
                />
                <TextField
                  {...textFieldProps("accountSurname")}
                  label="Last name"
                  autoComplete="off"
                  value={value.accountSurname}
                  onChange={(event) =>
                    update("accountSurname", event.target.value)
                  }
                  required
                />
              </FieldRow>
              <FieldRow>
                <TextField
                  {...textFieldProps("email")}
                  label="Email"
                  type="email"
                  autoComplete="off"
                  value={value.email}
                  onChange={(event) => update("email", event.target.value)}
                  helperText={
                    errors.email ??
                    (editing
                      ? "Changing it changes the email they sign in with."
                      : "They sign in with this email.")
                  }
                  required
                />
                {onBehalf ? (
                  <TextField
                    {...textFieldProps("phone")}
                    label="Phone number"
                    type="tel"
                    autoComplete="off"
                    placeholder="(555) 123-4567"
                    value={value.phone}
                    onChange={(event) => update("phone", event.target.value)}
                    required
                  />
                ) : null}
              </FieldRow>
              {!onBehalf ? (
                <FieldRow>
                  <TextField
                    {...textFieldProps("locationCity")}
                    label="City"
                    autoComplete="off"
                    value={value.locationCity}
                    onChange={(event) =>
                      update("locationCity", event.target.value)
                    }
                    slotProps={{
                      htmlInput: { maxLength: CITY_MAX_LENGTH },
                    }}
                    required
                  />
                  <FormControl
                    fullWidth
                    required
                    disabled={submitting}
                    error={Boolean(errors.locationState)}
                  >
                    <InputLabel id="client-location-state-label">
                      State
                    </InputLabel>
                    <Select
                      labelId="client-location-state-label"
                      label="State"
                      name="locationState"
                      value={value.locationState}
                      onChange={(event) =>
                        update("locationState", event.target.value)
                      }
                    >
                      {US_STATE_OPTIONS.map((option) => (
                        <MenuItem key={option.value} value={option.value}>
                          {option.label}
                        </MenuItem>
                      ))}
                    </Select>
                    <FormHelperText>
                      {errors.locationState ?? "Where care takes place."}
                    </FormHelperText>
                  </FormControl>
                </FieldRow>
              ) : null}
              {!editing ? (
                <Alert severity="info" variant="outlined">
                  No password is needed: the client chooses one from their
                  invitation email. (Sending invitations is not connected yet.)
                </Alert>
              ) : null}
            </FormSection>
          </>
        ) : null}

        {onBehalf ? (
          <>
            <Divider />

            <FormSection
              title="Relationship"
              description="How the account holder is related to the person who needs care."
            >
              <FormControl
                fullWidth
                required
                disabled={submitting}
                error={Boolean(errors.relationship)}
              >
                <InputLabel id="client-relationship-label">
                  The account holder is their…
                </InputLabel>
                <Select
                  labelId="client-relationship-label"
                  label="The account holder is their…"
                  name="relationship"
                  value={value.relationship}
                  onChange={(event) => {
                    const next = event.target.value as
                      | RegistrantRelationship
                      | "";
                    onChange({
                      ...value,
                      relationship: next,
                      // Free text only belongs to "other".
                      relationshipOther:
                        next === "other" ? value.relationshipOther : "",
                    });
                    setAccountErrors((current) => {
                      const rest = { ...current };
                      delete rest.relationship;
                      delete rest.relationshipOther;
                      return rest;
                    });
                  }}
                >
                  {REGISTRANT_RELATIONSHIP_OPTIONS.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </Select>
                <FormHelperText>
                  {errors.relationship ??
                    "For example “Child” when a daughter registers her father."}
                </FormHelperText>
              </FormControl>
              {value.relationship === "other" ? (
                <TextField
                  {...textFieldProps("relationshipOther")}
                  label="Describe the relationship"
                  value={value.relationshipOther}
                  onChange={(event) =>
                    update("relationshipOther", event.target.value)
                  }
                  slotProps={{
                    htmlInput: { maxLength: RELATIONSHIP_OTHER_MAX_LENGTH },
                  }}
                  required
                />
              ) : null}
            </FormSection>

            <Divider />

            <FormSection
              title="Person who needs care"
              description={
                recipientLocked
                  ? undefined
                  : "Can be added later if you do not have the details yet. Without it the registration stays unfinished."
              }
            >
              {!recipientLocked ? (
                <FormControlLabel
                  control={
                    <Switch
                      checked={value.includeRecipient}
                      onChange={(event) => {
                        onChange({
                          ...value,
                          includeRecipient: event.target.checked,
                        });
                        setRecipientErrors({});
                      }}
                      disabled={submitting}
                    />
                  }
                  label="Add their details now"
                />
              ) : null}
            </FormSection>

            {value.includeRecipient ? (
              <CareRecipientFields
                value={value.recipient}
                onChange={(recipient) => onChange({ ...value, recipient })}
                fieldErrors={recipientErrors}
                setFieldErrors={setRecipientErrors}
                submitting={submitting}
              />
            ) : null}
          </>
        ) : null}

        <Stack
          direction={{ xs: "column-reverse", sm: "row" }}
          spacing={1.5}
          justifyContent="flex-end"
        >
          <Button onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={submitting}
            startIcon={
              submitting ? <CircularProgress size={16} color="inherit" /> : null
            }
          >
            {submitting
              ? editing
                ? "Saving…"
                : "Creating…"
              : editing
                ? "Save changes"
                : "Create client"}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
};

export default ClientForm;
