import { useEffect, useRef, type ReactNode } from "react";
import {
  X,
  ExternalLink,
  Lightbulb,
  LibraryBig,
  Waypoints,
  NotebookPen,
  ChartNoAxesCombined,
  Presentation,
} from "lucide-react";
import { type Project } from "./model";
export const icons = [
  Lightbulb,
  LibraryBig,
  Waypoints,
  NotebookPen,
  ChartNoAxesCombined,
  Presentation,
];
export type Edit = {
  p: Project;
  save: (patch: Partial<Project>) => void;
  set: (key: string, value: string) => void;
};
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog aria-label={title} ref={ref} onCancel={close}>
      <div className="bar">
        <h2>{title}</h2>
        <button className="icon" aria-label="關閉" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Field({
  label,
  value,
  on,
  placeholder = "",
  readOnly = false,
  small = false,
  type,
  limit,
  id,
}: {
  label: string;
  value?: string;
  on: (v: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  small?: boolean;
  type?: string;
  limit?: number;
  id?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {small || type ? (
        <input
          id={id}
          value={value ?? ""}
          type={type || "text"}
          readOnly={readOnly}
          maxLength={limit || 40000}
          placeholder={placeholder}
          onChange={(e) => on(e.target.value)}
        />
      ) : (
        <textarea
          id={id}
          value={value ?? ""}
          readOnly={readOnly}
          maxLength={limit || 40000}
          placeholder={placeholder}
          rows={3}
          onChange={(e) => on(e.target.value)}
        />
      )}
    </label>
  );
}
export function Check({
  value,
  label,
  on,
}: {
  value: boolean;
  label: string;
  on: (v: boolean) => void;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => on(e.target.checked)}
      />
      {label}
    </label>
  );
}
export function Ext({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {children} <ExternalLink size={14} />
    </a>
  );
}
