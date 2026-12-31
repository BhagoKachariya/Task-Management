import { LogOut, Palette, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector, logout } from '../store';
import { useTheme } from '../components/ThemeProvider';
import { Avatar, Button, useToast } from '../components/ui';

export default function Settings() {
  const user = useAppSelector((state) => state.auth.user)!;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { dark, toggle } = useTheme();
  const toast = useToast();

  const signOut = () => {
    dispatch(logout());
    toast('Signed out', 'success');
    navigate('/login', { replace: true });
  };

  return (
    <div className="settings-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Preferences</p>
          <h1 className="page-head__title">Settings</h1>
          <p className="page-head__subtitle">Manage your profile, appearance and session.</p>
        </div>
      </header>

      <div className="settings-stack">
        <section className="panel settings-card" aria-labelledby="settings-profile">
          <div className="settings-card__head">
            <span className="settings-card__icon"><UserRound size={17} /></span>
            <div>
              <h2 className="panel__title" id="settings-profile">Profile</h2>
              <p className="panel__sub">Your personal Flowline workspace details.</p>
            </div>
          </div>
          <div className="settings-profile">
            <Avatar name={user.fullName} size="lg" />
            <div className="settings-profile__info">
              <p className="settings-profile__name">{user.fullName}</p>
              <p className="settings-profile__email">{user.email}</p>
              <div className="settings-profile__tags">
                <span className="badge badge--accent">Personal workspace</span>
                {user.designation && <span className="badge badge--muted">{user.designation}</span>}
              </div>
            </div>
          </div>
        </section>

        <section className="panel settings-card" aria-labelledby="settings-appearance">
          <div className="settings-card__head">
            <span className="settings-card__icon"><Palette size={17} /></span>
            <div>
              <h2 className="panel__title" id="settings-appearance">Appearance</h2>
              <p className="panel__sub">Choose how Flowline looks on this device.</p>
            </div>
          </div>
          <div className="theme-options" role="group" aria-label="Theme">
            <button
              type="button"
              className={`theme-option ${!dark ? 'theme-option--active' : ''}`}
              aria-pressed={!dark}
              onClick={() => {
                if (dark) {
                  toggle();
                  toast('Light theme enabled', 'success');
                }
              }}
            >
              <span className="theme-option__preview theme-option__preview--light">
                <span /><span /><span />
              </span>
              <span className="theme-option__text">
                <b>Light</b>
                <span>Bright and clean</span>
              </span>
              {!dark && <span className="theme-option__check">✓</span>}
            </button>
            <button
              type="button"
              className={`theme-option ${dark ? 'theme-option--active' : ''}`}
              aria-pressed={dark}
              onClick={() => {
                if (!dark) {
                  toggle();
                  toast('Dark theme enabled', 'success');
                }
              }}
            >
              <span className="theme-option__preview theme-option__preview--dark">
                <span /><span /><span />
              </span>
              <span className="theme-option__text">
                <b>Dark</b>
                <span>Focused and easy on the eyes</span>
              </span>
              {dark && <span className="theme-option__check">✓</span>}
            </button>
          </div>
        </section>

        <section className="panel settings-card" aria-labelledby="settings-session">
          <div className="settings-card__head">
            <span className="settings-card__icon"><LogOut size={17} /></span>
            <div>
              <h2 className="panel__title" id="settings-session">Session</h2>
              <p className="panel__sub">Sign out of Flowline on this device.</p>
            </div>
          </div>
          <div>
            <Button variant="danger-ghost" onClick={signOut}>Sign out</Button>
          </div>
        </section>
      </div>
    </div>
  );
}
