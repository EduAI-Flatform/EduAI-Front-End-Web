import { adminValidityLabel, toAdminDateTimeInput } from "./admin-form-dates";
import { Eye, Pencil } from "lucide-react";
import { AdminEditorPanel, AdminRecordDetails } from "./AdminEditorPanel";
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
  benefitValue: "1", currency: "VND", startsAt: "", endsAt: "",
  quota: "", courseIds: "", categorySlugs: "", eligibleUserIds: "", status: "draft",
};

export function AdminScholarshipManagementPage() {
  const messageForUi = useSystemMessages();
  const { t } = usePlatform();
  const [page, setPage] = useState<ScholarshipPage | null>(null);
  const [selected, setSelected] = useState<Scholarship | null>(null);
  const policyLocked = (selected?.awardedCount ?? 0) > 0;
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [mode, setMode] = useState<"view" | "edit" | "create" | null>(null);
  const [history, setHistory] = useState<ScholarshipApplicationPage | null>(null);
  const [form, setForm] = useState<CampaignForm>(emptyForm);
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

  function create() {
    setSavedFeedback(false);
    setMode("create"); historyRequest.current++; setHistoryLoading(false); setHistoryError(null); setSelected(null); setHistory(null); setForm(emptyForm); setError(null); }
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

  async function select(campaign: Scholarship, showHistory = false) {
    setSelected(campaign);
    setForm(toForm(campaign));
    if (showHistory) await loadHistory(campaign.id);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    setSavedFeedback(false);
    event.preventDefault();
    if (mode === "view") return;
    if (!policyLocked && !(Date.parse(form.endsAt) > Date.parse(form.startsAt))) {
      setError(t("Ngày kết thúc phải sau ngày bắt đầu.", "The end date must be after the start date."));
      return;
    }
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError(null);
    try {
      const input = toInput(form);
      const update = policyLocked ? { title: input.title, description: input.description, status: input.status } : input;
      const saved = selected ? await adminScholarshipService.update(selected.id, update) : await adminScholarshipService.create(input);
      await load(); await select(saved); setSavedFeedback(true);
    } catch (requestError) { setError(getScholarshipErrorMessage(requestError)); }
    finally { saveLock.current = false; setSaving(false); }
  }

  return <div className="admin-scholarship-page">
    <header className="admin-scholarship-page__header"><div><p><SystemText message={"Hỗ trợ học tập có kiểm soát"} /></p><h1><SystemText message={"Quản lý học bổng"} /></h1><span><SystemText message={"Điều kiện, số lượng và lịch sử cấp học bổng được hệ thống xác nhận."} /></span></div><button className="admin-scholarship-page__primary" onClick={create} disabled={saving} type="button"><Plus aria-hidden="true" /> <SystemText message={"Tạo chiến dịch"} /></button></header>
    {error ? <p className="admin-scholarship-page__error" role="alert"><SystemText message={error} /></p> : null}
    <div className="admin-scholarship-page__grid admin-list-only">
      <section className="admin-scholarship-panel" aria-label={messageForUi("Danh sách chiến dịch")}><div className="admin-scholarship-panel__heading"><div><Award aria-hidden="true" /><h2><SystemText message={"Chiến dịch"} /></h2></div><span>{page?.total ?? "—"} <SystemText message={"chiến dịch"} /></span></div>{loading ? <p role="status"><SystemText message={"Đang tải chiến dịch..."} /></p> : null}{!loading && !error && !page?.items.length ? <p><SystemText message={"Chưa có chiến dịch."} /></p> : null}<div className="admin-scholarship-list">{page?.items.map((item) => <div className="admin-action-row" key={item.id}><button className={selected?.id === item.id ? "admin-scholarship-list__item admin-scholarship-list__item--active" : "admin-scholarship-list__item"} onClick={() => { setMode("view"); void select(item, true); }} aria-pressed={selected?.id === item.id} disabled={saving} type="button"><span><strong>{item.title}</strong><small>{scholarshipBenefitLabel(item.benefitKind, t)} · {item.awardedCount}/{item.quota ?? "∞"}</small></span><span className="admin-record-status"><em>{scholarshipStatusLabel(item.status, t)}</em>{item.status === "active" && <span className="admin-record-validity">{adminValidityLabel(item.startsAt, item.endsAt, t)}</span>}</span></button><button className="admin-row-action admin-row-action--view" type="button" aria-label={t("Xem chi tiết", "View details") + " " + item.title} title={t("Xem chi tiết", "View details")} onClick={() => { setMode("view"); void select(item, true); }}><Eye size={16} aria-hidden /></button><button className="admin-row-action" type="button" disabled={saving} aria-label={t("Chỉnh sửa", "Edit") + " " + item.title} title={t("Chỉnh sửa", "Edit")} onClick={() => { setMode("edit"); void select(item); }}><Pencil size={16} aria-hidden /></button></div>)}</div></section>
      {mode && <AdminEditorPanel title={selected?.title ?? t("Tạo chiến dịch", "Create campaign")} busy={saving} onClose={() => { setSavedFeedback(false); setMode(null); setError(null); }}>
          {error && <p role="alert"><SystemText message={error} /></p>}
          {savedFeedback && <p role="status">{t("Đã lưu thay đổi.", "Changes saved.")}</p>}
          {policyLocked && mode === "edit" && <p>{t("Một số điều khoản đã được sử dụng và được khóa để giữ lịch sử.", "Some terms have been used and are locked to preserve history.")}</p>}
          {mode === "view" && selected ? <AdminRecordDetails fields={[
              [t("Mô tả", "Description"), selected.description],
              [t("Trạng thái", "Status"), scholarshipStatusLabel(selected.status, t)],
              [t("Quyền lợi", "Benefit"), scholarshipBenefitLabel(selected.benefitKind, t)],
              [t("Chế độ cấp", "Award mode"), selected.applicationMode === "automatic" ? t("Tự động", "Automatic") : t("Đăng ký", "Application")],
              [t("Giá trị", "Value"), selected.benefitValue],
              [t("Đã cấp / Hạn mức", "Awarded / Quota"), selected.awardedCount + "/" + (selected.quota ?? "∞")],
              [t("Bắt đầu", "Starts"), form.startsAt.replace("T", " ")],
              [t("Kết thúc", "Ends"), form.endsAt.replace("T", " ")],
              [t("Mã khóa học", "Course IDs"), form.courseIds],
              [t("Đường dẫn danh mục", "Category slugs"), form.categorySlugs],
              [t("Người dùng đủ điều kiện", "Eligible users"), form.eligibleUserIds],
            ]} /> : <form className="admin-scholarship-form" onSubmit={save}><fieldset className="admin-scholarship-form__fields" disabled={saving}><label><SystemText message="Tiêu đề" /><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label><label><SystemText message="Mô tả" /><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><div className="admin-scholarship-form__split"><label><SystemText message={"Chế độ"} /><select value={form.applicationMode} disabled={policyLocked} onChange={(e) => setForm({ ...form, applicationMode: e.target.value as CampaignForm["applicationMode"] })}><option value="application"><SystemText message="Đăng ký" /></option><option value="automatic"><SystemText message={"Tự động"} /></option></select></label><label><SystemText message="Quyền lợi" /><select value={form.benefitKind} disabled={policyLocked} onChange={(e) => setForm({ ...form, benefitKind: e.target.value as CampaignForm["benefitKind"] })}><option value="course_access"><SystemText message={"Quyền truy cập"} /></option><option value="percentage_discount"><SystemText message={"Phần trăm"} /></option><option value="fixed_credit"><SystemText message={"Tín dụng cố định"} /></option></select></label><label><SystemText message={"Giá trị"} /><input required min="0" type="number" value={form.benefitValue} disabled={policyLocked} onChange={(e) => setForm({ ...form, benefitValue: e.target.value })} /></label></div><div className="admin-scholarship-form__split"><label><SystemText message="Bắt đầu" /><input required type="datetime-local" value={form.startsAt} disabled={policyLocked} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></label><label><SystemText message={"Kết thúc"} /><input required type="datetime-local" value={form.endsAt} disabled={policyLocked} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} /></label><label><SystemText message={"Hạn mức"} /><input min="1" type="number" value={form.quota} disabled={policyLocked} onChange={(e) => setForm({ ...form, quota: e.target.value })} /></label>{selected ? <label><SystemText message="Trạng thái" /><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as CampaignForm["status"] })}><option value="draft"><SystemText message={"Nháp"} /></option><option value="active"><SystemText message={"Đang mở"} /></option><option value="paused"><SystemText message={"Tạm dừng"} /></option><option value="closed"><SystemText message="Đã đóng" /></option></select></label> : <p>{t("Mục mới được lưu ở trạng thái nháp.", "New entries are saved as drafts.")}</p>}</div><label><SystemText message={"Mã khóa học"} /><small><SystemText message={"Phân cách bằng dấu phẩy"} /></small><input value={form.courseIds} disabled={policyLocked} onChange={(e) => setForm({ ...form, courseIds: e.target.value })} /></label><label><SystemText message={"Đường dẫn danh mục"} /><input value={form.categorySlugs} disabled={policyLocked} onChange={(e) => setForm({ ...form, categorySlugs: e.target.value })} /></label><label>{t("Mã người dùng đủ điều kiện", "Eligible user IDs")}<input value={form.eligibleUserIds} disabled={policyLocked} onChange={(e) => setForm({ ...form, eligibleUserIds: e.target.value })} /></label><button className="admin-scholarship-page__primary" disabled={saving} type="submit"><Save aria-hidden="true" />{saving ? <SystemText message={"Đang lưu..."} /> : <SystemText message={"Lưu chiến dịch"} />}</button></fieldset></form>}
          {selected && mode === "view" ? <section className="admin-scholarship-panel admin-scholarship-history" aria-label={t("Lịch sử ứng tuyển", "Application history")}><div className="admin-scholarship-panel__heading"><div><Award aria-hidden="true" /><h2>{t("Lịch sử cấp học bổng", "Award history")}</h2></div><span>{history?.total ?? "—"} <SystemText message={"đơn ứng tuyển"} /></span></div>{historyLoading ? <p role="status">{t("Đang tải lịch sử…", "Loading history…")}</p> : historyError ? <div role="alert"><SystemText message={historyError} /> <button type="button" onClick={() => void loadHistory(selected.id)}>{t("Thử lại", "Retry")}</button></div> : !history?.items.length ? <p>{t("Chưa có đơn ứng tuyển.", "No applications yet.")}</p> : <table><thead><tr><th><SystemText message={"Người dùng"} /></th><th><SystemText message={"Khóa học"} /></th><th><SystemText message={"Trạng thái"} /></th></tr></thead><tbody>{history.items.map((item) => <tr key={item.id}><td>{item.userId}</td><td>{item.courseId}</td><td>{scholarshipApplicationStatusLabel(item.status, t)}</td></tr>)}</tbody></table>}</section> : null}
        </AdminEditorPanel>}
    </div>

  </div>;
}

function toForm(item: Scholarship): CampaignForm { return { title: item.title, description: item.description ?? "", applicationMode: item.applicationMode, benefitKind: item.benefitKind, benefitValue: String(item.benefitValue), currency: item.currency ?? "VND", startsAt: toAdminDateTimeInput(item.startsAt), endsAt: toAdminDateTimeInput(item.endsAt), quota: String(item.quota ?? ""), courseIds: item.courseIds.join(", "), categorySlugs: item.categorySlugs.join(", "), eligibleUserIds: item.eligibleUserIds.join(", "), status: item.status }; }
function toInput(form: CampaignForm): ScholarshipMutationInput { const split = (value: string) => value.split(",").map((part) => part.trim()).filter(Boolean); return { title: form.title, description: form.description || null, applicationMode: form.applicationMode, benefitKind: form.benefitKind, benefitValue: Number(form.benefitValue), currency: form.benefitKind === "course_access" ? null : form.currency, startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString(), quota: form.quota.trim() ? Number(form.quota) : null, courseIds: split(form.courseIds), categorySlugs: split(form.categorySlugs), eligibleUserIds: split(form.eligibleUserIds), status: form.status }; }
