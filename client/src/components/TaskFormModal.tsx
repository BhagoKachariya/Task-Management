import {
  CalendarDays,
  List as ListIcon,
  Layers as ProjectIcon,
  Tag as TagIcon,
  Target as TargetIcon,
  User as UserIcon,
} from 'lucide-react';
import { useState } from 'react';
import { api, errorMessage } from '../services/api';
import { useAppSelector } from '../store';
import { Button, Modal } from './ui';
import type { Options } from '../hooks/useGet';
import { PRIORITIES, STATUSES } from './taskTypes';

const SECTIONS: Array<{ key: string; title: string; icon: React.ReactNode }> = [
  { key: 'task-details', title: 'Task details', icon: <ListIcon size={13} /> },
  { key: 'assignment', title: 'Assignment', icon: <UserIcon size={13} /> },
  { key: 'schedule', title: 'Schedule', icon: <CalendarDays size={13} /> },
  { key: 'priority-tracking', title: 'Priority & tracking', icon: <TargetIcon size={13} /> },
];

export default function TaskFormModal({
  options,
  initialProject = '',
  initialStatus = 'To Do',
  onClose,
}: {
  options: Options;
  initialProject?: string;
  initialStatus?: string;
  onClose: (saved: boolean) => void;
}) {
  const role = useAppSelector((state) => state.auth.user?.role);
  const me = useAppSelector((state) => state.auth.user);
  const [values, setValues] = useState({
    title: '',
    description: '',
    project: initialProject,
    assignedTo: '',
    status: initialStatus,
    priority: 'Medium',
    startDate: '',
    dueDate: '',
    estimatedHours: '',
    tags: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    if (values.title.trim().length < 2) {
      setError('Enter a title of at least 2 characters.');
      return;
    }
    setSubmitting(true);
    setError('');
    const body: Record<string, unknown> = {
      title: values.title.trim(),
      description: values.description,
      project: values.project || null,
      status: values.status,
      priority: values.priority,
      startDate: values.startDate || undefined,
      dueDate: values.dueDate || undefined,
      estimatedHours: values.estimatedHours === '' ? undefined : Number(values.estimatedHours),
      tags: values.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    };
    if (role !== 'member' && values.assignedTo) body.assignedTo = values.assignedTo;
    try {
      await api.post('/tasks', body);
      onClose(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => onClose(false)}
      scrollable
      className="modal--create-task"
      title="Create task"
      subtitle="Add a task to a project or your personal list."
      footer={
        <>
          <span className="tiny muted">
            Assigned by {me?.fullName ?? 'you'} when the task is created.
          </span>
          <div className="modal-footer-actions">
            <Button variant="secondary" onClick={() => onClose(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={submit} disabled={submitting} className="btn--lg">
              {submitting ? 'Creating…' : 'Create task'}
            </Button>
          </div>
        </>
      }
    >
      <div className="stack gap-3">
        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}

        <section className="form-card">
          <div className="form-card__header">
            <span className="form-card__icon">{SECTIONS[0].icon}</span>
            <span className="form-card__title">{SECTIONS[0].title}</span>
          </div>
          <div className="form-card__body stack gap-3">
            <label className="field field--required">
              <span className="field__label">Title</span>
              <input
                className="input"
                value={values.title}
                onChange={(event) => set('title', event.target.value)}
                placeholder="What needs to be done?"
                maxLength={200}
                autoFocus
                required
                aria-required="true"
              />
            </label>
            <label className="field">
              <span className="field__label">Description</span>
              <textarea
                className="textarea"
                style={{ height: 100 }}
                value={values.description}
                onChange={(event) => set('description', event.target.value)}
                placeholder="Add context, acceptance criteria, or links"
              />
              <span className="field__hint">Optional details that help the assignee understand the work.</span>
            </label>
          </div>
        </section>

        <section className="form-card">
          <div className="form-card__header">
            <span className="form-card__icon">{SECTIONS[1].icon}</span>
            <span className="form-card__title">{SECTIONS[1].title}</span>
          </div>
          <div className="form-card__body stack gap-3">
            <div className="form-grid">
              <label className="field">
                <span className="field__label">Project</span>
                <select className="select" value={values.project} onChange={(event) => set('project', event.target.value)}>
                  <option value="">Personal (no project)</option>
                  {options.projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>
              {role !== 'member' && (
                <label className="field">
                  <span className="field__label">Assigned to</span>
                  <select className="select" value={values.assignedTo} onChange={(event) => set('assignedTo', event.target.value)}>
                    <option value="">Unassigned (assign to me)</option>
                    {options.users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name}
                      </option>
                    ))}
                  </select>
                  <span className="field__hint">Leave unassigned to assign to yourself.</span>
                </label>
              )}
            </div>
          </div>
        </section>

        <section className="form-card">
          <div className="form-card__header">
            <span className="form-card__icon">{SECTIONS[2].icon}</span>
            <span className="form-card__title">{SECTIONS[2].title}</span>
          </div>
          <div className="form-card__body stack gap-3">
            <div className="form-grid">
              <label className="field">
                <span className="field__label">Start date</span>
                <input
                  className="input"
                  type="date"
                  value={values.startDate}
                  onChange={(event) => set('startDate', event.target.value)}
                />
              </label>
              <label className="field">
                <span className="field__label">Due date</span>
                <input
                  className="input"
                  type="date"
                  value={values.dueDate}
                  onChange={(event) => set('dueDate', event.target.value)}
                />
              </label>
            </div>
          </div>
        </section>

        <section className="form-card">
          <div className="form-card__header">
            <span className="form-card__icon">{SECTIONS[3].icon}</span>
            <span className="form-card__title">{SECTIONS[3].title}</span>
          </div>
          <div className="form-card__body stack gap-3">
            <div className="form-grid">
              <label className="field">
                <span className="field__label">Status</span>
                <select className="select" value={values.status} onChange={(event) => set('status', event.target.value)}>
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field__label">Priority</span>
                <select className="select" value={values.priority} onChange={(event) => set('priority', event.target.value)}>
                  {PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="form-grid">
              <label className="field">
                <span className="field__label">Estimated hours</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  step="0.5"
                  value={values.estimatedHours}
                  onChange={(event) => set('estimatedHours', event.target.value)}
                />
              </label>
              <label className="field">
                <span className="field__label">Tags</span>
                <input
                  className="input"
                  value={values.tags}
                  onChange={(event) => set('tags', event.target.value)}
                  placeholder="Design, urgent, frontend"
                />
                <span className="field__hint">Comma separated.</span>
              </label>
            </div>
          </div>
        </section>
      </div>
    </Modal>
  );
}