import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import GavelOutlinedIcon from "@mui/icons-material/GavelOutlined";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import PauseCircleOutlineIcon from "@mui/icons-material/PauseCircleOutline";
import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutline";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import {
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
} from "@mui/material";
import { useState, type ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import type { AdminJob } from "../../../../queries/admin";
import { jobPath } from "./jobLinks";
import { availableJobActions, type JobAction } from "./useJobActions";

const ICONS: Record<JobAction, ReactNode> = {
  edit: <EditOutlinedIcon fontSize="small" />,
  pause: <PauseCircleOutlineIcon fontSize="small" />,
  resume: <PlayCircleOutlineIcon fontSize="small" />,
  close: <ArchiveOutlinedIcon fontSize="small" />,
  decide: <GavelOutlinedIcon fontSize="small" />,
  delete: <DeleteOutlineIcon fontSize="small" color="error" />,
};

/** The actions of a row of the open jobs table (what the job allows now). */
const JobRowMenu = ({
  job,
  onAction,
}: {
  job: AdminJob;
  onAction: (action: JobAction) => void;
}) => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);
  const actions = availableJobActions(job);

  return (
    <>
      <IconButton
        size="small"
        aria-label={`Actions for ${job.title}`}
        aria-haspopup="menu"
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <MoreVertIcon fontSize="small" />
      </IconButton>
      <Menu anchorEl={anchor} open={anchor !== null} onClose={close}>
        <MenuItem component={RouterLink} to={jobPath(job.jobId)}>
          <ListItemIcon>
            <VisibilityOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>View details</ListItemText>
        </MenuItem>
        {actions.map(({ action, label }) => [
          action === "delete" ? <Divider key="divider" /> : null,
          <MenuItem
            key={action}
            onClick={() => {
              close();
              onAction(action);
            }}
            sx={action === "delete" ? { color: "error.main" } : undefined}
          >
            <ListItemIcon>{ICONS[action]}</ListItemIcon>
            <ListItemText>{label}</ListItemText>
          </MenuItem>,
        ])}
      </Menu>
    </>
  );
};

export default JobRowMenu;
