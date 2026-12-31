import {
  AlertCircle,
  CalendarDays,
  FileText,
  FolderGit2,
  FolderKanban,
  GitBranch,
  GitPullRequest,
  Loader2,
  Type,
} from 'lucide-react';
import { useState } from 'react';
import { api, errorMessage } from '../services/api';
import { useProjects } from '../hooks/useProjects';
import { Button, Modal, cn } from './ui';
import type { Task } from './taskTypes';
import { PRIORITIES, STATUSES, dateInputValue, isHttpUrl, isValidBranchName } from './taskTypes';

type Values = {
  title: string;
  description: string;
  project: string;
  priority: string;
  status: string;
  dueDate: string;
  branchName: string;
  pullRequestUrl: string;
  repositoryUrl: string;
};

type Errors = Partial<Record<keyof Values, string>>;

const FORM_ID = 'task-form';

function initialValues(task?: Task, initialStatus = 'To Do', initialProjectId = ''): Values {
  return {
    title: task?.title ?? '',
    description: task?.description ?? '',
    project: task ? (task.project ?? '') : initialProjectId,
    priority: task?.priority ?? 'Medium',
    status: task?.status ?? initialStatus,
    dueDate: dateInputValue(task?.dueDate),
    branchName: task?.branchName ?? '',
    pullRequestUrl: task?.pullRequestUrl ?? '',
    repositoryUrl: task?.repositoryUrl ?? '',
  };
}

export function validateTaskValues(values: Values): Errors {
  const errors: Errors = {};
  const title = values.title.trim();
  if (!title) errors.title = 'Task title is required.';
  else if (title.length < 2) errors.title = 'Use at least 2 characters.';
  else if (title.length > 200) errors.title = 'Keep the title under 200 characters.';
  if (values.description.length > 10000) errors.description = 'Description is too long.';

  const branch = values.branchName.trim();
  if (branch && !isValidBranchName(branch)) {
    errors.branchName = 'Enter a valid Git branch name (for example feature/login-flow). No spaces or "..".';
  }

  const pr = values.pullRequestUrl.trim();
  if (pr && !isHttpUrl(pr)) errors.pullRequestUrl = 'Enter a valid URL starting with https:// (for example https://github.com/org/repo/pull/12).';

  const repo = values.repositoryUrl.trim();
  if (repo && !isHttpUrl(repo)) errors.repositoryUrl = 'Enter a valid URL starting with https:// (for example https://github.com/org/repo).';

  return errors;
}

export default function TaskFormModal({
  task,
  initialStatus = 'To Do',
  initialProjectId = '',
  onClose,
}: {
  task?: Task;
  initialStatus?: string;
  initialProjectId?: string;
  onClose: (saved: boolean) => void;
}) {
  const editing = Boolean(task);
  const { projects, loaded: projectsLoaded, error: projectsError } = useProjects();
  const [values, setValues] = useState<Values>(() => initialValues(task, initialStatus, initialProjectId));
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectableProjects = projects.filter(
    (project) => project.status !== 'Archived' || project.id === values.project || project.id === task?.project,
  );
  const hasUnknownProject = Boolean(values.project) && !projects.some((project) => project.id === values.project);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
    if (formError) setFormError('');
  };

  const submit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const nextErrors = validateTaskValues(values);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      setFormError('Please fix the highlighted fields.');
      const first = Object.keys(nextErrors).find((key) => nextErrors[key as keyof Values]);
      if (first) document.getElementById(`task-${first}`)?.focus();
      return;
    }
    setSubmitting(true);
    setFormError('');
    const body = {
      title: values.title.trim(),
      description: values.description.trim(),
      project: values.project || null,
      priority: values.priority,
      status: values.status,
      dueDate: values.dueDate || null,
      branchName: values.branchName.trim() || null,
      pullRequestUrl: values.pullRequestUrl.trim() || null,
      repositoryUrl: values.repositoryUrl.trim() || null,
    };
    try {
      if (task) await api.put(`/tasks/${task.id}`, body);
      else await api.post('/tasks', body);
      onClose(true);
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const fieldClass = (key: keyof Values, base = 'input') => cn(base, errors[key] && 'input--invalid');

  return (
    <Modal
      open
      onClose={() => !submitting && onClose(false)}
      scrollable
      size="lg"
      title={editing ? 'Edit Task' : 'Add Task'}
      subtitle={editing ? `${task!.taskId} · Update the details, branch or pull request link.` : 'Capture what needs to be done and link your development work.'}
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
                'Add Task'
              )}
            </Button>
          </div>
        </>
      }
    >
      <form id={FORM_ID} className="task-form" onSubmit={submit} noValidate>
        {formError && (
          <p className="form-alert form-alert--error" role="alert">
            <AlertCircle size={16} aria-hidden="true" /> {formError}
          </p>
        )}

        <section className="form-section">
          <div className="form-section__head">
            <span className="form-section__icon"><FileText size={15} /></span>
            <div>
              <h3 className="form-section__title">Basic Information</h3>
              <p className="form-section__hint">What the task is and when it needs to be finished.</p>
            </div>
          </div>
          <div className="form-section__body">
            <label className="field field--required" htmlFor="task-title">
              <span className="field__label">Task Title</span>
              <div className="input-wrap">
                <Type size={15} className="input-wrap__icon" aria-hidden="true" />
                <input
                  id="task-title"
                  className={fieldClass('title')}
                  value={values.title}
                  onChange={(event) => set('title', event.target.value)}
                  placeholder="Example: Build the login page"
                  maxLength={200}
                  autoFocus
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errors.title)}
                />
              </div>
              {errors.title && <span className="field__error">{errors.title}</span>}
            </label>

            <label className="field" htmlFor="task-description">
              <span className="field__label">Task Description</span>
              <textarea
                id="task-description"
                className={fieldClass('description', 'textarea')}
                rows={3}
                value={values.description}
                onChange={(event) => set('description', event.target.value)}
                placeholder="Add context, acceptance criteria, or anything useful to finish this task."
                maxLength={10000}
              />
              {errors.description && <span className="field__error">{errors.description}</span>}
            </label>

            <label className="field" htmlFor="task-project">
              <span className="field__label">Project <span className="field__optional">Optional</span></span>
              <div className="input-wrap">
                <FolderKanban size={15} className="input-wrap__icon" aria-hidden="true" />
                <select
                  id="task-project"
                  className="select"
                  value={values.project}
                  disabled={!projectsLoaded && !values.project}
                  onChange={(event) => set('project', event.target.value)}
                >
                  <option value="">{projectsLoaded ? 'No project' : 'Loading projects…'}</option>
                  {hasUnknownProject && <option value={values.project}>Current project</option>}
                  {selectableProjects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name} ({project.key}){project.status === 'Archived' ? ' — Archived' : ''}
                    </option>
                  ))}
                </select>
              </div>
              {projectsError ? (
                <span className="field__error">Could not load projects: {projectsError}</span>
              ) : projectsLoaded && projects.length === 0 ? (
                <span className="field__hint">No projects yet. Create one from the Projects page, or leave this task without a project.</span>
              ) : (
                <span className="field__hint">Choose a project to group this task and filter it on My Day and Board.</span>
              )}
            </label>

            <div className="form-grid form-grid--three">
              <label className="field" htmlFor="task-priority">
                <span className="field__label">Priority</span>
                <select id="task-priority" className="select" value={values.priority} onChange={(event) => set('priority', event.target.value)}>
                  {PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>{priority}</option>
                  ))}
                </select>
              </label>
              <label className="field" htmlFor="task-status">
                <span className="field__label">Status</span>
                <select id="task-status" className="select" value={values.status} onChange={(event) => set('status', event.target.value)}>
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </label>
              <label className="field" htmlFor="task-dueDate">
                <span className="field__label">Due Date</span>
                <input
                  id="task-dueDate"
                  className="input"
                  type="date"
                  value={values.dueDate}
                  onChange={(event) => set('dueDate', event.target.value)}
                />
              </label>
            </div>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section__head">
            <span className="form-section__icon form-section__icon--dev"><GitBranch size={15} /></span>
            <div>
              <h3 className="form-section__title">Development Information</h3>
              <p className="form-section__hint">Connect this task to your Git branch and GitHub pull request.</p>
            </div>
          </div>
          <div className="form-section__body">
            <label className="field" htmlFor="task-branchName">
              <span className="field__label">Branch Name</span>
              <div className="input-wrap">
                <GitBranch size={15} className="input-wrap__icon" aria-hidden="true" />
                <input
                  id="task-branchName"
                  className={cn(fieldClass('branchName'), 'mono')}
                  value={values.branchName}
                  onChange={(event) => set('branchName', event.target.value)}
                  placeholder="feature/task-management"
                  maxLength={120}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-invalid={Boolean(errors.branchName)}
                />
              </div>
              {errors.branchName ? (
                <span className="field__error">{errors.branchName}</span>
              ) : (
                <span className="field__hint">Git branch name only, for example fix/login-bug.</span>
              )}
            </label>

            <div className="form-grid">
              <label className="field" htmlFor="task-pullRequestUrl">
                <span className="field__label">Pull Request URL</span>
                <div className="input-wrap">
                  <GitPullRequest size={15} className="input-wrap__icon" aria-hidden="true" />
                  <input
                    id="task-pullRequestUrl"
                    className={fieldClass('pullRequestUrl')}
                    type="url"
                    inputMode="url"
                    value={values.pullRequestUrl}
                    onChange={(event) => set('pullRequestUrl', event.target.value)}
                    placeholder="https://github.com/org/repo/pull/42"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-invalid={Boolean(errors.pullRequestUrl)}
                  />
                </div>
                {errors.pullRequestUrl ? (
                  <span className="field__error">{errors.pullRequestUrl}</span>
                ) : (
                  <span className="field__hint">Optional. Opens directly from the task once saved.</span>
                )}
              </label>

              <label className="field" htmlFor="task-repositoryUrl">
                <span className="field__label">GitHub Repository URL <span className="field__optional">Optional</span></span>
                <div className="input-wrap">
                  <FolderGit2 size={15} className="input-wrap__icon" aria-hidden="true" />
                  <input
                    id="task-repositoryUrl"
                    className={fieldClass('repositoryUrl')}
                    type="url"
                    inputMode="url"
                    value={values.repositoryUrl}
                    onChange={(event) => set('repositoryUrl', event.target.value)}
                    placeholder="https://github.com/org/repo"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-invalid={Boolean(errors.repositoryUrl)}
                  />
                </div>
                {errors.repositoryUrl ? (
                  <span className="field__error">{errors.repositoryUrl}</span>
                ) : (
                  <span className="field__hint">Optional. Used as a quick link to the repository.</span>
                )}
              </label>
            </div>
          </div>
        </section>

        {editing && task?.createdAt && (
          <p className="task-form__meta">
            <CalendarDays size={13} aria-hidden="true" /> Created {new Date(task.createdAt).toLocaleDateString()}
          </p>
        )}
      </form>
    </Modal>
  );
}
