import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { loadUser, store } from './store';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import Board from './pages/Board';
import MyDay from './pages/MyDay';
import Dashboard from './pages/Dashboard';
import Team from './pages/Team';
import Projects from './pages/Projects';
import Tasks from './pages/Tasks';
import Reports from './pages/Reports';
import Backlog from './pages/Backlog';
import AdminPanel from './pages/AdminPanel';
import Settings from './pages/Settings';
import AppLayout from './layouts/AppLayout';
import ProtectedRoute from './routes/ProtectedRoute';
import { AppProvider } from './context/AppContext';
import { ThemeProvider } from './components/ThemeProvider';
import { ToastProvider } from './components/ui';
import './index.css';

if (localStorage.getItem('token')) store.dispatch(loadUser());

createRoot(document.getElementById('root')!).render(
  <Provider store={store}>
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <AppProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/my-day" element={<MyDay />} />
                  <Route path="/board" element={<Board />} />
                  <Route path="/backlog" element={<Backlog />} />
                  <Route path="/list" element={<Tasks />} />
                  <Route path="/tasks" element={<Navigate to="/list" replace />} />
                  <Route path="/my-tasks" element={<Tasks mine />} />
                  <Route path="/reports" element={<Reports />} />
                  <Route path="/projects" element={<Projects />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route element={<ProtectedRoute roles={['admin']} />}>
                    <Route path="/team" element={<Team />} />
                    <Route path="/admin-panel" element={<AdminPanel />} />
                  </Route>
                  <Route path="*" element={<Navigate to="/board" replace />} />
                </Route>
              </Route>
            </Routes>
          </AppProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  </Provider>,
);