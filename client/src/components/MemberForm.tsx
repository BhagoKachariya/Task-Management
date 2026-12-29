import {
  Mail,
  Shield,
  User as UserIcon,
  Briefcase,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, errorMessage } from '../services/api';
import type { User } from '../types';
import { Button } from './ui';

const FIELD_ICONS: Record<string, React.ReactNode> = {
  fullName: <UserIcon size={13} />,
  email: <Mail size={13} />,
  password: <Shield size={13} />,
  department: <Briefcase size={13} />,
  designation: <Briefcase size={13} />,
};

export default function MemberForm({ member, onClose }: { member?: User; onClose: (saved: boolean) => void }) {
  const [error, setError] = useState('');
  const schema = z.object({
    fullName: z.string().trim().min(2, 'Enter a name'),
    email: z.email('Enter a valid email'),
    password: z.string().refine((v) => (member && !v) || v.length >= 8, 'Use at least 8 characters'),
    role: z.enum(['admin', 'manager', 'member']),
    department: z.string(),
    designation: z.string(),
  });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: member?.fullName ?? '',
      email: member?.email ?? '',
      password: '',
      role: member?.role ?? 'member',
      department: member?.department ?? '',
      designation: member?.designation ?? '',
    },
  });
  const save = handleSubmit(async ({ password, ...rest }) => {
    const body = password ? { ...rest, password } : rest;
    try {
      await (member ? api.put(`/users/${member.id}`, body) : api.post('/users', body));
      onClose(true);
    } catch (e) { setError(errorMessage(e)); }
  });

  const fieldLabel = (name: string, label: string) => (
    <span className="field__label">
      <span className="field__label__icon">{FIELD_ICONS[name]}</span>
      {label}
    </span>
  );

  return (
    <div className="fixed inset-0 z-10 grid place-items-center overflow-y-auto bg-black/40 p-4">
      <form onSubmit={save} className="w-full max-w-md space-y-3 rounded-lg bg-surface border border-border p-6">
        <div className="stack gap-1">
          <h2 className="text-lg font-bold">{member ? 'Edit member' : 'Add member'}</h2>
          <p className="tiny muted">{member ? 'Update team member details.' : 'Invite a new person to the workspace.'}</p>
        </div>
        <div className="stack gap-3">
          <div className="form-grid--single">
            <label className="field field--required">
              {fieldLabel('fullName', 'Full name')}
              <input
                className="input"
                type="text"
                autoComplete="name"
                {...register('fullName')}
              />
              {errors.fullName && <span className="field__error">{errors.fullName.message}</span>}
            </label>
            <label className="field field--required">
              {fieldLabel('email', 'Email')}
              <input
                className="input"
                type="email"
                autoComplete="email"
                {...register('email')}
              />
              {errors.email && <span className="field__error">{errors.email.message}</span>}
            </label>
          </div>
          <div className="form-grid">
            <label className="field">
              {fieldLabel('password', member ? 'New password (optional)' : 'Password')}
              <input
                className="input"
                type={member ? 'password' : 'password'}
                autoComplete={member ? 'new-password' : 'new-password'}
                {...register('password')}
              />
              {errors.password && <span className="field__error">{errors.password.message}</span>}
            </label>
            <label className="field">
              {fieldLabel('role', 'Role')}
              <select className="select" {...register('role')}>
                <option value="member">Team member</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
              </select>
            </label>
          </div>
          <div className="form-grid">
            <label className="field">
              {fieldLabel('department', 'Department')}
              <input
                className="input"
                type="text"
                autoComplete="organization"
                {...register('department')}
              />
            </label>
            <label className="field">
              {fieldLabel('designation', 'Designation')}
              <input
                className="input"
                type="text"
                autoComplete="organization-title"
                {...register('designation')}
              />
            </label>
          </div>
        </div>
        {error && <p role="alert" className="field__error">{error}</p>}
        <div className="form-actions">
          <Button variant="secondary" onClick={() => onClose(false)}>
            Cancel
          </Button>
          <Button variant="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : member ? 'Save member' : 'Add member'}
          </Button>
        </div>
      </form>
    </div>
  );
}