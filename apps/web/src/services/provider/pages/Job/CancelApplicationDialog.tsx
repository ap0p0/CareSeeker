import { useId, useState } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import {
  ProviderApplicationError,
  useCancelApplicationMutation,
  type ProviderOpenJob,
} from "../../../../queries/provider";

const pillButton = {
  borderRadius: 999,
  textTransform: "none",
  fontWeight: 700,
} as const;

type CancelApplicationDialogProps = {
  job: ProviderOpenJob;
  onClose: () => void;
  /** Withdrawn (or already withdrawn elsewhere): `message` says which. */
  onDone: (message: string) => void;
};

/** Confirms withdrawing an application; applying again later is allowed. */
const CancelApplicationDialog = ({
  job,
  onClose,
  onDone,
}: CancelApplicationDialogProps) => {
  const titleId = useId();
  const [error, setError] = useState<string | null>(null);
  const cancelMutation = useCancelApplicationMutation();
  const pending = cancelMutation.isPending;

  const handleConfirm = async () => {
    setError(null);
    try {
      await cancelMutation.mutateAsync(job.jobId);
      onDone("Your application was withdrawn.");
    } catch (caught) {
      if (
        caught instanceof ProviderApplicationError &&
        caught.reason === "APPLICATION_NOT_ACTIVE"
      ) {
        onDone("Your application was already withdrawn.");
        return;
      }
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not withdraw your application. Please try again.",
      );
    }
  };

  return (
    <Dialog
      open
      onClose={pending ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      aria-labelledby={titleId}
    >
      <DialogTitle id={titleId} sx={{ fontWeight: 700 }}>
        Withdraw your application?
      </DialogTitle>
      <DialogContent>
        <DialogContentText>
          The family will no longer see your application to “{job.title}”. You
          can apply again later if you change your mind.
        </DialogContentText>
        {error ? (
          <Alert severity="error" sx={{ mt: 1.5 }}>
            {error}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1, flexWrap: "wrap" }}>
        <Button onClick={onClose} disabled={pending} sx={pillButton}>
          Keep application
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={() => void handleConfirm()}
          disabled={pending}
          startIcon={
            pending ? <CircularProgress size={18} color="inherit" /> : null
          }
          sx={pillButton}
        >
          Withdraw
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CancelApplicationDialog;
