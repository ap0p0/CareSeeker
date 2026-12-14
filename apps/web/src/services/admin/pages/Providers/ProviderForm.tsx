import {
  Alert,
  Button,
  CircularProgress,
  Divider,
  FormControl,
  FormHelperText,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import type { FormEvent } from "react";
import { useState } from "react";
import DateOfBirthField from "../../../../components/DateOfBirthField";
import { FieldRow, FormSection } from "../../../../components/FormLayout";
import UsAddressFields from "../../../../components/UsAddressFields";
import type { ProviderVerificationStatus } from "../../../../queries/admin";
import type { ProviderGender } from "../../../../queries/provider";
import { focusFirstInvalidField } from "../../../../utils/focusField";
import { PROVIDER_GENDER_OPTIONS } from "../../../provider/pages/Register/types";
import { VERIFICATION_META, VERIFICATION_ORDER } from "./providerDisplay";
import {
  NAME_MAX_LENGTH,
  PROVIDER_ACCOUNT_FIELD_ORDER,
  PROVIDER_AGE_RULES,
  validateProviderForm,
  type ProviderAccountErrors,
  type ProviderAccountField,
  type ProviderAccountForm,
} from "./providerFormModel";

type ProviderFormProps = {
  mode: "create" | "edit";
  value: ProviderAccountForm;
  onChange: (next: ProviderAccountForm) => void;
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
  serverFieldErrors?: ProviderAccountErrors;
};

/**
 * Creates or edits a provider account: personal information (the provider
 * app's onboarding step 1, without the password and the profile picture)
 * and the verification status. Services, documents and availability have
 * their own pages.
 */
const ProviderForm = ({
  mode,
  value,
  onChange,
  onSubmit,
  onCancel,
  submitting,
  error,
  serverFieldErrors = {},
}: ProviderFormProps) => {
  const [fieldErrors, setFieldErrors] = useState<ProviderAccountErrors>({});
  const errors: ProviderAccountErrors = {
    ...serverFieldErrors,
    ...fieldErrors,
  };
  const editing = mode === "edit";

  const update = <K extends ProviderAccountField>(
    field: K,
    fieldValue: ProviderAccountForm[K],
  ) => {
    onChange({ ...value, [field]: fieldValue });
    if (fieldErrors[field]) {
      setFieldErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = validateProviderForm(value);
    setFieldErrors(result);
    if (Object.keys(result).length > 0) {
      focusFirstInvalidField(PROVIDER_ACCOUNT_FIELD_ORDER, result);
      return;
    }
    await onSubmit();
  };

  const textFieldProps = (field: ProviderAccountField) => ({
    name: field,
    error: Boolean(errors[field]),
    helperText: errors[field],
    fullWidth: true,
    disabled: submitting,
  });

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

        <FormSection title="Personal details">
          <FieldRow>
            <TextField
              {...textFieldProps("name")}
              label="First name"
              autoComplete="off"
              value={value.name}
              onChange={(event) => update("name", event.target.value)}
              slotProps={{ htmlInput: { maxLength: NAME_MAX_LENGTH } }}
              required
            />
            <TextField
              {...textFieldProps("surname")}
              label="Last name"
              autoComplete="off"
              value={value.surname}
              onChange={(event) => update("surname", event.target.value)}
              slotProps={{ htmlInput: { maxLength: NAME_MAX_LENGTH } }}
              required
            />
          </FieldRow>
          <FieldRow>
            <DateOfBirthField
              value={value.dateOfBirth}
              onChange={(next) => update("dateOfBirth", next)}
              rules={PROVIDER_AGE_RULES}
              error={errors.dateOfBirth}
              helperText={`Providers must be at least ${PROVIDER_AGE_RULES.minAge} years old.`}
              required
              disabled={submitting}
            />
            <FormControl fullWidth disabled={submitting}>
              <InputLabel id="provider-gender-label">
                Gender (optional)
              </InputLabel>
              <Select
                labelId="provider-gender-label"
                label="Gender (optional)"
                name="gender"
                value={value.gender}
                onChange={(event) =>
                  update("gender", event.target.value as ProviderGender | "")
                }
              >
                <MenuItem value="">
                  <em>Not specified</em>
                </MenuItem>
                {PROVIDER_GENDER_OPTIONS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </FieldRow>
        </FormSection>

        <Divider />

        <FormSection
          title="Contact details"
          description="Used to sign in and to reach them about care requests."
        >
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
          </FieldRow>
          {!editing ? (
            <Alert severity="info" variant="outlined">
              No password is needed: the provider chooses one from their
              invitation email. (Sending invitations is not connected yet.)
            </Alert>
          ) : null}
        </FormSection>

        <Divider />

        <FormSection
          title="Home address"
          description="Used for matching and travel distance. CareSeeker is currently available in the United States only."
        >
          <UsAddressFields
            idPrefix="admin-provider"
            value={value}
            onChange={(field, fieldValue) => update(field, fieldValue)}
            errors={errors}
            disabled={submitting}
            autoFill={false}
          />
        </FormSection>

        <Divider />

        <FormSection
          title="Verification"
          description="Only admins decide this. Approved providers can be hired by families."
        >
          <FormControl fullWidth disabled={submitting} sx={{ maxWidth: 360 }}>
            <InputLabel id="provider-verification-label">
              Verification status
            </InputLabel>
            <Select
              labelId="provider-verification-label"
              label="Verification status"
              name="verificationStatus"
              value={value.verificationStatus}
              onChange={(event) =>
                update(
                  "verificationStatus",
                  event.target.value as ProviderVerificationStatus,
                )
              }
            >
              {VERIFICATION_ORDER.map((status) => (
                <MenuItem key={status} value={status}>
                  {VERIFICATION_META[status].label}
                </MenuItem>
              ))}
            </Select>
            <FormHelperText>
              {VERIFICATION_META[value.verificationStatus].hint}
            </FormHelperText>
          </FormControl>
        </FormSection>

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
                : "Create provider"}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
};

export default ProviderForm;
