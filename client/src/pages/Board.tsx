import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import {
  AlertTriangle,
  CalendarDays,
  ExternalLink,
  Eye,
  FolderKanban,
  GitBranch,
  GitPullRequest,
  GripVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import TaskModal from '../components/TaskModal';
import ProjectBadge from '../components/ProjectBadge';
import {
  Button,
  ConfirmDialog,
  IconButton,
  PriorityLabel,
  Skeleton,
  useToast,
} from '../components/ui';
import { useGet } from '../hooks/useGet';
import { useProjects } from '../hooks/useProjects';
import { emitTasksChanged, useTasksChanged } from '../hooks/useTasksChanged';
import { api, errorMessage } from '../services/api';
import type { Task } from '../components/taskTypes';
import { BOARD_COLUMNS, PRIORITIES, dueLabel, safeExternalUrl, statusSlug } from '../components/taskTypes';

type ModalState = { task?: Task; initialEdit?: boolean; status?: string };

export default function Board() {
  const { data, error, reload } = useGet<{ items: Task[]; total: number }>('/tasks', {
    sort: '-createdAt',
    limit: 200,
  });
  useTasksChanged(reload);
  const { projects, loaded: projectsLoaded } = useProjects();

  const [searchParams, setSearchParams] = useSearchParams();
  const projectFilter = searchParams.get('project') ?? '';
  const setProjectFilter = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('project', value);
    else next.delete('project');
    setSearchParams(next, { replace: true });
  };
  const selectedProject = projects.find((project) => project.id === projectFilter);
  const createProjectId = selectedProject && selectedProject.status !== 'Archived' ? selectedProject.id : '';

  const [tasks, setTasks] = useState<Task[]>([]);
  const [query, setQuery] = useState('');
  const [priority, setPriority] = useState('');
  const [modal, setModal] = useState<ModalState>();
  const [deleting, setDeleting] = useState<Task>();
  const [busy, setBusy] = useState(false);
  const [updatingId, setUpdatingId] = useState<string>();
  const toast = useToast();

  useEffect(() => {
    if (data) setTasks(Array.isArray(data.items) ? data.items : []);
  }, [data]);

  useEffect(() => {
    if (!projectsLoaded || !projectFilter || projectFilter === 'none') return;
    if (!projects.some((project) => project.id === projectFilter)) {
      const next = new URLSearchParams(searchParams);
      next.delete('project');
      setSearchParams(next, { replace: true });
    }
  }, [projectsLoaded, projects, projectFilter, searchParams, setSearchParams]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((task) => {
      if (projectFilter === 'none' && task.project) return false;
      if (projectFilter && projectFilter !== 'none' && task.project !== projectFilter) return false;
      if (priority && task.priority !== priority) return false;
      if (!q) return true;
      return [
        task.title,
        task.taskId,
        task.description ?? '',
        task.branchName ?? '',
        task.projectName ?? '',
        task.projectKey ?? '',
      ].some((value) => value.toLowerCase().includes(q));
    });
  }, [tasks, query, priority, projectFilter]);

  const moveTask = async (taskId: string, status: string) => {
    const task = tasks.find((item) => item.id === taskId);
    if (!task || task.status === status) return;
    const previous = tasks;
    setTasks((current) => current.map((item) => (item.id === taskId ? { ...item, status, overdue: status === 'Completed' ? false : item.overdue } : item)));
    try {
      await api.patch(`/tasks/${taskId}/status`, { status });
      toast(`${task.taskId} moved to ${status}`, 'success');
      emitTasksChanged();
    } catch (e) {
      setTasks(previous);
      toast(errorMessage(e), 'error');
    }
  };

  const onDragEnd = async ({ draggableId, destination, source }: DropResult) => {
    if (!destination || destination.droppableId === source.droppableId) return;
    setBusy(true);
    try {
      await moveTask(draggableId, destination.droppableId);
    } finally {
      setBusy(false);
    }
  };

  const quickStatus = async (task: Task, status: string) => {
    if (status === task.status) return;
    setUpdatingId(task.id);
    try {
      await moveTask(task.id, status);
    } finally {
      setUpdatingId(undefined);
    }
  };

  const removeTask = async () => {
    if (!deleting) return;
    try {
      await api.delete(`/tasks/${deleting.id}`);
      toast(`${deleting.taskId} deleted`, 'success');
      setDeleting(undefined);
      emitTasksChanged();
    } catch (e) {
      toast(errorMessage(e), 'error');
      throw e;
    }
  };

  const closeModal = (saved: boolean) => {
    const current = modal;
    setModal(undefined);
    if (saved && current) {
      toast(current.task ? 'Task updated' : 'Task created', 'success');
      emitTasksChanged();
    }
  };

  if (error && !data) {
    return (
      <div className="card card__body page-error" role="alert">
        <AlertTriangle size={22} />
        <div>
          <h2>Could not load the board</h2>
          <p className="small muted">{error}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={reload}>Try again</Button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="board-page">
        <header className="page-head">
          <div>
            <Skeleton className="skeleton--line skeleton--line-25" />
            <Skeleton className="skeleton--title" />
            <Skeleton className="skeleton--line skeleton--line-50" />
          </div>
        </header>
        <div className="board-scroll">
          {BOARD_COLUMNS.map((column) => (
            <div className="kb-column" key={column}>
              <div className="kb-column__head">
                <Skeleton className="skeleton--line skeleton--line-50" />
              </div>
              <div className="kb-column__body">
                <Skeleton className="skeleton--box" />
                <Skeleton className="skeleton--box" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="board-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Kanban Board</p>
          <h1 className="page-head__title">Board</h1>
          <p className="page-head__subtitle">Drag tasks between columns or use the status menu to keep progress up to date.</p>
        </div>
        <div className="row gap-2 header-actions">
          <Button variant="primary" onClick={() => setModal({ status: 'To Do' })}>
            <Plus size={16} /> New Task
          </Button>
        </div>
      </header>

      <div className="board-toolbar">
        <div className="board-search">
          <Search size={15} aria-hidden="true" />
          <input
            className="input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search tasks, IDs or branches…"
            aria-label="Search tasks"
          />
          {query && (
            <button type="button" className="board-search__clear" aria-label="Clear search" onClick={() => setQuery('')}>
              <X size={14} />
            </button>
          )}
        </div>
        <label className="project-filter">
          <FolderKanban size={14} aria-hidden="true" />
          <span className="sr-only">Filter by project</span>
          <select
            className="project-filter__select"
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
          >
            <option value="">All projects</option>
            <option value="none">No project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name} ({project.key})
              </option>
            ))}
          </select>
        </label>
        <div className="filter-chips" role="group" aria-label="Filter by priority">
          <button type="button" className={`filter-chip ${priority === '' ? 'filter-chip--active' : ''}`} aria-pressed={priority === ''} onClick={() => setPriority('')}>
            All priorities
          </button>
          {PRIORITIES.map((item) => (
            <button
              key={item}
              type="button"
              className={`filter-chip ${priority === item ? 'filter-chip--active' : ''}`}
              aria-pressed={priority === item}
              onClick={() => setPriority(priority === item ? '' : item)}
            >
              <span className={`filter-dot priority-bg-${item.toLowerCase()}`} />
              {item}
            </button>
          ))}
          {(query || priority || projectFilter) && (
            <Button variant="ghost" size="sm" onClick={() => { setQuery(''); setPriority(''); setProjectFilter(''); }}>
              <X size={13} /> Clear
            </Button>
          )}
        </div>
        <span className="board-toolbar__count">{filtered.length} of {tasks.length} tasks</span>
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="board-scroll">
          {BOARD_COLUMNS.map((column) => {
            const columnTasks = filtered.filter((task) => task.status === column);
            const slug = statusSlug(column);
            return (
              <Droppable key={column} droppableId={column}>
                {(drop, state) => (
                  <section
                    ref={drop.innerRef}
                    {...drop.droppableProps}
                    className={`kb-column kb-column--${slug} ${state.isDraggingOver ? 'kb-column--dragover' : ''}`}
                    aria-label={`${column}, ${columnTasks.length} tasks`}
                  >
                    <header className="kb-column__head">
                      <div className="kb-column__title">
                        <span className={`kb-column__dot kb-column__dot--${slug}`} />
                        <h2>{column}</h2>
                        <span className="kb-column__count">{columnTasks.length}</span>
                      </div>
                      <IconButton label={`Add task to ${column}`} onClick={() => setModal({ status: column })}>
                        <Plus size={16} />
                      </IconButton>
                    </header>

                    <div className="kb-column__body">
                      {columnTasks.map((task, index) => {
                        const prUrl = safeExternalUrl(task.pullRequestUrl);
                        return (
                          <Draggable key={task.id} draggableId={task.id} index={index} isDragDisabled={busy || Boolean(updatingId)}>
                            {(drag, snapshot) => (
                              <article
                                ref={drag.innerRef}
                                {...drag.draggableProps}
                                className={`kb-card ${snapshot.isDragging ? 'kb-card--dragging' : ''} ${task.overdue ? 'kb-card--overdue' : ''}`}
                                onClick={() => setModal({ task })}
                              >
                                <div className="kb-card__top">
                                  <span className="kb-card__id mono">{task.taskId}</span>
                                  <div className="kb-card__top-right">
                                    <PriorityLabel priority={task.priority} />
                                    <span
                                      className="kb-card__drag"
                                      {...drag.dragHandleProps}
                                      aria-label={`Drag ${task.taskId} to another column`}
                                      title="Drag to move"
                                      onClick={(event) => event.stopPropagation()}
                                    >
                                      <GripVertical size={15} />
                                    </span>
                                  </div>
                                </div>

                                <h3 className="kb-card__title">{task.title}</h3>
                                {task.description && <p className="kb-card__desc">{task.description}</p>}

                                <div className="kb-card__meta">
                                  <ProjectBadge name={task.projectName} projectKey={task.projectKey} />
                                  <span className={`meta-item ${task.overdue ? 'meta-item--danger' : ''}`}>
                                    {task.overdue ? <AlertTriangle size={13} /> : <CalendarDays size={13} />}
                                    {dueLabel(task)}
                                  </span>
                                  {task.branchName && (
                                    <span className="meta-chip mono" title={`Git branch: ${task.branchName}`}>
                                      <GitBranch size={12} /> {task.branchName}
                                    </span>
                                  )}
                                </div>

                                {prUrl && (
                                  <a
                                    className="kb-card__pr"
                                    href={prUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(event) => event.stopPropagation()}
                                  >
                                    <GitPullRequest size={13} /> Open Pull Request <ExternalLink size={12} />
                                  </a>
                                )}

                                <div className="kb-card__footer" onClick={(event) => event.stopPropagation()}>
                                  <select
                                    className="status-select status-select--sm"
                                    aria-label={`Update status for ${task.title}`}
                                    value={task.status}
                                    disabled={updatingId === task.id}
                                    onChange={(event) => void quickStatus(task, event.target.value)}
                                  >
                                    {BOARD_COLUMNS.map((status) => (
                                      <option key={status} value={status}>{status}</option>
                                    ))}
                                  </select>
                                  <div className="kb-card__actions">
                                    <IconButton label={`View ${task.title}`} onClick={() => setModal({ task })}>
                                      <Eye size={15} />
                                    </IconButton>
                                    <IconButton label={`Edit ${task.title}`} onClick={() => setModal({ task, initialEdit: true })}>
                                      <Pencil size={14} />
                                    </IconButton>
                                    <IconButton label={`Delete ${task.title}`} className="icon-btn--danger" onClick={() => setDeleting(task)}>
                                      <Trash2 size={14} />
                                    </IconButton>
                                  </div>
                                </div>
                              </article>
                            )}
                          </Draggable>
                        );
                      })}
                      {drop.placeholder}
                      {columnTasks.length === 0 && (
                        <div className="kb-empty">
                          <p className="kb-empty__title">No tasks here</p>
                          <p className="kb-empty__text">Drag a task into this column or add a new one.</p>
                        </div>
                      )}
                    </div>

                    <footer className="kb-column__foot">
                      <button type="button" className="kb-add" onClick={() => setModal({ status: column })}>
                        <Plus size={15} /> Add task
                      </button>
                    </footer>
                  </section>
                )}
              </Droppable>
            );
          })}
        </div>
      </DragDropContext>

      {modal && (
        <TaskModal
          task={modal.task ?? 'new'}
          initialStatus={modal.status ?? 'To Do'}
          initialProjectId={modal.task ? '' : createProjectId}
          initialEdit={modal.initialEdit}
          onClose={closeModal}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this task?"
        message={deleting ? `${deleting.taskId} "${deleting.title}" will be permanently deleted, including its comments and attachments. This cannot be undone.` : ''}
        confirmLabel="Delete Task"
        destructive
        onConfirm={removeTask}
        onClose={() => setDeleting(undefined)}
      />
    </div>
  );
}
