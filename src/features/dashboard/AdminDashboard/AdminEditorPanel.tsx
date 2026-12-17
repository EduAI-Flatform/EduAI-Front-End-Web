import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { usePlatform } from "../../platform/PlatformProvider";
import "./AdminEditorPanel.css";

export function AdminEditorPanel({ title, busy, onClose, children, bodyClassName }: {
  title: string;
  busy?: boolean;
  bodyClassName?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = usePlatform();
  const trigger = useRef<Element | null>(null);
  return <Dialog.Root open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="admin-editor-overlay" />
      <Dialog.Content className="admin-editor-panel" aria-describedby={undefined}
        onOpenAutoFocus={() => { trigger.current = document.activeElement; }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          if (trigger.current instanceof HTMLElement && trigger.current.isConnected) trigger.current.focus();
        }}>
        <header>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close type="button" disabled={busy} aria-label={t("Đóng", "Close")}>
            <X size={18} aria-hidden />
          </Dialog.Close>
        </header>
        <div className={["admin-editor-panel__body", bodyClassName].filter(Boolean).join(" ")}>{children}</div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
export function AdminRecordDetails({ fields }: { fields: Array<[string, ReactNode]> }) {
  return <dl className="admin-record-details">
    {fields.map(([label, value]) => <div key={label}>
      <dt>{label}</dt><dd>{value === "" || value == null ? "—" : value}</dd>
    </div>)}
  </dl>;
}
