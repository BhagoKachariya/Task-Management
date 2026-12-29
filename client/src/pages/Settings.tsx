import { useAppSelector } from '../store';
import { useTheme } from '../components/ThemeProvider';
import { Avatar, Button, useToast } from '../components/ui';
import { logout } from '../store';
import { useAppDispatch } from '../store';

export default function Settings() {
  const user = useAppSelector((state) => state.auth.user)!;
  const dispatch = useAppDispatch();
  const { dark, toggle } = useTheme();
  const toast = useToast();

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-head__title">Settings</h1>
          <p className="page-head__subtitle">Account, appearance, and workspace preferences.</p>
        </div>
      </div>

      <div className="stack gap-3" style={{ maxWidth: 720 }}>
        <section className="card card__body">
          <h2 className="card__title">Profile</h2>
          <div className="row gap-3" style={{ marginTop: 10 }}>
            <Avatar name={user.fullName} size="lg" />
            <div className="stack gap-1">
              <p className="small text-2" style={{ margin: 0 }}>
                <b>{user.fullName}</b>
              </p>
              <p className="tiny muted" style={{ margin: 0 }}>
                {user.email}
              </p>
              <p className="tiny muted" style={{ margin: 0 }}>
                Role: {user.role}
              </p>
            </div>
          </div>
          <p className="tiny muted" style={{ marginTop: 10 }}>
            Profile details are managed by your workspace administrator.
          </p>
        </section>

        <section className="card card__body">
          <h2 className="card__title">Appearance</h2>
          <p className="tiny muted" style={{ marginTop: 4 }}>
            Switch between light and dark themes. Your choice is saved on this device.
          </p>
          <div className="row gap-2" style={{ marginTop: 10 }}>
            <Button
              variant={dark ? 'secondary' : 'primary'}
              size="sm"
              onClick={() => {
                if (dark) toggle();
                toast('Light theme enabled', 'success');
              }}
            >
              Light
            </Button>
            <Button
              variant={dark ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                if (!dark) toggle();
                toast('Dark theme enabled', 'success');
              }}
            >
              Dark
            </Button>
          </div>
        </section>

        <section className="card card__body">
          <h2 className="card__title">Session</h2>
          <p className="tiny muted" style={{ marginTop: 4 }}>
            Sign out of Flowline on this device.
          </p>
          <div className="row gap-2" style={{ marginTop: 10 }}>
            <Button
              variant="danger-ghost"
              onClick={() => {
                dispatch(logout());
                toast('Signed out', 'success');
              }}
            >
              Sign out
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}