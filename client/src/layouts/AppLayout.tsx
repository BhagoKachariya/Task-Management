import {
  ChevronDown,
  Columns3,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings as SettingsIcon,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector, logout } from '../store';
import { useToast } from '../components/ui';
import { useTheme } from '../components/ThemeProvider';
import { Avatar, Button, Dropdown, IconButton } from '../components/ui';
import Notifications from '../components/Notifications';
import { Brand } from '../components/Brand';
import TaskModal from '../components/TaskModal';
import { emitTasksChanged } from '../hooks/useTasksChanged';

const NAV = [
  { to: '/my-day', label: 'My Day', icon: LayoutDashboard },
  { to: '/board', label: 'Board', icon: Columns3 },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

const PAGE_TITLES: Record<string, string> = {
  '/my-day': 'My Day',
  '/board': 'Board',
  '/projects': 'Projects',
  '/settings': 'Settings',
};

export default function AppLayout() {
  const user = useAppSelector((state) => state.auth.user)!;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { dark, toggle: toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const toast = useToast();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const signOut = () => {
    dispatch(logout());
    navigate('/login', { replace: true });
  };

  const pageTitle = PAGE_TITLES[pathname] ?? 'My Day';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar__section">
          <IconButton label="Open navigation" className="topbar__menu" onClick={() => setMobileOpen(true)}>
            <Menu size={19} />
          </IconButton>
          <nav className="topbar__crumb" aria-label="Breadcrumb">
            <Link to="/my-day" className="topbar__crumb-root">Flowline</Link>
            <ChevronDown size={13} className="topbar__crumb-sep" aria-hidden="true" />
            <span className="topbar__crumb-current" aria-current="page">{pageTitle}</span>
          </nav>
        </div>

        <div className="topbar__section topbar__right">
          <Button variant="primary" size="sm" onClick={() => setCreating(true)} aria-label="Create new task">
            <Plus size={16} aria-hidden="true" />
            <span className="topbar__cta-label">New Task</span>
          </Button>
          <Notifications />
          <IconButton label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={toggleTheme}>
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </IconButton>
          <Dropdown
            label="Profile menu"
            align="right"
            trigger={({ open, toggle, id }) => (
              <button
                type="button"
                className="profile-trigger"
                aria-expanded={open}
                aria-controls={id}
                onClick={toggle}
              >
                <Avatar name={user.fullName} size="sm" />
                <span className="profile-trigger__text">
                  <span className="profile-trigger__name">{user.fullName}</span>
                  <span className="profile-trigger__meta">Personal workspace</span>
                </span>
                <ChevronDown size={14} aria-hidden="true" className="muted" />
              </button>
            )}
          >
            <div className="dropdown__header dropdown__profile">
              <Avatar name={user.fullName} size="md" />
              <span style={{ minWidth: 0 }}>
                <span className="dropdown__profile-name">{user.fullName}</span>
                <span className="dropdown__profile-email">{user.email}</span>
              </span>
            </div>
            <div className="dropdown__sep" />
            <Link className="dropdown__item" to="/settings">
              <SettingsIcon size={16} aria-hidden="true" />
              Settings
            </Link>
            <button type="button" className="dropdown__item" onClick={toggleTheme}>
              {dark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
              {dark ? 'Light mode' : 'Dark mode'}
            </button>
            <button type="button" className="dropdown__item dropdown__item--danger" onClick={signOut}>
              <LogOut size={16} aria-hidden="true" />
              Sign out
            </button>
          </Dropdown>
        </div>
      </header>

      <div className="app-body">
        <button
          type="button"
          className={`sidebar-overlay ${mobileOpen ? 'sidebar-overlay--show' : ''}`}
          aria-label="Close navigation"
          tabIndex={mobileOpen ? 0 : -1}
          onClick={() => setMobileOpen(false)}
        />
        <aside
          className={`sidebar ${collapsed ? 'sidebar--collapsed' : ''} ${mobileOpen ? 'sidebar--open' : ''}`}
          aria-label="Main navigation"
        >
          <div className="sidebar__head">
            <Brand onNavigate={() => setMobileOpen(false)} />
            <IconButton label="Close navigation" className="sidebar__close" onClick={() => setMobileOpen(false)}>
              <X size={18} />
            </IconButton>
          </div>

          <div className="sidebar__scroll">
            <p className="sidebar__label">Workspace</p>
            <nav className="sidebar__nav">
              {NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end
                    onClick={() => setMobileOpen(false)}
                    title={item.label}
                    className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
                  >
                    <span className="nav-item__icon"><Icon size={18} aria-hidden="true" /></span>
                    <span className="nav-item__label">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="sidebar__tip">
              <p className="sidebar__tip-title">Stay in flow</p>
              <p className="sidebar__tip-text">Link a Git branch and pull request to every task so your work stays easy to find.</p>
            </div>
          </div>

          <div className="sidebar__footer">
            <div className="sidebar__user">
              <Avatar name={user.fullName} size="sm" />
              <span className="sidebar__user-text">
                <span className="sidebar__user-name">{user.fullName}</span>
                <span className="sidebar__user-email">{user.email}</span>
              </span>
            </div>
            <button
              type="button"
              className="sidebar__collapse"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
              <span className="sidebar__collapse-label">Collapse sidebar</span>
            </button>
          </div>
        </aside>

        <main className="app-main">
          <div className="page-content">
            <Outlet />
          </div>
        </main>
      </div>

      {creating && (
        <TaskModal
          task="new"
          initialStatus="To Do"
          onClose={(saved) => {
            setCreating(false);
            if (saved) {
              toast('Task created', 'success');
              emitTasksChanged();
            }
          }}
        />
      )}
    </div>
  );
}
