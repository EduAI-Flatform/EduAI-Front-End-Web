import { SystemText } from "../platform/SystemText";
import { useCallback, useEffect, useRef, useState } from "react";
import { adminMentorService, type MentorPage, type MentorApprovalStatus } from "../../services/mentor.service";
import "./mentors.css";
import { AdminUserConfirmationDialog } from "../dashboard/AdminDashboard/AdminUserConfirmationDialog";
import "../dashboard/AdminDashboard/AdminCareerQueue.css";
import { usePlatform } from '../platform/PlatformProvider';
import { mentorApprovalStatusLabel } from '../platform/system-enum-labels';

export function AdminMentorApprovalPage() {
  const { t } = usePlatform();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<MentorApprovalStatus | "">("");
  const [result, setResult] = useState<MentorPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [decision, setDecision] = useState<{ id: string; revoke: boolean } | null>(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const decisionTrigger = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement | null>(null);
  const sequence = useRef(0);
  const operationLock = useRef(false);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true); setError("");
    try {
      const response = await adminMentorService.list(filter || undefined, page);
      if (request !== sequence.current) return;
      const lastPage = Math.max(1, response.totalPages);
      if (page > lastPage) setPage(lastPage);
      else setResult(response);
    } catch (reason) {
      if (request === sequence.current) { setError(reason instanceof Error ? reason.message : "Không thể tải hồ sơ."); }
    } finally { if (request === sequence.current) setLoading(false); }
  }, [page, filter]);
  useEffect(() => { void load(); return () => { sequence.current++; }; }, [load]);
  async function decide(id: string, status: "approved" | "rejected") {
    if (operationLock.current) return;
    operationLock.current = true;
    setPending(id);
    setError("");
    setDecisionError(null);
    setFeedback("");
    try {
      const updated = await adminMentorService.setApproval(id, status);
      setResult(current => {
        if (!current) return current;
        if (filter && filter !== status) {
          return { ...current, total: Math.max(0, current.total - 1), items: current.items.filter(item => item.id !== id) };
        }
        return { ...current, items: current.items.map(item => item.id === id ? { ...item, ...updated, status } : item) };
      });
      setFeedback(status === "approved"
        ? t("Đã duyệt. Cố vấn có thể bật hiển thị sau khi có lịch khả dụng.", "Approved. The mentor can enable visibility once availability is set.")
        : decision?.revoke ? t("Đã thu hồi phê duyệt.", "Approval revoked.") : t("Đã từ chối hồ sơ.", "Profile rejected."));
      setDecision(null);
      await load();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : t("Không thể xét duyệt.", "Could not update approval.");
      if (decision) setDecisionError(message);
      else setError(message);
    } finally {
      operationLock.current = false;
      setPending(null);
    }
  }
  return <div className="mentor-page admin-mentor-approval">
    <header><p><SystemText message="Hàng đợi xét duyệt" /></p><h1 ref={heading} tabIndex={-1}><SystemText message="Xét duyệt cố vấn" /></h1><span>{t("Quản trị viên quyết định quyền hoạt động của cố vấn.", "Administrators decide mentor approval.")}</span></header>
    <div className="admin-career-toolbar"><label>{t("Trạng thái xét duyệt", "Approval status")}<select value={filter} disabled={pending !== null} onChange={event => { setFilter(event.target.value as MentorApprovalStatus | ""); setPage(1); }}><option value="">{t("Tất cả", "All")}</option>{(["pending", "approved", "rejected"] as const).map(status => <option key={status} value={status}>{mentorApprovalStatusLabel(status, t)}</option>)}</select></label>
      <span>{result?.total ?? "—"} {t("hồ sơ", "profiles")}</span><button type="button" disabled={loading || pending !== null} onClick={() => void load()}>{t("Tải lại", "Reload")}</button>
    </div>
    {feedback && <p role="status">{feedback}</p>}
    {error && <p role="alert"><SystemText message={error} /></p>}
    {loading ? <p role="status">{t("Đang tải hồ sơ…", "Loading profiles…")}</p> : result?.items.length === 0 ? <p role="status">{t("Không có hồ sơ phù hợp.", "No matching profiles.")}</p> : null}
    {!loading && result && <section className="mentor-grid admin-mentor-list">{result.items.map(mentor => <article key={mentor.id}>
      <span>{mentorApprovalStatusLabel(mentor.status, t)}</span><h2>{mentor.user?.fullName}</h2><h3>{mentor.headline}</h3>
      <p>{mentor.timezone} · {mentor.availability.length} <SystemText message="khung giờ" /></p>
      {mentor.status === "approved" && <p>{mentor.isActive
        ? t("Đang hiển thị trong danh bạ", "Visible in the directory")
        : t("Chờ cố vấn bật hiển thị", "Waiting for the mentor to enable visibility")}</p>}
      <div>{mentor.expertise.map(item => <em key={item.name}>{item.name}</em>)}</div>
      {mentor.bio && <details><summary>{t("Giới thiệu cố vấn", "Mentor biography")}</summary><p className="admin-career-cover-letter">{mentor.bio}</p></details>}
      {mentor.status === "pending" && <footer>
        <button onClick={() => void decide(mentor.id, "approved")} disabled={pending !== null} type="button">{t("Duyệt", "Approve")}</button>
        <button onClick={event => { decisionTrigger.current = event.currentTarget; setDecision({ id: mentor.id, revoke: false }); }} disabled={pending !== null} type="button">{t("Từ chối", "Reject")}</button>
      </footer>}
      {mentor.status === "approved" && <details>
        <summary>{t("Thao tác", "Actions")}</summary>
        <button onClick={event => { decisionTrigger.current = event.currentTarget; setDecision({ id: mentor.id, revoke: true }); }} disabled={pending !== null} type="button">{t("Thu hồi phê duyệt", "Revoke approval")}</button>
      </details>}
      {pending === mentor.id && <p role="status">{t("Đang cập nhật…", "Updating…")}</p>}
    </article>)}</section>}
    {result && result.totalPages > 1 && <nav className="admin-career-toolbar" aria-label={t("Phân trang cố vấn", "Mentor pagination")}><button type="button" disabled={loading || pending !== null || page <= 1} onClick={() => setPage(page - 1)}>{t("Trang trước", "Previous")}</button><span>{page} / {result.totalPages}</span><button type="button" disabled={loading || pending !== null || page >= result.totalPages} onClick={() => setPage(page + 1)}>{t("Trang sau", "Next")}</button></nav>}
    {decision && <AdminUserConfirmationDialog
      open
      title={decision.revoke ? t("Thu hồi phê duyệt", "Revoke approval") : t("Từ chối hồ sơ", "Reject profile")}
      description={decision.revoke
        ? t("Hồ sơ sẽ bị tắt hiển thị. Cố vấn có thể cập nhật và gửi lại để xét duyệt.", "The profile will be hidden. The mentor can update and resubmit it for review.")
        : t("Cố vấn có thể cập nhật hồ sơ và gửi lại để xét duyệt.", "The mentor can update and resubmit the profile for review.")}
      error={decisionError}
      isSubmitting={pending !== null}
      onCancel={() => { setDecision(null); setDecisionError(null); }}
      onConfirm={() => void decide(decision.id, "rejected")}
      onCloseAutoFocus={event => {
        event.preventDefault();
        if (decisionTrigger.current?.isConnected) decisionTrigger.current.focus();
        else heading.current?.focus();
      }}
    />}
  </div>;
}
