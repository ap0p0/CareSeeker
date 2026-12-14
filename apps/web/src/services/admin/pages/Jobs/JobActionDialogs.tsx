import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormHelperText,
  InputLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import dayjs from "dayjs";
import { useState, type ReactNode } from "react";
import {
  ADMIN_JOB_CLOSURE_REASONS,
  ADMIN_JOB_NOTE_MAX_LENGTH,
  ADMIN_JOB_NOTE_MIN_LENGTH,
  adminCloseRisk,
  canDeleteJob,
  closureReasonNeedsNote,
  deleteLockedReason,
  useCloseAdminJobMutation,
  useDecideAdminJobClosureMutation,
  useDeleteAdminJobMutation,
  usePauseAdminJobMutation,
  type AdminJob,
  type AdminJobClosureReason,
} from "../../../../queries/admin";
import { clientClosureReasonLabel } from "./jobDisplay";

/** The actions that ask before they happen (resuming does not). */
export type JobDialogAction = "pause" | "close" | "decide" | "delete";

type JobActionDialogProps = {
  job: AdminJob;
  action: JobDialogAction;
  onClose: () => void;
  /** After the action succeeded, with a confirmation for the admin. */
  onDone: (message: string, result: { deleted: boolean }) => void;
};

/** `null` when the note is fine. */
const noteError = (note: string, required: boolean): string | null => {
  const text = note.trim();
  if (!text) return required ? "Please add a note for the client." : null;
  if (text.length < ADMIN_JOB_NOTE_MIN_LENGTH) {
    return `Please write at least ${ADMIN_JOB_NOTE_MIN_LENGTH} characters.`;
  }
  if (text.length > ADMIN_JOB_NOTE_MAX_LENGTH) {
    return `Please keep it under ${ADMIN_JOB_NOTE_MAX_LENGTH} characters.`;
  }
  return null;
};

const NoteField = ({
  value,
  onChange,
  label,
  required,
  error,
  disabled,
  helperText,
}: {
  value: string;
  onChange: (next: string) => void;
  label: string;
  required: boolean;
  error: string | null;
  disabled: boolean;
  helperText: string;
}) => (
  <TextField
    label={label}
    value={value}
    onChange={(event) => onChange(event.target.value)}
    multiline
    minRows={3}
    fullWidth
    required={required}
    disabled={disabled}
    error={Boolean(error)}
    helperText={error ?? helperText}
    slotProps={{ htmlInput: { maxLength: ADMIN_JOB_NOTE_MAX_LENGTH } }}
  />
);

/** Dialog frame shared by the actions. */
const ActionDialog = ({
  title,
  children,
  confirmLabel,
  confirmColor = "primary",
  onConfirm,
  onClose,
  pending,
  error,
  confirmDisabled = false,
}: {
  title: string;
  children: ReactNode;
  /** `null`: nothing to confirm (only "Close"). */
  confirmLabel: string | null;
  confirmColor?: "primary" | "error";
  onConfirm: () => void;
  onClose: () => void;
  pending: boolean;
  error: string | null;
  confirmDisabled?: boolean;
}) => (
  <Dialog
    open
    onClose={pending ? undefined : onClose}
    maxWidth="sm"
    fullWidth
    aria-labelledby="job-action-title"
  >
    <DialogTitle id="job-action-title">{title}</DialogTitle>
    <DialogContent>
      <Stack spacing={2} sx={{ pt: 0.5 }}>
        {children}
        {error ? <Alert severity="error">{error}</Alert> : null}
      </Stack>
    </DialogContent>
    <DialogActions>
      {confirmLabel === null ? (
        <Button onClick={onClose} variant="contained">
          Close
        </Button>
      ) : (
        <>
          <Button onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            variant="contained"
            color={confirmColor}
            disabled={pending || confirmDisabled}
            startIcon={
              pending ? <CircularProgress size={16} color="inherit" /> : null
            }
          >
            {confirmLabel}
          </Button>
        </>
      )}
    </DialogActions>
  </Dialog>
);

/** Hides an open job from caregivers. */
const PauseDialog = ({ job, onClose, onDone }: JobActionDialogProps) => {
  const mutation = usePauseAdminJobMutation();
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);
  const error = touched ? noteError(note, false) : null;

  const confirm = async () => {
    setTouched(true);
    if (noteError(note, false)) return;
    try {
      await mutation.mutateAsync({
        jobId: job.jobId,
        note: note.trim() || null,
      });
      onDone(`“${job.title}” is paused.`, { deleted: false });
    } catch {
      // Shown from `mutation.error`.
    }
  };

  return (
    <ActionDialog
      title="Pause this job?"
      confirmLabel={mutation.isPending ? "Pausing…" : "Pause job"}
      onConfirm={() => void confirm()}
      onClose={onClose}
      pending={mutation.isPending}
      error={mutation.error?.message ?? null}
    >
      <DialogContentText>
        “{job.title}” is hidden from caregivers: nobody new can find it or
        apply. Applications already received stay. The client sees it as paused,
        and an admin or the client can resume it.
      </DialogContentText>
      <NoteField
        value={note}
        onChange={setNote}
        label="Note for the client (optional)"
        required={false}
        error={error}
        disabled={mutation.isPending}
        helperText="For example why the job is under review."
      />
    </ActionDialog>
  );
};

/** Closes a running job directly, with a reason. */
const CloseDialog = ({ job, onClose, onDone }: JobActionDialogProps) => {
  const mutation = useCloseAdminJobMutation();
  const [reason, setReason] = useState<AdminJobClosureReason | "">("");
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);
  const needsNote = reason !== "" && closureReasonNeedsNote(reason);
  const reasonError = touched && !reason ? "Please choose a reason." : null;
  const error = touched ? noteError(note, needsNote) : null;
  const risk = adminCloseRisk(job);

  const confirm = async () => {
    setTouched(true);
    if (!reason || noteError(note, needsNote)) return;
    try {
      await mutation.mutateAsync({
        jobId: job.jobId,
        payload: { reason, note: note.trim() || null },
      });
      onDone(`“${job.title}” is closed.`, { deleted: false });
    } catch {
      // Shown from `mutation.error`.
    }
  };

  return (
    <ActionDialog
      title="Close this job?"
      confirmLabel={mutation.isPending ? "Closing…" : "Close job"}
      confirmColor="error"
      onConfirm={() => void confirm()}
      onClose={onClose}
      pending={mutation.isPending}
      error={mutation.error?.message ?? null}
    >
      <DialogContentText>
        “{job.title}” ends and moves to {job.seeker.name}’s archive. It cannot
        be reopened.
      </DialogContentText>
      {risk === "hired" ? (
        <Alert severity="warning">
          {job.caregiver?.name ?? "A caregiver"} is hired on this job. They lose
          the work and may ask for compensation.
        </Alert>
      ) : risk === "interviewing" ? (
        <Alert severity="warning">
          Candidates are in interviews
          {job.offer ? ` and ${job.offer.caregiverName} holds an offer` : ""};
          they may ask for compensation.
        </Alert>
      ) : null}
      <FormControl fullWidth required error={Boolean(reasonError)}>
        <InputLabel id="close-job-reason-label">Reason</InputLabel>
        <Select
          labelId="close-job-reason-label"
          label="Reason"
          value={reason}
          onChange={(event) =>
            setReason(event.target.value as AdminJobClosureReason)
          }
          disabled={mutation.isPending}
        >
          {ADMIN_JOB_CLOSURE_REASONS.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </Select>
        <FormHelperText>
          {reasonError ?? "The client sees the reason."}
        </FormHelperText>
      </FormControl>
      <NoteField
        value={note}
        onChange={setNote}
        label={
          needsNote ? "Note for the client" : "Note for the client (optional)"
        }
        required={needsNote}
        error={error}
        disabled={mutation.isPending}
        helperText="Explain what happens next, if anything."
      />
    </ActionDialog>
  );
};

/** Approves or declines a client's request to close the job. */
const DecideDialog = ({ job, onClose, onDone }: JobActionDialogProps) => {
  const mutation = useDecideAdminJobClosureMutation();
  const [decision, setDecision] = useState<"approve" | "decline">("approve");
  const [note, setNote] = useState("");
  const [touched, setTouched] = useState(false);
  const request = job.closureRequest;
  const required = decision === "decline";
  const error = touched ? noteError(note, required) : null;

  const confirm = async () => {
    setTouched(true);
    if (noteError(note, required)) return;
    try {
      await mutation.mutateAsync({
        jobId: job.jobId,
        payload: { decision, note: note.trim() || null },
      });
      onDone(
        decision === "approve"
          ? `The request was approved: “${job.title}” is closed.`
          : `The request was declined: “${job.title}” keeps running.`,
        { deleted: false },
      );
    } catch {
      // Shown from `mutation.error`.
    }
  };

  return (
    <ActionDialog
      title="Closure request"
      confirmLabel={
        mutation.isPending
          ? "Saving…"
          : decision === "approve"
            ? "Approve and close"
            : "Decline request"
      }
      confirmColor={decision === "approve" ? "error" : "primary"}
      onConfirm={() => void confirm()}
      onClose={onClose}
      pending={mutation.isPending}
      error={mutation.error?.message ?? null}
    >
      {request ? (
        <Box
          sx={{
            p: 1.5,
            borderRadius: 2,
            bgcolor: "action.hover",
          }}
        >
          <Typography variant="body2" fontWeight={600}>
            {job.seeker.name} {job.seeker.surname} ·{" "}
            {clientClosureReasonLabel(request.reason)}
          </Typography>
          <Typography variant="body2" sx={{ mt: 0.5 }}>
            “{request.explanation}”
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Asked {dayjs(request.requestedAt).format("MMM D, YYYY h:mm A")}
          </Typography>
        </Box>
      ) : null}
      {adminCloseRisk(job) === "hired" && decision === "approve" ? (
        <Alert severity="warning">
          {job.caregiver?.name ?? "The caregiver"} is hired on this job and
          loses the work when it closes.
        </Alert>
      ) : null}
      <RadioGroup
        value={decision}
        onChange={(event) =>
          setDecision(event.target.value as "approve" | "decline")
        }
      >
        <FormControlLabel
          value="approve"
          control={<Radio />}
          label="Approve — close the job"
          disabled={mutation.isPending}
        />
        <FormControlLabel
          value="decline"
          control={<Radio />}
          label="Decline — the job keeps running"
          disabled={mutation.isPending}
        />
      </RadioGroup>
      <NoteField
        value={note}
        onChange={setNote}
        label={
          required ? "Note for the client" : "Note for the client (optional)"
        }
        required={required}
        error={error}
        disabled={mutation.isPending}
        helperText={
          required
            ? "Explain why the job keeps running and what happens next."
            : "Anything the client should know."
        }
      />
    </ActionDialog>
  );
};

/** Deletes a job that is not in motion. */
const DeleteDialog = ({ job, onClose, onDone }: JobActionDialogProps) => {
  const mutation = useDeleteAdminJobMutation();
  const blocked = !canDeleteJob(job);

  const confirm = async () => {
    try {
      await mutation.mutateAsync(job.jobId);
      onDone(`“${job.title}” was deleted.`, { deleted: true });
    } catch {
      // Shown from `mutation.error`.
    }
  };

  return (
    <ActionDialog
      title={blocked ? "This job can’t be deleted" : "Delete this job?"}
      confirmLabel={
        blocked ? null : mutation.isPending ? "Deleting…" : "Delete job"
      }
      confirmColor="error"
      onConfirm={() => void confirm()}
      onClose={onClose}
      pending={mutation.isPending}
      error={mutation.error?.message ?? null}
    >
      <DialogContentText>
        {blocked
          ? deleteLockedReason(job)
          : `“${job.title}” disappears for everyone — ${job.seeker.name} ${job.seeker.surname} and caregivers. Use it for spam, test or duplicate posts; closing keeps the job in the client’s archive instead. It cannot be undone.`}
      </DialogContentText>
    </ActionDialog>
  );
};

/** The confirmation dialog of an action on a job. */
const JobActionDialog = (props: JobActionDialogProps) => {
  switch (props.action) {
    case "pause":
      return <PauseDialog {...props} />;
    case "close":
      return <CloseDialog {...props} />;
    case "decide":
      return <DecideDialog {...props} />;
    case "delete":
      return <DeleteDialog {...props} />;
  }
};

export default JobActionDialog;
