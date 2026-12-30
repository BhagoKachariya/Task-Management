import {
  BarChart3,
  ChevronDown,
  Columns3,
  Layers,
  List as ListIcon,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sun,
  Users,
  Shield,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector, logout } from '../store';
import { useToast } from '../components/ui';
import { useAppContext } from '../context/AppContext';
import { useTheme } from '../components/ThemeProvider';
import { Avatar, Button, Dropdown, IconButton } from '../components/ui';
import Notifications from '../components/Notifications';
import { Brand } from '../components/Brand';
import TaskModal from '../components/TaskModal';

const NAV = [
  { to: '/my-day', label: 'My day', icon: ListIcon },
  { to: '/board', label: 'Board', icon: Columns3 },
  { to: '/backlog', label: 'Backlog', icon: Layers },
  { to: '/list', label: 'List', icon: ListIcon },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/team', label: 'Team', icon: Users, adminOnly: true },
  { to: '/admin-panel', label: 'Admin Panel', icon: Shield, adminOnly: true },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const PAGE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/board': 'Board',
  '/my-day': 'My day',
  '/backlog': 'Backlog',
  '/list': 'List',
  '/tasks': 'List',
  '/my-tasks': 'My tasks',
  '/reports': 'Reports',
  '/projects': 'Projects',
  '/team': 'Team',
  '/admin-panel': 'Admin Panel',
  '/settings': 'Settings',
};

function Breadcrumbs() {
  const { pathname } = useLocation();
  const { currentProject } = useAppContext();
  const page = PAGE_TITLES[pathname] ?? 'Dashboard';
  const items: { label: string; href: string }[] = [{ label: 'Flowline', href: '/' }];
  if (currentProject && ['/board', '/backlog', '/list'].includes(pathname)) {
    items.push({ label: currentProject.name, href: `/board?project=${currentProject.id}` });
  }
  items.push({ label: page, href: pathname });

  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      {items.map((item, index) => (
        <span key={`${item.href}-${index}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {index > 0 && <ChevronDown size={12} className="breadcrumbs__sep" aria-hidden="true" style={{ rotate: '90deg' }} />}
          {index === items.length - 1 ? (
            <span className="breadcrumbs__current" aria-current="page">
              {item.label}
            </span>
          ) : (
            <Link to={item.href}>{item.label}</Link>
          )}
        </span>
      ))}
    </nav>
  );
}

export default function AppLayout() {
  const user = useAppSelector((state) => state.auth.user)!;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { pathname } = location;
  const { projects, options, currentProject, setProject } = useAppContext();
  const { dark, toggle: toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
      if (event.key === '/' && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleSidebar = () => {
    if (window.matchMedia('(max-width: 767px)').matches) setMobileOpen((value) => !value);
    else setCollapsed((value) => !value);
  };

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? `/tasks?search=${encodeURIComponent(query)}` : '/tasks');
  };

  const signOut = () => {
    dispatch(logout());
    navigate('/login', { replace: true });
  };

  const projectItems = [
    {
      label: 'All projects',
      detail: 'Workspace overview',
      icon: Layers,
      active: !currentProject,
      onClick: () => setProject(null),
    },
    ...projects.slice(0, 8).map((project) => ({
      label: project.name,
      detail: project.key,
      icon: Layers,
      active: currentProject?.id === project.id,
      onClick: () => setProject(project.id),
    })),
  ];

  // Members get a focused workspace: only these pages
  const member = user.role === 'member';
  const MEMBER_PAGES = ['/my-day', '/board', '/settings'];
  if (member && !MEMBER_PAGES.includes(pathname)) return <Navigate to="/my-day" replace />;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar__section">
          <IconButton
            label={mobileOpen ? 'Close sidebar' : collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={toggleSidebar}
          >
            {mobileOpen ? <X size={19} /> : collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </IconButton>
          <Brand onNavigate={() => setMobileOpen(false)} />
        </div>

        {!member && (
        <div className="topbar__section">
          <Dropdown
            label="Projects menu"
            trigger={({ open, toggle, id }: { open: boolean; toggle: () => void; id: string }) => (
              <button type="button" className="btn btn--ghost" aria-expanded={open} aria-controls={id} onClick={toggle}>
                <Layers size={16} aria-hidden="true" />
                <span>Projects</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
            )}
          >
            <div className="dropdown__header">Projects</div>
            {projectItems.map((item, index) => (
              <button
                key={`${item.label}-${index}`}
                type="button"
                className={`dropdown__item ${item.active ? 'active' : ''}`}
                onClick={item.onClick}
              >
                <item.icon size={16} aria-hidden="true" />
                <span style={{ flex: 1 }}>{item.label}</span>
                <span className="tiny muted">{item.detail}</span>
              </button>
            ))}
            <div className="dropdown__sep" />
            <Link className="dropdown__item" to="/projects" onClick={() => setMobileOpen(false)}>
              <Plus size={16} aria-hidden="true" />
              Manage projects
            </Link>
          </Dropdown>

          <Dropdown
            label="Teams menu"
            trigger={({ open, toggle, id }: { open: boolean; toggle: () => void; id: string }) => (
              <button type="button" className="btn btn--ghost" aria-expanded={open} aria-controls={id} onClick={toggle}>
                <Users size={16} aria-hidden="true" />
                <span>Teams</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
            )}
          >
            <div className="dropdown__header">Team members</div>
            {(options?.users ?? []).slice(0, 6).map((member) => (
              <Link
                key={member.id}
                className="dropdown__item"
                to={`/tasks?member=${member.id}`}
              >
                <Avatar name={member.name} size="xs" />
                <span style={{ flex: 1, minWidth: 0 }} className="truncate">
                  {member.name}
                </span>
                <span className="tiny muted">View tasks</span>
              </Link>
            ))}
            {(options?.users ?? []).length === 0 && <p className="dropdown__empty">No team members yet.</p>}
            <div className="dropdown__sep" />
            {user.role === 'admin' ? (
              <Link className="dropdown__item" to="/team">
                <Users size={16} aria-hidden="true" />
                Manage team
              </Link>
            ) : (
              <Link className="dropdown__item" to="/list">
                <ListIcon size={16} aria-hidden="true" />
                My work
              </Link>
            )}
          </Dropdown>
        </div>
        )}

        <div className="topbar__spacer" />

        {!member && (
        <form className="topbar__search" role="search" onSubmit={onSearch}>
          <Search size={15} className="search-icon" aria-hidden="true" />
          <input
            ref={searchRef}
            className="input"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tasks…  ( / )"
            aria-label="Search tasks"
            aria-keyshortcuts="/"
          />
        </form>
        )}

        <div className="topbar__section">
          {!member && (
          <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
            <Plus size={16} aria-hidden="true" />
            <span>Create</span>
          </Button>
          )}
          <Notifications />
          <IconButton
            label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={toggleTheme}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </IconButton>
          <Dropdown
            label="Profile menu"
            align="right"
            trigger={({ open, toggle, id }: { open: boolean; toggle: () => void; id: string }) => (
              <button
                type="button"
                className="btn btn--ghost profile-trigger"
                style={{ padding: '4px 6px' }}
                aria-expanded={open}
                aria-controls={id}
                onClick={toggle}
              >
                <Avatar name={user.fullName} size="sm" />
                <span style={{ display: 'block', textAlign: 'left', lineHeight: 1.2 }}>
                  <span className="small" style={{ display: 'block', fontWeight: 600 }}>
                    {user.fullName}
                  </span>
                  <span className="tiny muted" style={{ display: 'block' }}>
                    {user.role}
                  </span>
                </span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
            )}
          >
            <div className="dropdown__header" style={{ display: 'block' }}>
              <div className="row gap-2">
                <Avatar name={user.fullName} size="lg" />
                <span>
                  <span style={{ display: 'block', fontWeight: 600 }}>{user.fullName}</span>
                  <span className="tiny muted">{user.email}</span>
                </span>
              </div>
            </div>
            <div className="dropdown__sep" />
            <Link className="dropdown__item" to="/settings">
              <Settings size={16} aria-hidden="true" />
              Settings
            </Link>
            <button
              type="button"
              className="dropdown__item"
              onClick={() => {
                toggleTheme();
              }}
            >
              {dark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
              {dark ? 'Light mode' : 'Dark mode'}
            </button>
            <button type="button" className="dropdown__item" onClick={signOut}>
              <LogOut size={16} aria-hidden="true" />
              Sign out
            </button>
          </Dropdown>
        </div>
      </header>

      <div className="app-body">
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Close sidebar"
          onClick={() => setMobileOpen(false)}
        />
        <aside className={`sidebar ${collapsed ? 'sidebar--collapsed' : ''} ${mobileOpen ? 'sidebar--open' : ''}`} aria-label="Main navigation">
          <div className="sidebar__mobile-head">
            <Brand onNavigate={() => setMobileOpen(false)} />
            <IconButton label="Close sidebar" onClick={() => setMobileOpen(false)}>
              <X size={18} />
            </IconButton>
          </div>

          <div className="sidebar__scroll">
            {!member && (
            <div className="sidebar__project">
              <Dropdown
                label="Select project"
                align="left"
                trigger={({ open, toggle, id }: { open: boolean; toggle: () => void; id: string }) => (
                  <button
                    type="button"
                    className="project-picker"
                    aria-expanded={open}
                    aria-controls={id}
                    onClick={toggle}
                  >
                    <span className="project-picker__key">{currentProject?.key.slice(0, 3) ?? 'AP'}</span>
                    <span className="project-picker__text">
                      <span className="project-picker__name">{currentProject?.name ?? 'All projects'}</span>
                      <span className="project-picker__meta">
                        {currentProject ? `${currentProject.key} · ${currentProject.tasks} tasks` : 'Workspace overview'}
                      </span>
                    </span>
                    <ChevronDown size={14} aria-hidden="true" className="muted shrink-0" />
                  </button>
                )}
              >
                <div className="dropdown__header">Projects</div>
                {projectItems.map((item, index) => (
                  <button
                    key={`${item.label}-${index}`}
                    type="button"
                    className={`dropdown__item ${item.active ? 'active' : ''}`}
                    onClick={item.onClick}
                  >
                    <item.icon size={16} aria-hidden="true" />
                    <span style={{ flex: 1 }}>{item.label}</span>
                    <span className="tiny muted">{item.detail}</span>
                  </button>
                ))}
                <div className="dropdown__sep" />
                <Link className="dropdown__item" to="/projects">
                  <Plus size={16} aria-hidden="true" />
                  Manage projects
                </Link>
              </Dropdown>
            </div>
            )}

            <p className="sidebar__section-label">Workspace</p>
            {NAV.filter((item) => (member ? MEMBER_PAGES.includes(item.to) : !item.adminOnly || user.role === 'admin')).map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end
                  onClick={() => setMobileOpen(false)}
                  title={item.label}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>

          <div className="sidebar__footer">
            <button
              type="button"
              className="btn btn--ghost sidebar__collapse"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
              <span>{collapsed ? 'Expand sidebar' : 'Collapse sidebar'}</span>
            </button>
            <p className="sidebar__footer-text">Flowline · workspace task hub</p>
          </div>
        </aside>

        <main className="app-main">
          {!member && <Breadcrumbs />}
          <div className="page-content">
            <Outlet />
          </div>
        </main>
      </div>

      {creating && options && (
        <TaskModal
          task="new"
          options={options}
          initialProject={currentProject?.id ?? ''}
          initialStatus="To Do"
          onClose={(saved) => {
            setCreating(false);
            if (saved) toast('Task created', 'success');
          }}
        />
      )}
    </div>
  );
}