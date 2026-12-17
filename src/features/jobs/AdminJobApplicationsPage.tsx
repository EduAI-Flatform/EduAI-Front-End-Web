import { Eye } from "lucide-react";
import { AdminUserConfirmationDialog } from "../dashboard/AdminDashboard/AdminUserConfirmationDialog";
import { usePlatform } from '../platform/PlatformProvider';
import { applicationStatusLabel } from '../platform/system-enum-labels';
import { SystemText, useSystemMessages } from '@/features/platform/SystemText';
import { useCallback, useEffect, useRef, useState } from "react";
import { adminJobService, getJobError, type JobApplicationPage, type JobApplicationStatus } from "../../services/job.service";
import "./job-applications.css";
import "../dashboard/AdminDashboard/AdminCareerQueue.css";

const nextStatuses: Record<JobApplicationStatus, JobApplicationStatus[]> = {
  submitted: ["reviewing", "shortlisted", "rejected"],
  reviewing: ["shortlisted", "accepted", "rejected"],
  shortlisted: ["accepted", "rejected"],
  accepted: [],
  rejected: [],
  withdrawn: [],
};

export function AdminJobApplicationsPage() {
  const { t, locale } = usePlatform();
  const messageForUi = useSystemMessages();
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<JobApplicationPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [rejection, setRejection] = useState<{ id: string; trigger: HTMLElement } | null>(null);
  const sequence = useRef(0);
  const operationLock = useRef(false);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true);
    setError("");
    try {
      const response = await adminJobService.listApplications(page);
      if (request === sequence.current) setResult(response);
    } catch (reason) {
      if (request === sequence.current) { setResult(null); setError(getJobError(reason)); }
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [page]);
  useEffect(() => { void load(); return () => { sequence.current++; }; }, [load]);
  async function update(id: string, status: JobApplicationStatus) {
    if (!status || operationLock.current) return;
    operationLock.current = true;
    setPending(id);
    setError("");
    try {
      const updated = await adminJobService.updateApplicationStatus(id, status);
      setResult(current => current && { ...current, items: current.items.map(item => item.id === id ? updated : item) });
      setRejection(null);
      await load();
    }
    catch (reason) { setError(getJobError(reason)); }
    finally { operationLock.current = false; setPending(null); }
  }
  const formatDate = (value: string) => { const date = new Date(value); return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", { dateStyle: "medium", timeStyle: "short" }).format(date); };
  return <div className="job-applications admin-job-applications">
    <header><p><SystemText message="Quy trình riêng tư" /></p><h1 id="admin-job-applications-heading" tabIndex={-1}><SystemText message="Quản lý hồ sơ ứng tuyển" /></h1><span><SystemText message="Chỉ quản trị viên có quyền xem và chuyển trạng thái." /></span></header>
    {error && !rejection && <p role="alert"><SystemText message={error} /></p>}
    <section aria-busy={loading}>
      <div className="admin-career-toolbar"><h2>{result ? result.total : "—"} <SystemText message="hồ sơ" /></h2><button type="button" disabled={loading || pending !== null} onClick={() => void load()}>{t("Tải lại", "Reload")}</button></div>
      {loading ? <p role="status">{t("Đang tải hồ sơ…", "Loading applications…")}</p> : result?.items.length === 0 ? <p role="status">{t("Chưa có hồ sơ ứng tuyển.", "No applications found.")}</p> : null}
      {!loading && result && <div className="job-applications__list">{result.items.map(item => <article key={item.id}>
        <div>
          <span>{item.user?.fullName}</span>
          <h3>{item.job.title}</h3><p>{item.job.companyName}</p>
          <p>{applicationStatusLabel(item.status, t)} · {item.history.length} <SystemText message="mốc" /></p>
          <details><summary><Eye size={16} aria-hidden /> {t("Chi tiết hồ sơ và lịch sử", "Application details and history")}</summary>
            {item.user?.email && <p>{item.user.email}</p>}
            <p>{t("Ngày gửi", "Submitted")}: {formatDate(item.submittedAt)}</p>
            {item.coverLetter && <p className="admin-career-cover-letter">{item.coverLetter}</p>}
            <ol>{item.history.map((entry, index) => <li key={index}>{applicationStatusLabel(entry.toStatus, t)} · {formatDate(entry.createdAt)}</li>)}</ol>
          </details>
        </div>
        {nextStatuses[item.status].length > 0 && <label><SystemText message="Cập nhật trạng thái" /><select aria-label={`${messageForUi("Trạng thái ")}${item.job.title}`} value="" disabled={pending !== null} onChange={event => {
          const status = event.target.value as JobApplicationStatus;
          if (status === "rejected") {
            setError("");
            setRejection({ id: item.id, trigger: event.currentTarget });
          } else void update(item.id, status);
        }}><option value="">{pending === item.id ? t("Đang lưu…", "Saving…") : t("Chọn…", "Select…")}</option>{nextStatuses[item.status].map(status => <option key={status} value={status}>{applicationStatusLabel(status, t)}</option>)}</select></label>}
      </article>)}</div>}
      {result && result.totalPages > 1 && <nav className="admin-career-toolbar" aria-label={t("Phân trang hồ sơ", "Application pagination")}><button type="button" disabled={loading || pending !== null || page <= 1} onClick={() => setPage(page - 1)}>{t("Trang trước", "Previous")}</button><span>{page} / {result.totalPages}</span><button type="button" disabled={loading || pending !== null || page >= result.totalPages} onClick={() => setPage(page + 1)}>{t("Trang sau", "Next")}</button></nav>}
    </section>
    {rejection && <AdminUserConfirmationDialog open
      title={t("Từ chối hồ sơ ứng tuyển", "Reject application")}
      description={t("Ứng viên sẽ nhận được thông báo. Hồ sơ đã từ chối sẽ kết thúc quy trình xét duyệt.", "The applicant will be notified. Rejecting the application ends the review.")}
      error={error || null}
      isSubmitting={pending !== null}
      onCancel={() => { setRejection(null); setError(""); }}
      onConfirm={() => void update(rejection.id, "rejected")}
      onCloseAutoFocus={event => {
        event.preventDefault();
        if (rejection.trigger.isConnected) rejection.trigger.focus();
        else document.getElementById("admin-job-applications-heading")?.focus();
      }}
    />}
  </div>;
}
