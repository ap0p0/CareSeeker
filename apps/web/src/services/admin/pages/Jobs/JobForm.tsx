import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import {
  Alert,
  Button,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import type { FormEvent, ReactNode } from "react";
import { useState } from "react";
import { FormSection } from "../../../../components/FormLayout";
import UsAddressFields from "../../../../components/UsAddressFields";
import type { JobDetails } from "../../../../queries/client";
import { focusFirstInvalidField } from "../../../../utils/focusField";
import CareNeedsFields from "../../../client/components/CareNeedsFields";
import {
  hasPastVisitDate,
  JOB_POST_FIELD_ORDER,
  validateJobPost,
  validateJobText,
  type JobPostErrors,
} from "../../../client/pages/NewJob/jobPostForm";
import type { CarePreferencesErrors } from "../../../client/pages/Register/carePreferencesForm";
import CarePreferencesCard from "../../../client/pages/Review/sections/CarePreferencesCard";
import {
  JOB_DESCRIPTION_MAX_LENGTH,
  JOB_TITLE_MAX_LENGTH,
  type JobPostForm,
} from "./jobFormModel";

type JobFormProps = {
  mode: "create" | "edit";
  value: JobPostForm;
  onChange: (next: JobPostForm) => void;
  /** Called once the form validates. */
  onSubmit: () => Promise<void>;
  onCancel: () => void;
  submitting: boolean;
  /** Server error shown above the form. */
  error: string | null;
  /**
   * Edit mode: why the place and requirements cannot change (candidates or
   * a caregiver are involved) — only the text is editable then, and the
   * saved requirements are shown read-only.
   */
  requirementsLocked?: { reason: string; details: JobDetails } | null;
  /** First name of the person receiving care, for the copy. */
  recipientName?: string;
  /** Above the form (e.g. the chosen client). */
  header?: ReactNode;
};

/**
 * Creates or edits a job post: its text, where care takes place and the
 * care details — the client app's job post fields and rules
 * (`jobPostForm.ts`, `CareNeedsFields`), without its drafts and success
 * screen.
 */
const JobForm = ({
  mode,
  value,
  onChange,
  onSubmit,
  onCancel,
  submitting,
  error,
  requirementsLocked = null,
  recipientName,
  header,
}: JobFormProps) => {
  const [postErrors, setPostErrors] = useState<JobPostErrors>({});
  const [detailErrors, setDetailErrors] = useState<CarePreferencesErrors>({});
  const editing = mode === "edit";
  const locked = requirementsLocked !== null;

  const updatePost = (
    field: "title" | "description" | "city" | "state" | "postalCode",
    fieldValue: string,
  ) => {
    onChange({ ...value, [field]: fieldValue });
    if (postErrors[field]) {
      const next = { ...postErrors };
      delete next[field];
      setPostErrors(next);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (locked) {
      const errors = validateJobText(value);
      setPostErrors(errors);
      if (Object.keys(errors).length > 0) {
        focusFirstInvalidField(["title", "description"], errors);
        return;
      }
    } else {
      const validation = validateJobPost(value, { withText: true });
      setPostErrors(validation.post);
      setDetailErrors(validation.details);
      if (!validation.valid) {
        focusFirstInvalidField(JOB_POST_FIELD_ORDER, {
          ...validation.post,
          ...validation.details,
        });
        return;
      }
    }
    await onSubmit();
  };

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
        {header}
        {error ? <Alert severity="error">{error}</Alert> : null}

        <FormSection
          title="Job post"
          description="What caregivers see first. Avoid contact details — conversations happen on CareSeeker."
        >
          <TextField
            name="title"
            label="Title"
            value={value.title}
            onChange={(event) => updatePost("title", event.target.value)}
            error={Boolean(postErrors.title)}
            helperText={
              postErrors.title ??
              `${value.title.length} / ${JOB_TITLE_MAX_LENGTH}`
            }
            slotProps={{ htmlInput: { maxLength: JOB_TITLE_MAX_LENGTH } }}
            disabled={submitting}
            required
            fullWidth
          />
          <TextField
            name="description"
            label="Description"
            value={value.description}
            onChange={(event) => updatePost("description", event.target.value)}
            error={Boolean(postErrors.description)}
            helperText={
              postErrors.description ??
              `${value.description.length} / ${JOB_DESCRIPTION_MAX_LENGTH}`
            }
            slotProps={{
              htmlInput: { maxLength: JOB_DESCRIPTION_MAX_LENGTH },
            }}
            disabled={submitting}
            multiline
            minRows={4}
            required
            fullWidth
          />
        </FormSection>

        <Divider />

        {locked && requirementsLocked ? (
          <Stack spacing={2}>
            <Alert severity="info" icon={<LockOutlinedIcon />}>
              {requirementsLocked.reason}
            </Alert>
            <Typography variant="body2" color="text.secondary">
              Care takes place in {value.city}, {value.state} {value.postalCode}
              .
            </Typography>
            <CarePreferencesCard
              title="Job requirements (locked)"
              preferences={requirementsLocked.details}
            />
          </Stack>
        ) : (
          <>
            <FormSection
              title="Where"
              description="City, state and ZIP only — the street address is never part of a job post."
            >
              <UsAddressFields
                idPrefix="admin-job"
                value={{ ...value, addressLine1: "" }}
                onChange={(field, fieldValue) => {
                  if (field !== "addressLine1") updatePost(field, fieldValue);
                }}
                errors={postErrors}
                disabled={submitting}
                autoFill={false}
                withStreet={false}
              />
            </FormSection>

            <Divider />

            <FormSection
              title="Care needs"
              description="What the caregiver should help with, when, the budget and caregiver preferences — the same questions as in the client app."
            >
              {hasPastVisitDate(value) ? (
                <Alert severity="warning">
                  The visit date is in the past. Please pick a new date.
                </Alert>
              ) : null}
              <CareNeedsFields
                value={value.details}
                onChange={(details) => onChange({ ...value, details })}
                errors={detailErrors}
                onErrorsChange={setDetailErrors}
                disabled={submitting}
                recipientName={recipientName}
              />
            </FormSection>
          </>
        )}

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
                : "Posting…"
              : editing
                ? "Save changes"
                : "Post job"}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
};

export default JobForm;
