import { useMemo, useState } from "react";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import LinkIcon from "@mui/icons-material/Link";
import PaidOutlinedIcon from "@mui/icons-material/PaidOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import ScheduleOutlinedIcon from "@mui/icons-material/ScheduleOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Skeleton,
  Snackbar,
  Stack,
  Typography,
  useMediaQuery,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import { useTheme } from "@mui/material/styles";
import dayjs from "dayjs";
import type { ReactNode } from "react";
import { Link as RouterLink, useLocation, useParams } from "react-router-dom";
import {
  isProviderJobId,
  useProviderApplicationQuery,
  useProviderOpenJobQuery,
  useProviderOverviewQuery,
  type JobApplication,
  type ProviderOpenJob,
} from "../../../../queries/provider";
import { formatCents, formatClock } from "../../../../utils/formatters";
import { ProviderEmptyState, ProviderErrorAlert } from "../../components";
import {
  languageLabels,
  qualificationLabels,
  taskLabels,
} from "../Overview/labels";
import {
  FREQUENCY_LABELS,
  durationLabel,
  genderPreferenceLabel,
  homeAccessLabels,
  hourlyEquivalentLabel,
  hoursLabel,
  jobHighlights,
  payLabel,
  plural,
  postedLabel,
  scheduleByDay,
  scheduleLabel,
  startLabel,
} from "../OpenJobs/openJobDisplay";
import ApplyToJobDialog from "./ApplyToJobDialog";
import CancelApplicationDialog from "./CancelApplicationDialog";
import JobFitPanel from "./JobFitPanel";
import { jobFit } from "./jobFit";
import {
  openJobsListPath,
  providerJobPath,
  type JobPageLocationState,
} from "./jobLinks";

const panelSx = {
  p: { xs: 2.5, md: 3 },
  borderRadius: 3,
  border: "1px solid",
  borderColor: "divider",
} as const;

const pill = {
  borderRadius: 999,
  textTransform: "none",
  fontWeight: 700,
} as const;

const Section = ({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) => (
  <Paper elevation={0} component="section" aria-labelledby={id} sx={panelSx}>
    <Typography id={id} variant="h6" component="h2" fontWeight={700} mb={1.5}>
      {title}
    </Typography>
    {children}
  </Paper>
);

const DetailRow = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <Box
    sx={{
      display: "grid",
      gridTemplateColumns: { xs: "1fr", sm: "200px 1fr" },
      columnGap: 2,
      rowGap: 0.25,
      py: 0.75,
      "& + &": { borderTop: "1px solid", borderColor: "divider" },
    }}
  >
    <Typography variant="body2" color="text.secondary">
      {label}
    </Typography>
    <Box>{children}</Box>
  </Box>
);

const Text = ({ children }: { children: ReactNode }) => (
  <Typography variant="body2">{children}</Typography>
);

const KeyFact = ({
  icon,
  label,
  value,
  hint,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint?: string | null;
}) => (
  <Stack direction="row" spacing={1} alignItems="flex-start">
    <Box sx={{ color: "primary.main", mt: 0.25, display: "flex" }}>{icon}</Box>
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" component="p">
        {label}
      </Typography>
      <Typography variant="body1" fontWeight={700}>
        {value}
      </Typography>
      {hint ? (
        <Typography variant="caption" color="text.secondary" component="p">
          {hint}
        </Typography>
      ) : null}
    </Box>
  </Stack>
);

/** Title, place, schedule, the key facts and the family's description. */
const JobHeader = ({ job }: { job: ProviderOpenJob }) => {
  const { details } = job;
  return (
    <Paper elevation={0} sx={panelSx}>
      <Stack spacing={2}>
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          justifyContent="space-between"
          flexWrap="wrap"
          useFlexGap
        >
          <Chip
            label={FREQUENCY_LABELS[details.careFrequency]}
            size="small"
            color={
              details.careFrequency === "one_time" ? "secondary" : "primary"
            }
            variant="outlined"
            sx={{ fontWeight: 600 }}
          />
          <Typography variant="body2" color="text.secondary">
            {postedLabel(job.postedAt)}
          </Typography>
        </Stack>

        <Box>
          <Typography
            variant="h4"
            component="h1"
            fontWeight={700}
            sx={{ fontSize: { xs: "1.6rem", md: "2.125rem" } }}
          >
            {job.title}
          </Typography>
          <Stack
            direction="row"
            spacing={2}
            mt={1}
            flexWrap="wrap"
            useFlexGap
            color="text.secondary"
          >
            <Stack direction="row" spacing={0.5} alignItems="center">
              <PlaceOutlinedIcon fontSize="small" />
              <Typography variant="body2">
                {job.city}, {job.state} {job.postalCode}
              </Typography>
            </Stack>
            <Stack direction="row" spacing={0.5} alignItems="center">
              <ScheduleOutlinedIcon fontSize="small" />
              <Typography variant="body2">{scheduleLabel(job)}</Typography>
            </Stack>
          </Stack>
        </Box>

        <Grid
          container
          spacing={2}
          sx={{ bgcolor: "action.hover", borderRadius: 2, p: 2, m: 0 }}
        >
          <Grid size={{ xs: 12, sm: 4 }}>
            <KeyFact
              icon={<PaidOutlinedIcon fontSize="small" />}
              label="Pay"
              value={payLabel(job)}
              hint={hourlyEquivalentLabel(job)}
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 4 }}>
            <KeyFact
              icon={<AccessTimeOutlinedIcon fontSize="small" />}
              label="Hours"
              value={hoursLabel(job)}
            />
          </Grid>
          <Grid size={{ xs: 6, sm: 4 }}>
            <KeyFact
              icon={<EventOutlinedIcon fontSize="small" />}
              label="Start"
              value={startLabel(job)}
              hint={durationLabel(details)}
            />
          </Grid>
        </Grid>

        <Box>
          <Typography variant="subtitle2" fontWeight={700} gutterBottom>
            About the job
          </Typography>
          <Typography sx={{ whiteSpace: "pre-line" }}>
            {job.description}
          </Typography>
        </Box>
      </Stack>
    </Paper>
  );
};

/** The care details, one section at a time. */
const JobDetailsSections = ({ job }: { job: ProviderOpenJob }) => {
  const { details } = job;
  const { visit, recurring } = details;
  const highlights = jobHighlights(details);
  const wanted = details.caregiverPreferences;
  const gender = genderPreferenceLabel(wanted.gender);
  const duration = durationLabel(details);
  const days = scheduleByDay(details);
  const homeRows = [
    details.petsInHome ? (
      <DetailRow key="pets" label="Pets">
        <Text>There are pets in the home.</Text>
      </DetailRow>
    ) : null,
    details.homeAccessibility.length > 0 ? (
      <DetailRow key="access" label="Access">
        <Text>{homeAccessLabels(details.homeAccessibility).join(", ")}</Text>
      </DetailRow>
    ) : null,
    details.specialRequirements ? (
      <DetailRow key="instructions" label="Care instructions">
        <Text>{details.specialRequirements}</Text>
      </DetailRow>
    ) : null,
  ].filter(Boolean);

  return (
    <>
      <Section id="job-care-title" title="Care needed">
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75}>
          {taskLabels(details.careTasks).map((task) => (
            <Chip key={task} label={task} />
          ))}
        </Stack>
        {highlights.length > 0 ? (
          <Stack
            direction="row"
            flexWrap="wrap"
            useFlexGap
            spacing={0.75}
            mt={1.5}
          >
            {highlights.map((highlight) => (
              <Chip
                key={highlight}
                label={highlight}
                color="warning"
                variant="outlined"
              />
            ))}
          </Stack>
        ) : null}
      </Section>

      <Section id="job-schedule-title" title="Schedule">
        {details.careFrequency === "one_time" ? (
          <>
            <DetailRow label="Date">
              <Text>
                {visit
                  ? dayjs(visit.date).format("dddd, MMMM D, YYYY")
                  : "To be agreed"}
              </Text>
            </DetailRow>
            {visit ? (
              <DetailRow label="Time">
                <Text>
                  {formatClock(visit.startTime)} – {formatClock(visit.endTime)}{" "}
                  ({hoursLabel(job).replace(" visit", "")})
                </Text>
              </DetailRow>
            ) : null}
            {visit?.notes ? (
              <DetailRow label="Visit notes">
                <Text>{visit.notes}</Text>
              </DetailRow>
            ) : null}
          </>
        ) : (
          <>
            <DetailRow label="How often">
              <Text>
                {FREQUENCY_LABELS[details.careFrequency]}
                {recurring?.hoursPerWeek
                  ? ` · about ${recurring.hoursPerWeek} hours a week`
                  : ""}
              </Text>
            </DetailRow>
            {days.length > 0 ? (
              <DetailRow label="Days">
                {days.map(({ day, hours }) => (
                  <Text key={day}>
                    {day}: {hours}
                  </Text>
                ))}
              </DetailRow>
            ) : null}
            <DetailRow label="Start">
              <Text>{startLabel(job)}</Text>
            </DetailRow>
            {duration ? (
              <DetailRow label="Length">
                <Text>{duration}</Text>
              </DetailRow>
            ) : null}
            {recurring?.needsLiveInCare ? (
              <DetailRow label="Live-in">
                <Text>The caregiver lives in the home.</Text>
              </DetailRow>
            ) : null}
            {recurring?.needsEmergencyCover ? (
              <DetailRow label="Emergency cover">
                <Text>The family may call at short notice.</Text>
              </DetailRow>
            ) : null}
          </>
        )}
        {details.scheduleFlexible ? (
          <DetailRow label="Flexibility">
            <Text>The family is flexible on days and times.</Text>
          </DetailRow>
        ) : null}
      </Section>

      <Section id="job-requirements-title" title="Caregiver requirements">
        <DetailRow label="Qualifications">
          <Text>
            {wanted.requiredQualifications.length > 0
              ? qualificationLabels(wanted.requiredQualifications).join(", ")
              : "None required"}
          </Text>
        </DetailRow>
        <DetailRow label="Experience">
          <Text>
            {wanted.minYearsExperience
              ? `At least ${plural(wanted.minYearsExperience, "year")}`
              : "No minimum"}
          </Text>
        </DetailRow>
        <DetailRow label="Language">
          <Text>
            {wanted.language
              ? languageLabels([wanted.language]).join(", ")
              : "No preference"}
          </Text>
        </DetailRow>
        <DetailRow label="Caregiver">
          <Text>{gender ?? "No preference"}</Text>
        </DetailRow>
        {details.requiresCaregiverVehicle ||
        details.requiresWheelchairAccessibleVehicle ? (
          <DetailRow label="Transportation">
            {details.requiresCaregiverVehicle ? (
              <Text>Driving is part of the job — a car is needed.</Text>
            ) : null}
            {details.requiresWheelchairAccessibleVehicle ? (
              <Text>The vehicle must be wheelchair accessible.</Text>
            ) : null}
          </DetailRow>
        ) : null}
        {wanted.culturalConsiderations ? (
          <DetailRow label="Cultural considerations">
            <Text>{wanted.culturalConsiderations}</Text>
          </DetailRow>
        ) : null}
      </Section>

      {homeRows.length > 0 ? (
        <Section id="job-home-title" title="The home">
          {homeRows}
        </Section>
      ) : null}
    </>
  );
};

const dayLabel = (iso: string): string => dayjs(iso).format("MMM D, YYYY");

/** "$35 / hour", "$140 for the visit", "$130 per visit" — the rate the
 * provider proposed, in the job's own pay unit (it carries no unit itself). */
const proposedRateLabel = (
  job: ProviderOpenJob,
  proposedRateCents: number,
): string => {
  const unit =
    job.details.budget.paymentType === "hourly"
      ? "/ hour"
      : job.details.careFrequency === "one_time"
        ? "for the visit"
        : "per visit";
  return `${formatCents(proposedRateCents)} ${unit}`;
};

/** What was submitted: the message, proposed rate and start date, as sent. */
const SubmittedApplication = ({
  job,
  application,
}: {
  job: ProviderOpenJob;
  application: JobApplication;
}) => (
  <Stack spacing={1} sx={{ bgcolor: "action.hover", borderRadius: 2, p: 1.5 }}>
    <Box>
      <Typography variant="caption" color="text.secondary" component="p">
        Your message
      </Typography>
      <Typography variant="body2" sx={{ whiteSpace: "pre-line" }}>
        {application.message}
      </Typography>
    </Box>
    <Stack direction="row" spacing={3} flexWrap="wrap" useFlexGap>
      <Box>
        <Typography variant="caption" color="text.secondary" component="p">
          Your rate
        </Typography>
        <Typography variant="body2" fontWeight={600}>
          {application.proposedRateCents === null
            ? "Accepted the posted pay"
            : proposedRateLabel(job, application.proposedRateCents)}
        </Typography>
      </Box>
      <Box>
        <Typography variant="caption" color="text.secondary" component="p">
          Your start date
        </Typography>
        <Typography variant="body2" fontWeight={600}>
          {application.availableFrom
            ? dayjs(application.availableFrom).format("MMM D, YYYY")
            : "As soon as possible"}
        </Typography>
      </Box>
    </Stack>
  </Stack>
);

/** Pay at a glance and the actions: apply / cancel, copy the link. */
const ApplyCard = ({
  job,
  application,
  applicationLoading,
  applicationError,
  onRetryApplication,
  onApply,
  onCancel,
  onCopyLink,
}: {
  job: ProviderOpenJob;
  application: JobApplication | null | undefined;
  applicationLoading: boolean;
  /**
   * The application status could not be loaded. "Apply" is not offered
   * then — the provider may already have applied.
   */
  applicationError: string | null;
  onRetryApplication: () => void;
  onApply: () => void;
  onCancel: () => void;
  onCopyLink: () => void;
}) => {
  const equivalent = hourlyEquivalentLabel(job);
  const [showSubmitted, setShowSubmitted] = useState(false);
  const applied = application?.status === "applied";

  return (
    <Paper elevation={0} sx={panelSx}>
      <Stack spacing={2}>
        <Box>
          <Typography variant="h5" component="p" fontWeight={700}>
            {payLabel(job)}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {[equivalent, hoursLabel(job)].filter(Boolean).join(" · ")}
          </Typography>
        </Box>

        {applicationLoading ? (
          <Skeleton variant="rounded" height={42} />
        ) : applicationError ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={onRetryApplication}>
                Retry
              </Button>
            }
          >
            {applicationError}
          </Alert>
        ) : applied && application ? (
          <Stack spacing={1.5}>
            <Alert
              icon={<CheckCircleOutlinedIcon fontSize="inherit" />}
              severity="success"
            >
              You applied on {dayLabel(application.submittedAt)}.
            </Alert>
            <Button
              size="small"
              onClick={() => setShowSubmitted((current) => !current)}
              sx={{
                textTransform: "none",
                fontWeight: 700,
                alignSelf: "flex-start",
                ml: -1,
              }}
            >
              {showSubmitted
                ? "Hide your application"
                : "View your application"}
            </Button>
            {showSubmitted ? (
              <SubmittedApplication job={job} application={application} />
            ) : null}
            <Button
              variant="outlined"
              color="error"
              fullWidth
              onClick={onCancel}
              sx={pill}
            >
              Withdraw application
            </Button>
          </Stack>
        ) : (
          <Stack spacing={1}>
            <Button
              variant="contained"
              size="large"
              fullWidth
              startIcon={<SendOutlinedIcon />}
              onClick={onApply}
              sx={pill}
            >
              Apply to job
            </Button>
            {application?.status === "cancelled" ? (
              <Typography variant="caption" color="text.secondary">
                You withdrew your application on{" "}
                {dayLabel(application.cancelledAt ?? application.updatedAt)}.
                You can apply again.
              </Typography>
            ) : null}
          </Stack>
        )}

        <Button
          variant="outlined"
          fullWidth
          startIcon={<LinkIcon />}
          onClick={onCopyLink}
          sx={pill}
        >
          Copy job link
        </Button>
        <Typography variant="caption" color="text.secondary">
          {postedLabel(job.postedAt)} · Job ID{" "}
          <Box component="span" fontFamily="monospace">
            {job.jobId}
          </Box>
        </Typography>
      </Stack>
    </Paper>
  );
};

const LoadingJob = () => (
  <Stack spacing={2} role="status" aria-label="Loading the job">
    <Paper elevation={0} sx={panelSx}>
      <Stack spacing={1.5}>
        <Skeleton variant="rounded" width={110} height={24} />
        <Skeleton variant="text" width="75%" height={44} />
        <Skeleton variant="text" width="45%" />
        <Skeleton variant="rounded" height={72} />
        <Skeleton variant="text" />
        <Skeleton variant="text" width="90%" />
      </Stack>
    </Paper>
    <Skeleton variant="rounded" height={140} sx={{ borderRadius: 3 }} />
  </Stack>
);

/**
 * `/jobs/:jobId` — one open job as a caregiver sees it: the post (what,
 * when, pay, requirements, the home), how it fits the provider's own
 * profile and work preferences (`jobFit.ts`), and the actions. Addressed by
 * the public job id, so it can be opened in a new tab or shared. The post
 * comes from `GET /provider/jobs/:jobId` (sample data in a demo); applying
 * is still a demo-only mock (`queries/provider/applications.ts`).
 */
const ProviderJobPage = () => {
  const theme = useTheme();
  const isWide = useMediaQuery(theme.breakpoints.up("lg"));
  const { jobId = "" } = useParams();
  const location = useLocation();
  const backTo = openJobsListPath(location.state as JobPageLocationState);
  const validId = isProviderJobId(jobId);
  const [message, setMessage] = useState<string | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const jobQuery = useProviderOpenJobQuery(jobId, { enabled: validId });
  const overviewQuery = useProviderOverviewQuery();
  const applicationQuery = useProviderApplicationQuery(jobId, {
    enabled: validId,
  });
  const job = jobQuery.data ?? null;
  const overview = overviewQuery.data;
  const application: JobApplication | null | undefined = applicationQuery.data;

  const fit = useMemo(
    () =>
      job && overview?.serviceProfile && overview.workPreferences
        ? jobFit(job, {
            gender: overview.profile.gender,
            serviceProfile: overview.serviceProfile,
            workPreferences: overview.workPreferences,
          })
        : null,
    [job, overview],
  );

  /** A dialog finished (done, or refused because the page was stale). */
  const handleDialogDone = (done: string) => {
    setApplyOpen(false);
    setCancelOpen(false);
    setMessage(done);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}${providerJobPath(jobId)}`,
      );
      setMessage("Job link copied.");
    } catch {
      setMessage("Could not copy the link — copy it from the address bar.");
    }
  };

  const backLink = (
    <Box>
      <Button
        component={RouterLink}
        to={backTo}
        startIcon={<ArrowBackIcon />}
        sx={{ textTransform: "none", fontWeight: 700, ml: -1 }}
      >
        Open jobs
      </Button>
    </Box>
  );

  let content: ReactNode;
  if (!validId || jobQuery.data === null) {
    content = (
      <ProviderEmptyState
        title="This job is no longer open"
        description="The family may have found a caregiver or paused the post. Have a look at the other open jobs."
        action={
          <Button
            component={RouterLink}
            to={backTo}
            variant="outlined"
            sx={pill}
          >
            See open jobs
          </Button>
        }
      />
    );
  } else if (jobQuery.isError) {
    content = (
      <ProviderErrorAlert
        message={jobQuery.error.message || "Could not load the job."}
        onRetry={() => void jobQuery.refetch()}
      />
    );
  } else if (!job) {
    content = <LoadingJob />;
  } else {
    const apply = (
      <ApplyCard
        job={job}
        application={application}
        applicationLoading={applicationQuery.isLoading}
        applicationError={
          applicationQuery.isError
            ? applicationQuery.error.message ||
              "Could not load your application."
            : null
        }
        onRetryApplication={() => void applicationQuery.refetch()}
        onApply={() => setApplyOpen(true)}
        onCancel={() => setCancelOpen(true)}
        onCopyLink={() => void copyLink()}
      />
    );
    const fitPanel = fit ? <JobFitPanel fit={fit} /> : null;
    content = isWide ? (
      <Stack direction="row" spacing={2} alignItems="flex-start">
        <Stack spacing={2} sx={{ flex: 1, minWidth: 0 }}>
          <JobHeader job={job} />
          <JobDetailsSections job={job} />
        </Stack>
        <Stack
          spacing={2}
          component="aside"
          aria-label="Apply and fit"
          sx={{
            width: 360,
            flexShrink: 0,
            position: "sticky",
            top: 16,
            maxHeight: "calc(100vh - 32px)",
            overflowY: "auto",
          }}
        >
          {apply}
          {fitPanel}
        </Stack>
      </Stack>
    ) : (
      <Stack spacing={2}>
        <JobHeader job={job} />
        {apply}
        {fitPanel}
        <JobDetailsSections job={job} />
        {/* Same state as the side card: nothing until the status is known. */}
        {applicationQuery.isLoading ||
        applicationQuery.isError ? null : application?.status === "applied" ? (
          <Button
            variant="outlined"
            color="error"
            size="large"
            onClick={() => setCancelOpen(true)}
            sx={pill}
          >
            Withdraw application
          </Button>
        ) : (
          <Button
            variant="contained"
            size="large"
            startIcon={<SendOutlinedIcon />}
            onClick={() => setApplyOpen(true)}
            sx={pill}
          >
            Apply to job
          </Button>
        )}
      </Stack>
    );
  }

  return (
    <Stack spacing={1.5}>
      {backLink}
      {content}
      {applyOpen && job ? (
        <ApplyToJobDialog
          job={job}
          onClose={() => setApplyOpen(false)}
          onDone={handleDialogDone}
        />
      ) : null}
      {cancelOpen && job ? (
        <CancelApplicationDialog
          job={job}
          onClose={() => setCancelOpen(false)}
          onDone={handleDialogDone}
        />
      ) : null}
      <Snackbar
        open={message !== null}
        autoHideDuration={4000}
        onClose={() => setMessage(null)}
        message={message}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        // Above the bottom navigation on phones.
        sx={{ bottom: { xs: 80, md: 24 } }}
      />
    </Stack>
  );
};

export default ProviderJobPage;
