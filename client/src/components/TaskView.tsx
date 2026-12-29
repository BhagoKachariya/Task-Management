import {
  AlertTriangle,
  CalendarDays,
  Pencil,
  Paperclip,
  Send,
  Tag,
  Target as StatusIcon,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAppSelector } from '../store';
import { useGet } from '../hooks/useGet';
import { api, errorMessage } from '../services/api';
import { useToast, Avatar, Button, ConfirmDialog, IconButton, Modal, PriorityIcon, Skeleton, StatusBadge } from './ui';
import type { Options } from '../hooks/useGet';
import type { Task } from './taskTypes';
import { PRIORITIES, dueLabel, formatDate, timeAgo } from './taskTypes';

type Entry = { id: string; by: string; createdAt: string; text?: string; message?: string };
type Details = {
  comments: Entry[];
  activity: Entry[];
  attachments: { id: string; name: string }[];
};

export default function TaskView({
  task,
  options,
  onClose,
}: {
  task: Task;
  options: Options;
  onClose: (saved: boolean) => void;
}) {
  const user = useAppSelector((state) => state.auth.user);
  const toast = useToast();
  const [form, setForm] = useState<Task>(task);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [titleEditing, setTitleEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(task.title);
  const [descriptionEditing, setDescriptionEditing] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState(task.description ?? '');
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [estimateDraft, setEstimateDraft] = useState(task.estimatedHours?.toString() ?? '');
  const [actualDraft, setActualDraft] = useState(task.actualHours?.toString() ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: details, error: detailsError, reload } = useGet<Details>(`/tasks/${task.id}/details`);

  const can = useMemo(() => new Set(form.editable), [form.editable]);
  const users = useMemo(() => {
    const list = [...options.users];
    if (form.assignedTo && !list.some((item) => item.id === form.assignedTo)) {
      list.unshift({ id: form.assignedTo, name: form.assigneeName ?? 'Current assignee' });
    }
    if (user && !list.some((item) => item.id === user.id)) list.unshift({ id: user.id, name: 'Me' });
    return list;
  }, [options.users, form.assignedTo, form.assigneeName, user]);

  const persist = async (patch: Partial<Task>, successMessage?: string): Promise<boolean> => {
    setSaving(true);
    try {
      const clean = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
      await api.put(`/tasks/${task.id}`, clean);
      setForm((current) => ({ ...current, ...clean, tags: Array.isArray(clean.tags) ? clean.tags : current.tags }));
      setDirty(true);
      reload();
      if (successMessage) toast(successMessage, 'success');
      return true;
    } catch (error) {
      toast(errorMessage(error), 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveTitle = async () => {
    const title = titleDraft.trim();
    if (title.length < 2) {
      toast('Title must be at least 2 characters', 'error');
      return;
    }
    if (await persist({ title }, 'Title updated')) setTitleEditing(false);
  };

  const saveDescription = async () => {
    if (await persist({ description: descriptionDraft }, 'Description updated')) setDescriptionEditing(false);
  };

  const cancelTitle = () => {
    setTitleDraft(form.title);
    setTitleEditing(false);
  };

  const cancelDescription = () => {
    setDescriptionDraft(form.description ?? '');
    setDescriptionEditing(false);
  };

  const addTag = () => {
    const tag = tagInput.trim().replace(/,$/, '');
    if (!tag) return;
    if (form.tags.includes(tag)) {
      setTagInput('');
      return;
    }
    setTagInput('');
    void persist({ tags: [...form.tags, tag].slice(0, 20) }, 'Tags updated');
  };

  const removeTag = (tag: string) => {
    void persist({ tags: form.tags.filter((item) => item !== tag) }, 'Tags updated');
  };

  const commitHours = (field: 'estimatedHours' | 'actualHours') => {
    const raw = field === 'estimatedHours' ? estimateDraft : actualDraft;
    const value = raw === '' ? null : Number(raw);
    if (Number.isNaN(value)) return;
    void persist({ [field]: value } as Partial<Task>);
  };

  const postComment = async () => {
    const text = commentText.trim();
    if (!text || commentBusy) return;
    setCommentBusy(true);
    try {
      await api.post(`/tasks/${task.id}/comments`, { text });
      setCommentText('');
      reload();
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setCommentBusy(false);
    }
  };

  const uploadAttachment = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      await api.post(`/tasks/${task.id}/attachments`, body);
      reload();
      toast('Attachment added', 'success');
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setUploading(false);
    }
  };

  const download = async (id: string, name: string) => {
    try {
      const response = await api.get<Blob>(`/tasks/${task.id}/attachments/${id}`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  };

  const remove = async () => {
    try {
      await api.delete(`/tasks/${task.id}`);
      toast('Task deleted', 'success');
      onClose(true);
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  };

  const close = () => onClose(dirty);

  const due = form.dueDate ? dueLabel(form) : 'No due date';

  return (
    <>
      <Modal
        open
        onClose={close}
        scrollable
        className="modal--create-task"
        ariaLabel={`Task ${form.taskId}`}
        header={
          <div className="task-view__header">
            <div className="task-view__head-left">
              <div className="task-view__id">
                <span className="mono">{form.taskId}</span>
                <span>·</span>
                <span>{form.projectName ?? 'Personal'}</span>
                {form.overdue && (
                  <span className="badge badge--danger">
                    <AlertTriangle size={12} aria-hidden="true" /> Overdue
                  </span>
                )}
              </div>
              {titleEditing ? (
                <div className="row gap-2" style={{ alignItems: 'center', marginTop: 4 }}>
                  <input
                    className="input"
                    style={{ fontSize: 18, fontWeight: 700, padding: '6px 12px', height: 'auto', minHeight: 'auto' }}
                    value={titleDraft}
                    onChange={(event) => setTitleDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        void saveTitle();
                      }
                      if (event.key === 'Escape') cancelTitle();
                    }}
                    autoFocus
                    aria-label="Task title"
                  />
                  <Button size="sm" variant="primary" onClick={() => void saveTitle()} disabled={saving}>
                    Save
                  </Button>
                  <Button size="sm" variant="ghost" onClick={cancelTitle}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <h2 className="task-view__title">{form.title}</h2>
              )}
              <div className="tiny muted" style={{ marginTop: 3 }}>
                Created by {form.creatorName ?? 'unnamed'} ·{' '}
                {form.startDate ? `Starts ${formatDate(form.startDate)}` : 'No start date'}
              </div>
            </div>
            <div className="task-view__head-actions">
              {can.has('title') && !titleEditing && (
                <IconButton
                  label="Edit title"
                  onClick={() => {
                    setTitleDraft(form.title);
                    setTitleEditing(true);
                  }}
                >
                  <Pencil size={17} />
                </IconButton>
              )}
              {can.has('title') && (
                <Button variant="danger-ghost" size="sm" onClick={() => setConfirmDelete(true)}>
                  <Trash2 size={15} /> Delete
                </Button>
              )}
              <IconButton label="Close task" onClick={close}>
                <X size={19} />
              </IconButton>
            </div>
          </div>
        }
        footer={
          <>
            <span className="tiny muted">
              {saving ? 'Saving changes…' : dirty ? 'Changes saved to this task' : 'No unsaved changes'}
              {form.creatorName ? ` · Assigned by ${form.creatorName}` : ''}
            </span>
            <div className="modal-footer-actions">
              <Button variant="ghost" size="sm" onClick={close}>
                Close
              </Button>
              {can.has('title') && (
                <Button variant="danger-ghost" size="sm" onClick={() => setConfirmDelete(true)}>
                  Delete
                </Button>
              )}
            </div>
          </>
        }
      >
        <div className="stack gap-3">
          {detailsError && (
            <p className="field__error" role="alert">
              {detailsError}
            </p>
          )}

          <section className="form-card">
            <div className="form-card__header">
              <span className="form-card__icon"><Pencil size={13} /></span>
              <span className="form-card__title">Description</span>
            </div>
            <div className="form-card__body stack gap-3">
              {descriptionEditing ? (
                <div className="task-description-edit">
                  <textarea
                    className="textarea"
                    style={{ height: 100 }}
                    value={descriptionDraft}
                    onChange={(event) => setDescriptionDraft(event.target.value)}
                    aria-label="Task description"
                    autoFocus
                  />
                  <div className="row gap-2" style={{ justifyContent: 'flex-end' }}>
                    <Button size="sm" variant="secondary" onClick={cancelDescription}>
                      Cancel
                    </Button>
                    <Button size="sm" variant="primary" onClick={() => void saveDescription()} disabled={saving}>
                      Save description
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <p className={`task-text ${form.description ? '' : 'task-text--empty'}`}>
                    {form.description || 'No description yet.'}
                  </p>
                  {can.has('description') && (
                    <Button variant="ghost" size="sm" onClick={() => {
                      setDescriptionDraft(form.description ?? '');
                      setDescriptionEditing(true);
                    }}>
                      <Pencil size={14} /> Edit
                    </Button>
                  )}
                </>
              )}
            </div>
          </section>

          <section className="form-card">
            <div className="form-card__header">
              <span className="form-card__icon"><StatusIcon size={13} /></span>
              <span className="form-card__title">Status &amp; assignee</span>
            </div>
            <div className="form-card__body stack gap-3">
              <div className="form-grid">
                <label className="field">
                  <span className="field__label">Status</span>
                  {can.has('status') ? (
                    <select
                      className="select"
                      value={form.status}
                      aria-label="Status"
                      onChange={(event) => void persist({ status: event.target.value }, 'Status updated')}
                    >
                      {[
                        'Backlog',
                        'To Do',
                        'In Progress',
                        'In Review',
                        'Testing',
                        'Completed',
                        'On Hold',
                      ].map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <StatusBadge status={form.status} />
                  )}
                </label>
                <label className="field">
                  <span className="field__label">Assignee</span>
                  {can.has('assignedTo') ? (
                    <select
                      className="select"
                      value={form.assignedTo ?? user?.id ?? ''}
                      aria-label="Assignee"
                      onChange={(event) => void persist({ assignedTo: event.target.value }, 'Assignee updated')}
                    >
                      {users.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="task-meta__value row gap-2">
                      <Avatar name={form.assigneeName} size="sm" />
                      {form.assigneeName ?? 'Unassigned'}
                    </span>
                  )}
                </label>
              </div>
            </div>
          </section>

          <section className="form-card">
            <div className="form-card__header">
              <span className="form-card__icon"><PriorityIcon priority={form.priority} /></span>
              <span className="form-card__title">Priority &amp; dates</span>
            </div>
            <div className="form-card__body stack gap-3">
              <div className="form-grid">
                <label className="field">
                  <span className="field__label">Priority</span>
                  {can.has('priority') ? (
                    <select
                      className="select"
                      value={form.priority}
                      aria-label="Priority"
                      onChange={(event) => void persist({ priority: event.target.value }, 'Priority updated')}
                    >
                      {PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>
                          {priority}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className={`priority-pill priority-pill--${form.priority.toLowerCase()}`}>
                      <PriorityIcon priority={form.priority} />
                      {form.priority}
                    </span>
                  )}
                </label>
                <label className="field">
                  <span className="field__label">Start date</span>
                  {can.has('startDate') ? (
                    <input
                      className="input"
                      type="date"
                      value={form.startDate?.slice(0, 10) ?? ''}
                      aria-label="Start date"
                      onChange={(event) => void persist({ startDate: event.target.value === '' ? undefined : event.target.value })}
                    />
                  ) : (
                    <span className="task-meta__value">{formatDate(form.startDate)}</span>
                  )}
                </label>
              </div>
              <div className="form-grid">
                <label className="field">
                  <span className="field__label">Due date</span>
                  {can.has('dueDate') ? (
                    <input
                      className="input"
                      type="date"
                      value={form.dueDate?.slice(0, 10) ?? ''}
                      aria-label="Due date"
                      onChange={(event) => void persist({ dueDate: event.target.value === '' ? undefined : event.target.value })}
                    />
                  ) : (
                    <span className="task-meta__value">{formatDate(form.dueDate)}</span>
                  )}
                </label>
                <label className="field">
                  <span className="field__label">Est. hours</span>
                  {can.has('estimatedHours') ? (
                    <input
                      className="input"
                      type="number"
                      min={0}
                      step="0.5"
                      value={estimateDraft}
                      aria-label="Estimated hours"
                      onChange={(event) => setEstimateDraft(event.target.value)}
                      onBlur={() => commitHours('estimatedHours')}
                    />
                  ) : (
                    <span className="task-meta__value">{form.estimatedHours ?? '—'}</span>
                  )}
                </label>
                <label className="field">
                  <span className="field__label">Actual hours</span>
                  {can.has('actualHours') ? (
                    <input
                      className="input"
                      type="number"
                      min={0}
                      step="0.5"
                      value={actualDraft}
                      aria-label="Actual hours"
                      onChange={(event) => setActualDraft(event.target.value)}
                      onBlur={() => commitHours('actualHours')}
                    />
                  ) : (
                    <span className="task-meta__value">{form.actualHours ?? '—'}</span>
                  )}
                </label>
              </div>
              <div className="tiny" style={{ marginTop: -4 }}>
                {form.dueDate ? (
                  form.overdue ? (
                    <span style={{ color: 'var(--danger)' }}>
                      <AlertTriangle size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                      Overdue
                    </span>
                  ) : (
                    <CalendarDays size={14} style={{ verticalAlign: '-3px', marginRight: 4 }} />
                  )
                ) : (
                  <CalendarDays size={14} style={{ verticalAlign: '-3px', marginRight: 4 }} />
                )}
                {due}
              </div>
            </div>
          </section>

          <section className="form-card">
            <div className="form-card__header">
              <span className="form-card__icon"><Tag size={13} /></span>
              <span className="form-card__title">Tags</span>
            </div>
            <div className="form-card__body stack gap-3">
              <div className="tags-input">
                {form.tags.map((tag) => (
                  <span className="tag-chip" key={tag}>
                    <Tag size={12} />
                    {tag}
                    {can.has('tags') && (
                      <button
                        type="button"
                        aria-label={`Remove tag ${tag}`}
                        onClick={() => removeTag(tag)}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </span>
                ))}
                {can.has('tags') && (
                  <input
                    className="input tags-input__field"
                    value={tagInput}
                    placeholder={form.tags.length ? 'Add tag…' : 'Add a tag…'}
                    aria-label="Add a tag"
                    onChange={(event) => setTagInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ',') {
                        event.preventDefault();
                        addTag();
                      } else if (event.key === 'Backspace' && !tagInput && form.tags.length) {
                        removeTag(form.tags[form.tags.length - 1]);
                      }
                    }}
                    onBlur={() => {
                      if (tagInput.trim()) addTag();
                    }}
                  />
                )}
              </div>
            </div>
          </section>

          <section className="form-card">
            <div className="form-card__header">
              <span className="form-card__icon"><Paperclip size={13} /></span>
              <span className="form-card__title">Attachments</span>
            </div>
            <div className="form-card__body stack gap-3">
              {!details && (
                <div className="stack gap-2">
                  <Skeleton className="skeleton--card" />
                  <Skeleton className="skeleton--card" />
                </div>
              )}
              {details && details.attachments.length === 0 && (
                <p className="small muted">No attachments yet.</p>
              )}
              {details && details.attachments.length > 0 && (
                <div className="attachment-list">
                  {details.attachments.map((attachment) => (
                    <div className="attachment" key={attachment.id}>
                      <Paperclip size={15} className="muted" />
                      <span className="attachment__name" title={attachment.name}>
                        {attachment.name}
                      </span>
                      <Button variant="ghost" size="sm" onClick={() => void download(attachment.id, attachment.name)}>
                        Download
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              <label className="btn btn--secondary btn--sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} />
                {uploading ? 'Uploading…' : 'Attach'}
                <input
                  type="file"
                  hidden
                  disabled={uploading}
                  aria-label="Attach a file"
                  onChange={(event) => {
                    void uploadAttachment(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
              </label>
            </div>
          </section>

          <section className="form-card">
            <div className="form-card__header">
              <span className="form-card__icon"><Send size={13} /></span>
              <span className="form-card__title">
                Comments{' '}
                <span className="badge badge--muted" style={{ marginLeft: 4 }}>
                  {details?.comments.length ?? 0}
                </span>
              </span>
            </div>
            <div className="form-card__body stack gap-3">
              {details && details.comments.length === 0 && <p className="small muted">No comments yet.</p>}
              <div className="comment-list">
                {details?.comments.map((comment) => (
                  <div className="comment" key={comment.id}>
                    <Avatar name={comment.by} size="sm" />
                    <div className="comment__body">
                      <div className="comment__head">
                        <span className="comment__author">{comment.by}</span>
                        <span className="comment__time">{timeAgo(comment.createdAt)}</span>
                      </div>
                      <p className="comment__text">{comment.text}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="comment-form">
                <Avatar name={user?.fullName} size="sm" />
                <input
                  className="input"
                  value={commentText}
                  placeholder="Write a comment…"
                  aria-label="Write a comment"
                  onChange={(event) => setCommentText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void postComment();
                    }
                  }}
                />
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void postComment()}
                  disabled={commentBusy || !commentText.trim()}
                >
                  <Send size={14} /> Post
                </Button>
              </div>
            </div>
          </section>

          <section className="form-card">
            <div className="form-card__header">
              <span className="form-card__icon"><CalendarDays size={13} /></span>
              <span className="form-card__title">Activity</span>
            </div>
            <div className="form-card__body stack gap-3">
              <div className="activity">
                {details?.activity.map((entry) => (
                  <div className="activity__item" key={entry.id}>
                    <span className="activity__dot" />
                    <span>
                      <b>{entry.by}</b> {entry.message}
                    </span>
                    <span className="activity__time">{timeAgo(entry.createdAt)}</span>
                  </div>
                ))}
                {details && details.activity.length === 0 && <p className="small muted">No activity yet.</p>}
              </div>
            </div>
          </section>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this task?"
        message={`${form.taskId} will be permanently deleted, including its comments and attachments. This cannot be undone.`}
        confirmLabel="Delete task"
        destructive
        onConfirm={remove}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}