import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../services/api';
import { useGet } from '../hooks/useGet';
import { Dropdown } from './ui';

type Notification = { id: string; message: string; read: boolean };

export default function Notifications() {
  const { data: raw, error, reload } = useGet<{ unread: number; items: Notification[] }>('/notifications');
  const data = raw && typeof raw === 'object' && Array.isArray(raw.items) ? raw : undefined;

  return (
    <Dropdown
      label="Notifications"
      align="right"
      trigger={({ open, toggle, id }) => {
        const unread = data?.unread ?? 0;
        return (
          <div className="icon-wrap">
            <button
              type="button"
              className="icon-btn"
              aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
              aria-expanded={open}
              aria-controls={id}
              onClick={toggle}
            >
              <Bell size={18} aria-hidden="true" />
              {unread > 0 && <span className="notification-dot">{unread > 9 ? '9+' : unread}</span>}
            </button>
          </div>
        );
      }}
    >
      <div className="dropdown__header">
        <span>Notifications</span>
        {data && data.unread > 0 && (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={async () => {
              await Promise.all(data.items.filter((n) => !n.read).map((n) => api.patch(`/notifications/${n.id}/read`).catch(() => {})));
              reload();
            }}
          >
            <CheckCheck size={14} /> Mark all read
          </button>
        )}
      </div>
      {error && <p className="dropdown__empty" role="alert">{error}</p>}
      {!error && !data && <p className="dropdown__empty">Loading notifications…</p>}
      {!error && data && data.items.length === 0 && <p className="dropdown__empty">You are all caught up.</p>}
      {!error &&
        data &&
        data.items.map((notification) => (
          <button
            key={notification.id}
            type="button"
            className={`dropdown__item ${notification.read ? '' : ''}`}
            onClick={async () => {
              if (!notification.read) {
                await api.patch(`/notifications/${notification.id}/read`).catch(() => {});
              }
              reload();
            }}
          >
            <span className={`status-badge__dot ${notification.read ? '' : ''}`} style={{ background: notification.read ? 'var(--border-strong)' : 'var(--accent)' }} />
            <span>
              <span style={{ display: 'block' }}>{notification.message}</span>
              <span className="tiny muted">{notification.read ? 'Viewed' : 'New'}</span>
            </span>
          </button>
        ))}
    </Dropdown>
  );
}