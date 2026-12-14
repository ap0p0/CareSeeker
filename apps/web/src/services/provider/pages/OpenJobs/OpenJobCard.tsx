import { memo, useId, useState } from "react";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import PaidOutlinedIcon from "@mui/icons-material/PaidOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import ScheduleOutlinedIcon from "@mui/icons-material/ScheduleOutlined";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Collapse,
  Divider,
  Link,
  Stack,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import type { ProviderOpenJob } from "../../../../queries/provider";
import {
  languageLabels,
  qualificationLabels,
  taskLabels,
} from "../Overview/labels";
import { providerJobPath, useOpenJobLinkClick } from "../Job/jobLinks";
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
} from "./openJobDisplay";

/** Pay / hours / start: the three facts caregivers compare first. */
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
      <Typography variant="body2" fontWeight={700}>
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
      gridTemplateColumns: { xs: "1fr", sm: "180px 1fr" },
      columnGap: 2,
      rowGap: 0.25,
    }}
  >
    <Typography variant="body2" color="text.secondary">
      {label}
    </Typography>
    <Box>{children}</Box>
  </Box>
);

/**
 * One open job on the list: what the family needs, when, and what it pays.
 * "Show details" opens the full requirements. The street address is never
 * part of a job post — only the city and state are shown.
 */
const OpenJobCard = ({
  job,
  applied = false,
}: {
  job: ProviderOpenJob;
  /** Whether the signed-in provider has an active application to this job. */
  applied?: boolean;
}) => {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const { details } = job;
  const highlights = jobHighlights(details);
  const preferences = details.caregiverPreferences;
  const days = scheduleByDay(details);
  const duration = durationLabel(details);
  const gender = genderPreferenceLabel(preferences.gender);
  const jobPath = providerJobPath(job.jobId);
  const onJobLinkClick = useOpenJobLinkClick(job.jobId);

  return (
    <Card
      variant="outlined"
      component="article"
      aria-labelledby={`${detailsId}-title`}
      sx={{ borderRadius: 3 }}
    >
      <CardContent sx={{ p: { xs: 2.5, md: 3 }, "&:last-child": { pb: 2 } }}>
        <Stack spacing={1.5}>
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
            <Stack direction="row" spacing={1} alignItems="center">
              {applied ? (
                <Chip
                  icon={<CheckCircleOutlinedIcon />}
                  label="Applied"
                  size="small"
                  color="success"
                />
              ) : null}
              <Typography variant="caption" color="text.secondary">
                {postedLabel(job.postedAt)}
              </Typography>
            </Stack>
          </Stack>

          <Box>
            <Typography
              id={`${detailsId}-title`}
              variant="h6"
              component="h2"
              fontWeight={700}
              lineHeight={1.3}
            >
              <Link
                component={RouterLink}
                to={jobPath}
                onClick={onJobLinkClick}
                color="inherit"
                underline="hover"
              >
                {job.title}
              </Link>
            </Typography>
            <Stack
              direction="row"
              spacing={2}
              mt={0.5}
              flexWrap="wrap"
              useFlexGap
              color="text.secondary"
            >
              <Stack direction="row" spacing={0.5} alignItems="center">
                <PlaceOutlinedIcon fontSize="small" />
                <Typography variant="body2">
                  {job.city}, {job.state}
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
            sx={{ bgcolor: "action.hover", borderRadius: 2, p: 1.5, m: 0 }}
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
                hint={duration}
              />
            </Grid>
          </Grid>

          <Typography
            variant="body2"
            color="text.secondary"
            sx={
              expanded
                ? undefined
                : {
                    display: "-webkit-box",
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                  }
            }
          >
            {job.description}
          </Typography>

          <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75}>
            {taskLabels(details.careTasks).map((task) => (
              <Chip key={task} label={task} size="small" />
            ))}
            {highlights.map((highlight) => (
              <Chip
                key={highlight}
                label={highlight}
                size="small"
                color="warning"
                variant="outlined"
              />
            ))}
          </Stack>

          <Collapse in={expanded} id={`${detailsId}-details`}>
            <Stack spacing={1.25} pt={1}>
              <Divider />
              {details.careFrequency === "one_time" && details.visit?.notes ? (
                <DetailRow label="Visit notes">
                  <Typography variant="body2">{details.visit.notes}</Typography>
                </DetailRow>
              ) : null}
              {days.length > 0 ? (
                <DetailRow label="Schedule">
                  {days.map(({ day, hours }) => (
                    <Typography key={day} variant="body2">
                      {day}: {hours}
                    </Typography>
                  ))}
                </DetailRow>
              ) : null}
              {details.specialRequirements ? (
                <DetailRow label="Care instructions">
                  <Typography variant="body2">
                    {details.specialRequirements}
                  </Typography>
                </DetailRow>
              ) : null}
              {details.homeAccessibility.length > 0 ? (
                <DetailRow label="At the home">
                  <Typography variant="body2">
                    {homeAccessLabels(details.homeAccessibility).join(", ")}
                  </Typography>
                </DetailRow>
              ) : null}
              <DetailRow label="Qualifications">
                <Typography variant="body2">
                  {preferences.requiredQualifications.length > 0
                    ? qualificationLabels(
                        preferences.requiredQualifications,
                      ).join(", ")
                    : "None required"}
                </Typography>
              </DetailRow>
              <DetailRow label="Experience">
                <Typography variant="body2">
                  {preferences.minYearsExperience
                    ? `At least ${plural(preferences.minYearsExperience, "year")}`
                    : "No minimum"}
                </Typography>
              </DetailRow>
              {preferences.language ? (
                <DetailRow label="Language">
                  <Typography variant="body2">
                    {languageLabels([preferences.language]).join(", ")}
                  </Typography>
                </DetailRow>
              ) : null}
              {gender ? (
                <DetailRow label="Caregiver">
                  <Typography variant="body2">{gender}</Typography>
                </DetailRow>
              ) : null}
              <DetailRow label="Location">
                <Typography variant="body2">
                  {job.city}, {job.state} {job.postalCode}
                </Typography>
              </DetailRow>
              <DetailRow label="Job ID">
                <Typography variant="body2" fontFamily="monospace">
                  {job.jobId}
                </Typography>
              </DetailRow>
            </Stack>
          </Collapse>

          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            spacing={1}
          >
            <Button
              size="small"
              onClick={() => setExpanded((current) => !current)}
              aria-expanded={expanded}
              aria-controls={`${detailsId}-details`}
              endIcon={
                <ExpandMoreIcon
                  sx={{
                    transform: expanded ? "rotate(180deg)" : "none",
                    transition: "transform 150ms",
                  }}
                />
              }
              sx={{ textTransform: "none", fontWeight: 700, ml: -1 }}
            >
              {expanded ? "Hide details" : "Show details"}
            </Button>
            <Button
              size="small"
              variant="outlined"
              component={RouterLink}
              to={jobPath}
              onClick={onJobLinkClick}
              endIcon={<ArrowForwardIcon />}
              aria-label={`View job: ${job.title}`}
              sx={{ textTransform: "none", fontWeight: 700, borderRadius: 999 }}
            >
              View job
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
};

// Filters change often; a card only re-renders when its job does.
export default memo(OpenJobCard);
