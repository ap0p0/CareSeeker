import { useId, useState } from "react";
import AutoFixHighOutlinedIcon from "@mui/icons-material/AutoFixHighOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  InputAdornment,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import dayjs, { type Dayjs } from "dayjs";
import {
  ProviderApplicationError,
  applicationDefaultsFromProfile,
  useApplyToJobMutation,
  useProviderOverviewQuery,
  type JobApplicationPayload,
  type ProviderOpenJob,
} from "../../../../queries/provider";
import { centsToDollars, dollarsToCents } from "../../../../utils/money";
import {
  MESSAGE_MAX_LENGTH,
  MESSAGE_MIN_LENGTH,
} from "../../../../queries/provider/applications";
import { payLabel } from "../OpenJobs/openJobDisplay";

const pillButton = {
  borderRadius: 999,
  textTransform: "none",
  fontWeight: 700,
} as const;

const rateLabel = (job: ProviderOpenJob): string => {
  if (job.details.budget.paymentType === "hourly") {
    return "Your proposed rate (per hour)";
  }
  return job.details.careFrequency === "one_time"
    ? "Your proposed price (for the visit)"
    : "Your proposed price (per visit)";
};

type FormState = {
  message: string;
  /** Dollars, as typed (e.g. "32" or "32.50"); "" = not set. */
  rate: string;
  availableFrom: Dayjs | null;
};

const EMPTY_FORM: FormState = { message: "", rate: "", availableFrom: null };

type ApplyToJobDialogProps = {
  job: ProviderOpenJob;
  onClose: () => void;
  /** After a successful application. */
  /**
   * The dialog is done: applied, or refused because the page was out of
   * date (already applied elsewhere, job no longer open). `message` says
   * which; the page refreshes that state itself.
   */
  onDone: (message: string) => void;
};

/**
 * The job's "apply" form: a message to the family, a proposed rate (in the
 * job's own pay unit; required only when it has no set budget) and an
 * optional start date. "Fill from my profile" prefills all three from the
 * provider's own profile and work preferences (`applicationDefaultsFromProfile`).
 */
const ApplyToJobDialog = ({ job, onClose, onDone }: ApplyToJobDialogProps) => {
  const titleId = useId();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const overviewQuery = useProviderOverviewQuery();
  const applyMutation = useApplyToJobMutation();
  const budgetOpen = job.details.budget.amountCents === null;
  const pending = applyMutation.isPending;

  const fillFromProfile = () => {
    const { serviceProfile, workPreferences } = overviewQuery.data ?? {};
    if (!workPreferences) return;
    const defaults = applicationDefaultsFromProfile(job, {
      coverLetter: serviceProfile?.coverLetter ?? null,
      preferredHourlyRateCents: workPreferences.preferredHourlyRateCents,
      availabilityStart: workPreferences.availabilityStart,
      availableFrom: workPreferences.availableFrom,
    });
    setForm({
      message: defaults.message,
      rate:
        defaults.proposedRateCents === null
          ? ""
          : centsToDollars(defaults.proposedRateCents),
      availableFrom: defaults.availableFrom
        ? dayjs(defaults.availableFrom)
        : null,
    });
  };

  const handleSubmit = async () => {
    setError(null);
    const payload: JobApplicationPayload = {
      message: form.message,
      proposedRateCents: form.rate.trim() ? dollarsToCents(form.rate) : null,
      availableFrom: form.availableFrom
        ? form.availableFrom.format("YYYY-MM-DD")
        : null,
    };

    if (form.rate.trim() && payload.proposedRateCents === null) {
      setError("Enter your proposed rate as an amount, e.g. 32 or 32.50.");
      return;
    }
    if (form.availableFrom && !form.availableFrom.isValid()) {
      setError("Enter a valid start date, or leave it blank.");
      return;
    }

    try {
      await applyMutation.mutateAsync({ jobId: job.jobId, job, payload });
      onDone("Your application was sent.");
    } catch (caught) {
      const reason =
        caught instanceof ProviderApplicationError ? caught.reason : null;
      if (reason === "ALREADY_APPLIED") {
        onDone("You had already applied to this job.");
        return;
      }
      if (reason === "JOB_NOT_OPEN" || reason === "JOB_NOT_FOUND") {
        onDone("This job is no longer taking applications.");
        return;
      }
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not send your application. Please try again.",
      );
    }
  };

  return (
    <Dialog
      open
      onClose={pending ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby={titleId}
    >
      <DialogTitle id={titleId} sx={{ fontWeight: 700 }}>
        Apply to “{job.title}”
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} pt={0.5}>
          <DialogContentText>
            Tell the family a little about yourself and, if you would like, your
            rate and when you could start.
          </DialogContentText>

          <Tooltip title="Fills the message, rate and start date from your profile and work preferences.">
            <span>
              <Button
                size="small"
                variant="outlined"
                startIcon={<AutoFixHighOutlinedIcon />}
                onClick={fillFromProfile}
                disabled={pending || !overviewQuery.data?.workPreferences}
                sx={{
                  textTransform: "none",
                  fontWeight: 700,
                  borderRadius: 999,
                }}
              >
                Fill from my profile
              </Button>
            </span>
          </Tooltip>

          {error ? <Alert severity="error">{error}</Alert> : null}

          <TextField
            label="Message to the family"
            value={form.message}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                message: event.target.value,
              }))
            }
            multiline
            minRows={4}
            required
            disabled={pending}
            fullWidth
            slotProps={{
              htmlInput: {
                minLength: MESSAGE_MIN_LENGTH,
                maxLength: MESSAGE_MAX_LENGTH,
              },
            }}
            helperText={`${form.message.trim().length}/${MESSAGE_MAX_LENGTH} characters (at least ${MESSAGE_MIN_LENGTH})`}
          />

          <TextField
            label={rateLabel(job)}
            value={form.rate}
            onChange={(event) =>
              setForm((current) => ({ ...current, rate: event.target.value }))
            }
            required={budgetOpen}
            disabled={pending}
            fullWidth
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">$</InputAdornment>
                ),
              },
            }}
            helperText={
              budgetOpen
                ? "This job has no set budget — enter the rate you would like."
                : `Posted: ${payLabel(job)}. Leave blank to accept it.`
            }
          />

          <DatePicker
            label="When could you start?"
            value={form.availableFrom}
            onChange={(next) =>
              setForm((current) => ({ ...current, availableFrom: next }))
            }
            disablePast
            disabled={pending}
            slotProps={{
              textField: {
                fullWidth: true,
                helperText: "Leave blank for as soon as possible.",
              },
            }}
          />

          <Typography variant="caption" color="text.secondary">
            You can withdraw this application at any time.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1, flexWrap: "wrap" }}>
        <Button onClick={onClose} disabled={pending} sx={pillButton}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => void handleSubmit()}
          disabled={pending || form.message.trim().length < MESSAGE_MIN_LENGTH}
          startIcon={
            pending ? (
              <CircularProgress size={18} color="inherit" />
            ) : (
              <SendOutlinedIcon />
            )
          }
          sx={pillButton}
        >
          Send application
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ApplyToJobDialog;
