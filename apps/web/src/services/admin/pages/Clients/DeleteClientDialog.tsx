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
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import {
  seekerDeletionPolicy,
  useAdminSeekerJobsQuery,
  useDeleteAdminSeekerMutation,
  type AdminJob,
  type AdminSeeker,
} from "../../../../queries/admin";
import { JOB_STATUS_LABELS } from "../Jobs/jobDisplay";

type DeleteClientDialogProps = {
  /** The account to delete; the dialog is open while set. */
  seeker: AdminSeeker | null;
  onClose: () => void;
  /** After the account was deleted. */
  onDeleted: (seeker: AdminSeeker, deletedJobs: number) => void;
};

const JobList = ({ jobs }: { jobs: AdminJob[] }) => (
  <List dense disablePadding sx={{ pl: 1 }}>
    {jobs.map((job) => (
      <ListItem key={job.jobId} disableGutters sx={{ py: 0 }}>
        <ListItemText
          primary={job.title}
          secondary={JOB_STATUS_LABELS[job.status]}
          slotProps={{ primary: { variant: "body2" } }}
        />
      </ListItem>
    ))}
  </List>
);

/**
 * Confirms deleting a client account and says exactly what goes with it.
 * Accounts with jobs in motion cannot be deleted (`seekerDeletionPolicy`):
 * the dialog lists those jobs instead of offering the deletion.
 */
const DeleteClientDialog = ({
  seeker,
  onClose,
  onDeleted,
}: DeleteClientDialogProps) => {
  const open = seeker !== null;
  const jobsQuery = useAdminSeekerJobsQuery(seeker?.id ?? "", {
    enabled: open,
  });
  const deleteMutation = useDeleteAdminSeekerMutation();

  const close = () => {
    if (deleteMutation.isPending) return;
    deleteMutation.reset();
    onClose();
  };

  const handleDelete = async () => {
    if (!seeker) return;
    try {
      const { deletedJobs } = await deleteMutation.mutateAsync(seeker.id);
      deleteMutation.reset();
      onDeleted(seeker, deletedJobs);
    } catch {
      // Shown from `deleteMutation.error`.
    }
  };

  const fullName = seeker ? `${seeker.name} ${seeker.surname}` : "";
  const recipient = seeker?.onboarding.careRecipient ?? null;
  const policy = jobsQuery.data ? seekerDeletionPolicy(jobsQuery.data) : null;

  return (
    <Dialog
      open={open}
      onClose={close}
      maxWidth="sm"
      fullWidth
      aria-labelledby="delete-client-title"
    >
      <DialogTitle id="delete-client-title">
        {policy && !policy.allowed
          ? "This account can’t be deleted yet"
          : `Delete ${fullName}’s account?`}
      </DialogTitle>
      <DialogContent>
        {jobsQuery.isLoading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
            <CircularProgress size={28} aria-label="Checking the jobs" />
          </Box>
        ) : jobsQuery.isError || !policy ? (
          <Alert severity="error">
            Could not check this client’s jobs. Please try again.
          </Alert>
        ) : !policy.allowed ? (
          <Stack spacing={1.5}>
            <DialogContentText>
              {fullName} has jobs in progress — candidates are being
              interviewed, an offer is out or a caregiver is hired. Close,
              complete or cancel these jobs first:
            </DialogContentText>
            <JobList jobs={policy.blockingJobs} />
          </Stack>
        ) : (
          <Stack spacing={1.5}>
            <DialogContentText>
              This permanently deletes the account of{" "}
              <strong>{fullName}</strong> ({seeker?.email})
              {recipient
                ? `, the details of ${recipient.name} ${recipient.surname} and their care needs`
                : ""}
              . It cannot be undone.
            </DialogContentText>
            {policy.deletedJobs.length > 0 ? (
              <Box>
                <Typography variant="body2" fontWeight={600}>
                  {policy.deletedJobs.length === 1
                    ? "This job is deleted too:"
                    : `These ${policy.deletedJobs.length} jobs are deleted too:`}
                </Typography>
                <JobList jobs={policy.deletedJobs} />
              </Box>
            ) : null}
            {deleteMutation.error ? (
              <Alert severity="error">{deleteMutation.error.message}</Alert>
            ) : null}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        {policy && !policy.allowed ? (
          <Button onClick={close} variant="contained">
            Close
          </Button>
        ) : (
          <>
            <Button onClick={close} disabled={deleteMutation.isPending}>
              Cancel
            </Button>
            <Button
              onClick={() => void handleDelete()}
              color="error"
              variant="contained"
              disabled={!policy || deleteMutation.isPending}
              startIcon={
                deleteMutation.isPending ? (
                  <CircularProgress size={16} color="inherit" />
                ) : null
              }
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete account"}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default DeleteClientDialog;
