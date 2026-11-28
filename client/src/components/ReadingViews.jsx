import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
  Droplet,
  Gauge,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { slots } from "../constants/readings";
import { formatDate } from "../utils/dates";
import { Button } from "./Controls";

export function StatCard({ label, value, unit, icon: Icon, color }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span className={`icon-tile ${color}`}>
          <Icon size={19} aria-hidden="true" />
        </span>
        <span>{label}</span>
      </div>
      <div className="stat-value">
        {value ?? "—"}
        {value != null && unit && <span>{unit}</span>}
      </div>
    </div>
  );
}

export function ReportSummary({ statistics = {} }) {
  const { highest, lowest, average, count } = statistics;
  return (
    <div className="stat-grid" aria-label="Reading statistics">
      <StatCard
        label="Highest reading"
        value={highest}
        unit="mg/dL"
        icon={ArrowUpRight}
        color="teal"
      />
      <StatCard
        label="Lowest reading"
        value={lowest}
        unit="mg/dL"
        icon={ArrowDownRight}
        color="moss"
      />
      <StatCard
        label="Average reading"
        value={average?.toFixed(1)}
        unit="mg/dL"
        icon={Gauge}
        color="iris"
      />
      <StatCard
        label="Total readings"
        value={count}
        icon={Droplet}
        color="amber"
      />
    </div>
  );
}

function ReadingActions({ item, label, onEdit, onDelete, dated }) {
  const reference = dated
    ? `${label} reading on ${formatDate(item.date)}`
    : `${label} reading`;
  return (
    <div className="reading-actions">
      <button
        type="button"
        className="icon-button"
        title="Edit reading"
        aria-label={`Edit ${reference}`}
        onClick={() => onEdit(item)}
      >
        <Pencil size={16} />
      </button>
      <button
        type="button"
        className="icon-button icon-delete"
        title="Delete reading"
        aria-label={`Delete ${reference}`}
        onClick={() => onDelete(item)}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}

export function ReadingCard({ slot, reading, onAdd, onEdit, onDelete }) {
  const { icon: Icon, label, color } = slot;
  return (
    <article className={`reading-card ${reading ? "" : "reading-card-empty"}`}>
      <div className="reading-card-top">
        <span className={`icon-tile ${color}`}>
          <Icon size={20} aria-hidden="true" />
        </span>
        {reading ? (
          <span className="slot-status recorded">
            <CircleCheck size={13} aria-hidden="true" />
            Recorded
          </span>
        ) : (
          <span className="slot-status">Not recorded</span>
        )}
      </div>
      <h3>{label}</h3>
      <div className="reading-value">
        {reading ? (
          <>
            {reading.glucose} <span>mg/dL</span>
          </>
        ) : (
          <span className="reading-dash">—</span>
        )}
      </div>
      <div className="reading-card-bottom">
        {reading ? (
          <ReadingActions item={reading} {...{ label, onEdit, onDelete }} />
        ) : (
          <Button
            variant="plain"
            onClick={() => onAdd(slot.id)}
            aria-label={`Add ${label} reading`}
          >
            <Plus size={16} aria-hidden="true" />
            Add reading
          </Button>
        )}
      </div>
    </article>
  );
}

export function ReadingTable({ readings, onEdit, onDelete, showDate = true }) {
  return (
    <div
      className="table-wrap"
      tabIndex={0}
      role="region"
      aria-label="Reading table"
    >
      <table className="reading-table">
        <thead>
          <tr>
            {showDate && <th scope="col">Date</th>}
            <th scope="col">Time slot</th>
            <th scope="col">Glucose</th>
            {onEdit && (
              <th scope="col" className="table-actions">
                Actions
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {readings.map((item) => {
            const {
              label,
              color,
              icon: Icon,
            } = slots.find(({ id }) => id === item.slot);
            return (
              <tr key={item.id}>
                {showDate && (
                  <td>
                    <span className="table-date">
                      <CalendarDays size={16} aria-hidden="true" />
                      <time dateTime={item.date}>{formatDate(item.date)}</time>
                    </span>
                  </td>
                )}
                <td>
                  <span className="table-slot">
                    <span className={`icon-tile ${color}`}>
                      <Icon size={17} aria-hidden="true" />
                    </span>
                    {label}
                  </span>
                </td>
                <td className="table-glucose">
                  {item.glucose} <span>mg/dL</span>
                </td>
                {onEdit && (
                  <td>
                    <ReadingActions
                      dated
                      item={item}
                      {...{ label, onEdit, onDelete }}
                    />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
