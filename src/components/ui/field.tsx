import * as React from "react";
import { cn } from "@/lib/utils";

interface FieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode | ((props: { id: string; describedBy?: string; invalid: boolean }) => React.ReactNode);
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  className,
  children,
}: FieldProps) {
  const generatedId = React.useId();
  const id = htmlFor ?? generatedId;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(" ") || undefined;

  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-foreground"
      >
        {label}
        {required && (
          <span className="ml-0.5 text-status-danger-fg" aria-hidden="true">
            *
          </span>
        )}
      </label>

      {typeof children === "function"
        ? children({ id, describedBy, invalid: Boolean(error) })
        : children}

      {hint && !error && (
        <p id={hintId} className="text-xs text-muted-foreground leading-relaxed">
          {hint}
        </p>
      )}

      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-medium text-status-danger-fg leading-relaxed"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "input-field-base w-full px-3.5 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-55",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "input-field-base w-full px-3.5 py-2.5 text-sm leading-relaxed disabled:cursor-not-allowed disabled:opacity-55",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "input-field-base w-full px-3.5 py-2.5 text-sm font-medium cursor-pointer disabled:cursor-not-allowed disabled:opacity-55",
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";
