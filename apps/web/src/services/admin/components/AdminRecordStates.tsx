import { Alert, Box, Button, CircularProgress, Stack } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

/** While one record (a client, a provider…) loads. */
export const RecordLoading = ({ label }: { label: string }) => (
  <Box
    role="status"
    aria-busy="true"
    sx={{ display: "flex", justifyContent: "center", py: 8 }}
  >
    <CircularProgress aria-label={label} />
  </Box>
);

/** The record does not exist (wrong link, or it was deleted). */
export const RecordNotFound = ({
  message,
  backTo,
  backLabel,
}: {
  message: string;
  backTo: string;
  backLabel: string;
}) => (
  <Stack spacing={2} sx={{ maxWidth: 560 }}>
    <Alert severity="warning">{message}</Alert>
    <Box>
      <Button component={RouterLink} to={backTo} variant="outlined">
        {backLabel}
      </Button>
    </Box>
  </Stack>
);

/** Loading the record failed. */
export const RecordLoadError = ({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) => (
  <Alert
    severity="error"
    action={
      <Button color="inherit" size="small" onClick={onRetry}>
        Retry
      </Button>
    }
  >
    {message}
  </Alert>
);
