import { Loader2, Mail, User as UserIcon } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Navigate, useNavigate } from 'react-router-dom';
import { signUp, useAppDispatch, useAppSelector } from '../store';
import { AuthShell, Button, PasswordInput } from '../components/ui';

const schema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  email: z.email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters'),
  confirmPassword: z.string().min(1, 'Confirm your password'),
}).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });
type Values = z.infer<typeof schema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const { user, error } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });
  if (user) return <Navigate to="/" replace />;

  const onSubmit = async (v: Values) => {
    const result = await dispatch(signUp(v));
    if (signUp.fulfilled.match(result)) navigate('/', { replace: true });
  };

  return (
    <AuthShell title="Create your account" subtitle="Set up your profile to get started." footer={
      <p className="tiny text-center muted">
        Already have an account? <button type="button" className="text-accent hover:underline font-medium" onClick={() => navigate('/login')}>Sign in</button>
      </p>
    }>
      <form className="stack gap-3" onSubmit={handleSubmit(onSubmit)} noValidate>
        <label className="field field--required">
          <span className="field__label"><UserIcon size={14} /> Full name</span>
          <input type="text" className="input" autoComplete="name" autoFocus {...register('fullName')} />
          {errors.fullName && <span className="field__error">{errors.fullName?.message}</span>}
        </label>
        <label className="field field--required">
          <span className="field__label"><Mail size={14} /> Email</span>
          <input type="email" className="input" autoComplete="email" {...register('email')} />
          {errors.email && <span className="field__error">{errors.email?.message}</span>}
        </label>
        <PasswordInput label="Password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
        <PasswordInput label="Confirm password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
        {error && <p role="alert" className="field__error">{error}</p>}
        <Button variant="primary" type="submit" disabled={isSubmitting} className="w-full btn--lg">
          {isSubmitting ? <><Loader2 size={16} className="spin" /> Creating account…</> : 'Create account'}
        </Button>
      </form>
    </AuthShell>
  );
}
