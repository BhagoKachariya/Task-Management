import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import { AlertTriangle, CalendarDays, GripVertical, Plus, X } from 'lucide-react';
import TaskModal from '../components/TaskModal';
import { Avatar, Button, EmptyState, IconButton, PriorityIcon, Skeleton, useToast } from '../components/ui';
import { useAppContext } from '../context/AppContext';
import { useGet } from '../hooks/useGet';
import { api, errorMessage } from '../services/api';
import type { Task } from '../components/taskTypes';
import { BOARD_COLUMNS, PRIORITIES, dueLabel } from '../components/taskTypes';

export default function Board() {
  const { projects, options, currentProject, setProject } = useAppContext();
  const [params] = useSearchParams();
  const projectId = params.get('project') ?? '';
  const { data, error, reload } = useGet<{ items: Task[]; total: number }>('/tasks', {
    project: projectId || undefined,
    sort: 'dueDate',
    limit: 200,
  });
  const [tasks, setTasks] = useState<Task[]>([]);
  const [memberFilters, setMemberFilters] = useState<string[]>([]);
  const [priorityFilters, setPriorityFilters] = useState<string[]>([]);
  const [open, setOpen] = useState<Task | 'new'>();
  const [createStatus, setCreateStatus] = useState('To Do');
  const [createProject, setCreateProject] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (data) setTasks(data.items);
  }, [data]);

  const assignees = useMemo(() => {
    const ids = new Set(tasks.map((task) => task.assignedTo).filter(Boolean));
    return (options?.users ?? []).filter((user) => ids.has(user.id));
  }, [tasks, options]);

  const filtered = useMemo(
    () =>
      tasks.filter(
        (task) =>
          (memberFilters.length === 0 || memberFilters.includes(task.assignedTo ?? '')) &&
          (priorityFilters.length === 0 || priorityFilters.includes(task.priority)),
      ),
    [tasks, memberFilters, priorityFilters],
  );

  const counts = useMemo(
    () =>
      Object.fromEntries(
        BOARD_COLUMNS.map((column) => [column, filtered.filter((task) => task.status === column).length]),
      ) as Record<string, number>,
    [filtered],
  );

  const clearFilters = () => {
    setMemberFilters([]);
    setPriorityFilters([]);
  };

  const openCreate = (status: string, project?: string) => {
    setCreateStatus(status);
    setCreateProject(project ?? projectId ?? currentProject?.id ?? '');
    setOpen('new');
  };

  const onDragEnd = async ({ draggableId, destination, source }: DropResult) => {
    if (destination && destination.droppableId === source.droppableId) {
      setBusy(false);
      return;
    }
    const task = tasks.find((item) => item.id === draggableId);
    if (!task) {
      setBusy(false);
      return;
    }
    if (!task.editable.includes('status')) {
      toast('You cannot change this task status', 'error');
      setBusy(false);
      return;
    }
    const previous = tasks;
    setTasks((current) =>
      current.map((item) => (item.id === draggableId ? { ...item, status: destination!.droppableId } : item)),
    );
    setBusy(true);
    try {
      await api.patch(`/tasks/${draggableId}/status`, { status: destination!.droppableId });
      toast(`${task.taskId} moved to ${destination!.droppableId}`, 'success');
      reload();
    } catch (error) {
      setTasks(previous);
      toast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleMember = (id: string) => {
    setMemberFilters((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]));
  };

  const togglePriority = (priority: string) => {
    setPriorityFilters((current) =>
      current.includes(priority) ? current.filter((value) => value !== priority) : [...current, priority],
    );
  };

  const projectSelect = (
    <select
      className="select"
      style={{ width: 220 }}
      value={projectId}
      onChange={(event) => setProject(event.target.value || null)}
      aria-label="Filter board by project"
    >
      <option value="">All projects</option>
      {projects.map((project) => (
        <option key={project.id} value={project.id}>
          {project.name} ({project.key})
        </option>
      ))}
    </select>
  );

  if (error) {
    return (
      <div className="card card__body">
        <h1 className="page-head__title">Board</h1>
        <p className="small" role="alert" style={{ color: 'var(--danger)', marginTop: 8 }}>
          {error}
        </p>
        <Button variant="secondary" size="sm" onClick={reload} style={{ marginTop: 12 }}>
          Try again
        </Button>
      </div>
    );
  }

  if (!data) {
    return (
      <div>
        <div className="page-head">
          <div>
            <h1 className="page-head__title">Board</h1>
            <p className="page-head__subtitle">Loading tasks…</p>
          </div>
        </div>
        <div className="board-scroll">
          {BOARD_COLUMNS.map((column) => (
            <div key={column} className="board-column">
              <div className="board-column__header">
                <Skeleton className="skeleton--line skeleton--line-90" />
                <Skeleton className="skeleton--line skeleton--line-24 ml-auto" />
              </div>
              <div className="board-column__body">
                <Skeleton className="skeleton--card" />
                <Skeleton className="skeleton--card" />
                <Skeleton className="skeleton--card" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-head__title">Board</h1>
          <p className="page-head__subtitle">
            {currentProject ? `${currentProject.name} · ${currentProject.key}` : 'All projects'} ·{' '}
            {filtered.length} task{filtered.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="row gap-2">
          {projectSelect}
          <Button
            variant="primary"
            onClick={() => {
              setCreateStatus('To Do');
              setCreateProject(currentProject?.id ?? '');
              setOpen('new');
            }}
          >
            <Plus size={16} />
            Create task
          </Button>
        </div>
      </div>

      <div className="board-filters" role="group" aria-label="Quick filters">
        <span className="filter-label">Members</span>
        <button
          type="button"
          className={`filter-chip ${memberFilters.length === 0 ? 'filter-chip--active' : ''}`}
          aria-pressed={memberFilters.length === 0}
          onClick={() => setMemberFilters([])}
        >
          All
        </button>
        {assignees.map((member) => {
          const active = memberFilters.includes(member.id);
          return (
            <button
              key={member.id}
              type="button"
              className={`filter-chip ${active ? 'filter-chip--active' : ''}`}
              aria-pressed={active}
              aria-label={`Filter by ${member.name}`}
              title={member.name}
              onClick={() => toggleMember(member.id)}
            >
              <Avatar name={member.name} size="xs" />
              {member.name.split(' ')[0]}
            </button>
          );
        })}

        <span className="filter-label" style={{ marginLeft: 8 }}>
          Priority
        </span>
        {PRIORITIES.map((priority) => {
          const active = priorityFilters.includes(priority);
          return (
            <button
              key={priority}
              type="button"
              className={`filter-chip ${active ? 'filter-chip--active' : ''}`}
              aria-pressed={active}
              onClick={() => togglePriority(priority)}
              title={`${priority} priority`}
            >
              <PriorityIcon priority={priority} />
              {priority}
            </button>
          );
        })}
        {(memberFilters.length > 0 || priorityFilters.length > 0) && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X size={14} /> Clear
          </Button>
        )}
      </div>

      {data.total > data.items.length && (
        <p className="tiny muted" style={{ marginBottom: 8 }}>
          Showing {data.items.length} of {data.total} tasks. Narrow the project filter to see the rest.
        </p>
      )}

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="board-scroll">
          {BOARD_COLUMNS.map((column) => {
            const columnTasks = filtered.filter((task) => task.status === column);
            return (
              <Droppable key={column} droppableId={column}>
                {(drop, state) => (
                  <section
                    ref={drop.innerRef}
                    {...drop.droppableProps}
                    className={`board-column ${state.isDraggingOver ? 'board-column--dragover' : ''}`}
                    aria-label={`${column}, ${counts[column]} tasks`}
                  >
                    <header className="board-column__header">
                      <h2 className="board-column__title">
                        {column}
                        <span className="board-column__count">{counts[column]}</span>
                      </h2>
                      <IconButton
                        label={`Create task in ${column}`}
                        onClick={() => openCreate(column)}
                      >
                        <Plus size={16} />
                      </IconButton>
                    </header>
                    <div className="board-column__body">
                      {columnTasks.map((task, index) => (
                        <Draggable
                          key={task.id}
                          draggableId={task.id}
                          index={index}
                          isDragDisabled={busy || !task.editable.includes('status')}
                        >
                          {(drag, snapshot) => {
                            const label = dueLabel(task);
                            const today =
                              !task.overdue &&
                              task.dueDate &&
                              new Date(task.dueDate).toDateString() === new Date().toDateString();
                            return (
                              <div
                                ref={drag.innerRef}
                                {...drag.draggableProps}
                                className={`task-card ${snapshot.isDragging ? 'task-card--dragging' : ''}`}
                                onClick={() => setOpen(task)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    setOpen(task);
                                  }
                                }}
                                aria-label={`Open ${task.taskId}: ${task.title}`}
                              >
                                <div className="task-card__top">
                                  <span className="task-card__id">{task.taskId}</span>
                                  <span className="task-card__priority" title={`${task.priority} priority`}>
                                    <PriorityIcon priority={task.priority} />
                                    <span className="sr-only">{task.priority} priority</span>
                                  </span>
                                  <span className="task-card__drag" {...drag.dragHandleProps}>
                                    <GripVertical size={13} />
                                  </span>
                                </div>
                                <p className="task-card__title">{task.title}</p>
                                <div className="task-card__bottom">
                                  <span
                                    className={`task-card__due ${
                                      task.overdue
                                        ? 'task-card__due--overdue'
                                        : today
                                          ? 'task-card__due--today'
                                          : ''
                                    }`}
                                  >
                                    {task.overdue ? <AlertTriangle size={12} /> : <CalendarDays size={12} />}
                                    {label}
                                  </span>
                                  <span className="task-card__spacer" />
                                  <span className="task-card__assignee">
                                    <Avatar name={task.assigneeName} size="xs" />
                                  </span>
                                </div>
                              </div>
                            );
                          }}
                        </Draggable>
                      ))}
                      {drop.placeholder}
                      {columnTasks.length === 0 && (
                        <EmptyState
                          compact
                          title="No tasks"
                          text="Drag a task here or create one."
                        />
                      )}
                    </div>
                    <footer className="board-column__footer">
                      <Button variant="ghost" size="sm" onClick={() => openCreate(column)}>
                        <Plus size={14} /> Create
                      </Button>
                    </footer>
                  </section>
                )}
              </Droppable>
            );
          })}
        </div>
      </DragDropContext>

      {open && options && (
        <TaskModal
          task={open}
          options={options}
          initialProject={open === 'new' ? createProject : undefined}
          initialStatus={open === 'new' ? createStatus : undefined}
          onClose={(saved) => {
            setOpen(undefined);
            if (saved) reload();
          }}
        />
      )}
    </div>
  );
}