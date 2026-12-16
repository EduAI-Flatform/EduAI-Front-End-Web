import type { ReactNode } from "react";
import { Plus, X } from "lucide-react";
import { usePlatform } from "../../platform/PlatformProvider";
import "./AdminPrimitives.css";

/** Shared, accessible list-first authoring controls for Admin surfaces. */
export function AdminEditorToggle({ open, onClick, disabled = false, createLabel, children }: {
  open: boolean;
  onClick: () => void;
  disabled?: boolean;
  createLabel: string;
  children?: ReactNode;
}) {
  const { t } = usePlatform();
  return <button className={open ? "admin-editor-toggle admin-editor-toggle--close" : "admin-editor-toggle"}
    type="button" onClick={onClick} disabled={disabled}
    aria-expanded={open}>
    {open ? <X aria-hidden="true" size={16} /> : <Plus aria-hidden="true" size={16} />}
    <span>{open ? t("Đóng biểu mẫu", "Close form") : createLabel}</span>
    {children}
  </button>;
}

export function AdminStatus({ tone = "neutral", children }: {
  tone?: "neutral" | "success" | "warning" | "danger" | "info";
  children: ReactNode;
}) {
  return <span className={`admin-status admin-status--${tone}`}>{children}</span>;
}

export function AdminEmptyState({ title, description }: { title: string; description?: string }) {
  return <div className="admin-empty-state" role="status"><strong>{title}</strong>{description ? <p>{description}</p> : null}</div>;
}
