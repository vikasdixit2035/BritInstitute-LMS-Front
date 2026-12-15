
import { useEffect, useState } from 'react';

type Props = {
  value: string;
  onChange: (date: string) => void;
};

const getUKToday = (): string => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find(part => part.type === type)?.value || '';

  return `${get('year')}-${get('month')}-${get('day')}`;
};

const dateKey = (date: Date): string =>
  date.toISOString().slice(0, 10);

export const isMentoringDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) return false;
  if (dateKey(date) !== value) return false;

  const day = date.getUTCDay();

  return (
    value >= getUKToday() &&
    day >= 1 &&
    day <= 4
  );
};

export const getNextMentoringDate = (): string => {
  const date = new Date(`${getUKToday()}T00:00:00Z`);

  while (!isMentoringDate(dateKey(date))) {
    date.setUTCDate(date.getUTCDate() + 1);
  }

  return dateKey(date);
};

export default function MentoringDatePicker({
  value,
  onChange,
}: Props) {
  const today = getUKToday();

  const [month, setMonth] = useState(
    (value || today).slice(0, 7)
  );

  useEffect(() => {
    if (value) setMonth(value.slice(0, 7));
  }, [value]);

  const firstDay = new Date(`${month}-01T00:00:00Z`);

  const year = firstDay.getUTCFullYear();
  const monthIndex = firstDay.getUTCMonth();

  const offset = (firstDay.getUTCDay() + 6) % 7;

  const totalDays = new Date(
    Date.UTC(year, monthIndex + 1, 0)
  ).getUTCDate();

  const changeMonth = (direction: number) => {
    const next = new Date(
      Date.UTC(year, monthIndex + direction, 1)
    );

    setMonth(dateKey(next).slice(0, 7));
  };

  return (
    <div
      style={{
        border: '1px solid #dbe2ea',
        borderRadius: 10,
        padding: 12,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}
      >
        <button
          type="button"
          className="btn btn-secondary"
          aria-label="Previous month"
          disabled={month <= today.slice(0, 7)}
          onClick={() => changeMonth(-1)}
        >
          ‹
        </button>

        <strong>
          {firstDay.toLocaleDateString('en-GB', {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
          })}
        </strong>

        <button
          type="button"
          className="btn btn-secondary"
          aria-label="Next month"
          onClick={() => changeMonth(1)}
        >
          ›
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gap: 5,
          textAlign: 'center',
        }}
      >
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
          .map((day, index) => (
            <small
              key={day}
              style={{
                fontWeight: 600,
                color: index >= 4 ? '#9ca3af' : 'inherit',
              }}
            >
              {day}
            </small>
          ))}

        {Array.from({ length: offset }, (_, i) => (
          <div key={`empty-${i}`} />
        ))}

        {Array.from({ length: totalDays }, (_, i) => {
          const day = i + 1;

          const date = dateKey(
            new Date(Date.UTC(year, monthIndex, day))
          );

          const disabled = !isMentoringDate(date);
          const selected = value === date && !disabled;

          return (
            <button
              key={date}
              type="button"
              disabled={disabled}
              aria-label={date}
              aria-pressed={selected}
              onClick={() => onChange(date)}
              title={
                disabled
                  ? 'Booking unavailable on this date'
                  : 'Select this date'
              }
              style={{
                minHeight: 36,
                padding: 4,
                borderRadius: 6,
                border: selected
                  ? '1px solid #174a91'
                  : '1px solid #e2e8f0',
                background: disabled
                  ? '#f1f5f9'
                  : selected
                    ? '#174a91'
                    : '#ffffff',
                color: disabled
                  ? '#a1a1aa'
                  : selected
                    ? '#ffffff'
                    : '#1e293b',
                cursor: disabled
                  ? 'not-allowed'
                  : 'pointer',
                fontWeight: selected ? 700 : 500,
              }}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 12,
          fontSize: 12,
          color: '#64748b',
          lineHeight: 1.6,
        }}
      >
        Monday – Thursday only
        <br />
        3:00 PM – 9:00 PM (UK Time)
        <br />
        30-minute sessions · Maximum 2 bookings per mentor per day
      </div>
    </div>
  );
}
