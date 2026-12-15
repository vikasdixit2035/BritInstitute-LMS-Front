import { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';

import {
  studentSuccessApi,
  type StudentSuccessStory
} from '../../api/studentSuccessApi';

import './AdminStudentSuccess.css';

const emptyForm = {
  name: '',
  role: '',
  company: '',
  course: 'Data Analytics with Gen AI',
  consentApproved: false,
  order: 0,
};

function getError(error: unknown) {
  if (isAxiosError(error)) {
    return error.response?.data?.message
      || error.message;
  }

  return error instanceof Error
    ? error.message
    : 'Something went wrong.';
}

export default function AdminStudentSuccess() {

  const [stories, setStories] =
    useState<StudentSuccessStory[]>([]);

  const [form, setForm] =
    useState({ ...emptyForm });

  const [editing, setEditing] =
    useState<StudentSuccessStory | null>(null);

  const [photo, setPhoto] =
    useState<File | null>(null);

  const [preview, setPreview] =
    useState('');

  const [showForm, setShowForm] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState('');

  const [message, setMessage] =
    useState('');

  const [inputKey, setInputKey] =
    useState(0);

  const loadStories = async () => {
    setLoading(true);

    try {
      const response =
        await studentSuccessApi.getAll();

      setStories(response.data.data || []);
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStories();
  }, []);

  useEffect(() => {
    if (!photo) {
      setPreview('');
      return;
    }

    const url = URL.createObjectURL(photo);
    setPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const resetForm = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setPhoto(null);
    setInputKey(k => k + 1);
    setShowForm(false);
  };

  const addStudent = () => {
    resetForm();
    setError('');
    setMessage('');
    setShowForm(true);
  };

  const editStudent = (
    story: StudentSuccessStory
  ) => {
    setEditing(story);

    setForm({
      name: story.name,
      role: story.role,
      company: story.company,
      course: story.course,
      consentApproved: story.consentApproved,
      order: story.order,
    });

    setPhoto(null);
    setInputKey(k => k + 1);
    setError('');
    setMessage('');
    setShowForm(true);
  };

  const selectPhoto = (
    file: File | undefined
  ) => {
    setError('');

    if (!file) {
      setPhoto(null);
      return;
    }

    if (![
      'image/jpeg',
      'image/png',
      'image/webp'
    ].includes(file.type)) {
      setPhoto(null);
      setInputKey(k => k + 1);
      setError('Use JPG, PNG or WebP images only.');
      return;
    }

    if (file.size > 1024 * 1024) {
      setPhoto(null);
      setInputKey(k => k + 1);
      setError('Photo must be smaller than 1 MB.');
      return;
    }

    setPhoto(file);
  };

  const saveStudent = async (
    published: boolean
  ) => {
    if (saving) return;

    setError('');
    setMessage('');

    if (
      !form.name.trim() ||
      !form.role.trim() ||
      !form.company.trim() ||
      !form.course.trim()
    ) {
      setError('Please complete all student details.');
      return;
    }

    if (
      published &&
      !form.consentApproved
    ) {
      setError(
        'Student consent is required before publishing.'
      );
      return;
    }

    if (
      published &&
      !photo &&
      !editing?.hasPhoto
    ) {
      setError('Please upload a student photograph.');
      return;
    }

    if (
      !Number.isInteger(form.order) ||
      form.order < 0 ||
      form.order > 9999
    ) {
      setError('Display order must be between 0 and 9999.');
      return;
    }

    const data = new FormData();

    data.append('name', form.name.trim());
    data.append('role', form.role.trim());
    data.append('company', form.company.trim());
    data.append('course', form.course.trim());
    data.append('order', String(form.order));

    data.append(
      'consentApproved',
      String(form.consentApproved)
    );

    data.append(
      'published',
      String(published)
    );

    if (photo) {
      data.append('photo', photo);
    }

    setSaving(true);

    try {
      if (editing) {
        await studentSuccessApi.update(
          editing.id, data
        );
      } else {
        await studentSuccessApi.create(data);
      }

      resetForm();

      setMessage(
        published
          ? 'Student story published successfully.'
          : 'Student story saved as draft.'
      );

      await loadStories();

    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteStudent = async (
    story: StudentSuccessStory
  ) => {
    if (saving) return;

    if (!window.confirm(
      `Delete the success story for ${story.name}? ` +
      'Their LMS account will not be affected.'
    )) return;

    setSaving(true);
    setError('');
    setMessage('');

    try {
      await studentSuccessApi.remove(story.id);

      if (editing?.id === story.id) {
        resetForm();
      }

      setMessage('Student story deleted.');

      await loadStories();
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  };

  const publishedCount =
    stories.filter(
      s => s.published && s.consentApproved
    ).length;

  return (
    <div className="brit-ss-admin">

      <header className="brit-ss-header">
        <div>
          <span>BRIT INSTITUTE</span>
          <h1>Student Success Stories</h1>
          <p>
            Manage learner achievements displayed
            on the LMS login page.
          </p>
        </div>

        <button
          type="button"
          className="brit-ss-gold"
          disabled={saving}
          onClick={addStudent}
        >
          + Add Student
        </button>
      </header>

      <div className="brit-ss-stats">

        <div>
          <span>Total Stories</span>
          <strong>{stories.length}</strong>
        </div>

        <div>
          <span>Published</span>
          <strong>{publishedCount}</strong>
        </div>

        <div>
          <span>Drafts</span>
          <strong>
            {stories.length - publishedCount}
          </strong>
        </div>

      </div>

      {error && (
        <div role="alert" className="brit-ss-error">
          {error}
        </div>
      )}

      {message && (
        <div role="status" className="brit-ss-message">
          {message}
        </div>
      )}

      {showForm && (
        <section className="brit-ss-form">

          <h2>
            {editing
              ? 'Edit Student'
              : 'Add Student'}
          </h2>

          <fieldset disabled={saving}>

            <div className="brit-ss-fields">

              <label>
                Student Name
                <input
                  maxLength={120}
                  value={form.name}
                  onChange={e => setForm({
                    ...form,
                    name: e.target.value
                  })}
                  placeholder="Enter student name"
                />
              </label>

              <label>
                Job Designation
                <input
                  maxLength={120}
                  value={form.role}
                  onChange={e => setForm({
                    ...form,
                    role: e.target.value
                  })}
                  placeholder="Senior Data Analyst"
                />
              </label>

              <label>
                Company Name
                <input
                  maxLength={120}
                  value={form.company}
                  onChange={e => setForm({
                    ...form,
                    company: e.target.value
                  })}
                  placeholder="Enter company name"
                />
              </label>

              <label>
                Course Name
                <input
                  maxLength={150}
                  value={form.course}
                  onChange={e => setForm({
                    ...form,
                    course: e.target.value
                  })}
                />
              </label>

            </div>

            <label className="brit-ss-upload">

              Student Photograph

              {preview && (
                <img
                  src={preview}
                  alt="Selected student photograph"
                />
              )}

              <input
                key={inputKey}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={e =>
                  selectPhoto(e.target.files?.[0])
                }
              />

              <small>
                JPG, PNG or WebP · Maximum 1 MB
              </small>

              {editing?.hasPhoto && !photo && (
                <small>
                  Existing photograph will be retained.
                </small>
              )}

            </label>

            <label>
              Display Order
              <input
                type="number"
                min={0}
                max={9999}
                step={1}
                value={form.order}
                onChange={e => setForm({
                  ...form,
                  order: Number(e.target.value)
                })}
              />
            </label>

            <label className="brit-ss-consent">
              <input
                type="checkbox"
                checked={form.consentApproved}
                onChange={e => setForm({
                  ...form,
                  consentApproved: e.target.checked
                })}
              />

              Student has approved public display
              of their photograph and details.
            </label>

            <div className="brit-ss-actions">

              <button
                type="button"
                onClick={resetForm}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => saveStudent(false)}
              >
                {editing?.published
                  ? 'Save & Unpublish'
                  : 'Save Draft'}
              </button>

              <button
                type="button"
                className="brit-ss-gold"
                onClick={() => saveStudent(true)}
              >
                {saving
                  ? 'Saving...'
                  : 'Save & Publish'}
              </button>

            </div>

          </fieldset>
        </section>
      )}

      <section className="brit-ss-list">

        <h2>All Student Stories</h2>

        {loading && <p>Loading stories...</p>}

        {!loading && stories.length === 0 && (
          <p>No student stories added yet.</p>
        )}

        <div className="brit-ss-grid">

          {stories.map(story => (
            <article
              key={story.id}
              className="brit-ss-card"
            >

              {story.published &&
                story.consentApproved &&
                story.hasPhoto && (
                  <img
                    src={studentSuccessApi.photoUrl(
                      `/student-success/public/${story.id}/photo`
                    )}
                    alt={story.name}
                    loading="lazy"
                  />
              )}

              <h3>{story.name}</h3>

              <strong>{story.role}</strong>

              <p>{story.company}</p>
              <p>{story.course}</p>

              <span className={
                story.published &&
                story.consentApproved
                  ? 'brit-ss-published'
                  : 'brit-ss-draft'
              }>
                {story.published &&
                 story.consentApproved
                  ? 'Published'
                  : 'Draft'}
              </span>

              <div className="brit-ss-actions">

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => editStudent(story)}
                >
                  Edit
                </button>

                <button
                  type="button"
                  className="brit-ss-delete"
                  disabled={saving}
                  onClick={() => deleteStudent(story)}
                >
                  Delete
                </button>

              </div>

            </article>
          ))}

        </div>
      </section>

    </div>
  );
}
