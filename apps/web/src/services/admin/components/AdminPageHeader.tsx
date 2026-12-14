import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Box, Button, Stack, Typography } from "@mui/material";
import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";

type AdminPageHeaderProps = {
  title: ReactNode;
  /** Line under the title (e.g. an email, a status). */
  subtitle?: ReactNode;
  /** "Back to …" link above the title. */
  back?: { to: string; label: string };
  /** Buttons on the right (wrap below the title on phones). */
  actions?: ReactNode;
};

/** Title block of admin pages below a list (details, forms). */
const AdminPageHeader = ({
  title,
  subtitle,
  back,
  actions,
}: AdminPageHeaderProps) => (
  <Stack spacing={1}>
    {back ? (
      <Box>
        <Button
          component={RouterLink}
          to={back.to}
          size="small"
          startIcon={<ArrowBackIcon />}
          sx={{ textTransform: "none", ml: -1 }}
        >
          {back.label}
        </Button>
      </Box>
    ) : null}
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={2}
      alignItems={{ xs: "stretch", sm: "flex-start" }}
      justifyContent="space-between"
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h5" component="h1" fontWeight={600}>
          {title}
        </Typography>
        {subtitle ? (
          <Box sx={{ mt: 0.5, color: "text.secondary" }}>{subtitle}</Box>
        ) : null}
      </Box>
      {actions ? (
        <Stack
          direction="row"
          spacing={1}
          flexShrink={0}
          flexWrap="wrap"
          useFlexGap
        >
          {actions}
        </Stack>
      ) : null}
    </Stack>
  </Stack>
);

export default AdminPageHeader;
