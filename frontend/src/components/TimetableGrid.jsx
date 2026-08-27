import { Fragment } from 'react';
import { DAYS, PERIODS } from '../utils/constants';
import { subjectColor } from '../utils/colors';

/**
 * Renders the timetable grid: 8 period rows × 5 day columns.
 * Each cell shows entries for that slot, filtered by mode.
 * WHY: The grid is the core visual — every view (master/class/teacher) reuses
 * the same component with different filter logic. Color-coding by subject
 * makes it scannable at a glance during the presentation.
 */
export default function TimetableGrid({ entries, onCellClick }) {
  // Build a lookup: "day-period" -> [entries for that slot]
  const grid = {};
  entries.forEach((e) => {
    const key = `${e.day_of_week}-${e.period_number}`;
    if (!grid[key]) grid[key] = [];
    grid[key].push(e);
  });

  return (
    <div className="tt-grid" style={{ maxWidth: 900 }}>
      {/* Header row: empty corner + 5 day labels */}
      <div className="tt-header"></div>
      {DAYS.map((d) => (
        <div key={d} className="tt-header">{d}</div>
      ))}

      {/* One row per period: period label + 5 day cells */}
      {PERIODS.map((p) => (
        <Fragment key={p}>
          <div className="tt-period-label">P{p}</div>
          {DAYS.map((d, di) => {
            const dayNum = di + 1;
            const key = `${dayNum}-${p}`;
            const cellEntries = grid[key] || [];

            return (
              <div
                key={`${p}-${di}`}
                className="tt-cell"
                onClick={() => onCellClick && onCellClick(cellEntries, dayNum, p)}
                title={`Click to add/edit — ${d} P${p}`}
              >
                {cellEntries.map((entry) => (
                  <div
                    key={entry.id || `${entry.subject_id}-${p}-${di}`}
                    className="tt-entry"
                    style={{ background: subjectColor(entry.subject_id) }}
                  >
                    <div className="tt-entry-subject">{entry.subject_code || entry.subject_name}</div>
                    <div className="tt-entry-teacher">{entry.teacher_name}</div>
                    <div className="tt-entry-room">{entry.room_name}</div>
                  </div>
                ))}
              </div>
            );
          })}
        </Fragment>
      ))}
    </div>
  );
}
