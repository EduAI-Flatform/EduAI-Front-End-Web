import { SystemText } from "../platform/SystemText";
import { useCallback, useEffect, useRef, useState } from "react";
import { adminMentorService, type MentorPage, type MentorApprovalStatus } from "../../services/mentor.service";
import "./mentors.css";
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
  const [notice, setNotice] = useState("");
  const sequence = useRef(0);
  const operationLock = useRef(false);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true); setError("");
    try {
      const response = await adminMentorService.list(filter || undefined, page);
      if (request === sequence.current) setResult(response);
    } catch (reason) {
      if (request === sequence.current) { setResult(null); setError(reason instanceof Error ? reason.message : "Không thể tải hồ sơ."); }
    } finally { if (request === sequence.current) setLoading(false); }
  }, [page, filter]);
  useEffect(() => { void load(); return () => { sequence.current++; }; }, [load]);
  async function decide(id: string, status: "approved" | "rejected") {
    if (operationLock.current) return;
    operationLock.current = true;
    setPending(id); setError(""); setNotice("");
    try {
      const updated = await adminMentorService.setApproval(id, status);
      setNotice(status === "approved"
        ? (updated.isActive ? t("Đã duyệt hồ sơ. Cố vấn đang hoạt động.", "Profile approved. Mentor is active.") : t("Đã duyệt hồ sơ. Cố vấn cần bật hoạt động và có lịch khả dụng để xuất hiện trong danh sách.", "Profile approved. The mentor must activate their profile and have availability to appear in the directory."))
        : t("Đã cập nhật hồ sơ thành không được phê duyệt.", "Profile is no longer approved."));
      await load();
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Không thể xét duyệt."); }
    finally { operationLock.current = false; setPending(null); }
  }
  return <div className="mentor-page admin-mentor-approval">
    <header><p><SystemText message="Hàng đợi xét duyệt" /></p><h1><SystemText message="Xét duyệt cố vấn" /></h1><span>{t("Quản trị viên quyết định quyền hoạt động của cố vấn.", "Administrators decide mentor approval.")}</span></header>
    <div className="admin-career-toolbar"><label>{t("Trạng thái xét duyệt", "Approval status")}<select value={filter} disabled={pending !== null} onChange={event => { setFilter(event.target.value as MentorApprovalStatus | ""); setPage(1); }}><option value="">{t("Tất cả", "All")}</option>{(["pending", "approved", "rejected"] as const).map(status => <option key={status} value={status}>{mentorApprovalStatusLabel(status, t)}</option>)}</select></label>
      <span>{result?.total ?? "—"} {t("hồ sơ", "profiles")}</span><button type="button" disabled={loading || pending !== null} onClick={() => void load()}>{t("Tải lại", "Reload")}</button>
    </div>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert"><SystemText message={error} /></p>}
    {loading ? <p role="status">{t("Đang tải hồ sơ…", "Loading profiles…")}</p> : result?.items.length === 0 ? <p role="status">{t("Không có hồ sơ phù hợp.", "No matching profiles.")}</p> : null}
    {!loading && result && <section className="mentor-grid">{result.items.map(mentor => <article key={mentor.id}>
      <span>{mentorApprovalStatusLabel(mentor.status, t)}</span>{mentor.status === "approved" && <small>{mentor.isActive ? t("Đang hoạt động", "Active") : t("Chưa bật hoạt động", "Not active")}</small>}<h2>{mentor.user?.fullName}</h2><h3>{mentor.headline}</h3>
      <p>{mentor.timezone} · {mentor.availability.length} <SystemText message="khung giờ" /></p>
      <div>{mentor.expertise.map(item => <em key={item.name}>{item.name}</em>)}</div>
      {mentor.bio && <details><summary>{t("Giới thiệu cố vấn", "Mentor biography")}</summary><p className="admin-career-cover-letter">{mentor.bio}</p></details>}
      <footer>
        {mentor.status === "pending" && <>
          <button onClick={() => void decide(mentor.id, "approved")} disabled={pending !== null} type="button"><SystemText message="Duyệt" /></button>
          <button onClick={() => void decide(mentor.id, "rejected")} disabled={pending !== null} type="button"><SystemText message="Từ chối" /></button>
        </>}
        {mentor.status === "approved" && <button disabled={pending !== null} type="button" onClick={() => {
          if (window.confirm(t("Thu hồi phê duyệt? Cố vấn sẽ ngừng xuất hiện trong danh sách hoạt động.", "Revoke approval? The mentor will no longer appear in the active directory."))) void decide(mentor.id, "rejected");
        }}>{t("Thu hồi phê duyệt", "Revoke approval")}</button>}
        {mentor.status === "rejected" && <button disabled={pending !== null} type="button" onClick={() => void decide(mentor.id, "approved")}>{t("Duyệt lại", "Approve again")}</button>}
      </footer>
      {pending === mentor.id && <p role="status">{t("Đang cập nhật…", "Updating…")}</p>}
    </article>)}</section>}
    {result && result.totalPages > 1 && <nav className="admin-career-toolbar" aria-label={t("Phân trang cố vấn", "Mentor pagination")}><button type="button" disabled={loading || pending !== null || page <= 1} onClick={() => setPage(page - 1)}>{t("Trang trước", "Previous")}</button><span>{page} / {result.totalPages}</span><button type="button" disabled={loading || pending !== null || page >= result.totalPages} onClick={() => setPage(page + 1)}>{t("Trang sau", "Next")}</button></nav>}
  </div>;
}
