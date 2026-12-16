import { AdminEditorToggle } from "./AdminPrimitives";
import { usePlatform } from "../../platform/PlatformProvider";
import { scholarshipStatusLabel, scholarshipBenefitLabel, scholarshipApplicationStatusLabel } from "../../platform/system-enum-labels";
import { SystemText, useSystemMessages } from "../../platform/SystemText";
import { Award, Plus, Save, ShieldCheck } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  adminScholarshipService,
  getScholarshipErrorMessage,
  type Scholarship,
  type ScholarshipApplicationPage,
  type ScholarshipMutationInput,
  type ScholarshipPage,
} from "../../../services/scholarship.service";
import "./AdminScholarshipManagementPage.css";

type CampaignForm = {
  title: string; description: string; applicationMode: "application" | "automatic";
  benefitKind: "course_access" | "percentage_discount" | "fixed_credit";
  benefitValue: string; currency: string; startsAt: string; endsAt: string;
  quota: string; courseIds: string; categorySlugs: string; eligibleUserIds: string;
  status: "draft" | "active" | "paused" | "closed";
};

const emptyForm: CampaignForm = {
  title: "", description: "", applicationMode: "application", benefitKind: "course_access",
  benefitValue: "1", currency: "VND", startsAt: "2026-08-01T00:00", endsAt: "2026-09-01T00:00",
  quota: "", courseIds: "", categorySlugs: "", eligibleUserIds: "", status: "draft",
};

export function AdminScholarshipManagementPage() {
  const messageForUi = useSystemMessages();
  const { t } = usePlatform();
  const [page, setPage] = useState<ScholarshipPage | null>(null);
  const [selected, setSelected] = useState<Scholarship | null>(null);
  const [history, setHistory] = useState<ScholarshipApplicationPage | null>(null);
  const [form, setForm] = useState<CampaignForm>(emptyForm);
  const [editorOpen, setEditorOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const historyRequest = useRef(0);
  const saveLock = useRef(false);

  async function load() {
    setLoading(true);
    try { setPage(await adminScholarshipService.list()); setError(null); }
    catch (requestError) { setError(getScholarshipErrorMessage(requestError)); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); return () => { historyRequest.current++; }; }, []);

  function create() { setEditorOpen(true); historyRequest.current++; setHistoryLoading(false); setHistoryError(null); setSelected(null); setHistory(null); setForm(emptyForm); setError(null); }
  async function loadHistory(id: string) {
    const requestId = ++historyRequest.current;
    setHistory(null);
    setHistoryError(null);
    setHistoryLoading(true);
    try {
      const result = await adminScholarshipService.applications(id);
      if (requestId === historyRequest.current) setHistory(result);
    } catch (requestError) {
      if (requestId === historyRequest.current) setHistoryError(getScholarshipErrorMessage(requestError));
    } finally {
      if (requestId === historyRequest.current) setHistoryLoading(false);
    }
  }

  async function select(campaign: Scholarship) {
    setEditorOpen(true);
    setSelected(campaign);
    setForm(toForm(campaign));
    await loadHistory(campaign.id);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError(null);
    try {
      const input = toInput(form);
      const saved = selected ? await adminScholarshipService.update(selected.id, input) : await adminScholarshipService.create(input);
      await load(); await select(saved);
    } catch (requestError) { setError(getScholarshipErrorMessage(requestError)); }
    finally { saveLock.current = false; setSaving(false); }
  }

  return <div className="admin-scholarship-page">
    <header className="admin-scholarship-page__header"><div><p><SystemText message={"Hỗ trợ học tập có kiểm soát"} /></p><h1><SystemText message={"Quản lý học bổng"} /></h1><span><SystemText message={"Điều kiện, số lượng và lịch sử cấp học bổng được hệ thống xác nhận."} /></span></div><button className="admin-scholarship-page__primary" onClick={create} disabled={saving} type="button"><Plus aria-hidden="true" /> <SystemText message={"Tạo chiến dịch"} /></button></header>
    {error ? <p className="admin-scholarship-page__error" role="alert"><SystemText message={error} /></p> : null}
    <div className="admin-scholarship-page__grid">
      <section className="admin-scholarship-panel" aria-label={messageForUi("Danh sách chiến dịch")}><div className="admin-scholarship-panel__heading"><div><Award aria-hidden="true" /><h2><SystemText message={"Chiến dịch"} /></h2></div><span>{page?.total ?? "—"} <SystemText message={"chiến dịch"} /></span></div>{loading ? <p role="status"><SystemText message={"Đang tải chiến dịch..."} /></p> : null}{!loading && !error && !page?.items.length ? <p><SystemText message={"Chưa có chiến dịch."} /></p> : null}<div className="admin-scholarship-list">{page?.items.map((item) => <button className={selected?.id === item.id ? "admin-scholarship-list__item admin-scholarship-list__item--active" : "admin-scholarship-list__item"} key={item.id} onClick={() => void select(item)} aria-pressed={selected?.id === item.id} disabled={saving} type="button"><span><strong>{item.title}</strong><small>{scholarshipBenefitLabel(item.benefitKind, t)} · {item.awardedCount}/{item.quota ?? "∞"}</small></span><em>{scholarshipStatusLabel(item.status, t)}</em></button>)}</div></section>
        {editorOpen ? <section className="admin-scholarship-panel" aria-label={messageForUi("Biểu mẫu học bổng")}><AdminEditorToggle open onClick={() => setEditorOpen(false)} disabled={saving} createLabel={t("Tạo mới", "Create")} /><div className="admin-scholarship-panel__heading"><div><ShieldCheck aria-hidden="true" /><h2>{selected?.title ?? <SystemText message={"Tạo chiến dịch"} />}</h2></div></div><form className="admin-scholarship-form" onSubmit={save}><fieldset className="admin-scholarship-form__fields" disabled={saving}><label><SystemText message="Tiêu đề" /><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label><label><SystemText message="Mô tả" /><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><div className="admin-scholarship-form__split"><label><SystemText message={"Chế độ"} /><select value={form.applicationMode} onChange={(e) => setForm({ ...form, applicationMode: e.target.value as CampaignForm["applicationMode"] })}><option value="application"><SystemText message="Đăng ký" /></option><option value="automatic"><SystemText message={"Tự động"} /></option></select></label><label><SystemText message="Quyền lợi" /><select value={form.benefitKind} onChange={(e) => setForm({ ...form, benefitKind: e.target.value as CampaignForm["benefitKind"] })}><option value="course_access"><SystemText message={"Quyền truy cập"} /></option><option value="percentage_discount"><SystemText message={"Phần trăm"} /></option><option value="fixed_credit"><SystemText message={"Tín dụng cố định"} /></option></select></label><label><SystemText message={"Giá trị"} /><input required min="0" type="number" value={form.benefitValue} onChange={(e) => setForm({ ...form, benefitValue: e.target.value })} /></label></div><div className="admin-scholarship-form__split"><label><SystemText message="Bắt đầu" /><input required type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></label><label><SystemText message={"Kết thúc"} /><input required type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} /></label><label><SystemText message={"Hạn mức"} /><input min="1" type="number" value={form.quota} onChange={(e) => setForm({ ...form, quota: e.target.value })} /></label><label><SystemText message="Trạng thái" /><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as CampaignForm["status"] })}><option value="draft"><SystemText message={"Nháp"} /></option><option value="active"><SystemText message={"Đang mở"} /></option><option value="paused"><SystemText message={"Tạm dừng"} /></option><option value="closed"><SystemText message="Đã đóng" /></option></select></label></div><label><SystemText message={"Mã khóa học"} /><small><SystemText message={"Phân cách bằng dấu phẩy"} /></small><input value={form.courseIds} onChange={(e) => setForm({ ...form, courseIds: e.target.value })} /></label><label><SystemText message={"Đường dẫn danh mục"} /><input value={form.categorySlugs} onChange={(e) => setForm({ ...form, categorySlugs: e.target.value })} /></label><label>{t("Mã người dùng đủ điều kiện", "Eligible user IDs")}<input value={form.eligibleUserIds} onChange={(e) => setForm({ ...form, eligibleUserIds: e.target.value })} /></label><button className="admin-scholarship-page__primary" disabled={saving} type="submit"><Save aria-hidden="true" />{saving ? <SystemText message={"Đang lưu..."} /> : <SystemText message={"Lưu chiến dịch"} />}</button></fieldset></form></section> : null}
    </div>
    {selected ? <section className="admin-scholarship-panel admin-scholarship-history" aria-label={t("Lịch sử ứng tuyển", "Application history")}><div className="admin-scholarship-panel__heading"><div><Award aria-hidden="true" /><h2>{t("Lịch sử cấp học bổng", "Award history")}</h2></div><span>{history?.total ?? "—"} <SystemText message={"đơn ứng tuyển"} /></span></div>{historyLoading ? <p role="status">{t("Đang tải lịch sử…", "Loading history…")}</p> : historyError ? <div role="alert"><SystemText message={historyError} /> <button type="button" onClick={() => void loadHistory(selected.id)}>{t("Thử lại", "Retry")}</button></div> : !history?.items.length ? <p>{t("Chưa có đơn ứng tuyển.", "No applications yet.")}</p> : <table><thead><tr><th><SystemText message={"Người dùng"} /></th><th><SystemText message={"Khóa học"} /></th><th><SystemText message={"Trạng thái"} /></th></tr></thead><tbody>{history.items.map((item) => <tr key={item.id}><td>{item.userId}</td><td>{item.courseId}</td><td>{scholarshipApplicationStatusLabel(item.status, t)}</td></tr>)}</tbody></table>}</section> : null}
  </div>;
}

function toForm(item: Scholarship): CampaignForm { return { title: item.title, description: item.description ?? "", applicationMode: item.applicationMode, benefitKind: item.benefitKind, benefitValue: String(item.benefitValue), currency: item.currency ?? "VND", startsAt: item.startsAt.slice(0, 16), endsAt: item.endsAt.slice(0, 16), quota: String(item.quota ?? ""), courseIds: item.courseIds.join(", "), categorySlugs: item.categorySlugs.join(", "), eligibleUserIds: item.eligibleUserIds.join(", "), status: item.status }; }
function toInput(form: CampaignForm): ScholarshipMutationInput { const split = (value: string) => value.split(",").map((part) => part.trim()).filter(Boolean); return { title: form.title, description: form.description || null, applicationMode: form.applicationMode, benefitKind: form.benefitKind, benefitValue: Number(form.benefitValue), currency: form.benefitKind === "course_access" ? null : form.currency, startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString(), quota: form.quota.trim() ? Number(form.quota) : null, courseIds: split(form.courseIds), categorySlugs: split(form.categorySlugs), eligibleUserIds: split(form.eligibleUserIds), status: form.status }; }
