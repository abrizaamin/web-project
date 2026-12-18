/* Feedback.jsx - Loading, error aur empty states (shared UI, owner: Member 1) */
import { useEffect } from "react";

export function Loading({ label = "Loading..." }) {
  return (
    <div className="wp-loading" role="status" aria-live="polite">
      <span className="wp-spinner" aria-hidden="true"></span>
      <span>{label}</span>
    </div>
  );
}

export function ErrorBox({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="wp-error" role="alert">
      <p>{message}</p>
      {onRetry ? <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>Try again</button> : null}
    </div>
  );
}

export function EmptyBox({ icon = "🎀", title, children }) {
  return (
    <div className="empty-box">
      <div className="icon" aria-hidden="true">{icon}</div>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function FieldError({ text }) {
  return text ? <small className="field-error">{text}</small> : null;
}

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | Whimsy Potli` : "Whimsy Potli | handmade with love";
  }, [title]);
}

export function fmtDate(d, withTime = false) {
  if (!d) return "-";
  const opts = withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" };
  return new Date(d).toLocaleString("en-PK", opts);
}

export function formatPKR(n) {
  return `Rs ${Number(n || 0).toLocaleString("en-PK")}`;
}
