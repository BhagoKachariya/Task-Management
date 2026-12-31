import {
  Activity as ActivityIcon,
  AlertTriangle,
  CalendarDays,
  Check,
  Clock,
  Copy,
  ExternalLink,
  GitBranch,
  GitPullRequest,
  MessageSquare,
  Paperclip,
  Pencil,
  Send,
  Tag as TagIcon,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAppSelector } from '../store';
import { useGet } from '../hooks/useGet';
import { api, errorMessage } from '../services/api';
import { Avatar, Button, ConfirmDialog, IconButton, Modal, PriorityLabel, Skeleton, StatusBadge, useToast } from './ui';
import ProjectBadge from './ProjectBadge';
import type { Task } from './taskTypes';
import { PRIORITIES, STATUSES, formatDate, safeExternalUrl, timeAgo } from './taskTypes';
import { emitTasksChanged } from '../hooks/useTasksChanged';

type Entry = { id: string; by: string; createdAt: string; text?: string; message?: string };
type Details = {
  comments: Entry[];
  activity: Entry[];
  attachments: { id: string; name: string }[];
};

function overdueFor(status: string, dueDate?: string | null) {
  if (status === 'Completed' || !dueDate) return false;
  return new Date(dueDate) < new Date(new Date().toISOString().slice(0, 10));
}

export default function TaskView({
  task,
  onEdit,
  onClose,
}: {
  task: Task;
  onEdit: (task: Task) => void;
  onClose: (saved: boolean) => void;
}) {
  const user = useAppSelector((state) => state.auth.user);
  const toast = useToast();
  const [current, setCurrent] = useState<Task>(task);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | undefined>(undefined);
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => setCurrent(task), [task]);
  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const { data: details, error: detailsError, reload } = useGet<Details>(`/tasks/${task.id}/details`);

  const patchCurrent = (patch: Partial<Task>) => {
    setCurrent((value) => ({ ...value, ...patch }));
    setDirty(true);
  };

  const changeStatus = async (status: string) => {
    if (status === current.status) return;
    setBusy(true);
    try {
      await api.patch(`/tasks/${current.id}/status`, { status });
      patchCurrent({ status, overdue: overdueFor(status, current.dueDate) });
      toast(`Status updated to ${status}`, 'success');
      emitTasksChanged();
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const changePriority = async (priority: string) => {
    if (priority === current.priority) return;
    setBusy(true);
    try {
      await api.put(`/tasks/${current.id}`, { priority });
      patchCurrent({ priority });
      toast(`Priority updated to ${priority}`, 'success');
      emitTasksChanged();
    } catch (error) {
      toast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const copyBranch = async () => {
    if (!current.branchName) return;
    try {
      await navigator.clipboard.writeText(current.branchName);
      setCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast('Copy is blocked here. Select the branch name and copy it manually.', 'error');
    }
  };

  const postComment = async () => {
    const text = commentText.trim();
    if (!text || commentBusy) return;
    setCommentBusy(true);
    try {
      await api.post(`/tasks/${current.id}/comments`, { text });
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
      await api.post(`/tasks/${current.id}/attachments`, body);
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
      const response = await api.get<Blob>(`/tasks/${current.id}/attachments/${id}`, { responseType: 'blob' });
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
      await api.delete(`/tasks/${current.id}`);
      toast('Task deleted', 'success');
      setConfirmDelete(false);
      emitTasksChanged();
      onClose(true);
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  };

  const close = () => onClose(dirty);
  const prUrl = safeExternalUrl(current.pullRequestUrl);
  const repoUrl = safeExternalUrl(current.repositoryUrl);

  return (
    <>
      <Modal
        open
        onClose={close}
        scrollable
        size="xl"
        ariaLabel={`Task ${current.taskId}`}
        header={
          <div className="task-view__header">
            <div className="task-view__head-left">
              <div className="task-view__id">
                <span className="mono task-view__code">{current.taskId}</span>
                {(current.projectName || current.projectKey) && (
                  <ProjectBadge name={current.projectName} projectKey={current.projectKey} />
                )}
                {current.overdue && (
                  <span className="badge badge--danger">
                    <AlertTriangle size={12} aria-hidden="true" /> Overdue
                  </span>
                )}
                {current.status === 'Completed' && <span className="badge badge--success">Completed</span>}
              </div>
              <h2 className="task-view__title">{current.title}</h2>
              <p className="task-view__sub">
                Created {current.createdAt ? formatDate(current.createdAt) : 'recently'}
                {current.creatorName ? ` by ${current.creatorName}` : ''}
              </p>
            </div>
            <div className="task-view__head-actions">
              <Button variant="secondary" size="sm" onClick={() => onEdit(current)}>
                <Pencil size={14} aria-hidden="true" /> Edit Task
              </Button>
              <IconButton label="Delete task" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={17} />
              </IconButton>
              <IconButton label="Close task" onClick={close}>
                <X size={19} />
              </IconButton>
            </div>
          </div>
        }
        footer={
          <>
            <span className="tiny muted">{dirty ? 'Changes saved to this task' : 'Viewing task details'}</span>
            <div className="modal-footer-actions">
              <Button variant="danger-ghost" size="sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={14} /> Delete
              </Button>
              <Button variant="primary" size="sm" onClick={() => onEdit(current)}>
                <Pencil size={14} /> Edit Task
              </Button>
            </div>
          </>
        }
      >
        <div className="task-view">
          {detailsError && (
            <p className="form-alert form-alert--error" role="alert">{detailsError}</p>
          )}

          <section className="detail-panel">
            <h3 className="detail-panel__title">Overview</h3>
            <div className="detail-controls">
              <label className="field">
                <span className="field__label">Status</span>
                <select
                  className="select"
                  value={current.status}
                  aria-label="Status"
                  disabled={busy}
                  onChange={(event) => void changeStatus(event.target.value)}
                >
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field__label">Priority</span>
                <select
                  className="select"
                  value={current.priority}
                  aria-label="Priority"
                  disabled={busy}
                  onChange={(event) => void changePriority(event.target.value)}
                >
                  {PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>{priority}</option>
                  ))}
                </select>
              </label>
              <div className="field detail-due">
                <span className="field__label">Due Date</span>
                <div className={`detail-due__value ${current.overdue ? 'detail-due__value--overdue' : ''}`}>
                  {current.overdue ? <AlertTriangle size={15} /> : <CalendarDays size={15} />}
                  <span>{current.dueDate ? formatDate(current.dueDate) : 'No due date'}</span>
                </div>
              </div>
              <div className="field detail-badges">
                <span className="field__label">At a glance</span>
                <div className="row gap-2" style={{ flexWrap: 'wrap' }}>
                  <StatusBadge status={current.status} />
                  <PriorityLabel priority={current.priority} />
                  {(current.projectName || current.projectKey) && (
                    <ProjectBadge name={current.projectName} projectKey={current.projectKey} />
                  )}
                </div>
              </div>
            </div>
          </section>

          <section className="detail-panel">
            <div className="detail-panel__head">
              <h3 className="detail-panel__title"><GitBranch size={15} /> Development</h3>
            </div>
            <div className="dev-grid">
              <div className="dev-item">
                <span className="dev-item__label">Branch Name</span>
                {current.branchName ? (
                  <div className="dev-branch">
                    <code className="dev-branch__name"><GitBranch size={13} /> {current.branchName}</code>
                    <IconButton label={copied ? 'Branch copied' : 'Copy branch name'} onClick={() => void copyBranch()}>
                      {copied ? <Check size={15} /> : <Copy size={15} />}
                    </IconButton>
                  </div>
                ) : (
                  <span className="dev-empty">No branch linked</span>
                )}
              </div>
              <div className="dev-item">
                <span className="dev-item__label">Pull Request</span>
                {prUrl ? (
                  <a className="btn btn--secondary btn--sm dev-link" href={prUrl} target="_blank" rel="noopener noreferrer">
                    <GitPullRequest size={14} /> Open Pull Request <ExternalLink size={13} />
                  </a>
                ) : (
                  <span className="dev-empty">No pull request linked</span>
                )}
              </div>
              <div className="dev-item">
                <span className="dev-item__label">Repository</span>
                {repoUrl ? (
                  <a className="btn btn--ghost btn--sm dev-link" href={repoUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink size={14} /> View Repository
                  </a>
                ) : (
                  <span className="dev-empty">No repository linked</span>
                )}
              </div>
            </div>
            {!current.branchName && !prUrl && !repoUrl && (
              <p className="detail-hint">
                Track the Git branch and pull request for this task. Use <b>Edit Task</b> to add them at any time.
              </p>
            )}
          </section>

          <section className="detail-panel">
            <h3 className="detail-panel__title">Description</h3>
            <p className={`task-description ${current.description ? '' : 'task-description--empty'}`}>
              {current.description || 'No description yet.'}
            </p>
            {!!current.tags?.length && (
              <div className="tags-row">
                {current.tags.map((tag) => (
                  <span className="tag-chip" key={tag}><TagIcon size={12} /> {tag}</span>
                ))}
              </div>
            )}
            {(current.estimatedHours != null || current.actualHours != null) && (
              <div className="hours-row">
                {current.estimatedHours != null && <span><Clock size={13} /> Estimated: {current.estimatedHours}h</span>}
                {current.actualHours != null && <span><Clock size={13} /> Actual: {current.actualHours}h</span>}
              </div>
            )}
          </section>

          <div className="detail-columns">
            <section className="detail-panel">
              <h3 className="detail-panel__title"><Paperclip size={15} /> Attachments</h3>
              {!details && (
                <div className="stack gap-2">
                  <Skeleton className="skeleton--line skeleton--line-70" />
                  <Skeleton className="skeleton--line skeleton--line-50" />
                </div>
              )}
              {details && details.attachments.length === 0 && <p className="small muted">No attachments yet.</p>}
              {details && details.attachments.length > 0 && (
                <div className="attachment-list">
                  {details.attachments.map((attachment) => (
                    <div className="attachment" key={attachment.id}>
                      <Paperclip size={15} className="muted" />
                      <span className="attachment__name" title={attachment.name}>{attachment.name}</span>
                      <Button variant="ghost" size="sm" onClick={() => void download(attachment.id, attachment.name)}>Download</Button>
                    </div>
                  ))}
                </div>
              )}
              <label className="btn btn--secondary btn--sm" style={{ cursor: 'pointer', marginTop: 10 }}>
                <Upload size={14} /> {uploading ? 'Uploading…' : 'Attach file'}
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
            </section>

            <section className="detail-panel">
              <h3 className="detail-panel__title"><ActivityIcon size={15} /> Activity</h3>
              <div className="activity">
                {details?.activity.map((entry) => (
                  <div className="activity__item" key={entry.id}>
                    <span className="activity__dot" />
                    <span><b>{entry.by}</b> {entry.message}</span>
                    <span className="activity__time">{timeAgo(entry.createdAt)}</span>
                  </div>
                ))}
                {details && details.activity.length === 0 && <p className="small muted">No activity yet.</p>}
              </div>
            </section>
          </div>

          <section className="detail-panel">
            <h3 className="detail-panel__title">
              <MessageSquare size={15} /> Comments
              <span className="badge badge--muted">{details?.comments.length ?? 0}</span>
            </h3>
            {details && details.comments.length === 0 && <p className="small muted">No comments yet. Start the conversation below.</p>}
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
              <Button variant="primary" size="sm" onClick={() => void postComment()} disabled={commentBusy || !commentText.trim()}>
                <Send size={14} /> Post
              </Button>
            </div>
          </section>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this task?"
        message={`${current.taskId} will be permanently deleted, including its comments and attachments. This cannot be undone.`}
        confirmLabel="Delete Task"
        destructive
        onConfirm={remove}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}
