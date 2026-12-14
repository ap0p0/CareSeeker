import type { FormEvent } from "react";
import { useState } from "react";
import SlideshowOutlinedIcon from "@mui/icons-material/SlideshowOutlined";
import { Button, Divider, Stack, TextField, Typography } from "@mui/material";
import { Navigate, useNavigate } from "react-router-dom";
import { PROVIDER_ROUTE_PATHS, ProviderRoute } from "../../../../routes/enums";
import { useSignInProviderMutation } from "../../../../queries/provider";
import { ProviderAuthLoadingScreen, useProviderAuth } from "../../auth";
import ProviderAuthLayout from "../../components/ProviderAuthLayout";

const ProviderLoginPage = () => {
  const navigate = useNavigate();
  const {
    initialized,
    providerUser,
    accessDeniedMessage,
    clearAccessDeniedMessage,
    verifyProviderGateFromSession,
    startDemo,
    isDemo,
  } = useProviderAuth();
  const signInMutation = useSignInProviderMutation();
  const [formError, setFormError] = useState<string | null>(null);

  if (!initialized) {
    return <ProviderAuthLoadingScreen />;
  }

  // Signed in (or the demo just started): the demo opens on the open jobs.
  if (providerUser) {
    return (
      <Navigate
        to={
          PROVIDER_ROUTE_PATHS[
            isDemo ? ProviderRoute.OpenJobs : ProviderRoute.Dashboard
          ]
        }
        replace
      />
    );
  }

  /** "Explore with sample data" (the redirect above opens the open jobs). */
  const handleDemo = () => {
    clearAccessDeniedMessage();
    startDemo();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    clearAccessDeniedMessage();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");

    try {
      await signInMutation.mutateAsync({
        email,
        password,
      });

      const outcome = await verifyProviderGateFromSession();

      if (outcome === "provider") {
        navigate(PROVIDER_ROUTE_PATHS[ProviderRoute.Dashboard], {
          replace: true,
        });
        return;
      }

      if (outcome === "unauthorized") {
        setFormError(
          "Sign-in did not return a valid session. Please try again.",
        );
        return;
      }

      if (outcome === "no_session") {
        setFormError("Sign-in did not return a session. Please try again.");
        return;
      }
    } catch {
      return;
    }
  };

  return (
    <ProviderAuthLayout
      title="Provider Login"
      description="Sign in to manage your care jobs, profile, and earnings."
      footerMode="login"
      formError={
        formError ?? signInMutation.error?.message ?? accessDeniedMessage
      }
    >
      <Stack component="form" spacing={2} onSubmit={handleSubmit}>
        <TextField
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          required
          fullWidth
          disabled={signInMutation.isPending}
        />
        <TextField
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          fullWidth
          disabled={signInMutation.isPending}
        />

        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={signInMutation.isPending}
          sx={{ borderRadius: 999, textTransform: "none", fontWeight: 700 }}
        >
          {signInMutation.isPending ? "Signing in..." : "Sign in"}
        </Button>

        <Divider>
          <Typography variant="caption" color="text.secondary">
            or
          </Typography>
        </Divider>

        <Button
          type="button"
          variant="outlined"
          size="large"
          startIcon={<SlideshowOutlinedIcon />}
          onClick={handleDemo}
          disabled={signInMutation.isPending}
          sx={{ borderRadius: 999, textTransform: "none", fontWeight: 700 }}
        >
          Explore with sample data
        </Button>
        <Typography variant="caption" color="text.secondary" textAlign="center">
          A demo provider account with sample open jobs — no account needed.
          Nothing you do in it is saved to a real account.
        </Typography>
      </Stack>
    </ProviderAuthLayout>
  );
};

export default ProviderLoginPage;
