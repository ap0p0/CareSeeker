import { useState } from "react";
import SearchIcon from "@mui/icons-material/Search";
import TuneIcon from "@mui/icons-material/Tune";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Divider,
  FormControlLabel,
  FormGroup,
  InputAdornment,
  Slider,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import type { ReactNode } from "react";
import type { OpenJobsQuery } from "../../../../queries/provider";
import { CARE_TASK_OPTIONS } from "../../../../utils/careOptions";
import {
  FREQUENCY_LABELS,
  PAYMENT_TYPE_LABELS,
  describeHours,
  describeRate,
  type Range,
} from "./openJobDisplay";
import {
  FREQUENCY_VALUES,
  HOURS_SLIDER,
  PAYMENT_TYPE_VALUES,
  RATE_SLIDER,
  SEARCH_MAX_LENGTH,
  countActiveFilters,
} from "./openJobsParams";

type Bounds = { min: number; max: number; step: number };

/** Slider position of a range; `null` bounds sit at the ends. */
const toSlider = ([min, max]: Range, bounds: Bounds): number[] => [
  min ?? bounds.min,
  max ?? bounds.max,
];

/** The ends of the slider mean "no bound". */
const fromSlider = ([min, max]: number[], bounds: Bounds): Range => [
  min <= bounds.min ? null : min,
  max >= bounds.max ? null : max,
];

const toggle = <T,>(values: readonly T[], value: T): T[] =>
  values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];

const Section = ({
  title,
  summary,
  children,
}: {
  title: string;
  summary?: string;
  children: ReactNode;
}) => (
  <Stack
    component="fieldset"
    spacing={1}
    sx={{ border: 0, m: 0, p: 0, minWidth: 0 }}
  >
    <Stack
      component="legend"
      direction="row"
      justifyContent="space-between"
      alignItems="baseline"
      sx={{ p: 0, width: 1, mb: 1 }}
    >
      <Typography variant="subtitle2" fontWeight={700}>
        {title}
      </Typography>
      {summary ? (
        <Typography variant="caption" color="text.secondary">
          {summary}
        </Typography>
      ) : null}
    </Stack>
    {children}
  </Stack>
);

/**
 * A range slider that follows the thumb locally and only reports the range
 * when it is let go, so dragging does not refetch the list at every step.
 */
const RangeSlider = ({
  label,
  value,
  bounds,
  format,
  describe,
  onCommit,
}: {
  label: string;
  value: Range;
  bounds: Bounds;
  /** A thumb value, e.g. "$25". */
  format: (value: number, isMax: boolean) => string;
  /** The whole range, e.g. "$25 – $40 / hour". */
  describe: (range: Range) => string;
  onCommit: (range: Range) => void;
}) => {
  const [draft, setDraft] = useState<number[] | null>(null);
  const shown = draft ?? toSlider(value, bounds);

  return (
    <Box>
      <Typography variant="body2" fontWeight={600} aria-hidden>
        {describe(fromSlider(shown, bounds))}
      </Typography>
      <Box sx={{ px: 1 }}>
        <Slider
          value={shown}
          min={bounds.min}
          max={bounds.max}
          step={bounds.step}
          disableSwap
          valueLabelDisplay="auto"
          valueLabelFormat={(thumb, index) => format(thumb, index === 1)}
          getAriaLabel={(index) =>
            index === 0 ? `Minimum ${label}` : `Maximum ${label}`
          }
          getAriaValueText={(thumb, index) => format(thumb, index === 1)}
          onChange={(_, next) => setDraft(next as number[])}
          onChangeCommitted={(_, next) => {
            setDraft(null);
            onCommit(fromSlider(next as number[], bounds));
          }}
        />
      </Box>
    </Box>
  );
};

type OpenJobsFiltersProps = {
  query: OpenJobsQuery;
  onChange: (next: OpenJobsQuery) => void;
  onClear: () => void;
  /** Fills the filters from the provider's work preferences (`null`: not loaded). */
  onUsePreferences: (() => void) | null;
};

/** Search, type of care, schedule, pay and hours. Location is not filterable yet. */
const OpenJobsFilters = ({
  query,
  onChange,
  onClear,
  onUsePreferences,
}: OpenJobsFiltersProps) => {
  const activeCount = countActiveFilters(query);
  const hasPayBound =
    query.minRateCents !== null || query.maxRateCents !== null;
  const update = (patch: Partial<OpenJobsQuery>) =>
    onChange({ ...query, ...patch });

  return (
    <Stack spacing={2.5} divider={<Divider flexItem />}>
      <TextField
        type="search"
        size="small"
        label="Search"
        placeholder="e.g. dementia, weekends"
        value={query.search}
        onChange={(event) => update({ search: event.target.value })}
        slotProps={{
          htmlInput: { maxLength: SEARCH_MAX_LENGTH },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          },
        }}
        fullWidth
      />

      <Section
        title="Type of care"
        summary={
          query.careTasks.length > 0
            ? `${query.careTasks.length} selected`
            : "Any"
        }
      >
        <Typography variant="caption" color="text.secondary">
          Jobs that need any of the selected tasks.
        </Typography>
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75}>
          {CARE_TASK_OPTIONS.map((option) => {
            const selected = query.careTasks.includes(option.value);
            return (
              <Chip
                key={option.value}
                label={option.label}
                size="small"
                color={selected ? "primary" : "default"}
                variant={selected ? "filled" : "outlined"}
                onClick={() =>
                  update({ careTasks: toggle(query.careTasks, option.value) })
                }
                aria-pressed={selected}
              />
            );
          })}
        </Stack>
      </Section>

      <Section title="Schedule">
        <FormGroup>
          {FREQUENCY_VALUES.map((frequency) => (
            <FormControlLabel
              key={frequency}
              control={
                <Checkbox
                  size="small"
                  checked={query.frequencies.includes(frequency)}
                  onChange={() =>
                    update({
                      frequencies: toggle(query.frequencies, frequency),
                    })
                  }
                />
              }
              label={
                <Typography variant="body2">
                  {FREQUENCY_LABELS[frequency]}
                </Typography>
              }
            />
          ))}
        </FormGroup>
      </Section>

      <Section title="Pay">
        <FormGroup row>
          {PAYMENT_TYPE_VALUES.map((paymentType) => (
            <FormControlLabel
              key={paymentType}
              control={
                <Checkbox
                  size="small"
                  checked={query.paymentTypes.includes(paymentType)}
                  onChange={() =>
                    update({
                      paymentTypes: toggle(query.paymentTypes, paymentType),
                    })
                  }
                />
              }
              label={
                <Typography variant="body2">
                  {PAYMENT_TYPE_LABELS[paymentType]}
                </Typography>
              }
            />
          ))}
        </FormGroup>
        <RangeSlider
          label="pay per hour"
          value={[
            query.minRateCents === null ? null : query.minRateCents / 100,
            query.maxRateCents === null ? null : query.maxRateCents / 100,
          ]}
          bounds={RATE_SLIDER}
          format={(value, isMax) =>
            isMax && value >= RATE_SLIDER.max ? `$${value}+` : `$${value}`
          }
          describe={describeRate}
          onCommit={([min, max]) =>
            update({
              minRateCents: min === null ? null : min * 100,
              maxRateCents: max === null ? null : max * 100,
            })
          }
        />
        <Typography variant="caption" color="text.secondary">
          Fixed prices are compared by what they pay per hour.
        </Typography>
        <FormControlLabel
          disabled={!hasPayBound}
          control={
            <Checkbox
              size="small"
              checked={query.includeUnrated}
              onChange={(event) =>
                update({ includeUnrated: event.target.checked })
              }
            />
          }
          label={
            <Box>
              <Typography variant="body2">
                Include jobs with no hourly rate
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Open budgets, and fixed prices without set hours.
              </Typography>
            </Box>
          }
        />
      </Section>

      <Section title="Hours per week">
        <RangeSlider
          label="hours per week"
          value={[query.minHours, query.maxHours]}
          bounds={HOURS_SLIDER}
          format={(value, isMax) =>
            isMax && value >= HOURS_SLIDER.max ? `${value}+ h` : `${value} h`
          }
          describe={describeHours}
          onCommit={([minHours, maxHours]) => update({ minHours, maxHours })}
        />
        <Typography variant="caption" color="text.secondary">
          A one-time visit counts its length.
        </Typography>
      </Section>

      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <Tooltip title="Schedule, pay type, minimum rate and maximum weekly hours from your work preferences.">
          <span>
            <Button
              size="small"
              variant="outlined"
              startIcon={<TuneIcon />}
              onClick={onUsePreferences ?? undefined}
              disabled={!onUsePreferences}
              sx={{ textTransform: "none", fontWeight: 700, borderRadius: 999 }}
            >
              Use my preferences
            </Button>
          </span>
        </Tooltip>
        <Button
          size="small"
          onClick={onClear}
          disabled={activeCount === 0}
          sx={{ textTransform: "none", fontWeight: 700 }}
        >
          Clear all
        </Button>
      </Stack>
    </Stack>
  );
};

export default OpenJobsFilters;
