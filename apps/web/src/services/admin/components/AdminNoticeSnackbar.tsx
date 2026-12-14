import { Alert, Snackbar } from "@mui/material";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { readAdminNotice } from "./adminNotice";

/**
 * Shows the success message passed with a navigation (`adminNotice`), then
 * clears it from the history entry so it does not come back on reload or
 * when navigating back.
 */
const AdminNoticeSnackbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [message, setMessage] = useState<string | null>(null);
  const [shownFor, setShownFor] = useState<string | null>(null);
  const incoming = readAdminNotice(location.state);

  // A new history entry with a notice: show it (state adjusted while
  // rendering, as React recommends, instead of in an effect).
  if (incoming && shownFor !== location.key) {
    setShownFor(location.key);
    setMessage(incoming);
  }

  // Then drop it from the entry, so reloads and "back" do not repeat it.
  useEffect(() => {
    if (!incoming) return;
    navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: null,
    });
  }, [incoming, location.pathname, location.search, navigate]);

  return (
    <Snackbar
      open={message !== null}
      autoHideDuration={5000}
      onClose={(_, reason) => {
        if (reason !== "clickaway") setMessage(null);
      }}
      anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      sx={{ bottom: { xs: 80, md: 24 } }}
    >
      <Alert
        severity="success"
        variant="filled"
        onClose={() => setMessage(null)}
        sx={{ width: 1 }}
      >
        {message}
      </Alert>
    </Snackbar>
  );
};

export default AdminNoticeSnackbar;
