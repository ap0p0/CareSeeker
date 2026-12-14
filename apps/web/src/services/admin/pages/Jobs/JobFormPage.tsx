import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useMemo, useState } from "react";
import {
  Link as RouterLink,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  canEditJobRequirements,
  canEditJobText,
  requirementsLockedReason,
  seekerAccountLabel,
  seekerPendingReason,
  useAdminJobQuery,
  useAdminSeekersQuery,
  useCreateAdminJobMutation,
  useUpdateAdminJobMutation,
  useUpdateAdminJobTextMutation,
  type AdminJob,
  type AdminSeeker,
} from "../../../../queries/admin";
import { toCreateJobPayload } from "../../../client/pages/NewJob/jobPostForm";
import AdminPageHeader from "../../components/AdminPageHeader";
import { adminNotice } from "../../components/adminNotice";
import { clientPath } from "../Clients/clientLinks";
import JobForm from "./JobForm";
import {
  jobFormForClient,
  jobFormFromJob,
  type JobPostForm,
} from "./jobFormModel";
import { jobPath, JOBS_PATH } from "./jobLinks";
import { JobLoadError, JobLoading, JobNotFound } from "./JobPageStates";

/** "Sarah Carter — for Walter Carter" */
const clientLabel = (seeker: AdminSeeker) => {
  const account = seekerAccountLabel(seeker);
  return `${seeker.name} ${seeker.surname} — ${account.charAt(0).toLowerCase()}${account.slice(1)}`;
};

/** The job form for one client (keyed by the client: a new start each). */
const NewJobEditor = ({ seeker }: { seeker: AdminSeeker }) => {
  const navigate = useNavigate();
  const mutation = useCreateAdminJobMutation();
  const [form, setForm] = useState<JobPostForm>(() => jobFormForClient(seeker));
  const prefilled = seeker.onboarding.carePreferences !== null;

  const handleSubmit = async () => {
    try {
      const job = await mutation.mutateAsync({
        seekerId: seeker.id,
        ...toCreateJobPayload(form),
      });
      navigate(jobPath(job.jobId), {
        replace: true,
        state: adminNotice(`“${job.title}” was posted for ${seeker.name}.`),
      });
    } catch {
      // Shown from `mutation.error`.
    }
  };

  return (
    <JobForm
      mode="create"
      value={form}
      onChange={setForm}
      onSubmit={handleSubmit}
      onCancel={() => navigate(JOBS_PATH)}
      submitting={mutation.isPending}
      error={mutation.error?.message ?? null}
      recipientName={seeker.onboarding.careRecipient?.name ?? seeker.name}
      header={
        prefilled ? (
          <Alert severity="info">
            Prefilled from {seeker.name}’s care needs and address, with a
            suggested title and description. The job is a copy: changing it
            never changes their profile.
          </Alert>
        ) : (
          <Alert severity="info">
            {seeker.name} registered for themselves, so there are no saved care
            needs to start from.
          </Alert>
        )
      }
    />
  );
};

/** `/open-jobs/new` (`?client=<users.id>` preselects the client). */
export const NewJobPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const seekersQuery = useAdminSeekersQuery();
  const clientId = searchParams.get("client");
  // Like the client app: only registered, confirmed clients can post jobs.
  const eligible = useMemo(
    () =>
      (seekersQuery.data ?? [])
        .filter((seeker) => seekerPendingReason(seeker) === null)
        .sort((a, b) =>
          `${a.name} ${a.surname}`.localeCompare(`${b.name} ${b.surname}`),
        ),
    [seekersQuery.data],
  );
  const selected = eligible.find((seeker) => seeker.id === clientId) ?? null;
  const preselectedButPending =
    clientId !== null &&
    !selected &&
    (seekersQuery.data ?? []).some((seeker) => seeker.id === clientId);

  return (
    <Stack spacing={3} sx={{ maxWidth: 960 }}>
      <AdminPageHeader
        back={{ to: JOBS_PATH, label: "Open jobs" }}
        title="New job"
        subtitle="Posts a job for a client, as if they had posted it in the client app. Caregivers can find it right away."
      />
      <Autocomplete
        options={eligible}
        value={selected}
        loading={seekersQuery.isLoading}
        onChange={(_, seeker) =>
          setSearchParams(seeker ? { client: seeker.id } : {}, {
            replace: true,
          })
        }
        getOptionLabel={clientLabel}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        renderOption={(props, seeker) => (
          <Box component="li" {...props} key={seeker.id}>
            <Stack>
              <Typography variant="body2" fontWeight={600}>
                {seeker.name} {seeker.surname}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {seekerAccountLabel(seeker)} · {seeker.email}
              </Typography>
            </Stack>
          </Box>
        )}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Client"
            placeholder="Search clients"
            helperText="Only clients who finished and confirmed their registration can have jobs."
          />
        )}
        sx={{ maxWidth: 520 }}
      />
      {preselectedButPending ? (
        <Alert
          severity="warning"
          action={
            <Button
              component={RouterLink}
              to={clientPath(clientId!)}
              color="inherit"
              size="small"
            >
              Open client
            </Button>
          }
        >
          This client’s registration is not finished or not confirmed yet, so
          jobs cannot be posted for them.
        </Alert>
      ) : null}
      {selected ? (
        <NewJobEditor key={selected.id} seeker={selected} />
      ) : (
        <Typography variant="body2" color="text.secondary">
          Choose the client the job is for. The form starts from their care
          needs.
        </Typography>
      )}
    </Stack>
  );
};

const EditJobEditor = ({ job }: { job: AdminJob }) => {
  const navigate = useNavigate();
  const fullMutation = useUpdateAdminJobMutation();
  const textMutation = useUpdateAdminJobTextMutation();
  const locked = !canEditJobRequirements(job);
  const mutation = locked ? textMutation : fullMutation;
  const [form, setForm] = useState<JobPostForm>(() => jobFormFromJob(job));

  const handleSubmit = async () => {
    try {
      if (locked) {
        await textMutation.mutateAsync({
          jobId: job.jobId,
          payload: { title: form.title, description: form.description },
        });
      } else {
        await fullMutation.mutateAsync({
          jobId: job.jobId,
          payload: toCreateJobPayload(form),
        });
      }
      navigate(jobPath(job.jobId), {
        state: adminNotice("The changes were saved."),
      });
    } catch {
      // Shown from `mutation.error`.
    }
  };

  return (
    <JobForm
      mode="edit"
      value={form}
      onChange={setForm}
      onSubmit={handleSubmit}
      onCancel={() => navigate(jobPath(job.jobId))}
      submitting={mutation.isPending}
      error={mutation.error?.message ?? null}
      recipientName={job.careRecipient?.name ?? job.seeker.name}
      requirementsLocked={
        locked
          ? {
              reason: requirementsLockedReason(job) ?? "",
              details: job.details,
            }
          : null
      }
    />
  );
};

/** `/open-jobs/:jobId/edit` */
export const EditJobPage = () => {
  const { jobId = "" } = useParams();
  const query = useAdminJobQuery(jobId);

  if (query.isLoading) return <JobLoading />;
  if (query.isError) return <JobLoadError onRetry={() => query.refetch()} />;
  if (!query.data) return <JobNotFound />;

  const job = query.data;
  return (
    <Stack spacing={3} sx={{ maxWidth: 960 }}>
      <AdminPageHeader
        back={{ to: jobPath(job.jobId), label: job.title }}
        title="Edit job"
        subtitle={`Posted by ${job.seeker.name} ${job.seeker.surname}. The client sees the changes; their profile is never changed from here.`}
      />
      {canEditJobText(job) ? (
        <EditJobEditor key={job.jobId} job={job} />
      ) : (
        <Alert severity="info">
          This job is finished and can no longer be changed.
        </Alert>
      )}
    </Stack>
  );
};
