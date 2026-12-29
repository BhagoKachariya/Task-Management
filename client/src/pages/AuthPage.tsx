import { Mail, Lock, User as UserIcon } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Navigate } from 'react-router-dom';
import { signIn, useAppDispatch, useAppSelector } from '../store';
import { Brand } from '../components/Brand';
import { Button } from '../components/ui';

const schema = z.object({
  fullName: z.string().optional(),
  email: z.email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters'),
});
type Values = z.infer<typeof schema>;

const FIELD_ICONS: Record<string, React.ReactNode> = {
  fullName: <UserIcon size={14} />,
  email: <Mail size={14} />,
  password: <Lock size={14} />,
};

export default function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const { user, error } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });
  if (user) return <Navigate to="/" replace />;

  const field = (name: keyof Values, label: string, type = 'text') => (
    <label className="field field--required">
      <span className="field__label">
        <span className="field__label__icon">{FIELD_ICONS[name]}</span>
        {label}
      </span>
      <input type={type} className="input" {...register(name)} />
      {errors[name] && <span className="field__error">{errors[name]?.message}</span>}
    </label>
  );

  return (
    <main className="grid min-h-screen place-items-center bg-bg p-4 text-text">
      <Brand />
      <form className="w-full max-w-sm stack gap-3 card card__body" onSubmit={handleSubmit(async (v) => { await dispatch(signIn({ ...v, mode })); })}>
        <div className="stack gap-1">
          <h1 className="text-lg font-bold">{mode === 'login' ? 'Sign in to Flowline' : 'Create the first admin'}</h1>
          <p className="tiny muted">{mode === 'login' ? 'Welcome back.' : 'Set up your administrator account.'}</p>
        </div>
        {mode === 'register' && field('fullName', 'Full name')}
        {field('email', 'Email', 'email')}
        {field('password', 'Password', 'password')}
        {error && <p role="alert" className="field__error">{error}</p>}
        <Button variant="primary" type="submit" disabled={isSubmitting} className="w-full btn--lg">
          {isSubmitting ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create admin'}
        </Button>
        <p className="tiny text-center muted">
          {mode === 'login' ? 'First time?' : 'Already have an account?'} <button type="button" className="text-accent hover:underline font-medium" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
            {mode === 'login' ? 'Create admin account' : 'Back to sign in'}
          </button>
        </p>
      </form>
    </main>
  );
}