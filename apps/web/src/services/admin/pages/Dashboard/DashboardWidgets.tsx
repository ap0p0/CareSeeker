import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import HandshakeOutlinedIcon from "@mui/icons-material/HandshakeOutlined";
import PersonAddAlt1OutlinedIcon from "@mui/icons-material/PersonAddAlt1Outlined";
import VolunteerActivismOutlinedIcon from "@mui/icons-material/VolunteerActivismOutlined";
import {
  Box,
  ButtonBase,
  Divider,
  LinearProgress,
  Link as MuiLink,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import type { ReactNode } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { timeAgo } from "../../../client/pages/Job/jobDetailsDisplay";
import type {
  AttentionItem,
  HeadlineStat,
  LatestEvent,
  PlaceCount,
} from "./dashboardData";

/** A dashboard card: title, optional "View all" link, content. */
export const DashboardCard = ({
  title,
  subtitle,
  viewAll,
  children,
  minHeight,
}: {
  title: string;
  subtitle?: string;
  /** Top-right link to the unfiltered list. */
  viewAll?: { to: string; label: string };
  children: ReactNode;
  minHeight?: number;
}) => (
  <Paper
    elevation={0}
    component="section"
    aria-label={title}
    sx={{
      p: { xs: 2.5, md: 3 },
      borderRadius: 3,
      border: "1px solid",
      borderColor: "divider",
      height: "100%",
      minHeight,
      display: "flex",
      flexDirection: "column",
      gap: 1.5,
    }}
  >
    <Stack
      direction="row"
      alignItems="baseline"
      justifyContent="space-between"
      spacing={1}
    >
      <Box>
        <Typography variant="h6" fontWeight={700}>
          {title}
        </Typography>
        {subtitle ? (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        ) : null}
      </Box>
      {viewAll ? (
        <MuiLink
          component={RouterLink}
          to={viewAll.to}
          underline="hover"
          variant="body2"
          fontWeight={600}
          sx={{ flexShrink: 0 }}
        >
          {viewAll.label}
        </MuiLink>
      ) : null}
    </Stack>
    {children}
  </Paper>
);

/** A headline number; clicking opens the list it counts. */
export const StatCard = ({ stat }: { stat: HeadlineStat }) => (
  <ButtonBase
    component={RouterLink}
    to={stat.to}
    sx={{
      width: 1,
      height: "100%",
      textAlign: "left",
      borderRadius: 3,
      "&:hover .MuiPaper-root": { borderColor: "primary.main" },
      "&.Mui-focusVisible .MuiPaper-root": { borderColor: "primary.main" },
    }}
  >
    <Paper
      elevation={0}
      sx={{
        p: 2.5,
        width: 1,
        height: "100%",
        borderRadius: 3,
        border: "1px solid",
        borderColor: "divider",
      }}
    >
      <Typography variant="body2" color="text.secondary" fontWeight={600}>
        {stat.label}
      </Typography>
      <Typography variant="h4" fontWeight={700} sx={{ my: 0.25 }}>
        {stat.value}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {stat.caption}
      </Typography>
    </Paper>
  </ButtonBase>
);

/** The admin's queue; each row opens the filtered list behind it. */
export const AttentionList = ({ items }: { items: AttentionItem[] }) => {
  const navigate = useNavigate();
  if (items.length === 0) {
    return (
      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        color="success.main"
        sx={{ py: 1 }}
      >
        <CheckCircleOutlineIcon />
        <Typography variant="body2">
          Nothing is waiting for an admin right now.
        </Typography>
      </Stack>
    );
  }
  return (
    <Stack divider={<Divider flexItem />}>
      {items.map((item) => (
        <ButtonBase
          key={item.key}
          onClick={() => navigate(item.to)}
          sx={{
            py: 1.25,
            px: 0.5,
            borderRadius: 1,
            justifyContent: "flex-start",
            textAlign: "left",
            "&:hover": { bgcolor: "action.hover" },
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center" width="100%">
            <Box
              sx={{
                minWidth: 40,
                height: 40,
                borderRadius: 2,
                display: "grid",
                placeItems: "center",
                bgcolor: `${item.tone}.main`,
                color: `${item.tone}.contrastText`,
                fontWeight: 700,
                fontSize: 18,
              }}
            >
              {item.count}
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" fontWeight={600}>
                {item.label}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {item.description}
              </Typography>
            </Box>
            <ChevronRightIcon fontSize="small" color="action" />
          </Stack>
        </ButtonBase>
      ))}
    </Stack>
  );
};

/** Cities with running jobs; clicking searches the jobs list for the city. */
export const PlacesList = ({ places }: { places: PlaceCount[] }) => {
  const navigate = useNavigate();
  if (places.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No running jobs yet.
      </Typography>
    );
  }
  const max = Math.max(...places.map((item) => item.count));
  return (
    <Stack spacing={0.5}>
      {places.map((item) => (
        <ButtonBase
          key={item.place}
          onClick={() => navigate(item.to)}
          sx={{
            display: "block",
            textAlign: "left",
            borderRadius: 1,
            px: 0.5,
            py: 0.75,
            "&:hover": { bgcolor: "action.hover" },
          }}
        >
          <Stack direction="row" justifyContent="space-between" spacing={1}>
            <Typography variant="body2" fontWeight={600}>
              {item.place}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {item.count === 1 ? "1 job" : `${item.count} jobs`}
            </Typography>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={(item.count / max) * 100}
            sx={{ height: 6, borderRadius: 999, mt: 0.5 }}
          />
        </ButtonBase>
      ))}
    </Stack>
  );
};

const EVENT_ICONS: Record<LatestEvent["kind"], ReactNode> = {
  client: <PersonAddAlt1OutlinedIcon fontSize="inherit" />,
  provider: <VolunteerActivismOutlinedIcon fontSize="inherit" />,
  job: <CampaignOutlinedIcon fontSize="inherit" />,
  hire: <HandshakeOutlinedIcon fontSize="inherit" />,
  closure_request: <ArchiveOutlinedIcon fontSize="inherit" />,
};

/** The newest accounts, jobs and hires; each row opens its page. */
export const LatestList = ({ events }: { events: LatestEvent[] }) => {
  const navigate = useNavigate();
  if (events.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        Nothing has happened yet.
      </Typography>
    );
  }
  return (
    <Stack divider={<Divider flexItem />}>
      {events.map((event) => (
        <ButtonBase
          key={event.key}
          onClick={() => navigate(event.to)}
          sx={{
            py: 1,
            px: 0.5,
            borderRadius: 1,
            justifyContent: "flex-start",
            textAlign: "left",
            "&:hover": { bgcolor: "action.hover" },
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center" width="100%">
            <Box
              sx={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                bgcolor: "grey.100",
                color: "text.secondary",
                fontSize: 18,
                flexShrink: 0,
              }}
            >
              {EVENT_ICONS[event.kind]}
            </Box>
            <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
              {event.text}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ flexShrink: 0 }}
            >
              {timeAgo(event.at)}
            </Typography>
          </Stack>
        </ButtonBase>
      ))}
    </Stack>
  );
};
