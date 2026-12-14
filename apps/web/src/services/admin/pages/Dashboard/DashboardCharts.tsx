import { Box, Chip, Stack, Typography, useTheme } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import { BarChart } from "@mui/x-charts/BarChart";
import { LineChart } from "@mui/x-charts/LineChart";
import { PieChart } from "@mui/x-charts/PieChart";
import { useNavigate } from "react-router-dom";
import type { ChipTone, Slice, WeekPoint } from "./dashboardData";

/**
 * The dashboard's charts (MUI X Charts). Every slice and bar stands for a
 * filtered list: clicking it — or its chip in the legend, which is what
 * keyboards reach — opens that list.
 */

const toneColor = (theme: Theme, tone: ChipTone): string =>
  tone === "default" ? theme.palette.grey[400] : theme.palette[tone].main;

/** The clickable (and keyboard-reachable) legend under a chart. */
const SliceLegend = ({ slices }: { slices: Slice[] }) => {
  const navigate = useNavigate();
  return (
    <Stack
      direction="row"
      flexWrap="wrap"
      useFlexGap
      gap={0.75}
      justifyContent="center"
    >
      {slices.map((slice) => (
        <Chip
          key={slice.key}
          size="small"
          variant="outlined"
          color={slice.tone === "default" ? undefined : slice.tone}
          label={`${slice.label} · ${slice.count}`}
          onClick={() => navigate(slice.to)}
        />
      ))}
    </Stack>
  );
};

const NothingYet = () => (
  <Box sx={{ display: "grid", placeItems: "center", flex: 1, minHeight: 160 }}>
    <Typography variant="body2" color="text.secondary">
      Nothing yet.
    </Typography>
  </Box>
);

/** A donut of `slices`; clicking a slice opens its filtered list. */
export const SliceDonut = ({ slices }: { slices: Slice[] }) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const visible = slices.filter((slice) => slice.count > 0);
  if (visible.length === 0) return <NothingYet />;
  return (
    <Stack spacing={1} sx={{ flex: 1, justifyContent: "space-between" }}>
      <PieChart
        height={190}
        margin={{ top: 10, bottom: 10, left: 10, right: 10 }}
        series={[
          {
            data: visible.map((slice) => ({
              id: slice.key,
              value: slice.count,
              label: slice.label,
              color: toneColor(theme, slice.tone),
            })),
            innerRadius: 45,
            paddingAngle: 1.5,
            cornerRadius: 3,
            highlightScope: { faded: "global", highlighted: "item" },
          },
        ]}
        onItemClick={(_event, identifier) =>
          navigate(visible[identifier.dataIndex].to)
        }
        slotProps={{ legend: { hidden: true } }}
        sx={{ cursor: "pointer" }}
      />
      <SliceLegend slices={visible} />
    </Stack>
  );
};

/** One bar per job status; clicking a bar (or its row) opens that status. */
export const StatusBars = ({ slices }: { slices: Slice[] }) => {
  const theme = useTheme();
  const navigate = useNavigate();
  if (slices.every((slice) => slice.count === 0)) return <NothingYet />;
  return (
    <Stack spacing={1} sx={{ flex: 1, justifyContent: "space-between" }}>
      <BarChart
        height={260}
        layout="horizontal"
        margin={{ left: 90, top: 10, bottom: 25, right: 20 }}
        yAxis={[
          {
            scaleType: "band",
            data: slices.map((slice) => slice.label),
          },
        ]}
        xAxis={[{ tickMinStep: 1 }]}
        series={[
          {
            data: slices.map((slice) => slice.count),
            color: theme.palette.primary.main,
          },
        ]}
        onItemClick={(_event, identifier) =>
          navigate(slices[identifier.dataIndex].to)
        }
        onAxisClick={(_event, axis) => {
          if (typeof axis?.dataIndex === "number") {
            navigate(slices[axis.dataIndex].to);
          }
        }}
        slotProps={{ legend: { hidden: true } }}
        sx={{ cursor: "pointer" }}
      />
      <SliceLegend slices={slices.filter((slice) => slice.count > 0)} />
    </Stack>
  );
};

/** Jobs posted per week; clicking opens the full jobs list. */
export const WeeklyPostsChart = ({
  points,
  to,
}: {
  points: WeekPoint[];
  to: string;
}) => {
  const theme = useTheme();
  const navigate = useNavigate();
  return (
    <Box
      onClick={() => navigate(to)}
      sx={{ cursor: "pointer", flex: 1 }}
      role="presentation"
    >
      <LineChart
        height={230}
        margin={{ left: 30, right: 15, top: 20, bottom: 25 }}
        xAxis={[
          {
            scaleType: "point",
            data: points.map((point) => point.label),
          },
        ]}
        yAxis={[{ tickMinStep: 1, min: 0 }]}
        series={[
          {
            data: points.map((point) => point.count),
            area: true,
            color: theme.palette.primary.main,
            showMark: true,
          },
        ]}
        slotProps={{ legend: { hidden: true } }}
      />
    </Box>
  );
};
