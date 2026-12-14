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
  providerDeletionPolicy,
  useAdminProviderJobsQuery,
  useDeleteAdminProviderMutation,
  type AdminJob,
  type AdminProvider,
} from "../../../../queries/admin";
import { JOB_STATUS_LABELS } from "../Jobs/jobDisplay";

type DeleteProviderDialogProps = {
  /** The account to delete; the dialog is open while set. */
  provider: AdminProvider | null;
  onClose: () => void;
  /** After the account was deleted. */
  onDeleted: (provider: AdminProvider, keptJobs: number) => void;
};

const JobList = ({ jobs }: { jobs: AdminJob[] }) => (
  <List dense disablePadding sx={{ pl: 1 }}>
    {jobs.map((job) => (
      <ListItem key={job.jobId} disableGutters sx={{ py: 0 }}>
        <ListItemText
          primary={job.title}
          secondary={`${JOB_STATUS_LABELS[job.status]} · ${job.seeker.name} ${job.seeker.surname}`}
          slotProps={{ primary: { variant: "body2" } }}
        />
      </ListItem>
    ))}
  </List>
);

/**
 * Confirms deleting a provider account. Providers who are hired or hold an
 * offer cannot be deleted (`providerDeletionPolicy`): the dialog lists
 * those jobs instead. Finished jobs stay with the families.
 */
const DeleteProviderDialog = ({
  provider,
  onClose,
  onDeleted,
}: DeleteProviderDialogProps) => {
  const open = provider !== null;
  const jobsQuery = useAdminProviderJobsQuery(provider?.profile.id ?? "", {
    enabled: open,
  });
  const deleteMutation = useDeleteAdminProviderMutation();

  const close = () => {
    if (deleteMutation.isPending) return;
    deleteMutation.reset();
    onClose();
  };

  const handleDelete = async () => {
    if (!provider) return;
    try {
      const { keptJobs } = await deleteMutation.mutateAsync(
        provider.profile.id,
      );
      deleteMutation.reset();
      onDeleted(provider, keptJobs);
    } catch {
      // Shown from `deleteMutation.error`.
    }
  };

  const fullName = provider
    ? `${provider.profile.name} ${provider.profile.surname}`
    : "";
  const policy = jobsQuery.data ? providerDeletionPolicy(jobsQuery.data) : null;

  return (
    <Dialog
      open={open}
      onClose={close}
      maxWidth="sm"
      fullWidth
      aria-labelledby="delete-provider-title"
    >
      <DialogTitle id="delete-provider-title">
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
            Could not check this provider’s jobs. Please try again.
          </Alert>
        ) : !policy.allowed ? (
          <Stack spacing={1.5}>
            <DialogContentText>
              {fullName} is hired or holds an offer. Those families would be
              left without a caregiver, so close or complete these jobs first:
            </DialogContentText>
            <JobList jobs={policy.blockingJobs} />
          </Stack>
        ) : (
          <Stack spacing={1.5}>
            <DialogContentText>
              This permanently deletes the account of{" "}
              <strong>{fullName}</strong> ({provider?.profile.email}), with
              their services, availability and documents. It cannot be undone.
            </DialogContentText>
            {policy.keptJobs.length > 0 ? (
              <Box>
                <Typography variant="body2" fontWeight={600}>
                  {policy.keptJobs.length === 1
                    ? "This finished job stays with the family, without its caregiver:"
                    : `These ${policy.keptJobs.length} finished jobs stay with the families, without their caregiver:`}
                </Typography>
                <JobList jobs={policy.keptJobs} />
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

export default DeleteProviderDialog;
