import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { loadUser, store } from './store';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import Board from './pages/Board';
import MyDay from './pages/MyDay';
import Projects from './pages/Projects';
import Settings from './pages/Settings';
import AppLayout from './layouts/AppLayout';
import ProtectedRoute from './routes/ProtectedRoute';
import { ThemeProvider } from './components/ThemeProvider';
import { ToastProvider } from './components/ui';
import './index.css';

if (localStorage.getItem('token')) store.dispatch(loadUser());

createRoot(document.getElementById('root')!).render(
  <Provider store={store}>
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Navigate to="/my-day" replace />} />
                <Route path="/my-day" element={<MyDay />} />
                <Route path="/board" element={<Board />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/my-day" replace />} />
              </Route>
            </Route>
          </Routes>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  </Provider>,
);
