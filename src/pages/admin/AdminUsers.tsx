import React, { useEffect, useMemo, useState } from 'react';
import { adminApi, batchApi } from '../../api';
import { formatUkDateTime } from '../../utils/ukTime';
import { useAuth } from '../../context/AuthContext';

interface BatchRef { id: string; name: string | null }
interface Transfer { from: BatchRef; to: BatchRef; transferredAt: string; actorId: string | null; actorName: string | null }

interface Course {
  _id: string;
  title: string;
  description: string;
}

interface User {
  _id: string;
  name: string;
  username: string;
  phone?: string;
  email?: string;
  isActive: boolean;
  enrolledCourse?: Course;
  currentBatches: BatchRef[];
  previousBatches: BatchRef[];
  transfers: Transfer[];
}

const emptyForm = {
  name: '',
  username: '',
  password: '',
  phone: '',
  email: '',
  enrolledCourse: '',
};

const passwordHelpText = 'Password must be at least 8 characters and include uppercase, lowercase, and a number.';
const isValidPassword = (password: string) =>
  password.length >= 8 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password);

export default function AdminUsers() {
  const { user: viewer } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('');
  const [batches, setBatches] = useState<{ _id: string; name: string; isActive: boolean }[]>([]);
  const [batchStudentId, setBatchStudentId] = useState('');
  const [sourceBatch, setSourceBatch] = useState('');
  const [targetBatch, setTargetBatch] = useState('');
  const [transferring, setTransferring] = useState(false);
  const [transferError, setTransferError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const fetchAll = async () => {
    try {
      const [ur, cr, br] = await Promise.all([adminApi.getUsers(), adminApi.getCourses(), batchApi.getAll()]);
      setUsers(ur.data.users);
      setCourses(cr.data.courses);
      setBatches(br.data.batches);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchAll();
  }, []);

  const closeModal = () => {
    setShowModal(false);
    setShowPassword(false);
  };

  const openCreate = () => {
    setEditUser(null);
    setForm(emptyForm);
    setError('');
    setShowPassword(false);
    setShowModal(true);
  };

  const openEdit = (user: User) => {
    setEditUser(user);
    setForm({
      name: user.name,
      username: user.username,
      password: '',
      phone: user.phone || '',
      email: user.email || '',
      enrolledCourse: user.enrolledCourse?._id || '',
    });
    setError('');
    setShowPassword(false);
    setShowModal(true);
  };

  const handleSave = async () => {
    setError('');
    if (!form.name || !form.username || (!editUser && !form.password)) {
      setError('Name, username and password are required');
      return;
    }
    if (form.password && !isValidPassword(form.password)) {
      setError(passwordHelpText);
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, string> = {
        name: form.name,
        username: form.username,
        phone: form.phone,
        email: form.email,
        enrolledCourse: form.enrolledCourse,
      };
      if (form.password) payload.password = form.password;

      if (editUser) {
        await adminApi.updateUser(editUser._id, payload);
      } else {
        await adminApi.createUser(payload);
      }

      await fetchAll();
      closeModal();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg || 'An error occurred');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this student?')) return;
    await adminApi.deleteUser(id);
    await fetchAll();
  };

  const toggleActive = async (user: User) => {
    await adminApi.updateUser(user._id, { isActive: !user.isActive });
    await fetchAll();
  };

  const filteredUsers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return users.filter((user) => (!batchFilter || (batchFilter === 'unassigned'
      ? !user.currentBatches.length : user.currentBatches.some(batch => batch.id === batchFilter))) && (
      [
        user.name,
        user.username,
        user.phone || '',
        user.email || '',
        user.enrolledCourse?.title || '',
        user._id,
      ].some((value) => value.toLowerCase().includes(normalizedSearch))
    ));
  }, [search, users, batchFilter]);

  const batchStudent = users.find(user => user._id === batchStudentId);
  const transfer = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!batchStudent || !sourceBatch || !targetBatch || transferring) return;
    setTransferring(true);
    setTransferError('');
    try {
      await batchApi.transferStudent(sourceBatch, batchStudent._id, targetBatch);
      await fetchAll();
      setSourceBatch(targetBatch);
      setTargetBatch('');
    } catch {
      setTransferError('Unable to transfer the student. Refresh the student list and retry.');
    } finally {
      setTransferring(false);
    }
  };

  if (loading) return <div className="loading-center"><div className="spinner" /></div>;

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Students</h1>
          <p className="page-subtitle">{filteredUsers.length} of {users.length} student{users.length !== 1 ? 's' : ''} shown</p>
        </div>
        <button id="add-student-btn" className="btn btn-primary" onClick={openCreate}>+ Add Student</button>
      </div>

      <div className="card" style={{ padding: '18px', marginBottom: '18px' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Search Students</label>
          <input
            className="form-input"
            placeholder="Search by name, username, phone, email, course, or student ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <label className="form-label" htmlFor="students-batch-filter">Current batch</label>
        <select id="students-batch-filter" className="form-input" value={batchFilter} onChange={event => setBatchFilter(event.target.value)}>
          <option value="">All batches</option><option value="unassigned">Not Assigned</option>
          {batches.filter(batch => batch.isActive).map(batch => <option key={batch._id} value={batch._id}>{batch.name}</option>)}
        </select>
      </div>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Username</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Enrolled Course</th>
              <th>Current Batch</th>
              <th>Previous Batches</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.length === 0 ? (
              <tr><td colSpan={9}><div className="empty-state"><div className="empty-icon">👤</div><p>No students matched that search.</p></div></td></tr>
            ) : filteredUsers.map((user) => (
              <tr key={user._id}>
                <td><strong>{user.name}</strong></td>
                <td style={{ color: 'var(--text-muted)', fontFamily: 'monospace' }}>@{user.username}</td>
                <td>{user.phone || <span className="text-muted">—</span>}</td>
                <td>{user.email || <span className="text-muted">—</span>}</td>
                <td>{user.enrolledCourse ? <span className="badge badge-scheduled">{user.enrolledCourse.title}</span> : <span className="text-muted">—</span>}</td>
                <td>{user.currentBatches.map(batch => batch.name).join(', ') || 'Not Assigned'}</td>
                <td>{user.previousBatches.map(batch => batch.name ?? batch.id).join(', ') || '—'}</td>
                <td>
                  <span className={`badge ${user.isActive ? 'badge-present' : 'badge-absent'}`}>
                    {user.isActive ? '✓ Active' : '✗ Inactive'}
                  </span>
                </td>
                <td>
                  <div className="actions-row">
                    <button className="btn btn-secondary btn-sm" onClick={() => {
                      setBatchStudentId(user._id);
                      setSourceBatch(user.currentBatches[0]?.id ?? '');
                      setTargetBatch('');
                      setTransferError('');
                    }}>Batch history</button>
                    <button className="btn btn-secondary btn-sm" onClick={() => openEdit(user)}>✏️ Edit</button>
                    <button className="btn btn-secondary btn-sm" onClick={() => toggleActive(user)}>
                      {user.isActive ? '🔒 Deactivate' : '🔓 Activate'}
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(user._id)}>🗑️</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {batchStudent && (
        <section className="card" style={{ padding: 18, marginTop: 18 }} aria-label="Batch history">
          <div className="page-header">
            <h2>{batchStudent.name} · Batch history</h2>
            <button className="btn btn-secondary" onClick={() => setBatchStudentId('')}>Close</button>
          </div>
          {batchStudent.transfers.length ? <ul>{batchStudent.transfers.map(item => (
            <li key={`${item.from.id}-${item.to.id}-${item.transferredAt}`}>
              {item.from.name ?? item.from.id} → {item.to.name ?? item.to.id} · {formatUkDateTime(item.transferredAt)}
              {item.actorId && ` · ${item.actorName ?? `Staff ID ${item.actorId}`}`}
            </li>
          ))}</ul> : <p>No recorded transfers</p>}
          {batchStudent.isActive && batchStudent.currentBatches.length > 0 &&
            (viewer?.role === 'admin' || viewer?.role === 'superadmin') && (
            <form onSubmit={transfer} className="actions-row">
              <label>From batch<select className="form-input" value={sourceBatch} onChange={e => setSourceBatch(e.target.value)}>
                {batchStudent.currentBatches.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
              </select></label>
              <label>To batch<select className="form-input" required value={targetBatch} onChange={e => setTargetBatch(e.target.value)}>
                <option value="">Select a batch</option>
                {batches.filter(batch => batch.isActive && !batchStudent.currentBatches.some(current => current.id === batch._id))
                  .map(batch => <option key={batch._id} value={batch._id}>{batch.name}</option>)}
              </select></label>
              <button className="btn btn-primary" disabled={transferring || !targetBatch}>Transfer student</button>
            </form>
          )}
          {transferError && <p role="alert">{transferError}</p>}
        </section>
      )}

      {showModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2>{editUser ? '✏️ Edit Student' : '+ Add New Student'}</h2>
              <button type="button" className="modal-close" onClick={closeModal}>✕</button>
            </div>

            {error && <div className="alert alert-error">⚠️ {error}</div>}

            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-input" placeholder="e.g. Rahul Sharma" value={form.name} onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Username (Login ID)</label>
              <input className="form-input" placeholder="e.g. rahul2024" value={form.username} onChange={(e) => setForm((prev) => ({ ...prev, username: e.target.value }))} />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Phone Number (optional)</label>
                <input className="form-input" placeholder="e.g. 9876543210" value={form.phone} onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Email (optional)</label>
                <input className="form-input" type="email" placeholder="e.g. student@example.com" value={form.email} onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">{editUser ? 'New Password (leave blank to keep)' : 'Password'}</label>
              <div style={{ position: 'relative' }}>
                <input
                  className="form-input"
                  style={{ paddingRight: '42px' }}
                  type={showPassword ? 'text' : 'password'}
                  placeholder={editUser ? 'Leave blank to keep current password' : 'e.g. Student2026'}
                  value={form.password}
                  onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    padding: 0,
                  }}
                >
                  {showPassword ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>{passwordHelpText}</div>
            </div>
            <div className="form-group">
              <label className="form-label">Enrolled Course</label>
              <select className="form-select" value={form.enrolledCourse} onChange={(e) => setForm((prev) => ({ ...prev, enrolledCourse: e.target.value }))}>
                <option value="">— No course —</option>
                {courses.map((course) => <option key={course._id} value={course._id}>{course.title}</option>)}
              </select>
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : (editUser ? '✓ Update Student' : '+ Create Student')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
