import { useDeferredValue, useId, useMemo, useState } from "react";
import CloseIcon from "@mui/icons-material/Close";
import FilterListIcon from "@mui/icons-material/FilterList";
import {
  Badge,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Drawer,
  IconButton,
  MenuItem,
  Paper,
  Skeleton,
  Snackbar,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useSearchParams } from "react-router-dom";
import {
  useProviderApplicationsIndexQuery,
  useProviderOpenJobsQuery,
  useProviderWorkPreferencesQuery,
  type OpenJobsQuery,
  type OpenJobsSort,
} from "../../../../queries/provider";
import {
  ProviderEmptyState,
  ProviderErrorAlert,
  ProviderPageHeader,
} from "../../components";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { taskLabels } from "../Overview/labels";
import OpenJobCard from "./OpenJobCard";
import OpenJobsFilters from "./OpenJobsFilters";
import {
  FREQUENCY_LABELS,
  PAYMENT_TYPE_LABELS,
  describeHours,
  describeRate,
  plural,
} from "./openJobDisplay";
import {
  clearedFilters,
  countActiveFilters,
  parseOpenJobsQuery,
  queryFromWorkPreferences,
  withOpenJobsQuery,
} from "./openJobsParams";

const SORT_OPTIONS: { value: OpenJobsSort; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "pay", label: "Highest pay" },
  { value: "hours", label: "Most hours" },
];

const panelSx = {
  p: 2.5,
  borderRadius: 3,
  border: "1px solid",
  borderColor: "divider",
} as const;

const FILTERS_WIDTH = 300;

type ActiveFilter = { key: string; label: string; clear: OpenJobsQuery };

/** One removable chip per filter in use. */
const activeFilters = (query: OpenJobsQuery): ActiveFilter[] => {
  const chips: ActiveFilter[] = [];
  const search = query.search.trim();
  if (search) {
    chips.push({
      key: "search",
      label: `“${search}”`,
      clear: { ...query, search: "" },
    });
  }
  if (query.careTasks.length > 0) {
    const [first, ...rest] = taskLabels(query.careTasks);
    chips.push({
      key: "care",
      label: `Care: ${first}${rest.length > 0 ? ` +${rest.length}` : ""}`,
      clear: { ...query, careTasks: [] },
    });
  }
  if (query.frequencies.length > 0) {
    chips.push({
      key: "schedule",
      label: query.frequencies
        .map((value) => FREQUENCY_LABELS[value])
        .join(", "),
      clear: { ...query, frequencies: [] },
    });
  }
  if (query.paymentTypes.length > 0) {
    chips.push({
      key: "pay",
      label: query.paymentTypes
        .map((value) => PAYMENT_TYPE_LABELS[value])
        .join(", "),
      clear: { ...query, paymentTypes: [] },
    });
  }
  if (query.minRateCents !== null || query.maxRateCents !== null) {
    const rate = describeRate([
      query.minRateCents === null ? null : query.minRateCents / 100,
      query.maxRateCents === null ? null : query.maxRateCents / 100,
    ]);
    chips.push({
      key: "rate",
      label: query.includeUnrated ? rate : `${rate} · rated only`,
      clear: {
        ...query,
        minRateCents: null,
        maxRateCents: null,
        includeUnrated: true,
      },
    });
  }
  if (query.minHours !== null || query.maxHours !== null) {
    chips.push({
      key: "hours",
      label: describeHours([query.minHours, query.maxHours]),
      clear: { ...query, minHours: null, maxHours: null },
    });
  }
  return chips;
};

const LoadingCards = () => (
  <Stack spacing={2} role="status" aria-label="Loading open jobs">
    {[0, 1, 2].map((index) => (
      <Card key={index} variant="outlined" sx={{ borderRadius: 3 }}>
        <CardContent>
          <Stack spacing={1.5}>
            <Skeleton variant="rounded" width={110} height={24} />
            <Skeleton variant="text" width="70%" height={32} />
            <Skeleton variant="text" width="45%" />
            <Skeleton variant="rounded" height={64} />
            <Skeleton variant="text" />
            <Skeleton variant="text" width="85%" />
          </Stack>
        </CardContent>
      </Card>
    ))}
  </Stack>
);

/**
 * `/jobs` — job posts from families looking for a caregiver, newest first,
 * with filters for search, type of care (tasks), schedule, pay and hours,
 * and sorting. Filters are kept in the URL (`openJobsParams.ts`) and sent
 * with the request — `GET /provider/jobs` applies them server-side (a demo
 * session applies the same rules to the sample jobs). Filtering by
 * location is not offered (not supported yet).
 */
const ProviderOpenJobs = () => {
  const theme = useTheme();
  const isWide = useMediaQuery(theme.breakpoints.up("lg"));
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersTitleId = useId();
  const [message, setMessage] = useState<string | null>(null);

  const query = useMemo(() => parseOpenJobsQuery(searchParams), [searchParams]);
  // The input follows every keystroke; the request waits for a pause.
  const typedSearch = query.search.trim();
  const debouncedSearch = useDebouncedValue(typedSearch, 300);
  // Clearing the search has nothing to wait for.
  const search = typedSearch === "" ? "" : debouncedSearch;
  const requestQuery = useMemo(() => ({ ...query, search }), [query, search]);

  const jobsQuery = useProviderOpenJobsQuery(requestQuery);
  const preferencesQuery = useProviderWorkPreferencesQuery();
  // For the "Applied" chips; the list never waits for it.
  const applicationsQuery = useProviderApplicationsIndexQuery();
  const applications = applicationsQuery.data;
  const preferences = preferencesQuery.data?.preferences ?? null;

  /**
   * Filters replace the history entry: Back leaves the page, not a filter.
   * The router would apply the change as a transition, so the control
   * clicked would only show its new state once the whole list re-rendered;
   * `flushSync` shows it right away and the list follows (`shownJobs`).
   */
  const applyQuery = (next: OpenJobsQuery) =>
    setSearchParams(withOpenJobsQuery(searchParams, next), {
      replace: true,
      flushSync: true,
    });
  const clearAll = () => applyQuery(clearedFilters(query));
  const applyPreferences = preferences
    ? () => {
        applyQuery(queryFromWorkPreferences(query, preferences));
        setMessage("Filters set from your work preferences.");
      }
    : null;

  const activeCount = countActiveFilters(query);
  const chips = activeFilters(query);
  const jobs = useMemo(() => jobsQuery.data ?? [], [jobsQuery.data]);
  // Cards mount / unmount in a background render that never holds up the
  // filters (a new list can add or remove a dozen cards).
  const shownJobs = useDeferredValue(jobs);
  // The shown list belongs to an older filter until the new one arrives.
  const updating =
    jobsQuery.isPlaceholderData ||
    search !== query.search.trim() ||
    shownJobs !== jobs;
  // "No open jobs at all" is only true of settled results fetched without
  // filters; while a change is on its way, the shown results are filtered.
  const noJobsAtAll = !updating && countActiveFilters(requestQuery) === 0;

  const filters = (
    <OpenJobsFilters
      query={query}
      onChange={applyQuery}
      onClear={clearAll}
      onUsePreferences={applyPreferences}
    />
  );

  return (
    <Stack spacing={2}>
      <ProviderPageHeader
        title="Open jobs"
        description="Job posts from families looking for a caregiver. Narrow them down by the care needed, the schedule, the pay and the hours."
      />

      <Stack direction="row" spacing={2} alignItems="flex-start">
        {isWide ? (
          <Paper
            elevation={0}
            component="aside"
            aria-label="Filters"
            sx={{
              ...panelSx,
              width: FILTERS_WIDTH,
              flexShrink: 0,
              position: "sticky",
              top: 16,
              maxHeight: "calc(100vh - 32px)",
              overflowY: "auto",
            }}
          >
            {filters}
          </Paper>
        ) : null}

        <Stack spacing={1.5} sx={{ flex: 1, minWidth: 0 }}>
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            justifyContent="space-between"
            flexWrap="wrap"
            useFlexGap
          >
            <Typography
              variant="subtitle1"
              fontWeight={700}
              role="status"
              aria-live="polite"
            >
              {jobsQuery.isLoading
                ? "Loading open jobs…"
                : `${plural(jobs.length, "open job")}${updating ? " · updating…" : ""}`}
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              {!isWide ? (
                <Badge badgeContent={activeCount} color="primary">
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<FilterListIcon />}
                    onClick={() => setFiltersOpen(true)}
                    sx={{
                      textTransform: "none",
                      fontWeight: 700,
                      borderRadius: 999,
                    }}
                  >
                    Filters
                  </Button>
                </Badge>
              ) : null}
              <TextField
                select
                size="small"
                label="Sort by"
                value={query.sort}
                onChange={(event) =>
                  applyQuery({
                    ...query,
                    sort: event.target.value as OpenJobsSort,
                  })
                }
                sx={{ minWidth: 160 }}
              >
                {SORT_OPTIONS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
          </Stack>

          {chips.length > 0 ? (
            <Stack
              direction="row"
              spacing={0.75}
              flexWrap="wrap"
              useFlexGap
              alignItems="center"
              aria-label="Active filters"
              role="group"
            >
              {chips.map((chip) => (
                <Chip
                  key={chip.key}
                  label={chip.label}
                  size="small"
                  onDelete={() => applyQuery(chip.clear)}
                />
              ))}
              <Button
                size="small"
                onClick={clearAll}
                sx={{ textTransform: "none", fontWeight: 700 }}
              >
                Clear all
              </Button>
            </Stack>
          ) : null}

          {jobsQuery.isError ? (
            <ProviderErrorAlert
              message={jobsQuery.error.message || "Could not load open jobs."}
              onRetry={() => void jobsQuery.refetch()}
            />
          ) : jobsQuery.isLoading ||
            // First results arrived, their cards are still being rendered.
            (shownJobs.length === 0 && jobs.length > 0) ? (
            <LoadingCards />
          ) : shownJobs.length === 0 ? (
            <ProviderEmptyState
              title={
                noJobsAtAll
                  ? "No open jobs right now"
                  : "No jobs match these filters"
              }
              description={
                noJobsAtAll
                  ? "New job posts from families will show up here."
                  : "Try removing a filter or widening the pay or hours range."
              }
              action={
                activeCount > 0 ? (
                  <Button
                    variant="outlined"
                    onClick={clearAll}
                    sx={{
                      textTransform: "none",
                      fontWeight: 700,
                      borderRadius: 999,
                    }}
                  >
                    Clear all filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <Stack
              spacing={2}
              component="section"
              aria-label="Open jobs"
              sx={{ opacity: updating ? 0.6 : 1, transition: "opacity 150ms" }}
            >
              {shownJobs.map((job) => (
                <OpenJobCard
                  key={job.jobId}
                  job={job}
                  applied={applications?.[job.jobId]?.status === "applied"}
                />
              ))}
            </Stack>
          )}
        </Stack>
      </Stack>

      {!isWide ? (
        <Drawer
          anchor="right"
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          slotProps={{
            // A Drawer is a modal panel but, unlike Dialog, is not announced
            // as one by default.
            paper: {
              role: "dialog",
              "aria-modal": true,
              "aria-labelledby": filtersTitleId,
              sx: { width: "min(360px, 100vw)" },
            },
          }}
        >
          <Box sx={{ p: 2.5 }}>
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              mb={2}
            >
              <Typography
                id={filtersTitleId}
                variant="h6"
                component="h2"
                fontWeight={700}
              >
                Filters
              </Typography>
              <IconButton
                aria-label="Close filters"
                onClick={() => setFiltersOpen(false)}
              >
                <CloseIcon />
              </IconButton>
            </Stack>
            {filters}
            <Button
              fullWidth
              variant="contained"
              onClick={() => setFiltersOpen(false)}
              sx={{
                mt: 3,
                textTransform: "none",
                fontWeight: 700,
                borderRadius: 999,
              }}
            >
              Show {plural(jobs.length, "job")}
            </Button>
          </Box>
        </Drawer>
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

export default ProviderOpenJobs;
