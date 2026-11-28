import { useCallback, useEffect, useId, useState } from "react";
import { ChartNoAxesCombined } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { slots } from "../constants/readings";
import { useAsyncData } from "../hooks/useAsyncData";
import { reportsApi } from "../services/api";
import { formatDate } from "../utils/dates";
import { Button, Input, Select } from "./Controls";
import { DataFeedback, EmptyState } from "./Feedback";

const dailyAverage = {
  key: "average",
  label: "Daily average",
  color: "#174b45",
};
const colors = ["#087a69", "#ae551b", "#4c67a5", "#854584"];
const slotSeries = slots.map(({ id, label }, index) => ({
  key: `slot${id}`,
  label,
  color: colors[index],
}));
const choices = [dailyAverage, ...slotSeries];

function monthOffset(month, offset) {
  const start = new Date(`${month}-01T00:00:00Z`);
  start.setUTCMonth(start.getUTCMonth() + offset);
  return start.toISOString().slice(0, 7);
}

function MonthSelector({ month, maxMonth, onChange }) {
  const id = useId();
  return (
    <div className="chart-month">
      <Button
        variant="secondary"
        disabled={month <= "0001-01"}
        onClick={() => onChange(monthOffset(month, -1))}
      >
        Previous month
      </Button>
      <Input
        id={id}
        type="month"
        label="Trend month"
        value={month}
        min="0001-01"
        max={maxMonth}
        onChange={(event) => {
          const value = event.target.value;
          if (
            /^\d{4}-(0[1-9]|1[0-2])$/.test(value) &&
            value >= "0001-01" &&
            value <= maxMonth
          )
            onChange(value);
        }}
      />
      <Button
        variant="secondary"
        disabled={month >= maxMonth}
        onClick={() => onChange(monthOffset(month, 1))}
      >
        Next month
      </Button>
    </div>
  );
}

function ChartFilters({ series, hidden, onSeries, onToggle }) {
  const id = useId();
  return (
    <div className="chart-filters">
      <Select
        id={id}
        label="Chart display"
        value={series}
        onChange={(event) => onSeries(event.target.value)}
      >
        <option value="all">All readings</option>
        {choices.map(({ key, label }) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </Select>
      {series === "all" && (
        <div
          className="chart-series"
          role="group"
          aria-label="Visible time slots"
        >
          {slotSeries.map(({ key, label, color }) => (
            <Button
              key={key}
              variant="secondary"
              aria-pressed={!hidden.includes(key)}
              onClick={() => onToggle(key)}
            >
              <span
                className="chart-swatch"
                style={{ backgroundColor: color }}
              />
              {label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const day = payload[0].payload;
  const averageShown = payload.some(({ dataKey }) => dataKey === "average");
  return (
    <div className="chart-tooltip">
      <strong>{formatDate(day.date)}</strong>
      {payload.map(({ dataKey, name, value }) => (
        <div key={dataKey}>
          {name} · {value} mg/dL
        </div>
      ))}
      {!averageShown && day.average !== null && (
        <div>Daily average · {day.average} mg/dL</div>
      )}
    </div>
  );
}

export default function GlucoseTrendChart({ today, patientId }) {
  const [selectedMonth, setSelectedMonth] = useState("");
  const [series, setSeries] = useState("all");
  const [hidden, setHidden] = useState([]);
  const maxMonth = today.slice(0, 7);
  const month = selectedMonth || maxMonth;
  const load = useCallback(
    (signal) => reportsApi.trend(month, signal, patientId),
    [month, patientId],
  );
  const resource = useAsyncData(load);
  const { data: trend, refresh } = resource;

  useEffect(() => {
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  const visible =
    series === "all"
      ? slotSeries.filter(({ key }) => !hidden.includes(key))
      : choices.filter(({ key }) => key === series);
  const days =
    trend?.days.map(({ date, average, readings }) => ({
      date,
      average,
      slot1: null,
      slot2: null,
      slot3: null,
      slot4: null,
      ...Object.fromEntries(
        readings.map(({ slot, glucose }) => [`slot${slot}`, glucose]),
      ),
    })) ?? [];
  const hasReadings = days.some((day) =>
    visible.some(({ key }) => day[key] !== null),
  );

  return (
    <section className="panel trend-panel" aria-labelledby="trend-title">
      <div className="trend-heading">
        <div>
          <h2 id="trend-title">Monthly glucose trends</h2>
          <p>Glucose readings by date in mg/dL.</p>
        </div>
        <MonthSelector
          month={month}
          maxMonth={maxMonth}
          onChange={setSelectedMonth}
        />
      </div>
      <ChartFilters
        series={series}
        hidden={hidden}
        onSeries={setSeries}
        onToggle={(key) =>
          setHidden((value) =>
            value.includes(key)
              ? value.filter((item) => item !== key)
              : [...value, key],
          )
        }
      />
      <DataFeedback {...resource}>
        {trend && (
          <>
            <dl className="trend-summary">
              <div>
                <dt>Total readings</dt>
                <dd>{trend.statistics.count}</dd>
              </div>
              <div>
                <dt>Highest</dt>
                <dd>
                  {trend.statistics.highest === null
                    ? "—"
                    : `${trend.statistics.highest} mg/dL`}
                </dd>
              </div>
              <div>
                <dt>Lowest</dt>
                <dd>
                  {trend.statistics.lowest === null
                    ? "—"
                    : `${trend.statistics.lowest} mg/dL`}
                </dd>
              </div>
            </dl>
            {hasReadings ? (
              <div className="trend-plot">
                <ResponsiveContainer width="100%" height={320}>
                  <LineChart
                    data={days}
                    margin={{ top: 12, right: 18, left: 0, bottom: 14 }}
                  >
                    <CartesianGrid stroke="#e3ebe8" vertical={false} />
                    <XAxis
                      dataKey="date"
                      minTickGap={15}
                      tickMargin={8}
                      fontSize={12}
                      tickFormatter={(date) =>
                        formatDate(date, {
                          day: "numeric",
                          month: "short",
                          year: undefined,
                        })
                      }
                    />
                    <YAxis width={45} fontSize={12} domain={["auto", "auto"]} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend
                      verticalAlign="bottom"
                      wrapperStyle={{ fontSize: 12 }}
                    />
                    {visible.map(({ key, label, color }) => (
                      <Line
                        key={key}
                        dataKey={key}
                        name={label}
                        stroke={color}
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState
                title={
                  trend.statistics.count === 0
                    ? "No readings this month"
                    : "No readings for the selected series"
                }
                icon={ChartNoAxesCombined}
              >
                {trend.statistics.count === 0
                  ? "Choose another month to see its readings."
                  : "Choose another series or show a time slot."}
              </EmptyState>
            )}
          </>
        )}
      </DataFeedback>
    </section>
  );
}
