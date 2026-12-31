import { Loader2, Mail } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Navigate, useNavigate } from 'react-router-dom';
import { signIn, useAppDispatch, useAppSelector } from '../store';
import { AuthShell, Button, PasswordInput } from '../components/ui';

const schema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});
type Values = z.infer<typeof schema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const { user, error } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });
  if (user) return <Navigate to="/" replace />;

  const onSubmit = async (v: Values) => {
    const result = await dispatch(signIn(v));
    if (signIn.fulfilled.match(result)) navigate('/', { replace: true });
  };

  return (
    <AuthShell title="Sign in to Flowline" subtitle="Welcome back. Sign in to manage your day." footer={
      <p className="tiny text-center muted">
        New to Flowline? <button type="button" className="text-accent hover:underline font-medium" onClick={() => navigate('/register')}>Create an account</button>
      </p>
    }>
      <form className="stack gap-3" onSubmit={handleSubmit(onSubmit)} noValidate>
        <label className="field field--required">
          <span className="field__label"><Mail size={14} /> Email</span>
          <input type="email" className="input" autoComplete="email" autoFocus {...register('email')} />
          {errors.email && <span className="field__error">{errors.email?.message}</span>}
        </label>
        <PasswordInput label="Password" error={errors.password?.message} {...register('password')} />
        {error && <p role="alert" className="field__error">{error}</p>}
        <Button variant="primary" type="submit" disabled={isSubmitting} className="w-full btn--lg">
          {isSubmitting ? <><Loader2 size={16} className="spin" /> Signing in…</> : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  );
}
