import { Link } from 'react-router-dom';
import './DashboardQuickActions.css';

const actions = [
  {
    title: 'Manage Students',
    description: 'Manage learner profiles',
    path: '/superadmin/students',
    icon: '01'
  },
  {
    title: 'Manage Batches',
    description: 'Create and manage batches',
    path: '/admin/batches',
    icon: '02'
  },
  {
    title: 'Live Classes',
    description: 'Manage class schedules',
    path: '/admin/live-classes',
    icon: '03'
  },
  {
    title: 'Recorded Lectures',
    description: 'Manage class recordings',
    path: '/admin/recorded',
    icon: '04'
  },
  {
    title: 'Appointments',
    description: 'Manage mentoring sessions',
    path: '/admin/appointments',
    icon: '05'
  },
  {
    title: 'Student Attendance',
    description: 'Review learner attendance',
    path: '/admin/activity',
    icon: '06'
  },
  {
    title: 'Inactive Learners',
    description: 'Review learner engagement',
    path: '/superadmin/inactive-learners',
    icon: '07'
  },
  {
    title: 'Student Success Stories',
    description: 'Manage placed students',
    path: '/superadmin/student-success',
    icon: '08'
  },
  {
    title: 'Teacher Feedback',
    description: 'Review class feedback',
    path: '/superadmin/class-feedback',
    icon: '09'
  },
];

export default function DashboardQuickActions() {
  return (
    <section
      className="brit-quick-actions"
      aria-labelledby="brit-quick-title"
    >
      <header className="brit-quick-header">
        <span>BRIT INSTITUTE MANAGEMENT</span>

        <h2 id="brit-quick-title">
          Quick Actions
        </h2>

        <p>
          Manage your institute from one place.
        </p>
      </header>

      <div className="brit-quick-grid">

        {actions.map(action => (
          <Link
            key={action.path}
            to={action.path}
            className="brit-quick-card"
          >
            <div className="brit-quick-top">

              <span
                className="brit-quick-icon"
                aria-hidden="true"
              >
                {action.icon}
              </span>

              <span
                className="brit-quick-arrow"
                aria-hidden="true"
              >
                ↗
              </span>

            </div>

            <h3>{action.title}</h3>

            <p>{action.description}</p>

          </Link>
        ))}

      </div>
    </section>
  );
}
