import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import GavelOutlinedIcon from "@mui/icons-material/GavelOutlined";
import PauseCircleOutlineIcon from "@mui/icons-material/PauseCircleOutline";
import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutline";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Chip,
  Link as MuiLink,
  Stack,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import dayjs from "dayjs";
import type { ReactNode } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import { DetailRow, OverviewCard } from "../../../../components/OverviewCard";
import {
  canEditJobRequirements,
  canEditJobText,
  seekerAccountLabel,
  useAdminJobQuery,
  useAdminSeekerQuery,
  type AdminJob,
} from "../../../../queries/admin";
import { isFinishedJob } from "../../../../queries/client";
import { formatUsPhone } from "../../../../utils/usPhone";
import JobBillingPanel from "../../../client/pages/OpenJobs/JobBillingPanel";
import ActivityCard from "../../../client/pages/Job/sections/ActivityCard";
import JobSummaryCard from "../../../client/pages/Job/sections/JobSummaryCard";
import CarePreferencesCard from "../../../client/pages/Review/sections/CarePreferencesCard";
import AdminPageHeader from "../../components/AdminPageHeader";
import { clientPath } from "../Clients/clientLinks";
import { providerPath } from "../Providers/providerLinks";
import { jobActivity } from "./jobActivity";
import {
  adminClosureReasonLabel,
  clientClosureReasonLabel,
  JOB_STATUS_META,
} from "./jobDisplay";
import { editJobPath, JOBS_PATH } from "./jobLinks";
import { JobLoadError, JobLoading, JobNotFound } from "./JobPageStates";
import JobStatusChip from "./JobStatusChip";
import {
  availableJobActions,
  useJobActions,
  type JobAction,
} from "./useJobActions";

const formatDateTime = (iso: string) => dayjs(iso).format("MMM D, YYYY h:mm A");
const formatDate = (iso: string) => dayjs(iso).format("MMM D, YYYY");

const ACTION_BUTTONS: Record<
  JobAction,
  { icon: ReactNode; color: "primary" | "error" | "warning" }
> = {
  edit: { icon: <EditOutlinedIcon />, color: "primary" },
  pause: { icon: <PauseCircleOutlineIcon />, color: "primary" },
  resume: { icon: <PlayCircleOutlineIcon />, color: "primary" },
  decide: { icon: <GavelOutlinedIcon />, color: "warning" },
  close: { icon: <ArchiveOutlinedIcon />, color: "primary" },
  delete: { icon: <DeleteOutlineIcon />, color: "error" },
};

/** Who posted the job (the account holder) and who it is for. */
const ClientCard = ({ job }: { job: AdminJob }) => {
  const seekerQuery = useAdminSeekerQuery(job.seeker.id);
  const seeker = seekerQuery.data ?? null;
  const loading = seekerQuery.isLoading ? "Loading…" : null;
  return (
    <OverviewCard title="Client">
      <Stack spacing={1}>
        <DetailRow
          label="Name"
          value={
            <MuiLink
              component={RouterLink}
              to={clientPath(job.seeker.id)}
              underline="hover"
            >
              {job.seeker.name} {job.seeker.surname}
            </MuiLink>
          }
        />
        <DetailRow
          label="Email"
          value={
            <Box component="span" sx={{ overflowWrap: "anywhere" }}>
              {job.seeker.email}
            </Box>
          }
        />
        <DetailRow
          label="Phone"
          value={seeker?.phone ? formatUsPhone(seeker.phone) : loading}
        />
        <DetailRow
          label="Account"
          value={seeker ? seekerAccountLabel(seeker) : loading}
        />
      </Stack>
    </OverviewCard>
  );
};

/** The hired caregiver (with billing) or the one holding the offer. */
const CaregiverCard = ({ job }: { job: AdminJob }) => {
  const providerLink = (id: string | null, name: string) =>
    id ? (
      <MuiLink component={RouterLink} to={providerPath(id)} underline="hover">
        {name}
      </MuiLink>
    ) : (
      name
    );

  return (
    <OverviewCard title="Caregiver">
      {job.caregiver ? (
        <Stack spacing={1.5}>
          <Stack spacing={1}>
            <DetailRow
              label="Hired"
              value={providerLink(job.hiredProviderId, job.caregiver.name)}
            />
            <DetailRow
              label="Rating"
              value={
                job.caregiver.rating === null
                  ? "No reviews yet"
                  : `${job.caregiver.rating.toFixed(1)} / 5`
              }
            />
            <DetailRow
              label="Started"
              value={formatDate(job.caregiver.startedOn)}
            />
            <DetailRow
              label="Next visit"
              value={
                job.caregiver.nextVisitAt
                  ? formatDateTime(job.caregiver.nextVisitAt)
                  : "None scheduled"
              }
            />
          </Stack>
          {job.billing ? (
            <JobBillingPanel
              billing={job.billing}
              caregiverName={job.caregiver.name}
            />
          ) : null}
        </Stack>
      ) : job.offer ? (
        <Stack spacing={1}>
          <DetailRow
            label="Offer to"
            value={providerLink(job.offeredProviderId, job.offer.caregiverName)}
          />
          <DetailRow label="Sent" value={formatDateTime(job.offer.sentAt)} />
          <DetailRow
            label="Expires"
            value={formatDateTime(job.offer.expiresAt)}
          />
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {isFinishedJob(job)
            ? "No caregiver is linked to this job."
            : "No caregiver yet."}
        </Typography>
      )}
    </OverviewCard>
  );
};

/** The hiring funnel (counts). */
const HiringCard = ({ job }: { job: AdminJob }) => (
  <OverviewCard title="Hiring">
    <Stack spacing={1}>
      <DetailRow label="AI matches" value={job.pipeline.recommended} />
      <DetailRow label="Applications" value={job.pipeline.applied} />
      <DetailRow label="Not yet read" value={job.pipeline.newApplicants} />
      <DetailRow label="In interviews" value={job.pipeline.interviewing} />
    </Stack>
  </OverviewCard>
);

/** What needs the admin's eye on this job, as banners. */
const JobAlerts = ({
  job,
  onAction,
  busy,
}: {
  job: AdminJob;
  onAction: (action: JobAction) => void;
  busy: boolean;
}) => {
  const request = job.closureRequest;
  const lastAdminClosure = [...job.adminLog]
    .reverse()
    .find(
      (entry) =>
        entry.action === "closed" || entry.action === "closure_approved",
    );
  return (
    <>
      {request?.state === "pending" ? (
        <Alert
          severity="warning"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => onAction("decide")}
            >
              Review
            </Button>
          }
        >
          <AlertTitle>The client asked to close this job</AlertTitle>
          {clientClosureReasonLabel(request.reason)} — “{request.explanation}”
          (asked {formatDate(request.requestedAt)}). The job keeps running until
          an admin decides.
        </Alert>
      ) : null}
      {request?.state === "declined" && !isFinishedJob(job) ? (
        <Alert severity="info">
          A request to close this job was declined; it keeps running.
        </Alert>
      ) : null}
      {job.status === "paused" ? (
        <Alert
          severity="warning"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => onAction("resume")}
              disabled={busy}
            >
              Resume
            </Button>
          }
        >
          Paused{job.pausedAt ? ` since ${formatDate(job.pausedAt)}` : ""} —
          caregivers can’t find the job or apply.
        </Alert>
      ) : null}
      {job.billing?.state === "overdue" ? (
        <Alert severity="error">
          A payment to the caregiver is overdue
          {job.billing.dueOn ? ` (due ${formatDate(job.billing.dueOn)})` : ""}.
        </Alert>
      ) : null}
      {isFinishedJob(job) ? (
        <Alert severity="info">
          This job is {JOB_STATUS_META[job.status].label.toLowerCase()}
          {job.closedAt ? ` since ${formatDate(job.closedAt)}` : ""}
          {lastAdminClosure
            ? ` — closed by an admin${
                lastAdminClosure.reason
                  ? `: ${adminClosureReasonLabel(lastAdminClosure.reason)}`
                  : ""
              }`
            : ""}
          . It can no longer be changed.
        </Alert>
      ) : null}
    </>
  );
};

const JobDetails = ({ job }: { job: AdminJob }) => {
  const navigate = useNavigate();
  const actions = useJobActions({ leaveOnDelete: true });
  const available = availableJobActions(job);
  const requirementsEditable = canEditJobRequirements(job);

  return (
    <Stack spacing={3}>
      <AdminPageHeader
        back={{ to: JOBS_PATH, label: "Open jobs" }}
        title={job.title}
        subtitle={
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
          >
            <JobStatusChip status={job.status} />
            {job.closureRequest?.state === "pending" ? (
              <Chip size="small" color="warning" label="Closure requested" />
            ) : null}
            <Typography variant="body2">
              for{" "}
              <MuiLink
                component={RouterLink}
                to={clientPath(job.seeker.id)}
                underline="hover"
              >
                {job.seeker.name} {job.seeker.surname}
              </MuiLink>
              {job.careRecipient && job.careRecipient.name !== job.seeker.name
                ? ` (care for ${job.careRecipient.name} ${job.careRecipient.surname})`
                : ""}
            </Typography>
          </Stack>
        }
        actions={available.map(({ action, label }) => (
          <Button
            key={action}
            variant="outlined"
            color={ACTION_BUTTONS[action].color}
            startIcon={ACTION_BUTTONS[action].icon}
            onClick={() => actions.run(action, job)}
            disabled={actions.busy}
          >
            {label}
          </Button>
        ))}
      />

      {actions.error ? (
        <Alert severity="error" onClose={actions.clearError}>
          {actions.error}
        </Alert>
      ) : null}
      <JobAlerts
        job={job}
        onAction={(action) => actions.run(action, job)}
        busy={actions.busy}
      />

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Stack spacing={2}>
            <JobSummaryCard
              job={job}
              views={null}
              onQuickEdit={() => navigate(editJobPath(job.jobId))}
              highlighted={false}
              canQuickEdit={canEditJobText(job)}
              lockedReason={null}
              editLabel={requirementsEditable ? "Edit" : "Edit text"}
              showHeading={false}
            />
            <CarePreferencesCard
              title="Job requirements"
              preferences={job.details}
              onEdit={
                requirementsEditable
                  ? () => navigate(editJobPath(job.jobId))
                  : undefined
              }
            />
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Stack spacing={2}>
            <ClientCard job={job} />
            <CaregiverCard job={job} />
            <HiringCard job={job} />
            <ActivityCard activity={jobActivity(job)} />
          </Stack>
        </Grid>
      </Grid>
      {actions.dialog}
    </Stack>
  );
};

/** `/open-jobs/:jobId` */
const JobDetailsPage = () => {
  const { jobId = "" } = useParams();
  const query = useAdminJobQuery(jobId);

  if (query.isLoading) return <JobLoading />;
  if (query.isError) return <JobLoadError onRetry={() => query.refetch()} />;
  if (!query.data) return <JobNotFound />;
  return <JobDetails job={query.data} />;
};

export default JobDetailsPage;
