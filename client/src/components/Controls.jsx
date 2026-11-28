import { ChevronDown } from "lucide-react";

export function Button({
  variant = "primary",
  className = "",
  children,
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      className={`button button-${variant} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function ErrorMessage({ children, id, className = "" }) {
  if (!children) return null;
  return (
    <p id={id} className={`error-message ${className}`} role="alert">
      {children}
    </p>
  );
}

export function Input({
  id,
  label,
  error,
  hint,
  className = "",
  suffix,
  leftIcon: Icon,
  ...props
}) {
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <div
        className={`input-wrap ${Icon ? "has-icon" : ""} ${suffix ? "has-suffix" : ""}`}
      >
        {Icon && <Icon className="input-icon" aria-hidden="true" size={17} />}
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? `${id}-error` : hint ? `${id}-hint` : undefined
          }
          {...props}
        />
        {suffix && <span className="input-suffix">{suffix}</span>}
      </div>
      {hint && !error && (
        <span className="field-hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
      <ErrorMessage id={`${id}-error`}>{error}</ErrorMessage>
    </div>
  );
}

export function DatePicker({ label = "Reading date", ...props }) {
  return <Input type="date" label={label} min="0001-01-01" {...props} />;
}

export function Select({
  id,
  label,
  error,
  className = "",
  children,
  ...props
}) {
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <div className="input-wrap select-wrap">
        <select
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="select-chevron" size={16} aria-hidden="true" />
      </div>
      <ErrorMessage id={`${id}-error`}>{error}</ErrorMessage>
    </div>
  );
}
