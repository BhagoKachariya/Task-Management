import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { errorMessage } from '../services/api';
import { Button } from './ui';

export type Field = { name: string; label: string; type?: 'text' | 'date' | 'number' | 'area' | 'select' | 'multi'; options?: [string, string][]; required?: boolean };

export default function FormModal({ title, subtitle, fields, values, onSave, onClose, children }: {
  children?: React.ReactNode;
  title: string;
  subtitle?: string;
  fields: Field[]; values: Record<string, unknown>;
  onSave: (v: Record<string, unknown>) => Promise<unknown>; onClose: (saved: boolean) => void;
}) {
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { isSubmitting } } = useForm({ defaultValues: values });
  const save = handleSubmit(async (v) => {
    try { await onSave(v); onClose(true); } catch (e) { setError(errorMessage(e)); }
  });
  return (
    <div className="fixed inset-0 z-10 overflow-y-auto bg-black/40 p-4">
      <form onSubmit={save} className="mx-auto max-w-md stack gap-3 card card__body p-6">
        <div className="stack gap-1">
          <h2 className="text-lg font-bold">{title}</h2>
          {subtitle && <p className="tiny muted">{subtitle}</p>}
        </div>
        {children}
        <div className="stack gap-3">
          {fields.map((f) => (
            <label key={f.name} className={`field ${f.required ? 'field--required' : ''}`}>
              <span className="field__label">{f.label}</span>
              {f.type === 'area' ? (
                <textarea className="textarea" rows={4} {...register(f.name, { required: f.required })} />
              ) : f.type === 'select' || f.type === 'multi' ? (
                <select className="select" multiple={f.type === 'multi'} {...register(f.name, { required: f.required })}>
                  {f.options?.map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              ) : (
                <input type={f.type ?? 'text'} step="any" className="input" {...register(f.name, { required: f.required })} />
              )}
            </label>
          ))}
        </div>
        {error && <p role="alert" className="field__error">{error}</p>}
        <div className="form-actions">
          <Button variant="secondary" type="button" onClick={() => onClose(false)}>
            Cancel
          </Button>
          <Button variant="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </div>
  );
}