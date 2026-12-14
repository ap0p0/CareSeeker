import { Alert, Box, Button, Skeleton, Stack, Typography } from "@mui/material";
import Grid from "@mui/material/Grid2";
import { useMemo } from "react";
import {
  useAdminJobsQuery,
  useAdminProvidersQuery,
  useAdminSeekersQuery,
} from "../../../../queries/admin";
import { clientsListPath } from "../Clients/clientLinks";
import { jobsListPath } from "../Jobs/jobLinks";
import { providersListPath } from "../Providers/providerLinks";
import { SliceDonut, StatusBars, WeeklyPostsChart } from "./DashboardCharts";
import {
  attentionItems,
  clientStatusSlices,
  headlineStats,
  jobStatusSlices,
  jobsPostedByWeek,
  latestEvents,
  providerVerificationSlices,
  topJobPlaces,
  type DashboardData,
} from "./dashboardData";
import {
  AttentionList,
  DashboardCard,
  LatestList,
  PlacesList,
  StatCard,
} from "./DashboardWidgets";

const LoadingGrid = () => (
  <Grid container spacing={2} aria-busy="true" role="status">
    {[...Array(4)].map((_, index) => (
      <Grid key={index} size={{ xs: 12, sm: 6, lg: 3 }}>
        <Skeleton variant="rounded" height={110} />
      </Grid>
    ))}
    <Grid size={{ xs: 12, lg: 5 }}>
      <Skeleton variant="rounded" height={320} />
    </Grid>
    <Grid size={{ xs: 12, lg: 7 }}>
      <Skeleton variant="rounded" height={320} />
    </Grid>
  </Grid>
);

/**
 * The admin's home: what is on the platform (the same clients, providers
 * and jobs the list pages show — nothing of its own) and what waits for an
 * admin. Every number, bar, slice and row links to the page it came from,
 * with the matching filter already applied.
 */
const DashboardPage = () => {
  const seekersQuery = useAdminSeekersQuery();
  const providersQuery = useAdminProvidersQuery();
  const jobsQuery = useAdminJobsQuery();
  const queries = [seekersQuery, providersQuery, jobsQuery];
  const loading = queries.some((query) => query.isLoading);
  const failed = queries.some((query) => query.isError);

  const data = useMemo<DashboardData>(
    () => ({
      seekers: seekersQuery.data ?? [],
      providers: providersQuery.data ?? [],
      jobs: jobsQuery.data ?? [],
    }),
    [seekersQuery.data, providersQuery.data, jobsQuery.data],
  );

  const attention = useMemo(() => attentionItems(data), [data]);
  const stats = useMemo(() => headlineStats(data), [data]);
  const jobSlices = useMemo(() => jobStatusSlices(data.jobs), [data.jobs]);
  const providerSlices = useMemo(
    () => providerVerificationSlices(data.providers),
    [data.providers],
  );
  const clientSlices = useMemo(
    () => clientStatusSlices(data.seekers),
    [data.seekers],
  );
  const weekly = useMemo(() => jobsPostedByWeek(data.jobs), [data.jobs]);
  const places = useMemo(() => topJobPlaces(data.jobs), [data.jobs]);
  const latest = useMemo(() => latestEvents(data), [data]);

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" component="h1" fontWeight={600} gutterBottom>
          Dashboard
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Clients, care providers and jobs at a glance. Every number, bar and
          slice opens the list behind it, already filtered.
        </Typography>
      </Box>

      {failed ? (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => queries.forEach((query) => void query.refetch())}
            >
              Retry
            </Button>
          }
        >
          Could not load the dashboard data.
        </Alert>
      ) : loading ? (
        <LoadingGrid />
      ) : (
        <Grid container spacing={2}>
          {stats.map((stat) => (
            <Grid key={stat.key} size={{ xs: 12, sm: 6, lg: 3 }}>
              <StatCard stat={stat} />
            </Grid>
          ))}

          <Grid size={{ xs: 12, lg: 5 }}>
            <DashboardCard
              title="Needs attention"
              subtitle="What waits for an admin, most urgent first."
            >
              <AttentionList items={attention} />
            </DashboardCard>
          </Grid>
          <Grid size={{ xs: 12, lg: 7 }}>
            <DashboardCard
              title="Jobs by status"
              subtitle="Where every job stands, finished ones included."
              viewAll={{
                to: jobsListPath({ status: "all" }),
                label: "All jobs",
              }}
            >
              <StatusBars slices={jobSlices} />
            </DashboardCard>
          </Grid>

          <Grid size={{ xs: 12, md: 6, lg: 4 }}>
            <DashboardCard
              title="Provider verification"
              subtitle="Who may work, who waits, who was refused."
              viewAll={{ to: providersListPath({}), label: "All providers" }}
            >
              <SliceDonut slices={providerSlices} />
            </DashboardCard>
          </Grid>
          <Grid size={{ xs: 12, md: 6, lg: 4 }}>
            <DashboardCard
              title="Client accounts"
              subtitle="Hiring now, quiet, or still registering."
              viewAll={{ to: clientsListPath({}), label: "All clients" }}
            >
              <SliceDonut slices={clientSlices} />
            </DashboardCard>
          </Grid>
          <Grid size={{ xs: 12, lg: 4 }}>
            <DashboardCard
              title="Jobs posted"
              subtitle="New job posts per week."
              viewAll={{
                to: jobsListPath({ status: "all" }),
                label: "All jobs",
              }}
            >
              <WeeklyPostsChart
                points={weekly}
                to={jobsListPath({ status: "all" })}
              />
            </DashboardCard>
          </Grid>

          <Grid size={{ xs: 12, lg: 5 }}>
            <DashboardCard
              title="Where care happens"
              subtitle="Cities with running jobs; clicking searches the list."
            >
              <PlacesList places={places} />
            </DashboardCard>
          </Grid>
          <Grid size={{ xs: 12, lg: 7 }}>
            <DashboardCard
              title="Latest on the platform"
              subtitle="New accounts, job posts, hires and requests."
            >
              <LatestList events={latest} />
            </DashboardCard>
          </Grid>
        </Grid>
      )}
    </Stack>
  );
};

export default DashboardPage;
