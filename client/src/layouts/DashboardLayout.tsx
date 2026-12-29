import Notifications from '../components/Notifications';
import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { logout, useAppDispatch, useAppSelector } from '../store';

export default function DashboardLayout() {
  const user = useAppSelector((s) => s.auth.user)!;
  const dispatch = useAppDispatch();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(window.innerWidth >= 768);
  const [dark, setDark] = useState(localStorage.getItem('theme') === 'dark');
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);
  const links = [['/', 'Dashboard'], ['/my-tasks', 'My tasks'], ['/projects', 'Projects'], ['/tasks', 'All tasks'], ['/board', 'Kanban board'], ['/reports', 'Reports'], ...(user.role === 'admin' ? [['/team', 'Team members']] : [])];
  const soon = ['Settings'];
  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-900">
      {open && (
        <nav onClick={() => { if (window.innerWidth < 768) setOpen(false); }} className="fixed inset-y-0 left-0 z-20 w-52 shrink-0 overflow-y-auto md:static space-y-1 bg-slate-900 p-3 text-slate-200">
          <p className="px-3 py-2 text-xl font-bold text-white">TeamFlow</p>
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end className={({ isActive }) =>
              `block rounded-md px-3 py-2 ${isActive ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800'}`}>{label}</NavLink>
          ))}
          {soon.map((s) => <p key={s} className="px-3 py-2 text-slate-500">{s} (soon)</p>)}
        </nav>
      )}
      <div className="min-w-0 flex-1">
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
          <button aria-label="Toggle sidebar" onClick={() => setOpen(!open)}>☰</button>
          <span className="flex-1 text-sm text-slate-500">Home / {links.find(([to]) => to === pathname)?.[1] ?? 'Dashboard'}</span>
          <button className="text-sm" onClick={() => setDark(!dark)}>{dark ? 'Light' : 'Dark'} theme</button>
          <Notifications />
          <span className="hidden text-sm sm:inline">{user.fullName} ({user.role})</span>
          <button className="text-sm text-indigo-700 underline" onClick={() => dispatch(logout())}>Sign out</button>
        </header>
        <main className="p-4 md:p-6"><Suspense fallback={<div className="h-40 animate-pulse rounded-lg bg-slate-200" />}><Outlet /></Suspense></main>
      </div>
    </div>
  );
}
