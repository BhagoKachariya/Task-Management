import { AlertCircle, FolderKanban, KeyRound, Loader2, Text } from 'lucide-react';
import { useState } from 'react';
import { api, errorMessage } from '../services/api';
import { Button, Modal } from './ui';
import { PROJECT_STATUSES, type Project, type ProjectStatus } from '../hooks/useProjects';

type Values = {
  name: string;
  key: string;
  description: string;
  status: ProjectStatus;
};

type Errors = Partial<Record<keyof Values, string>>;

const FORM_ID = 'project-form';
const KEY_PATTERN = /^[A-Za-z][A-Za-z0-9]{1,9}$/;

function suggestKey(name: string) {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '';
  const fromWords = words.length > 1 ? words.map((word) => word[0]).join('') : words[0].slice(0, 4);
  const cleaned = fromWords.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (!cleaned) return '';
  if (!/^[A-Za-z]/.test(cleaned)) return `P${cleaned}`.slice(0, 10);
  return cleaned.slice(0, 10);
}

function initialValues(project?: Project): Values {
  return {
    name: project?.name ?? '',
    key: project?.key ?? '',
    description: project?.description ?? '',
    status: project?.status ?? 'Active',
  };
}

export function validateProjectValues(values: Values): Errors {
  const errors: Errors = {};
  const name = values.name.trim();
  if (!name) errors.name = 'Project name is required.';
  else if (name.length < 2) errors.name = 'Use at least 2 characters.';
  else if (name.length > 60) errors.name = 'Keep the name under 60 characters.';

  const key = values.key.trim();
  if (!key) errors.key = 'Project key is required.';
  else if (!KEY_PATTERN.test(key)) errors.key = 'Use 2 to 10 letters or digits, starting with a letter.';

  if (values.description.length > 500) errors.description = 'Keep the description under 500 characters.';
  return errors;
}

export default function ProjectFormModal({
  project,
  onClose,
}: {
  project?: Project;
  onClose: (saved: boolean) => void;
}) {
  const editing = Boolean(project);
  const [values, setValues] = useState<Values>(() => initialValues(project));
  const [keyTouched, setKeyTouched] = useState(editing);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
    if (formError) setFormError('');
  };

  const changeName = (name: string) => {
    setValues((current) => {
      const next = { ...current, name };
      if (!keyTouched) next.key = suggestKey(name);
      return next;
    });
    if (errors.name) setErrors((current) => ({ ...current, name: undefined }));
    if (formError) setFormError('');
  };

  const submit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const nextErrors = validateProjectValues(values);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      setFormError('Please fix the highlighted fields.');
      const first = Object.keys(nextErrors).find((key) => nextErrors[key as keyof Values]);
      if (first) document.getElementById(`project-${first}`)?.focus();
      return;
    }
    setSubmitting(true);
    setFormError('');
    const body = {
      name: values.name.trim(),
      key: values.key.trim().toUpperCase(),
      description: values.description.trim(),
      status: values.status,
    };
    try {
      if (project) await api.put(`/projects/${project.id}`, body);
      else await api.post('/projects', body);
      onClose(true);
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => !submitting && onClose(false)}
      scrollable
      title={editing ? 'Edit Project' : 'New Project'}
      subtitle={editing ? 'Update project details, status or task ID prefix.' : 'Create a project to group tasks and keep your work organized.'}
      footer={
        <>
          <span className="tiny muted modal-footer-note">
            <span className="req">*</span> Required field
          </span>
          <div className="modal-footer-actions">
            <Button variant="secondary" onClick={() => onClose(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form={FORM_ID} disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 size={15} className="spin" /> {editing ? 'Saving…' : 'Creating…'}
                </>
              ) : editing ? (
                'Save Changes'
              ) : (
                'Create Project'
              )}
            </Button>
          </div>
        </>
      }
    >
      <form id={FORM_ID} className="project-form" onSubmit={submit} noValidate>
        {formError && (
          <p className="form-alert form-alert--error" role="alert">
            <AlertCircle size={16} aria-hidden="true" /> {formError}
          </p>
        )}

        <div className="form-grid form-grid--project">
          <label className="field field--required" htmlFor="project-name">
            <span className="field__label">Project Name</span>
            <div className="input-wrap">
              <FolderKanban size={15} className="input-wrap__icon" aria-hidden="true" />
              <input
                id="project-name"
                className={`input ${errors.name ? 'input--invalid' : ''}`}
                value={values.name}
                onChange={(event) => changeName(event.target.value)}
                placeholder="Example: Flowline Mobile App"
                maxLength={60}
                autoFocus
                required
                aria-required="true"
                aria-invalid={Boolean(errors.name)}
              />
            </div>
            {errors.name ? (
              <span className="field__error">{errors.name}</span>
            ) : (
              <span className="field__hint">A short name you will recognize in filters and task badges.</span>
            )}
          </label>

          <label className="field field--required" htmlFor="project-key">
            <span className="field__label">Project Key</span>
            <div className="input-wrap">
              <KeyRound size={15} className="input-wrap__icon" aria-hidden="true" />
              <input
                id="project-key"
                className={`input mono ${errors.key ? 'input--invalid' : ''}`}
                value={values.key}
                onChange={(event) => {
                  setKeyTouched(true);
                  set('key', event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10));
                }}
                placeholder="MOBILE"
                maxLength={10}
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                required
                aria-required="true"
                aria-invalid={Boolean(errors.key)}
              />
            </div>
            {errors.key ? (
              <span className="field__error">{errors.key}</span>
            ) : (
              <span className="field__hint">2–10 letters or digits. Used as the prefix for new task IDs, such as {values.key.trim().toUpperCase() || 'PROJ'}-12.</span>
            )}
          </label>
        </div>

        <label className="field" htmlFor="project-description">
          <span className="field__label">Description <span className="field__optional">Optional</span></span>
          <div className="input-wrap">
            <Text size={15} className="input-wrap__icon" aria-hidden="true" />
            <input
              id="project-description"
              className={`input ${errors.description ? 'input--invalid' : ''}`}
              value={values.description}
              onChange={(event) => set('description', event.target.value)}
              placeholder="What is this project about?"
              maxLength={500}
              aria-invalid={Boolean(errors.description)}
            />
          </div>
          {errors.description && <span className="field__error">{errors.description}</span>}
        </label>

        <label className="field" htmlFor="project-status">
          <span className="field__label">Status</span>
          <select
            id="project-status"
            className="select"
            value={values.status}
            onChange={(event) => set('status', event.target.value as ProjectStatus)}
          >
            {PROJECT_STATUSES.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
          <span className="field__hint">Archived projects stay visible for reporting, but cannot be chosen for new tasks.</span>
        </label>
      </form>
    </Modal>
  );
}
