import AddIcon from "@mui/icons-material/Add";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Chip,
  Link as MuiLink,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import dayjs from "dayjs";
import { useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import {
  DetailRow,
  MissingSection,
  OverviewCard,
} from "../../../../components/OverviewCard";
import {
  jobBudgetLabel,
  seekerAccountStatus,
  seekerPendingReason,
  useAdminSeekerJobsQuery,
  useAdminSeekerQuery,
  type AdminJob,
  type AdminSeeker,
} from "../../../../queries/admin";
import { formatUsPhone } from "../../../../utils/usPhone";
import CarePreferencesCard from "../../../client/pages/Review/sections/CarePreferencesCard";
import CareRecipientCard from "../../../client/pages/Review/sections/CareRecipientCard";
import {
  relationshipLabel,
  stateLabel,
} from "../../../client/pages/Review/labels";
import AdminPageHeader from "../../components/AdminPageHeader";
import { adminNotice } from "../../components/adminNotice";
import { JOB_STATUS_LABELS } from "../Jobs/jobDisplay";
import { jobPath, newJobPath } from "../Jobs/jobLinks";
import { ACCOUNT_TYPE_LABELS, PENDING_REASON_TEXT } from "./clientDisplay";
import {
  clientCareNeedsPath,
  CLIENTS_PATH,
  editClientPath,
} from "./clientLinks";
import {
  ClientLoadError,
  ClientLoading,
  ClientNotFound,
} from "./ClientPageStates";
import ClientStatusChip from "./ClientStatusChip";
import DeleteClientDialog from "./DeleteClientDialog";

const formatDateTime = (iso: string) => dayjs(iso).format("MMM D, YYYY h:mm A");
const formatDate = (iso: string) => dayjs(iso).format("MMM D, YYYY");

/** Account holder, contact and account facts. */
const AccountCard = ({ seeker }: { seeker: AdminSeeker }) => {
  const { registrant, careRecipient } = seeker.onboarding;
  return (
    <OverviewCard title="Account" editTo={editClientPath(seeker.id)}>
      <Stack spacing={1}>
        <DetailRow label="Name" value={`${seeker.name} ${seeker.surname}`} />
        <DetailRow
          label="Email"
          value={
            <Box component="span" sx={{ overflowWrap: "anywhere" }}>
              {seeker.email}
            </Box>
          }
        />
        <DetailRow
          label="Phone"
          value={seeker.phone ? formatUsPhone(seeker.phone) : null}
        />
        <DetailRow
          label="Account"
          value={ACCOUNT_TYPE_LABELS[seeker.onboarding.careFor]}
        />
        {registrant ? (
          <DetailRow
            label="Relationship"
            value={`${relationshipLabel(
              registrant.relationship,
              registrant.relationshipOther,
            )}${careRecipient ? ` of ${careRecipient.name}` : ""}`}
          />
        ) : null}
        <DetailRow
          label={seeker.onboarding.careFor === "self" ? "Lives in" : "Care in"}
          value={
            seeker.location
              ? `${seeker.location.city}, ${stateLabel(seeker.location.state)}`
              : null
          }
        />
        <DetailRow label="Joined" value={formatDateTime(seeker.createdAt)} />
        <DetailRow
          label="Last updated"
          value={formatDateTime(seeker.updatedAt)}
        />
        <DetailRow
          label="Client ID"
          value={
            <Typography
              component="span"
              variant="body2"
              sx={{ fontFamily: "monospace", wordBreak: "break-all" }}
            >
              {seeker.id}
            </Typography>
          }
        />
      </Stack>
    </OverviewCard>
  );
};

/** The steps of an on-behalf registration and when each was done. */
const RegistrationCard = ({ seeker }: { seeker: AdminSeeker }) => {
  const { careRecipient, carePreferences, completedAt, profileConfirmedAt } =
    seeker.onboarding;
  const steps: {
    label: string;
    doneAt: string | null;
    /** How the date reads (the API keeps only the last save of step 2). */
    datePrefix?: string;
    hint?: string;
  }[] = [
    { label: "Account holder", doneAt: seeker.createdAt },
    {
      label: "Person who needs care",
      doneAt: careRecipient?.updatedAt ?? null,
      datePrefix: "Last updated ",
    },
    {
      label: "Care needs",
      doneAt: carePreferences
        ? (completedAt ?? carePreferences.updatedAt)
        : null,
    },
    {
      label: "Confirmed by the client",
      doneAt: profileConfirmedAt,
      hint: "The client reviews and confirms their details in the client app.",
    },
  ];
  return (
    <OverviewCard
      title="Registration"
      description="Opened on behalf of someone else: four steps."
    >
      <List dense disablePadding>
        {steps.map((step) => (
          <ListItem key={step.label} disableGutters>
            <ListItemIcon sx={{ minWidth: 36 }}>
              {step.doneAt ? (
                <CheckCircleIcon color="success" fontSize="small" />
              ) : (
                <RadioButtonUncheckedIcon color="disabled" fontSize="small" />
              )}
            </ListItemIcon>
            <ListItemText
              primary={step.label}
              secondary={
                step.doneAt
                  ? `${step.datePrefix ?? ""}${formatDateTime(step.doneAt)}`
                  : (step.hint ?? "Not done yet")
              }
            />
          </ListItem>
        ))}
      </List>
    </OverviewCard>
  );
};

const JobRow = ({ job }: { job: AdminJob }) => (
  <Box
    sx={{
      py: 1.25,
      borderTop: 1,
      borderColor: "divider",
      "&:first-of-type": { borderTop: 0, pt: 0 },
    }}
  >
    <Stack
      direction="row"
      spacing={1}
      alignItems="flex-start"
      justifyContent="space-between"
    >
      <Box sx={{ minWidth: 0 }}>
        <MuiLink
          component={RouterLink}
          to={jobPath(job.jobId)}
          underline="hover"
          variant="body2"
          fontWeight={600}
        >
          {job.title}
        </MuiLink>
        <Typography variant="caption" color="text.secondary" component="div">
          Posted {formatDate(job.postedAt)} · {job.city}, {job.state} ·{" "}
          {jobBudgetLabel(job)}
          {job.caregiver ? ` · Caregiver: ${job.caregiver.name}` : ""}
        </Typography>
      </Box>
      <Stack spacing={0.5} alignItems="flex-end" flexShrink={0}>
        <Chip
          size="small"
          variant="outlined"
          label={JOB_STATUS_LABELS[job.status]}
        />
        {job.closureRequest?.state === "pending" ? (
          <Chip size="small" color="warning" label="Closure requested" />
        ) : null}
      </Stack>
    </Stack>
  </Box>
);

/** The client's jobs, newest first. */
const JobsCard = ({ seeker }: { seeker: AdminSeeker }) => {
  const jobsQuery = useAdminSeekerJobsQuery(seeker.id);
  const jobs = jobsQuery.data ?? [];
  return (
    <OverviewCard
      title="Jobs"
      description={
        seeker.jobs.total === 0
          ? undefined
          : `${seeker.jobs.active} in progress · ${seeker.jobs.finished} finished`
      }
    >
      {seekerPendingReason(seeker) === null ? (
        <Box>
          <Button
            component={RouterLink}
            to={newJobPath(seeker.id)}
            size="small"
            variant="outlined"
            startIcon={<AddIcon />}
          >
            Post a job
          </Button>
        </Box>
      ) : null}
      {jobsQuery.isLoading ? (
        <Typography variant="body2" color="text.secondary">
          Loading…
        </Typography>
      ) : jobsQuery.isError ? (
        <Alert severity="error">Could not load the jobs.</Alert>
      ) : jobs.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {seekerPendingReason(seeker)
            ? "No jobs yet. The client can post jobs once the registration is confirmed."
            : "No jobs yet."}
        </Typography>
      ) : (
        <Box>
          {jobs.map((job) => (
            <JobRow key={job.jobId} job={job} />
          ))}
        </Box>
      )}
    </OverviewCard>
  );
};

const ClientDetails = ({ seeker }: { seeker: AdminSeeker }) => {
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const fullName = `${seeker.name} ${seeker.surname}`;
  const pendingReason = seekerPendingReason(seeker);
  const { careFor, careRecipient, carePreferences } = seeker.onboarding;
  const onBehalf = careFor === "other";

  return (
    <Stack spacing={3}>
      <AdminPageHeader
        back={{ to: CLIENTS_PATH, label: "Clients" }}
        title={fullName}
        subtitle={
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
          >
            <ClientStatusChip status={seekerAccountStatus(seeker)} />
            <Typography variant="body2">
              {ACCOUNT_TYPE_LABELS[careFor]}
              {careRecipient
                ? ` · ${careRecipient.name} ${careRecipient.surname}`
                : ""}
            </Typography>
          </Stack>
        }
        actions={
          <>
            <Button
              component={RouterLink}
              to={editClientPath(seeker.id)}
              variant="outlined"
              startIcon={<EditOutlinedIcon />}
            >
              Edit
            </Button>
            <Button
              variant="outlined"
              color="error"
              startIcon={<DeleteOutlineIcon />}
              onClick={() => setDeleting(true)}
            >
              Delete
            </Button>
          </>
        }
      />

      {pendingReason ? (
        <Alert
          severity="warning"
          action={
            !careRecipient ? (
              <Button
                component={RouterLink}
                to={editClientPath(seeker.id)}
                color="inherit"
                size="small"
              >
                Add person
              </Button>
            ) : !carePreferences ? (
              <Button
                component={RouterLink}
                to={clientCareNeedsPath(seeker.id)}
                color="inherit"
                size="small"
              >
                Add care needs
              </Button>
            ) : undefined
          }
        >
          <AlertTitle>{PENDING_REASON_TEXT[pendingReason].title}</AlertTitle>
          {PENDING_REASON_TEXT[pendingReason].text}
        </Alert>
      ) : null}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: onBehalf ? 5 : 6 }}>
          <Stack spacing={2}>
            <AccountCard seeker={seeker} />
            {onBehalf ? <RegistrationCard seeker={seeker} /> : null}
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, lg: onBehalf ? 7 : 6 }}>
          <Stack spacing={2}>
            {onBehalf ? (
              careRecipient ? (
                <CareRecipientCard
                  recipient={careRecipient}
                  onEdit={() => navigate(editClientPath(seeker.id))}
                />
              ) : (
                <OverviewCard title="Who needs care">
                  <MissingSection
                    text="The person who needs care has not been added yet."
                    to={editClientPath(seeker.id)}
                  />
                </OverviewCard>
              )
            ) : null}
            {!onBehalf ? <JobsCard seeker={seeker} /> : null}
          </Stack>
        </Grid>
        {onBehalf ? (
          <Grid size={12}>
            {carePreferences ? (
              <CarePreferencesCard
                preferences={carePreferences}
                onEdit={() => navigate(clientCareNeedsPath(seeker.id))}
              />
            ) : (
              <OverviewCard title="Care needs & preferences">
                {careRecipient ? (
                  <MissingSection
                    text="No care needs yet."
                    to={clientCareNeedsPath(seeker.id)}
                  />
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Care needs can be added once the person who needs care is
                    known.
                  </Typography>
                )}
              </OverviewCard>
            )}
          </Grid>
        ) : null}
        {onBehalf ? (
          <Grid size={12}>
            <JobsCard seeker={seeker} />
          </Grid>
        ) : null}
      </Grid>

      <DeleteClientDialog
        seeker={deleting ? seeker : null}
        onClose={() => setDeleting(false)}
        onDeleted={() =>
          navigate(CLIENTS_PATH, {
            replace: true,
            state: adminNotice(`${fullName}’s account was deleted.`),
          })
        }
      />
    </Stack>
  );
};

/** `/clients/:clientId` */
const ClientDetailsPage = () => {
  const { clientId = "" } = useParams();
  const query = useAdminSeekerQuery(clientId);

  if (query.isLoading) return <ClientLoading />;
  if (query.isError) return <ClientLoadError onRetry={() => query.refetch()} />;
  if (!query.data) return <ClientNotFound />;
  return <ClientDetails seeker={query.data} />;
};

export default ClientDetailsPage;
