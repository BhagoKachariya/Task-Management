import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  CircleDot,
  Eye,
  EyeOff,
  Info,
  X,
} from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Brand } from './Brand';

export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ');
}

export function initials(name?: string) {
  if (!name) return '?';
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

const AVATAR_HUES = [212, 262, 168, 24, 302, 190, 280, 15];

function avatarHue(name?: string) {
  if (!name) return 212;
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) % 10000;
  return AVATAR_HUES[hash % AVATAR_HUES.length];
}

export function Avatar({
  name,
  size = 'md',
  className,
}: {
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const hue = avatarHue(name);
  return (
    <span
      className={cn('avatar', size === 'xs' && 'avatar--xs', size === 'sm' && 'avatar--sm', size === 'lg' && 'avatar--lg', className)}
      style={{
        background: `hsl(${hue} 65% 92% / 0.9)`,
        color: `hsl(${hue} 55% 32%)`,
        borderColor: `hsl(${hue} 45% 75% / 0.8)`,
      }}
      title={name || 'Unassigned'}
      aria-label={name || 'Unassigned'}
    >
      {initials(name)}
    </span>
  );
}

const PriorityIconMap = {
  Low: ArrowDown,
  Medium: ArrowRight,
  High: ArrowUp,
  Urgent: AlertTriangle,
  Critical: AlertTriangle,
};

export function PriorityIcon({
  priority,
  className,
}: {
  priority: string;
  className?: string;
}) {
  const Icon = PriorityIconMap[priority as keyof typeof PriorityIconMap] ?? CircleDot;
  const slug = priority.toLowerCase();
  return (
    <Icon
      className={`priority-${slug}${className ? ` ${className}` : ''}`}
      size={14}
      aria-hidden="true"
    />
  );
}

export function PriorityLabel({ priority }: { priority: string }) {
  return (
    <span className={`priority-pill priority-pill--${priority.toLowerCase()}`}>
      <PriorityIcon priority={priority} />
      {priority}
    </span>
  );
}

const STATUS_SLUG: Record<string, string> = {
  Backlog: 'todo',
  'To Do': 'todo',
  'In Progress': 'in-progress',
  'In Review': 'in-review',
  Review: 'in-review',
  Testing: 'in-review',
  Completed: 'completed',
  'On Hold': 'todo',
};

export function StatusBadge({ status }: { status: string }) {
  const slug = STATUS_SLUG[status] ?? status.toLowerCase().replace(/\s+/g, '-');
  return (
    <span className={`status-badge status-${slug}`}>
      <span className="status-badge__dot" aria-hidden="true" />
      {status}
    </span>
  );
}

export function PriorityPicker({
  value,
  onChange,
  label = 'Priority',
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  return (
    <label className="priority-select">
      <span className="sr-only">{label}</span>
      <PriorityIcon priority={value} />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        style={{ border: 0, background: 'transparent', padding: 0, outline: 'none' }}
      >
        {['Low', 'Medium', 'High', 'Urgent'].map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost';
  size?: 'sm' | 'md' | 'lg';
}) {
  return <button className={cn('btn', `btn--${variant}`, size !== 'md' && `btn--${size}`, className)} {...props} />;
}

export function PasswordInput({
  label,
  error,
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; id?: string }) {
  const [show, setShow] = useState(false);
  return (
    <label className="field field--required" htmlFor={id}>
      <span className="field__label">{label}</span>
      <div className="password-wrap">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          className={cn('input', error && 'input--invalid')}
          autoComplete={props.autoComplete ?? 'current-password'}
          {...props}
        />
        <button
          type="button"
          className="password-toggle"
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-pressed={show}
          onClick={() => setShow((v) => !v)}
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {error && <span className="field__error">{error}</span>}
    </label>
  );
}

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="auth-page">
      <div className="auth-card card">
        <div className="auth-brand">
          <Brand />
        </div>
        <div className="stack gap-1">
          <h1 className="text-lg font-bold">{title}</h1>
          <p className="tiny muted">{subtitle}</p>
        </div>
        {children}
        {footer}
      </div>
    </main>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button className={`icon-btn ${className ?? ''}`} aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}

export function Dropdown({
  trigger,
  children,
  align = 'right',
  label = 'Menu',
}: {
  trigger: (api: { open: boolean; toggle: () => void; id: string }) => ReactNode;
  children: ReactNode;
  align?: 'left' | 'right';
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="popover" ref={ref}>
      {trigger({ open, toggle: () => setOpen((value) => !value), id })}
      {open && (
        <div
          id={id}
          role="dialog"
          aria-label={label}
          className={`dropdown ${align === 'left' ? 'dropdown--left' : ''}`}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest('a, button')) setOpen(false);
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <span className={`skeleton ${className ?? ''}`} aria-hidden="true" />;
}

export function EmptyState({
  icon,
  title,
  text,
  action,
  compact = false,
}: {
  icon?: ReactNode;
  title: string;
  text?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`empty-state ${compact ? 'empty-state--compact' : ''}`}>
      {icon && <span className="empty-state__icon">{icon}</span>}
      <p className="empty-state__title">{title}</p>
      {text && <p className="empty-state__text">{text}</p>}
      {action}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  header,
  size,
  className,
  ariaLabel,
  closeLabel = 'Close',
  scrollable = false,
  maxWidth,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  header?: ReactNode;
  size?: 'md' | 'lg' | 'xl' | 'confirm';
  className?: string;
  ariaLabel?: string;
  closeLabel?: string;
  scrollable?: boolean;
  maxWidth?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  // Parents usually pass an inline onClose, so keep the latest one in a ref.
  // The setup effect must only run when the modal opens, otherwise every
  // keystroke inside a form would re-run it and steal focus back to the close button.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => {
      if (closeRef.current) closeRef.current.focus();
      else panelRef.current?.focus();
    }, 0);

    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
      }
      trap(event);
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`modal ${size ? `modal--${size}` : ''} ${scrollable ? 'modal--scrollable' : ''} ${className ?? ''}`}
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={!title ? ariaLabel : undefined}
        style={{ maxWidth: maxWidth ?? undefined }}
      >
        {header ?? (
          <div className="modal__header">
            <div>
              {title && <h2 className="modal__title" id={titleId}>{title}</h2>}
              {subtitle && <p className="modal__subtitle">{subtitle}</p>}
            </div>
            <button ref={closeRef} type="button" className="icon-btn" aria-label={closeLabel} title={closeLabel} onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        )}
        {scrollable ? <div className="modal__body">{children}</div> : children}
        {footer && <div className="modal__footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="confirm"
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'danger' : 'primary'}
            onClick={async () => {
              try {
                await onConfirm();
                onClose();
              } catch {
                // Keep the dialog open when the action fails.
              }
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="small text-2">{message}</div>
    </Modal>
  );
}

type ToastType = 'success' | 'error' | 'info';

type ToastItem = { id: number; message: string; type: ToastType };

const ToastContext = createContext<(message: string, type?: ToastType) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, type: ToastType = 'info') => {
      counter.current += 1;
      const id = counter.current;
      setToasts((current) => [...current.slice(-3), { id, message, type }]);
      window.setTimeout(() => dismiss(id), 4200);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {createPortal(
        <div className="toast-region" aria-live="polite" aria-atomic="false">
          {toasts.map((item) => {
            const Icon = item.type === 'success' ? CheckCircle2 : item.type === 'error' ? AlertTriangle : Info;
            return (
              <div key={item.id} className={`toast toast--${item.type}`} role="status">
                <Icon className="toast__icon" size={17} aria-hidden="true" />
                <span className="toast__message">{item.message}</span>
                <button className="toast__close" type="button" aria-label="Dismiss notification" onClick={() => dismiss(item.id)}>
                  <X size={14} />
                </button>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}