import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector, verifyOtp } from '../store';
import { Button, useToast } from './ui';

export default function OtpForm({ email, onBack }: { email: string; onBack: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const error = useAppSelector((s) => s.auth.error);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  return (
    <main className="grid min-h-screen place-items-center bg-bg p-4 text-text">
      <form className="w-full max-w-sm stack gap-3 card card__body" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const result = await dispatch(verifyOtp({ email, code }));
        setBusy(false);
        if (!verifyOtp.fulfilled.match(result)) return;
        if (result.payload.message) toast(result.payload.message);
        navigate(result.payload.user ? '/' : '/login', { replace: true });
        if (!result.payload.user) onBack();
      }}>
        <h1 className="text-lg font-bold">Check your email</h1>
        <p className="tiny muted">Enter the 6 digit code sent to {email}. It works for 10 minutes.</p>
        <label className="field"><span className="field__label">Code</span>
          <input className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        </label>
        {error && <p role="alert" className="field__error">{error}</p>}
        <Button variant="primary" type="submit" disabled={busy || code.length !== 6} className="w-full btn--lg">{busy ? 'Checking…' : 'Verify'}</Button>
        <button type="button" className="tiny text-accent hover:underline" onClick={onBack}>Back (sign in again for a new code)</button>
      </form>
    </main>
  );
}
