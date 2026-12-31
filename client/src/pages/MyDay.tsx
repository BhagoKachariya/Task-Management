import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  FolderKanban,
  GitBranch,
  GitPullRequest,
  ListTodo,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../services/api';
import { useGet } from '../hooks/useGet';
import { useProjects } from '../hooks/useProjects';
import { emitTasksChanged, useTasksChanged } from '../hooks/useTasksChanged';
import { useAppSelector } from '../store';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  PriorityLabel,
  Skeleton,
  StatusBadge,
  useToast,
} from '../components/ui';
import TaskModal from '../components/TaskModal';
import ProjectBadge from '../components/ProjectBadge';
import type { Task } from '../components/taskTypes';
import { STATUSES, dueLabel, safeExternalUrl } from '../components/taskTypes';

type DayTask = Task & { completedToday?: boolean };
type Stats = {
  total: number;
  pending: number;
  todo: number;
  inProgress: number;
  review: number;
  completed: number;
  completedToday: number;
  overdue: number;
};
type Day = {
  tasks: DayTask[];
  todo: DayTask[];
  completed: DayTask[];
  progress: DayTask[];
  stats: Stats;
  blockers: string;
  sentAt?: string;
  today: string;
};

type Drafts = { task?: string; update?: string };
type AiReports = { task: Record<string, string>; update: Record<string, string> };
type ModalState = { task?: DayTask; initialEdit?: boolean };
type ReportTab = 'tasks' | 'updates';
type TaskFilter = 'all' | 'pending' | 'completed';

const priorityOrder: Record<string, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
const statusOrder: Record<string, number> = { 'In Progress': 0, 'In Review': 1, 'To Do': 2, Completed: 3 };

function sortTasks(list: DayTask[]) {
  return [...list].sort(
    (a, b) =>
      Number(a.status === 'Completed') - Number(b.status === 'Completed') ||
      Number(b.overdue) - Number(a.overdue) ||
      (priorityOrder[a.priority] ?? 9) - (priorityOrder[b.priority] ?? 9) ||
      (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9),
  );
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function MyDay() {
  const user = useAppSelector((state) => state.auth.user);
  const toast = useToast();
  const { data: rawDay, error, reload } = useGet<Day>('/my-day');
  // Treat a partial or unexpected API payload as empty lists instead of crashing
  // the whole page while reading tasks/todo/completed/progress.
  const data = useMemo<Day | undefined>(() => {
    if (!rawDay || typeof rawDay !== 'object' || Array.isArray(rawDay)) return undefined;
    const tasks = Array.isArray(rawDay.tasks) ? rawDay.tasks : [];
    const todo = Array.isArray(rawDay.todo) ? rawDay.todo : tasks.filter((task) => task.status !== 'Completed');
    const completed = Array.isArray(rawDay.completed) ? rawDay.completed : tasks.filter((task) => task.completedToday);
    const progress = Array.isArray(rawDay.progress)
      ? rawDay.progress
      : todo.filter((task) => task.status !== 'To Do');
    const count = (status: string) => tasks.filter((task) => task.status === status).length;
    const stats: Stats = rawDay.stats
      ? {
          total: rawDay.stats.total ?? tasks.length,
          pending: rawDay.stats.pending ?? todo.length,
          todo: rawDay.stats.todo ?? count('To Do'),
          inProgress: rawDay.stats.inProgress ?? count('In Progress'),
          review: rawDay.stats.review ?? count('In Review'),
          completed: rawDay.stats.completed ?? count('Completed'),
          completedToday: rawDay.stats.completedToday ?? completed.length,
          overdue: rawDay.stats.overdue ?? tasks.filter((task) => task.overdue).length,
        }
      : {
          total: tasks.length,
          pending: todo.length,
          todo: count('To Do'),
          inProgress: count('In Progress'),
          review: count('In Review'),
          completed: count('Completed'),
          completedToday: completed.length,
          overdue: tasks.filter((task) => task.overdue).length,
        };
    return {
      ...rawDay,
      tasks,
      todo,
      completed,
      progress,
      stats,
      blockers: typeof rawDay.blockers === 'string' ? rawDay.blockers : '',
      today: rawDay.today ?? new Date().toISOString(),
    };
  }, [rawDay]);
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

  const [modal, setModal] = useState<ModalState>();
  const [deleting, setDeleting] = useState<DayTask>();
  const [updatingId, setUpdatingId] = useState<string>();
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [tab, setTab] = useState<ReportTab>('tasks');

  const draftKey = `myday-draft-${new Date().toDateString()}`;
  const [drafts, setDrafts] = useState<Drafts>(() => {
    try { return JSON.parse(localStorage.getItem(draftKey) ?? '{}') as Drafts; } catch { return {}; }
  });
  useEffect(() => {
    try { localStorage.setItem(draftKey, JSON.stringify(drafts)); } catch { /* memory only */ }
  }, [draftKey, drafts]);

  const [blockers, setBlockers] = useState<string>();
  const [ai, setAi] = useState<AiReports>({ task: {}, update: {} });
  const [aiNote, setAiNote] = useState('');
  const [writing, setWriting] = useState(false);
  const [autoLoading, setAutoLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const previousDraftKey = useRef(draftKey);
  const autoSignature = useRef('');
  const autoRequest = useRef(0);
  useEffect(() => {
    // Reset drafts if the calendar day changes while the app stays open.
    if (previousDraftKey.current === draftKey) return;
    previousDraftKey.current = draftKey;
    setDrafts({});
    setAi({ task: {}, update: {} });
    setAiNote('');
    autoSignature.current = '';
  }, [draftKey]);

  const tasks = data?.tasks ?? [];
  const scopedTasks = useMemo(() => {
    if (projectFilter === 'none') return tasks.filter((task) => !task.project);
    if (projectFilter) return tasks.filter((task) => task.project === projectFilter);
    return tasks;
  }, [tasks, projectFilter]);
  const scopedCounts = useMemo(
    () => ({
      total: scopedTasks.length,
      pending: scopedTasks.filter((task) => task.status !== 'Completed').length,
      completed: scopedTasks.filter((task) => task.status === 'Completed').length,
    }),
    [scopedTasks],
  );
  const filtered = useMemo(() => {
    const list = filter === 'all' ? scopedTasks : filter === 'completed' ? scopedTasks.filter((t) => t.status === 'Completed') : scopedTasks.filter((t) => t.status !== 'Completed');
    return sortTasks(list);
  }, [scopedTasks, filter]);

  useEffect(() => {
    if (!projectsLoaded || !projectFilter || projectFilter === 'none') return;
    if (!projects.some((project) => project.id === projectFilter)) {
      const next = new URLSearchParams(searchParams);
      next.delete('project');
      setSearchParams(next, { replace: true });
    }
  }, [projectsLoaded, projects, projectFilter, searchParams, setSearchParams]);

  const counts = data?.stats;

  const updateStatus = async (task: DayTask, status: string) => {
    if (status === task.status || updatingId) return;
    setUpdatingId(task.id);
    try {
      await api.patch(`/tasks/${task.id}/status`, { status });
      toast(status === 'Completed' ? `${task.taskId} marked as completed` : `${task.taskId} moved to ${status}`, 'success');
      emitTasksChanged();
    } catch (e) {
      toast(errorMessage(e), 'error');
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
      toast(current.task ? 'Task updated' : `Task created`, 'success');
      emitTasksChanged();
    }
  };

  // ----- Daily report -----
  const note = blockers ?? data?.blockers ?? '';
  const dateLabel = new Date().toLocaleDateString('en-GB').replace(/\//g, '-');
  const oneLine = (value?: string) => value?.replace(/\s+/g, ' ').trim() ?? '';
  const detail = (t: DayTask) => oneLine(t.description);
  const localTaskPoint = (t: DayTask) => {
    const title = oneLine(t.title);
    const about = detail(t);
    if (t.status === 'Completed') return about ? `Completed "${title}" — ${about}` : `Completed "${title}".`;
    if (t.status === 'In Progress' || t.status === 'In Review') return about ? `Working on "${title}" (${t.status}) — ${about}` : `Working on "${title}" (${t.status}).`;
    return about ? `Planned "${title}" — ${about}` : `Planned "${title}".`;
  };
  const localUpdatePoint = (t: DayTask) => {
    const title = oneLine(t.title);
    const about = detail(t);
    if (t.status === 'Completed') return about ? `Completed "${title}" — ${about}` : `Completed "${title}".`;
    if (t.status === 'In Review') return about ? `Submitted "${title}" for review — ${about}` : `Submitted "${title}" for review.`;
    if (t.status === 'In Progress') return about ? `In progress on "${title}" — ${about}` : `In progress on "${title}".`;
    return about ? `Planned next steps for "${title}" — ${about}` : `Planned next steps for "${title}".`;
  };
  const taskWord = (t: DayTask) => oneLine(ai.task[t.taskId]) || localTaskPoint(t);
  const updateWord = (t: DayTask) => oneLine(ai.update[t.taskId]) || localUpdatePoint(t);
  const block = (heading: string, lines: string[]) => `${heading} ( ${dateLabel} ) :\n\n${lines.map((line) => `• ${line}`).join('\n')}`;
  const taskLines = data ? [...data.todo, ...data.completed].map(taskWord) : [];
  const updateLines = data
    ? [
        ...data.completed.map((t) => `${updateWord(t)} (Completed)`),
        ...data.progress.map((t) => `${updateWord(t)} (${t.status})`),
        ...(note.trim() ? [`Blocker: ${note.trim()}`] : []),
      ]
    : [];
  const taskText = drafts.task ?? (taskLines.length ? block('Today Task', taskLines) : '');
  const updateText = drafts.update ?? (updateLines.length ? block('Today Update', updateLines) : '');
  const combinedReport = [taskText, updateText].filter(Boolean).join('\n\n');
  const reportCount = data ? data.todo.length + data.completed.length : 0;
  const reportSignature = data
    ? data.tasks.map((t) => `${t.taskId}:${t.status}:${t.title}:${detail(t)}`).join('|')
    : '';
  const activeText = tab === 'tasks' ? taskText : updateText;
  const activeDraft = tab === 'tasks' ? drafts.task : drafts.update;

  const setActiveDraft = (value: string) => {
    const key = tab === 'tasks' ? 'task' : 'update';
    setDrafts((current) => ({ ...current, [key]: value }));
  };

  const resetActiveDraft = () => {
    const key = tab === 'tasks' ? 'task' : 'update';
    setDrafts((current) => ({ ...current, [key]: undefined }));
  };

  const copyText = async (text: string, label: string) => {
    if (!text.trim()) {
      toast('Nothing to copy yet. Add a task or write an update first.', 'info');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label} copied to clipboard`, 'success');
    } catch {
      toast('Copy is blocked here. Select the text and copy it manually.', 'error');
    }
  };

  const localRewrite = (): AiReports => {
    const task: Record<string, string> = {};
    const update: Record<string, string> = {};
    for (const item of [...(data?.todo ?? []), ...(data?.completed ?? [])]) {
      task[item.taskId] = localTaskPoint(item);
      update[item.taskId] = localUpdatePoint(item);
    }
    return { task, update };
  };

  const readAi = (body: { points?: Record<string, string>; updates?: Record<string, string> }): AiReports | undefined => {
    const points = body.points ?? {};
    const updates = body.updates ?? {};
    if (!Object.keys(points).length && !Object.keys(updates).length) return undefined;
    return { task: points, update: Object.keys(updates).length ? updates : points };
  };

  const rewriteWithAi = async () => {
    if (!reportCount) {
      setAiNote('Add a task first so there is something to rewrite.');
      return;
    }
    const request = ++autoRequest.current;
    setWriting(true);
    setAutoLoading(false);
    setAiNote('');
    autoSignature.current = reportSignature;
    try {
      const response = await api.post<{ points?: Record<string, string>; updates?: Record<string, string> }>('/my-day/ai');
      if (autoRequest.current !== request) return;
      const generated = readAi(response.data ?? {});
      if (generated) {
        setAi(generated);
        setDrafts({});
        setAiNote('Reports regenerated with AI from your task details. You can still edit the text below.');
        toast('Reports regenerated with AI', 'success');
      } else {
        setAi(localRewrite());
        setDrafts({});
        setAiNote('AI is unavailable right now, so the reports were generated from your task details.');
        toast('Reports generated from your task details', 'info');
      }
    } catch (e) {
      if (autoRequest.current !== request) return;
      setAi(localRewrite());
      setDrafts({});
      setAiNote(`AI could not be reached (${errorMessage(e)}). Generated the reports from your task details instead.`);
      toast('Reports generated from your task details', 'info');
    } finally {
      if (autoRequest.current === request) setWriting(false);
    }
  };

  // Auto-generate both report tabs with AI whenever the task set changes.
  useEffect(() => {
    if (!data || !reportCount || !reportSignature) return;
    if (autoSignature.current === reportSignature) return;
    autoSignature.current = reportSignature;
    const request = ++autoRequest.current;
    setAutoLoading(true);
    api.post<{ points?: Record<string, string>; updates?: Record<string, string> }>('/my-day/ai')
      .then((response) => {
        if (autoRequest.current !== request) return;
        const generated = readAi(response.data ?? {});
        if (generated) {
          setAi(generated);
          setAiNote("Today's Tasks and Updates were generated with AI from your task details. You can edit the text below.");
        } else {
          setAi(localRewrite());
          setAiNote('AI is unavailable right now, so the reports were generated from your task details.');
        }
      })
      .catch(() => {
        if (autoRequest.current !== request) return;
        setAi(localRewrite());
        setAiNote('AI could not be reached, so the reports were generated from your task details.');
      })
      .finally(() => {
        if (autoRequest.current === request) setAutoLoading(false);
      });
  }, [data, reportCount, reportSignature, draftKey]);

  const sendUpdate = async () => {
    if (!data || sending) return;
    setSending(true);
    try {
      await api.post('/my-day/send', { blockers: note.trim(), taskText: drafts.task, updateText: drafts.update });
      toast('Daily update sent', 'success');
      reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setSending(false);
    }
  };

  // ----- Render -----
  if (error && !data) {
    return (
      <div className="card card__body page-error" role="alert">
        <AlertTriangle size={22} />
        <div>
          <h2>Could not load your day</h2>
          <p className="small muted">{error}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={reload}>
          <RefreshCw size={14} /> Try again
        </Button>
      </div>
    );
  }

  if (!data || !counts) {
    return (
      <div className="dashboard-page">
        <header className="page-head">
          <div>
            <Skeleton className="skeleton--line skeleton--line-30" />
            <Skeleton className="skeleton--title" />
            <Skeleton className="skeleton--line skeleton--line-50" />
          </div>
        </header>
        <div className="stats-grid">
          {[0, 1, 2, 3, 4].map((item) => (
            <div className="stat-card" key={item}>
              <Skeleton className="skeleton--icon" />
              <Skeleton className="skeleton--line skeleton--line-60" />
              <Skeleton className="skeleton--line skeleton--line-40" />
            </div>
          ))}
        </div>
        <div className="dashboard-grid">
          <div className="panel">
            <Skeleton className="skeleton--line skeleton--line-40" />
            <div className="stack gap-3" style={{ marginTop: 16 }}>
              <Skeleton className="skeleton--row" />
              <Skeleton className="skeleton--row" />
              <Skeleton className="skeleton--row" />
            </div>
          </div>
          <div className="panel">
            <Skeleton className="skeleton--line skeleton--line-50" />
            <div className="stack gap-3" style={{ marginTop: 16 }}>
              <Skeleton className="skeleton--box" />
              <Skeleton className="skeleton--box" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const statCards = [
    { label: 'Total Tasks', value: counts.total, icon: ListTodo, tone: 'indigo', hint: 'All tracked work' },
    { label: 'Pending Tasks', value: counts.pending, icon: Clock, tone: 'amber', hint: `${counts.todo} to do · ${counts.review} in review` },
    { label: 'In Progress Tasks', value: counts.inProgress, icon: Timer, tone: 'sky', hint: 'Currently being worked on' },
    { label: 'Completed Tasks', value: counts.completed, icon: CheckCircle2, tone: 'emerald', hint: counts.total ? `${Math.round((counts.completed / counts.total) * 100)}% completion rate` : 'No tasks yet' },
    { label: 'Overdue Tasks', value: counts.overdue, icon: AlertTriangle, tone: 'rose', hint: counts.overdue ? 'Needs your attention' : 'Everything on track' },
  ];

  const todayLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const firstName = user?.fullName?.split(' ')[0] ?? 'there';
  const pendingTasks = data.todo;
  const completedToday = data.completed;
  const reportEmpty = reportCount === 0;
  const aiBusy = writing || autoLoading;

  return (
    <div className="dashboard-page">
      <header className="page-head page-head--hero">
        <div>
          <p className="eyebrow">{todayLabel}</p>
          <h1 className="page-head__title">My Day</h1>
          <p className="page-head__subtitle">{greeting()}, {firstName}. Here is what needs your attention today.</p>
        </div>
        <div className="row gap-2 header-actions">
          <Button variant="secondary" onClick={reload} aria-label="Refresh dashboard">
            <RefreshCw size={15} /> <span className="hide-sm">Refresh</span>
          </Button>
          <Button variant="primary" onClick={() => setModal({})}>
            <Plus size={16} /> New Task
          </Button>
        </div>
      </header>

      <section className="stats-grid" aria-label="Task statistics">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <article className={`stat-card stat-card--${card.tone}`} key={card.label}>
              <div className="stat-card__top">
                <span className="stat-card__icon"><Icon size={19} aria-hidden="true" /></span>
                <span className="stat-card__label">{card.label}</span>
              </div>
              <p className="stat-card__value">{card.value}</p>
              <p className="stat-card__hint">{card.hint}</p>
            </article>
          );
        })}
      </section>

      <div className="dashboard-grid">
        <div className="dashboard-col">
          <section className="panel tasks-panel" aria-labelledby="your-tasks-title">
            <header className="panel__head">
              <div>
                <h2 className="panel__title" id="your-tasks-title">
                  Your Tasks <span className="count-pill">{scopedTasks.length}</span>
                </h2>
                <p className="panel__sub">Follow progress, projects, Git branches and pull requests in one place.</p>
              </div>
              <div className="tasks-toolbar">
                <label className="project-filter">
                  <FolderKanban size={14} aria-hidden="true" />
                  <span className="sr-only">Filter tasks by project</span>
                  <select
                    className="project-filter__select"
                    aria-label="Filter tasks by project"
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
                <div className="filter-tabs" role="group" aria-label="Filter tasks">
                  {([
                    ['all', 'All', scopedCounts.total],
                    ['pending', 'Pending', scopedCounts.pending],
                    ['completed', 'Completed', scopedCounts.completed],
                  ] as [TaskFilter, string, number][]).map(([value, label, count]) => (
                    <button
                      key={value}
                      type="button"
                      className={`filter-tab ${filter === value ? 'filter-tab--active' : ''}`}
                      aria-pressed={filter === value}
                      onClick={() => setFilter(value)}
                    >
                      {label} <span>{count}</span>
                    </button>
                  ))}
                </div>
                <Button variant="secondary" size="sm" onClick={() => setModal({})}>
                  <Plus size={15} /> Add Task
                </Button>
              </div>
            </header>

            {filtered.length === 0 ? (
              <EmptyState
                icon={<ListTodo size={24} />}
                title={
                  tasks.length === 0
                    ? 'No tasks yet'
                    : projectFilter && scopedTasks.length === 0
                      ? 'No tasks in this project view'
                      : filter === 'completed'
                        ? 'No completed tasks yet'
                        : 'No pending tasks'
                }
                text={
                  tasks.length === 0
                    ? 'Add your first task to start tracking your work, branch and pull request.'
                    : projectFilter && scopedTasks.length === 0
                      ? 'Assign a task to this project or choose a different project filter.'
                      : filter === 'completed'
                        ? 'Finished tasks will appear here. Mark a task as completed to see it.'
                        : 'Everything is done. Great work — add a new task when you are ready.'
                }
                action={
                  <Button variant="primary" onClick={() => setModal({})}>
                    <Plus size={15} /> Add Task
                  </Button>
                }
              />
            ) : (
              <ul className="task-list">
                {filtered.map((task) => {
                  const done = task.status === 'Completed';
                  const prUrl = safeExternalUrl(task.pullRequestUrl);
                  const busy = updatingId === task.id;
                  return (
                    <li key={task.id} className={`task-row ${done ? 'task-row--done' : ''} ${task.overdue ? 'task-row--overdue' : ''}`}>
                      <button
                        type="button"
                        className={`task-check ${done ? 'task-check--done' : ''}`}
                        aria-label={done ? `Reopen ${task.title}` : `Mark ${task.title} as completed`}
                        aria-pressed={done}
                        disabled={busy}
                        onClick={() => void updateStatus(task, done ? 'To Do' : 'Completed')}
                      >
                        {busy ? <Loader2 size={13} className="spin" /> : done ? <Check size={14} /> : null}
                      </button>

                      <div
                        className="task-row__main"
                        role="button"
                        tabIndex={0}
                        aria-label={`View task ${task.title}`}
                        onClick={() => setModal({ task })}
                        onKeyDown={(event) => {
                          if (event.target !== event.currentTarget) return;
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            setModal({ task });
                          }
                        }}
                      >
                        <div className="task-row__title-line">
                          <h3 className="task-row__title">{task.title}</h3>
                          <span className="task-row__id mono">{task.taskId}</span>
                        </div>
                        {task.description && <p className="task-row__desc">{task.description}</p>}
                        <div className="task-row__meta">
                          <StatusBadge status={task.status} />
                          <PriorityLabel priority={task.priority} />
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
                          {prUrl && (
                            <a
                              className="pr-chip"
                              href={prUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(event) => event.stopPropagation()}
                              onKeyDown={(event) => event.stopPropagation()}
                            >
                              <GitPullRequest size={12} /> Open PR <ExternalLink size={11} />
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="task-row__actions">
                        <select
                          className="status-select"
                          aria-label={`Update status for ${task.title}`}
                          value={task.status}
                          disabled={busy}
                          onChange={(event) => void updateStatus(task, event.target.value)}
                        >
                          {STATUSES.map((status) => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </select>
                        <IconButton label={`View ${task.title}`} onClick={() => setModal({ task })}>
                          <Eye size={16} />
                        </IconButton>
                        <IconButton label={`Edit ${task.title}`} onClick={() => setModal({ task, initialEdit: true })}>
                          <Pencil size={15} />
                        </IconButton>
                        <IconButton label={`Delete ${task.title}`} className="icon-btn--danger" onClick={() => setDeleting(task)}>
                          <Trash2 size={15} />
                        </IconButton>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="dashboard-col">
          <section className="panel report-panel" aria-labelledby="daily-report-title">
            <header className="panel__head">
              <div>
                <h2 className="panel__title" id="daily-report-title">
                  <FileText size={17} /> Daily Report
                </h2>
                <p className="panel__sub">Review today's work and share a clean daily update.</p>
              </div>
            </header>

            <div className="segmented" role="tablist" aria-label="Daily report tabs">
              <button
                type="button"
                role="tab"
                id="report-tab-tasks"
                aria-selected={tab === 'tasks'}
                aria-controls="report-panel"
                className={`segmented__btn ${tab === 'tasks' ? 'segmented__btn--active' : ''}`}
                onClick={() => setTab('tasks')}
              >
                Today's Tasks
                <span className="segmented__count">{data.todo.length + data.completed.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                id="report-tab-updates"
                aria-selected={tab === 'updates'}
                aria-controls="report-panel"
                className={`segmented__btn ${tab === 'updates' ? 'segmented__btn--active' : ''}`}
                onClick={() => setTab('updates')}
              >
                Today's Updates
                <span className="segmented__count">{data.completed.length + data.progress.length}</span>
              </button>
            </div>

            <div id="report-panel" role="tabpanel" aria-labelledby={tab === 'tasks' ? 'report-tab-tasks' : 'report-tab-updates'} className="report-panel__body">
              {tab === 'tasks' ? (
                <>
                  <div className="report-groups">
                    <div className="report-group">
                      <div className="report-group__head">
                        <span className="report-group__title"><span className="dot dot--pending" /> Pending</span>
                        <span className="count-pill count-pill--sm">{pendingTasks.length}</span>
                      </div>
                      {pendingTasks.length === 0 ? (
                        <p className="report-group__empty">No pending tasks.</p>
                      ) : (
                        <ul className="report-list">
                          {pendingTasks.slice(0, 6).map((task) => (
                            <li key={task.id}>
                              <span className={`dot dot--${task.status === 'In Progress' ? 'progress' : task.status === 'In Review' ? 'review' : 'todo'}`} />
                              <span className="truncate">{task.title}</span>
                            </li>
                          ))}
                          {pendingTasks.length > 6 && <li className="report-list__more">+{pendingTasks.length - 6} more pending tasks</li>}
                        </ul>
                      )}
                    </div>
                    <div className="report-group">
                      <div className="report-group__head">
                        <span className="report-group__title"><span className="dot dot--done" /> Completed today</span>
                        <span className="count-pill count-pill--sm">{completedToday.length}</span>
                      </div>
                      {completedToday.length === 0 ? (
                        <p className="report-group__empty">Nothing completed today yet.</p>
                      ) : (
                        <ul className="report-list">
                          {completedToday.slice(0, 6).map((task) => (
                            <li key={task.id}>
                              <CheckCircle2 size={13} className="report-list__check" />
                              <span className="truncate">{task.title}</span>
                            </li>
                          ))}
                          {completedToday.length > 6 && <li className="report-list__more">+{completedToday.length - 6} more completed tasks</li>}
                        </ul>
                      )}
                    </div>
                  </div>

                  {reportEmpty && (
                    <div className="report-empty">
                      <Sparkles size={16} />
                      <span>Add a task or complete one today and AI will generate your task and update reports here automatically.</span>
                    </div>
                  )}

                  <div className="report-editor">
                    <div className="report-editor__head">
                      <label htmlFor="report-text">Today's Tasks report</label>
                      <div className="row gap-1">
                        {activeDraft !== undefined && (
                          <Button variant="ghost" size="sm" onClick={resetActiveDraft}>
                            <RotateCcw size={13} /> Reset
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={() => void copyText(activeText, "Today's Tasks report")} disabled={!activeText}>
                          <Copy size={13} /> Copy
                        </Button>
                      </div>
                    </div>
                    <textarea
                      id="report-text"
                      className="textarea report-textarea"
                      rows={9}
                      value={activeText}
                      placeholder="Add a task to see your Today's Tasks report, or write your own."
                      aria-label="Today's Tasks report text"
                      onChange={(event) => setActiveDraft(event.target.value)}
                    />
                    {activeDraft !== undefined && <p className="tiny muted">Edited by you. New task changes are not merged until you reset.</p>}
                  </div>
                </>
              ) : (
                <>
                  <div className="report-groups report-groups--single">
                    <div className="report-group">
                      <div className="report-group__head">
                        <span className="report-group__title"><span className="dot dot--progress" /> Progress today</span>
                        <span className="count-pill count-pill--sm">{completedToday.length + data.progress.length}</span>
                      </div>
                      {completedToday.length + data.progress.length === 0 ? (
                        <p className="report-group__empty">Move a task to In Progress, In Review or Completed to see updates here.</p>
                      ) : (
                        <ul className="report-list">
                          {completedToday.slice(0, 5).map((task) => (
                            <li key={task.id}>
                              <CheckCircle2 size={13} className="report-list__check" />
                              <span className="truncate">{task.title}</span>
                              <span className="report-list__tag">Completed</span>
                            </li>
                          ))}
                          {data.progress.filter((t) => t.status !== 'Completed').slice(0, 5).map((task) => (
                            <li key={task.id}>
                              <Clock size={13} className="report-list__clock" />
                              <span className="truncate">{task.title}</span>
                              <span className="report-list__tag">{task.status}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div className="report-editor">
                    <div className="report-editor__head">
                      <label htmlFor="report-text">Today's Updates report</label>
                      <div className="row gap-1">
                        {activeDraft !== undefined && (
                          <Button variant="ghost" size="sm" onClick={resetActiveDraft}>
                            <RotateCcw size={13} /> Reset
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={() => void copyText(activeText, "Today's Updates report")} disabled={!activeText}>
                          <Copy size={13} /> Copy
                        </Button>
                      </div>
                    </div>
                    <textarea
                      id="report-text"
                      className="textarea report-textarea"
                      rows={8}
                      value={activeText}
                      placeholder="Complete or move a task to generate your Today's Updates report, or write your own update."
                      aria-label="Today's Updates report text"
                      onChange={(event) => setActiveDraft(event.target.value)}
                    />
                    {activeDraft !== undefined && <p className="tiny muted">Edited by you. New task changes are not merged until you reset.</p>}
                  </div>

                  <label className="field report-blockers" htmlFor="report-blockers">
                    <span className="field__label">Blockers <span className="field__optional">Optional</span></span>
                    <textarea
                      id="report-blockers"
                      className="textarea"
                      rows={2}
                      value={note}
                      onChange={(event) => setBlockers(event.target.value)}
                      placeholder="Is anything stopping your work?"
                    />
                  </label>

                  <div className="report-send">
                    <Button variant="primary" onClick={() => void sendUpdate()} disabled={sending || reportEmpty}>
                      {sending ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
                      {sending ? 'Sending…' : 'Send Update'}
                    </Button>
                    {data.sentAt && <span className="tiny muted">Last sent at {new Date(data.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
                  </div>
                </>
              )}
            </div>

            {(aiBusy || aiNote) && (
              <p className="report-ai-note" role="status">
                {aiBusy ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
                {aiBusy ? 'AI is generating your task and update reports…' : aiNote}
              </p>
            )}

            <div className="report-actions">
              <Button variant="primary" onClick={() => void copyText(combinedReport, 'Daily report')} disabled={!combinedReport.trim()}>
                <Copy size={15} /> Copy Report
              </Button>
              <Button variant="secondary" onClick={() => void rewriteWithAi()} disabled={aiBusy || reportEmpty}>
                {aiBusy ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
                {aiBusy ? 'Generating…' : 'Regenerate with AI'}
              </Button>
            </div>
          </section>
        </div>
      </div>

      {modal && (
        <TaskModal
          task={modal.task ?? 'new'}
          initialStatus="To Do"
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
