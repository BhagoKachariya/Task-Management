import { Mail, Lock, User as UserIcon, Building2, Briefcase } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Navigate, useNavigate } from 'react-router-dom';
import { signUp, useAppDispatch, useAppSelector } from '../store';
import OtpForm from '../components/OtpForm';
import { Brand } from '../components/Brand';
import { Button, useToast } from '../components/ui';

const schema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  email: z.email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters'),
  confirmPassword: z.string().min(1, 'Confirm your password'),
  department: z.string().trim().min(1, 'Department is required'),
  designation: z.string().trim().min(1, 'Designation is required'),
}).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });
type Values = z.infer<typeof schema>;

const FIELD_ICONS: Record<string, React.ReactNode> = {
  fullName: <UserIcon size={14} />,
  email: <Mail size={14} />,
  password: <Lock size={14} />,
  confirmPassword: <Lock size={14} />,
  department: <Building2 size={14} />,
  designation: <Briefcase size={14} />,
};

export default function RegisterPage() {
  const navigate = useNavigate();
  const [otpEmail, setOtpEmail] = useState('');
  const { user, error } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const toast = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });
  if (user) return <Navigate to="/" replace />;
  if (otpEmail) return <OtpForm email={otpEmail} onBack={() => setOtpEmail('')} />;

  const onSubmit = async (v: Values) => {
    const result = await dispatch(signUp(v));
    if (signUp.rejected.match(result)) return;
    toast(result.payload.message);
    setOtpEmail(result.payload.email);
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
          <h1 className="text-lg font-bold">Create an account</h1>
          <p className="tiny muted">Set up your profile. An admin must approve it before you can sign in.</p>
        </div>
        {field('fullName', 'Full name')}
        {field('email', 'Email', 'email')}
        {field('department', 'Department')}
        {field('designation', 'Designation')}
        {field('password', 'Password', 'password')}
        {field('confirmPassword', 'Confirm password', 'password')}
        {error && <p role="alert" className="field__error">{error}</p>}
        <Button variant="primary" type="submit" disabled={isSubmitting} className="w-full btn--lg">
          {isSubmitting ? 'Please wait…' : 'Create account'}
        </Button>
        <p className="tiny text-center muted">
          Already have an account? <button type="button" className="text-accent hover:underline font-medium" onClick={() => navigate('/login')}>
            Sign in
          </button>
        </p>
      </form>
    </main>
  );
}
