import { Mail, Lock, User as UserIcon } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Navigate, useNavigate } from 'react-router-dom';
import { signIn, useAppDispatch, useAppSelector } from '../store';
import OtpForm from '../components/OtpForm';
import { Brand } from '../components/Brand';
import { Button } from '../components/ui';

const schema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});
type Values = z.infer<typeof schema>;

const FIELD_ICONS: Record<string, React.ReactNode> = {
  email: <Mail size={14} />,
  password: <Lock size={14} />,
};

export default function LoginPage() {
  const navigate = useNavigate();
  const [otpEmail, setOtpEmail] = useState('');
  const { user, error } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });
  if (user) return <Navigate to="/" replace />;
  if (otpEmail) return <OtpForm email={otpEmail} onBack={() => setOtpEmail('')} />;

  const onSubmit = async (v: Values) => {
    const result = await dispatch(signIn(v));
    if (signIn.fulfilled.match(result)) setOtpEmail(result.payload);
  };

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
      <form className="w-full max-w-sm stack gap-3 card card__body" onSubmit={handleSubmit(onSubmit)}>
        <div className="stack gap-1">
          <h1 className="text-lg font-bold">Sign in to Flowline</h1>
          <p className="tiny muted">Welcome back.</p>
        </div>
        {field('email', 'Email', 'email')}
        {field('password', 'Password', 'password')}
        {error && <p role="alert" className="field__error">{error}</p>}
        <Button variant="primary" type="submit" disabled={isSubmitting} className="w-full btn--lg">
          {isSubmitting ? 'Please wait…' : 'Sign in'}
        </Button>
        <p className="tiny text-center muted">
          New to Flowline? <button type="button" className="text-accent hover:underline font-medium" onClick={() => navigate('/register')}>
            Create an account
          </button>
        </p>
      </form>
    </main>
  );
}
