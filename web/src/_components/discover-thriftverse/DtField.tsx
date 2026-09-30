import { forwardRef } from 'react';

interface DtFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  required?: boolean;
  /** Small lucide icon rendered beside the label. */
  icon?: React.ReactNode;
  /** Persistent helper text under the control. Hidden while an error shows. */
  hint?: string;
  /** Extra content under the hint/error, e.g. a related link. Always shown. */
  footer?: React.ReactNode;
}

/**
 * Campaign input. Mirrors the prop API of @/_components/forms/FormInput so the
 * react-hook-form contract is identical, but the shared component hardcodes
 * `bg-surface text-primary` for the cream site - fighting that with utility
 * overrides on every field costs more than this wrapper does.
 *
 * All styling comes from `.dt-field` in the campaign's theme.css: no inline
 * style objects and no imperative focus/blur DOM mutation.
 */
const DtField = forwardRef<HTMLInputElement, DtFieldProps>(
  ({ label, error, required, icon, hint, footer, className = '', ...props }, ref) => {
    const id = props.id || props.name;
    const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

    return (
      <div className="w-full">
        <label
          htmlFor={id}
          className="mb-2 flex items-center gap-2 text-sm font-medium text-white/65"
        >
          {icon && <span className="text-white/35">{icon}</span>}
          {label}
          {required ? (
            <span className="text-[var(--dt-gold)]">*</span>
          ) : (
            <span className="font-normal text-white/25">(Optional)</span>
          )}
        </label>

        <input
          ref={ref}
          id={id}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className={`dt-field ${className}`}
          {...props}
        />

        {error ? (
          <p id={`${id}-error`} className="mt-1.5 text-xs text-red-400">
            {error}
          </p>
        ) : hint ? (
          <p id={`${id}-hint`} className="mt-1.5 text-xs text-white/30">
            {hint}
          </p>
        ) : null}

        {footer}
      </div>
    );
  }
);

DtField.displayName = 'DtField';

export default DtField;
