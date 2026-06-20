"use client";

import { useFormStatus } from "react-dom";

// Submit button that shows a spinner + disables while its <form> action runs.
export function SubmitButton({
  children,
  className = "btn btn-primary",
  pendingText,
}: {
  children: React.ReactNode;
  className?: string;
  pendingText?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={className}>
      {pending && <span className="spinner" aria-hidden />}
      {pending ? pendingText ?? children : children}
    </button>
  );
}
