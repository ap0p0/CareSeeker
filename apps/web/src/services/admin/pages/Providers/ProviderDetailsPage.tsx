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
  LinearProgress,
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
  providerAccountStatus,
  useAdminProviderJobsQuery,
  useAdminProviderQuery,
  type AdminJob,
  type AdminProvider,
} from "../../../../queries/admin";
import { formatFileSize } from "../../../provider/pages/Register/documentOptions";
import { documentCategoryLabel } from "../../../provider/pages/Overview/labels";
import AvailabilityCard from "../../../provider/pages/Overview/sections/AvailabilityCard";
import CompensationTravelCard from "../../../provider/pages/Overview/sections/CompensationTravelCard";
import ProfileSummaryCard from "../../../provider/pages/Overview/sections/ProfileSummaryCard";
import ServicesCard from "../../../provider/pages/Overview/sections/ServicesCard";
import AdminPageHeader from "../../components/AdminPageHeader";
import { adminNotice } from "../../components/adminNotice";
import { JOB_STATUS_LABELS } from "../Jobs/jobDisplay";
import { jobPath } from "../Jobs/jobLinks";
import DeleteProviderDialog from "./DeleteProviderDialog";
import { ACCOUNT_STATUS_TEXT, VERIFICATION_META } from "./providerDisplay";
import {
  editProviderPath,
  providerAvailabilityPath,
  providerServicesPath,
  PROVIDERS_PATH,
} from "./providerLinks";
import {
  ProviderLoadError,
  ProviderLoading,
  ProviderNotFound,
} from "./ProviderPageStates";
import ProviderVerificationChip from "./ProviderVerificationChip";

const formatDateTime = (iso: string) => dayjs(iso).format("MMM D, YYYY h:mm A");
const formatDate = (iso: string) => dayjs(iso).format("MMM D, YYYY");

/** Verification, reviews, onboarding progress and account facts. */
const AccountCard = ({ provider }: { provider: AdminProvider }) => {
  const { profile, onboarding, completion } = provider;
  const steps: {
    label: string;
    done?: boolean;
    doneAt?: string | null;
    hint?: string;
  }[] = [
    { label: "Personal information", doneAt: profile.createdAt },
    {
      label: "Services & job interests",
      doneAt: provider.serviceProfile?.updatedAt ?? null,
    },
    {
      label: "Documents",
      done: onboarding.documentsCount > 0,
      hint:
        onboarding.documentsCount > 0
          ? `${onboarding.documentsCount} uploaded`
          : "None uploaded",
    },
    {
      label: "Availability & work preferences",
      doneAt: provider.workPreferences?.updatedAt ?? null,
    },
    {
      label: "Confirmed by the provider",
      doneAt: onboarding.profileConfirmedAt,
      hint: "The provider reviews and confirms their profile in the provider app.",
    },
  ];

  return (
    <OverviewCard title="Account" onEdit={undefined}>
      <Stack spacing={1}>
        <DetailRow
          label="Verification"
          value={
            <ProviderVerificationChip status={provider.verificationStatus} />
          }
        />
        <DetailRow
          label="Reviews"
          value={
            provider.rating === null
              ? "No reviews yet"
              : `${provider.rating.toFixed(1)} / 5 · ${provider.reviewCount} ${
                  provider.reviewCount === 1 ? "review" : "reviews"
                }`
          }
        />
        <DetailRow label="Joined" value={formatDateTime(profile.createdAt)} />
        <DetailRow
          label="Last updated"
          value={formatDateTime(profile.updatedAt)}
        />
        <DetailRow
          label="Provider ID"
          value={
            <Typography
              component="span"
              variant="body2"
              sx={{ fontFamily: "monospace", wordBreak: "break-all" }}
            >
              {profile.id}
            </Typography>
          }
        />
      </Stack>

      <Box>
        <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
          <Typography variant="subtitle2">Profile completion</Typography>
          <Typography variant="subtitle2">{completion.percentage}%</Typography>
        </Stack>
        <LinearProgress
          variant="determinate"
          value={completion.percentage}
          aria-label="Profile completion"
          sx={{ height: 10, borderRadius: 999 }}
        />
      </Box>

      <List dense disablePadding>
        {steps.map((step) => (
          <ListItem key={step.label} disableGutters>
            <ListItemIcon sx={{ minWidth: 36 }}>
              {(step.done ?? step.doneAt !== null) ? (
                <CheckCircleIcon color="success" fontSize="small" />
              ) : (
                <RadioButtonUncheckedIcon color="disabled" fontSize="small" />
              )}
            </ListItemIcon>
            <ListItemText
              primary={step.label}
              secondary={
                step.doneAt
                  ? `Last updated ${formatDateTime(step.doneAt)}`
                  : (step.hint ?? "Not done yet")
              }
            />
          </ListItem>
        ))}
      </List>
    </OverviewCard>
  );
};

/**
 * Uploaded documents. Only what the provider app stores about them: the
 * files themselves are fetched through an authenticated provider endpoint,
 * which the admin app does not use yet.
 */
const AdminDocumentsCard = ({ provider }: { provider: AdminProvider }) => (
  <OverviewCard
    title="Documents"
    description="CV, certificates, references and licenses the provider uploaded."
  >
    {provider.documents.length === 0 ? (
      <Typography variant="body2" color="text.secondary">
        No documents uploaded yet. Providers add them in the provider app.
      </Typography>
    ) : (
      <List dense disablePadding>
        {provider.documents.map((document) => (
          <ListItem key={document.id} disableGutters>
            <ListItemText
              primary={document.originalFilename}
              secondary={`${documentCategoryLabel(document.category)} · ${formatFileSize(
                document.sizeBytes,
              )} · ${formatDate(document.createdAt)}`}
            />
          </ListItem>
        ))}
      </List>
    )}
  </OverviewCard>
);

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
          {job.seeker.name} {job.seeker.surname} · {job.city}, {job.state} ·{" "}
          {jobBudgetLabel(job)} · posted {formatDate(job.postedAt)}
        </Typography>
      </Box>
      <Chip
        size="small"
        variant="outlined"
        label={JOB_STATUS_LABELS[job.status]}
        sx={{ flexShrink: 0 }}
      />
    </Stack>
  </Box>
);

/** The jobs they are hired on, hold an offer for, or finished. */
const JobsCard = ({ provider }: { provider: AdminProvider }) => {
  const jobsQuery = useAdminProviderJobsQuery(provider.profile.id);
  const jobs = jobsQuery.data ?? [];
  return (
    <OverviewCard
      title="Jobs"
      description={
        provider.jobs.total === 0
          ? undefined
          : `${provider.jobs.active} in progress · ${provider.jobs.finished} finished`
      }
    >
      {jobsQuery.isLoading ? (
        <Typography variant="body2" color="text.secondary">
          Loading…
        </Typography>
      ) : jobsQuery.isError ? (
        <Alert severity="error">Could not load the jobs.</Alert>
      ) : jobs.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {provider.verificationStatus === "approved"
            ? "No jobs yet."
            : "No jobs yet. Providers are matched with families once they are approved."}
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

const ProviderDetails = ({ provider }: { provider: AdminProvider }) => {
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const { profile, serviceProfile, workPreferences } = provider;
  const fullName = `${profile.name} ${profile.surname}`;
  const status = providerAccountStatus(provider);
  const statusText = ACCOUNT_STATUS_TEXT[status];
  const editPath = editProviderPath(profile.id);
  const servicesPath = providerServicesPath(profile.id);
  const availabilityPath = providerAvailabilityPath(profile.id);

  return (
    <Stack spacing={3}>
      <AdminPageHeader
        back={{ to: PROVIDERS_PATH, label: "Care providers" }}
        title={fullName}
        subtitle={
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
          >
            <ProviderVerificationChip status={provider.verificationStatus} />
            <Typography variant="body2">{profile.email}</Typography>
          </Stack>
        }
        actions={
          <>
            <Button
              component={RouterLink}
              to={editPath}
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

      {status !== "approved" ? (
        <Alert
          severity={status === "rejected" ? "error" : "warning"}
          action={
            status === "onboarding" ? (
              <Button
                component={RouterLink}
                to={serviceProfile ? availabilityPath : servicesPath}
                color="inherit"
                size="small"
              >
                {serviceProfile ? "Add availability" : "Add services"}
              </Button>
            ) : (
              <Button
                component={RouterLink}
                to={editPath}
                color="inherit"
                size="small"
              >
                {status === "awaiting_review" ? "Review" : "Change"}
              </Button>
            )
          }
        >
          <AlertTitle>{statusText.title}</AlertTitle>
          {statusText.text}
          {status === "awaiting_review" || status === "rejected"
            ? ` Verification is set on the edit page (currently “${VERIFICATION_META[provider.verificationStatus].label}”).`
            : ""}
        </Alert>
      ) : null}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Stack spacing={2}>
            <ProfileSummaryCard
              overview={provider}
              showCompletion={false}
              onEdit={() => navigate(editPath)}
            />
            {serviceProfile ? (
              <ServicesCard
                serviceProfile={serviceProfile}
                onEdit={() => navigate(servicesPath)}
              />
            ) : (
              <OverviewCard title="Services & job interests">
                <MissingSection
                  text="No services yet (onboarding step 2)."
                  to={servicesPath}
                />
              </OverviewCard>
            )}
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Stack spacing={2}>
            <AccountCard provider={provider} />
            {workPreferences ? (
              <>
                <AvailabilityCard
                  preferences={workPreferences}
                  onEdit={() => navigate(availabilityPath)}
                />
                <CompensationTravelCard
                  preferences={workPreferences}
                  onEdit={() => navigate(availabilityPath)}
                />
              </>
            ) : (
              <OverviewCard title="Availability">
                <MissingSection
                  text="No availability or work preferences yet (onboarding step 4)."
                  to={availabilityPath}
                />
              </OverviewCard>
            )}
            <AdminDocumentsCard provider={provider} />
          </Stack>
        </Grid>
        <Grid size={12}>
          <JobsCard provider={provider} />
        </Grid>
      </Grid>

      <DeleteProviderDialog
        provider={deleting ? provider : null}
        onClose={() => setDeleting(false)}
        onDeleted={() =>
          navigate(PROVIDERS_PATH, {
            replace: true,
            state: adminNotice(`${fullName}’s account was deleted.`),
          })
        }
      />
    </Stack>
  );
};

/** `/care-providers/:providerId` */
const ProviderDetailsPage = () => {
  const { providerId = "" } = useParams();
  const query = useAdminProviderQuery(providerId);

  if (query.isLoading) return <ProviderLoading />;
  if (query.isError) {
    return <ProviderLoadError onRetry={() => query.refetch()} />;
  }
  if (!query.data) return <ProviderNotFound />;
  return <ProviderDetails provider={query.data} />;
};

export default ProviderDetailsPage;
