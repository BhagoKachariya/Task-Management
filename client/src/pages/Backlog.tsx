import { useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import TaskModal from '../components/TaskModal';
import { Avatar, Button, EmptyState, PriorityIcon, Skeleton, useToast } from '../components/ui';
import { useAppContext } from '../context/AppContext';
import { useGet } from '../hooks/useGet';
import { api, errorMessage } from '../services/api';
import type { Task } from '../components/taskTypes';
import { dueLabel } from '../components/taskTypes';

export default function Backlog() {
  const { options } = useAppContext();
  const { data, error, reload } = useGet<{ items: Task[]; total: number }>('/tasks', {
    status: 'Backlog',
    sort: 'dueDate',
    limit: 200,
  });
  const [open, setOpen] = useState<Task | 'new'>();
  const toast = useToast();

  const moveToTodo = async (task: Task) => {
    try {
      await api.patch(`/tasks/${task.id}/status`, { status: 'To Do' });
      toast(`${task.taskId} moved to To Do`, 'success');
      reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  };

  if (error) {
    return (
      <div className="card card__body">
        <h1 className="page-head__title">Backlog</h1>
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
            <h1 className="page-head__title">Backlog</h1>
            <p className="page-head__subtitle">Loading backlog tasks…</p>
          </div>
        </div>
        <div className="stack gap-2">
          <Skeleton className="skeleton--card" />
          <Skeleton className="skeleton--card" />
          <Skeleton className="skeleton--card" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-head__title">Backlog</h1>
          <p className="page-head__subtitle">
            {data.items.length} task{data.items.length === 1 ? '' : 's'} waiting to be planned
          </p>
        </div>
        <div className="row gap-2">
          <Button
            variant="primary"
            onClick={() => {
              setOpen('new');
            }}
          >
            <Plus size={16} /> Create task
          </Button>
        </div>
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          title="Backlog is empty"
          text="Drag tasks here from a board, or create one and move it to To Do when you are ready."
          action={
            <Button variant="primary" onClick={() => setOpen('new')}>
              <Plus size={16} /> Create task
            </Button>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Title</th>
                <th>Priority</th>
                <th>Due</th>
                <th>Assignee</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((task) => (
                <tr key={task.id}>
                  <td className="mono">{task.taskId}</td>
                  <td>
                    <button className="link" onClick={() => setOpen(task)}>
                      {task.title}
                    </button>
                  </td>
                  <td>
                    <PriorityIcon priority={task.priority} /> {task.priority}
                  </td>
                  <td className={task.overdue ? 'font-bold' : ''}>{dueLabel(task)}</td>
                  <td>
                    <span className="row gap-2">
                      <Avatar name={task.assigneeName} size="xs" />
                      {task.assigneeName ?? 'Unassigned'}
                    </span>
                  </td>
                  <td>
                    <div className="row gap-2">
                      <Button variant="secondary" size="sm" onClick={() => moveToTodo(task)}>
                        <ArrowRight size={14} /> Move to To Do
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setOpen(task)}>
                        Open
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && options && (
        <TaskModal
          task={open}
          options={options}
          initialProject=""
          initialStatus={open === 'new' ? 'Backlog' : undefined}
          onClose={(saved) => {
            setOpen(undefined);
            if (saved) reload();
          }}
        />
      )}
    </div>
  );
}