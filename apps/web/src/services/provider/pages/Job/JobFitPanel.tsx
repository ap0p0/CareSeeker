import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import {
  Box,
  Link,
  List,
  ListItem,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import { accountSettingsPath } from "../AccountSettings/settingsTabs";
import { fitHeadline, type FitStatus, type JobFit } from "./jobFit";

const STATUS_META: Record<
  FitStatus,
  { icon: ReactNode; color: string; label: string }
> = {
  match: {
    icon: <CheckCircleOutlineIcon fontSize="small" />,
    color: "success.main",
    label: "Matches",
  },
  check: {
    icon: <HelpOutlineIcon fontSize="small" />,
    color: "warning.main",
    label: "To check",
  },
  mismatch: {
    icon: <CancelOutlinedIcon fontSize="small" />,
    color: "error.main",
    label: "Doesn't match",
  },
};

/** Mismatches first, then things to check, then matches. */
const ORDER: Record<FitStatus, number> = { mismatch: 0, check: 1, match: 2 };

/**
 * "How this job fits you": the job checked against the provider's profile
 * and work preferences (`jobFit.ts`). The status is given as text too, so
 * it never depends on color alone.
 */
const JobFitPanel = ({ fit }: { fit: JobFit }) => {
  const items = [...fit.items].sort(
    (a, b) => ORDER[a.status] - ORDER[b.status],
  );

  return (
    <Paper
      elevation={0}
      component="section"
      aria-labelledby="job-fit-title"
      sx={{
        p: 2.5,
        borderRadius: 3,
        border: "1px solid",
        borderColor: "divider",
      }}
    >
      <Stack spacing={1.5}>
        <Box>
          <Typography
            id="job-fit-title"
            variant="h6"
            component="h2"
            fontWeight={700}
          >
            How this job fits you
          </Typography>
          <Typography
            variant="body2"
            fontWeight={600}
            color={fit.mismatches > 0 ? "error.main" : "success.main"}
          >
            {fitHeadline(fit)}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {[
              `${fit.matches} ${fit.matches === 1 ? "matches" : "match"}`,
              fit.checks > 0 ? `${fit.checks} to check` : null,
              fit.mismatches > 0
                ? `${fit.mismatches} ${fit.mismatches === 1 ? "doesn't" : "don't"} match`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Typography>
        </Box>

        <List dense disablePadding>
          {items.map((item) => {
            const meta = STATUS_META[item.status];
            return (
              <ListItem
                key={item.key}
                disableGutters
                alignItems="flex-start"
                sx={{ gap: 1.25 }}
              >
                <Box
                  sx={{ color: meta.color, display: "flex", mt: 0.25 }}
                  aria-hidden
                >
                  {meta.icon}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={700}>
                    {item.label}{" "}
                    <Typography
                      component="span"
                      variant="caption"
                      color={meta.color}
                      fontWeight={700}
                    >
                      · {meta.label}
                    </Typography>
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {item.text}
                  </Typography>
                </Box>
              </ListItem>
            );
          })}
        </List>

        <Typography variant="caption" color="text.secondary">
          Based on your profile and work preferences.{" "}
          <Link component={RouterLink} to={accountSettingsPath("availability")}>
            Update your preferences
          </Link>
        </Typography>
      </Stack>
    </Paper>
  );
};

export default JobFitPanel;
