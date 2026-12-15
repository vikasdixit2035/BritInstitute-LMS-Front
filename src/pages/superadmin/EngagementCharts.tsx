import './EngagementCharts.css';

interface EngagementSummary {
  counts: { _id: string; count: number }[];
  batches: {
    _id: string;
    name: string;
    inactive: number;
  }[];
}

const categories = [
  {
    id: 'active',
    label: 'Active',
    color: '#163B65'
  },
  {
    id: 'inactive',
    label: 'Inactive',
    color: '#D4AF37'
  },
  {
    id: 'highly_inactive',
    label: 'Highly Inactive',
    color: '#D97706'
  },
  {
    id: 'critical',
    label: 'Critical',
    color: '#DC2626'
  },
  {
    id: 'pending_verification',
    label: 'Pending Verification',
    color: '#94A3B8'
  }
];

const number = new Intl.NumberFormat('en-GB');

export default function EngagementCharts({
  summary
}: {
  summary: EngagementSummary
}) {
  const counts = new Map(
    summary.counts.map(item => [
      item._id,
      item.count
    ])
  );

  const total = summary.counts.reduce(
    (sum, item) => sum + item.count,
    0
  );

  let offset = 0;

  const segments = categories.map(category => {
    const count = counts.get(category.id) ?? 0;
    const percentage = total
      ? (count / total) * 100
      : 0;

    const start = offset;
    offset += percentage;

    return `${category.color} ${start}% ${offset}%`;
  });

  const batches = [...summary.batches].sort(
    (a, b) => b.inactive - a.inactive
  );

  const maxInactive = batches.reduce(
    (max, batch) => Math.max(max, batch.inactive),
    1
  );

  return (
    <section
      className="brit-engagement-analytics"
      aria-label="Learner engagement analytics"
    >

      <article className="brit-chart-panel">

        <header>
          <span>ENGAGEMENT OVERVIEW</span>
          <h2>Learner Engagement</h2>
          <p>Current learner engagement distribution</p>
        </header>

        <div
          className="brit-engagement-donut"
          aria-hidden="true"
          style={{
            background: total
              ? `conic-gradient(${segments.join(',')})`
              : '#E2E8F0'
          }}
        >
          <div className="brit-donut-centre">
            <strong>{number.format(total)}</strong>
            <span>Total Learners</span>
          </div>
        </div>

        <div className="brit-engagement-legend">

          {categories.map(category => {
            const count =
              counts.get(category.id) ?? 0;

            const percentage = total
              ? ((count / total) * 100).toFixed(1)
              : '0.0';

            return (
              <div
                className="brit-legend-row"
                key={category.id}
              >
                <span
                  className="brit-legend-dot"
                  style={{
                    background: category.color
                  }}
                />

                <span>{category.label}</span>

                <strong>{number.format(count)}</strong>

                <small>{percentage}%</small>
              </div>
            );
          })}

        </div>

      </article>

      <article className="brit-chart-panel">

        <header>
          <span>BATCH ANALYTICS</span>
          <h2>Inactive Learners by Batch</h2>
          <p>Identify batches requiring attention</p>
        </header>

        <div className="brit-batch-chart">

          {batches.length === 0 && (
            <p>No batch data available.</p>
          )}

          {batches.map(batch => (
            <div
              className="brit-batch-row"
              key={batch._id}
            >

              <div className="brit-batch-label">
                <span>{batch.name}</span>
                <strong>
                  {number.format(batch.inactive)}
                </strong>
              </div>

              <div
                className="brit-batch-track"
                aria-hidden="true"
              >
                <div
                  className="brit-batch-fill"
                  style={{
                    width:
                      `${(batch.inactive / maxInactive) * 100}%`
                  }}
                />
              </div>

            </div>
          ))}

        </div>

        <div className="brit-chart-note">
          Includes inactive, highly inactive
          and critical learners. Learners assigned
          to multiple batches may appear in each batch.
        </div>

      </article>

    </section>
  );
}
