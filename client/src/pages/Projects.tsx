import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { Button, ConfirmDialog, EmptyState, IconButton, Skeleton, useToast } from '../components/ui';
import ProjectFormModal from '../components/ProjectFormModal';
import { useProjects, type Project, type ProjectStatus } from '../hooks/useProjects';
import { emitTasksChanged, useTasksChanged } from '../hooks/useTasksChanged';
import { api, errorMessage } from '../services/api';

type ModalState = { project?: Project };

const STATUS_CLASS: Record<ProjectStatus, string> = {
  Active: 'badge--success',
  Planned: 'badge--accent',
  Completed: 'badge--muted',
  Archived: 'badge--warning',
};

export default function Projects() {
  const navigate = useNavigate();
  const toast = useToast();
  const { projects: loadedProjects, loaded, error, reload } = useProjects();
  useTasksChanged(reload);

  const [projects, setProjects] = useState<Project[]>([]);
  const [modal, setModal] = useState<ModalState>();
  const [deleting, setDeleting] = useState<Project>();

  useEffect(() => {
    if (loaded) setProjects(loadedProjects);
  }, [loaded, loadedProjects]);

  const closeModal = (saved: boolean) => {
    const current = modal;
    setModal(undefined);
    if (saved && current) {
      toast(current.project ? 'Project updated' : 'Project created', 'success');
      emitTasksChanged();
    }
  };

  const removeProject = async () => {
    if (!deleting) return;
    try {
      await api.delete(`/projects/${deleting.id}`);
      toast(`${deleting.name} deleted. Its tasks were kept without a project.`, 'success');
      setDeleting(undefined);
      emitTasksChanged();
    } catch (e) {
      toast(errorMessage(e), 'error');
      throw e;
    }
  };

  const openBoard = (project: Project) => {
    navigate(`/board?project=${project.id}`);
  };

  if (error && !loaded) {
    return (
      <div className="projects-page">
        <header className="page-head">
          <div>
            <p className="eyebrow">Workspace</p>
            <h1 className="page-head__title">Projects</h1>
          </div>
        </header>
        <div className="card card__body page-error" role="alert">
          <AlertTriangle size={22} />
          <div>
            <h2>Could not load projects</h2>
            <p className="small muted">{error}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={reload}>
            <RefreshCw size={14} /> Try again
          </Button>
        </div>
      </div>
    );
  }

  if (!loaded) {
    return (
      <div className="projects-page">
        <header className="page-head">
          <div>
            <Skeleton className="skeleton--line skeleton--line-25" />
            <Skeleton className="skeleton--title" />
            <Skeleton className="skeleton--line skeleton--line-50" />
          </div>
        </header>
        <div className="projects-grid">
          {[0, 1, 2].map((item) => (
            <div className="panel" key={item}>
              <Skeleton className="skeleton--line skeleton--line-25" />
              <Skeleton className="skeleton--line skeleton--line-60" />
              <div className="stack gap-3" style={{ marginTop: 18 }}>
                <Skeleton className="skeleton--line skeleton--line-90" />
                <Skeleton className="skeleton--box" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const activeCount = projects.filter((project) => project.status === 'Active').length;
  const totalTasks = projects.reduce((sum, project) => sum + project.tasks, 0);
  const totalCompleted = projects.reduce((sum, project) => sum + project.completed, 0);
  const totalOverdue = projects.reduce((sum, project) => sum + project.overdue, 0);

  return (
    <div className="projects-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1 className="page-head__title">Projects</h1>
          <p className="page-head__subtitle">
            Group your tasks into projects, assign them from any task form, and focus your My Day or Board on one project at a time.
          </p>
        </div>
        <div className="row gap-2 header-actions">
          <Button variant="secondary" onClick={reload} aria-label="Refresh projects">
            <RefreshCw size={15} /> <span className="hide-sm">Refresh</span>
          </Button>
          <Button variant="primary" onClick={() => setModal({})}>
            <Plus size={16} /> New Project
          </Button>
        </div>
      </header>

      {projects.length > 0 && (
        <section className="project-summary" aria-label="Project overview">
          <span><FolderKanban size={14} /> <b>{projects.length}</b> {projects.length === 1 ? 'project' : 'projects'}</span>
          <span><CheckCircle2 size={14} /> <b>{activeCount}</b> active</span>
          <span><ListTodo size={14} /> <b>{totalTasks}</b> linked {totalTasks === 1 ? 'task' : 'tasks'}</span>
          <span><CheckCircle2 size={14} /> <b>{totalCompleted}</b> completed</span>
          {totalOverdue > 0 && <span className="project-summary__danger"><AlertTriangle size={14} /> <b>{totalOverdue}</b> overdue</span>}
        </section>
      )}

      {projects.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<FolderKanban size={24} />}
            title="No projects yet"
            text="Create your first project to organize tasks, generate project-based task IDs, and filter your My Day and Board by project."
            action={
              <Button variant="primary" onClick={() => setModal({})}>
                <Plus size={15} /> New Project
              </Button>
            }
          />
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => {
            const archived = project.status === 'Archived';
            return (
              <article key={project.id} className={`project-card ${archived ? 'project-card--archived' : ''}`}>
                <div className="project-card__head">
                  <span className="project-key mono">{project.key}</span>
                  <span className={`badge ${STATUS_CLASS[project.status]}`}>{project.status}</span>
                </div>
                <div className="project-card__title-row">
                  <h2 className="project-card__title">{project.name}</h2>
                </div>
                <p className={`project-card__desc ${project.description ? '' : 'project-card__desc--empty'}`}>
                  {project.description || 'No description added yet.'}
                </p>

                <div className="project-progress">
                  <div className="project-progress__head">
                    <span>Progress</span>
                    <span><b>{project.progress}%</b> · {project.completed}/{project.tasks} done</span>
                  </div>
                  <div
                    className="project-progress__track"
                    role="progressbar"
                    aria-label={`${project.name} completion`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={project.progress}
                  >
                    <span className="project-progress__fill" style={{ width: `${project.progress}%` }} />
                  </div>
                </div>

                <div className="project-card__stats">
                  <div><span className="project-stat__label">To Do</span><b>{project.todo}</b></div>
                  <div><span className="project-stat__label">Doing</span><b>{project.inProgress}</b></div>
                  <div><span className="project-stat__label">Review</span><b>{project.inReview}</b></div>
                  <div className={project.overdue ? 'project-stat--danger' : ''}><span className="project-stat__label">Overdue</span><b>{project.overdue}</b></div>
                </div>

                <div className="project-card__foot">
                  <Button variant="secondary" size="sm" onClick={() => openBoard(project)}>
                    <ListTodo size={14} /> View tasks
                  </Button>
                  <div className="project-card__actions">
                    <IconButton label={`Edit ${project.name}`} onClick={() => setModal({ project })}>
                      <Pencil size={15} />
                    </IconButton>
                    <IconButton label={`Delete ${project.name}`} className="icon-btn--danger" onClick={() => setDeleting(project)}>
                      <Trash2 size={15} />
                    </IconButton>
                  </div>
                </div>
                {archived && (
                  <p className="project-card__note"><Clock size={12} /> Archived projects cannot receive new tasks.</p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {modal && <ProjectFormModal project={modal.project} onClose={closeModal} />}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this project?"
        message={
          deleting
            ? `${deleting.name} (${deleting.key}) will be permanently deleted. Its ${deleting.tasks} task${deleting.tasks === 1 ? '' : 's'} will be kept and moved to "No project". This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Project"
        destructive
        onConfirm={removeProject}
        onClose={() => setDeleting(undefined)}
      />
    </div>
  );
}
