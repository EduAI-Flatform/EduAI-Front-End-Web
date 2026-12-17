import { toAdminDateTimeInput } from "./admin-form-dates";
import { Eye, Pencil } from "lucide-react";
import { AdminEditorPanel, AdminRecordDetails } from "./AdminEditorPanel";
import { SystemText } from "../../platform/SystemText";
import { BriefcaseBusiness, Plus, Save } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { adminJobService, getJobError, type Job, type JobMutationInput } from "../../../services/job.service";
import "./AdminJobManagementPage.css";
import { usePlatform } from '../../platform/PlatformProvider';
import { jobStatusLabel } from '../../platform/system-enum-labels';

type Form = { title: string; companyName: string; summary: string; description: string; location: string; workMode: JobMutationInput["workMode"]; employmentType: JobMutationInput["employmentType"]; closesAt: string; skills: string };
const empty: Form = { title: "", companyName: "", summary: "", description: "", location: "", workMode: "hybrid", employmentType: "full_time", closesAt: "", skills: "" };

export function AdminJobManagementPage() {
  const { t } = usePlatform();
  const [jobs, setJobs] = useState<Job[]>([]); const [selected, setSelected] = useState<Job | null>(null);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [mode, setMode] = useState<"view" | "edit" | "create" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [form, setForm] = useState<Form>(empty); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState("");
  async function load() { setLoading(true); try { setJobs((await adminJobService.list({ pageSize: 100 })).items); setError(""); } catch (reason) { setError(getJobError(reason)); } finally { setLoading(false); } }
  useEffect(() => { void load(); }, []);
  function choose(job: Job) { setSelected(job); setForm({ title: job.title, companyName: job.companyName, summary: job.summary, description: job.description ?? "", location: job.location ?? "", workMode: job.workMode, employmentType: job.employmentType, closesAt: toAdminDateTimeInput(job.closesAt), skills: job.requiredSkills.map((skill) => skill.name).join(", ") }); }
  function startCreate() {
    setSavedFeedback(false);
    setMode("create"); setSelected(null); setForm(empty); }
  function input(): JobMutationInput { return { title: form.title.trim(), companyName: form.companyName.trim(), summary: form.summary.trim(), description: form.description.trim(), location: form.location.trim() || null, workMode: form.workMode, employmentType: form.employmentType, closesAt: form.closesAt ? new Date(form.closesAt).toISOString() : null, requiredSkills: [...new Set(form.skills.split(",").map((name) => name.trim()).filter(Boolean))].map((name) => ({ name, level: null })) }; }
  async function save(event: FormEvent) {
    setSavedFeedback(false); event.preventDefault(); if (saving || mode === "view") return; setSaving(true); try { const result = selected ? await adminJobService.update(selected.id, input()) : await adminJobService.create(input()); await load(); choose(result); setSavedFeedback(true); setMode("view"); } catch (reason) { setError(getJobError(reason)); } finally { setSaving(false); } }
  async function action(kind: "publish" | "close" | "delete") { if (!selected || saving) return;  setSaving(true); try { if (kind === "delete") { await adminJobService.remove(selected.id); setSelected(null); setMode(null); setConfirmDelete(false); } else { choose(await adminJobService[kind](selected.id)); } await load(); } catch (reason) { setError(getJobError(reason)); } finally { setSaving(false); } }

  return <div className="admin-jobs"><header><div><p><SystemText message={"Trung tâm nghề nghiệp"} /></p><h1><SystemText message={"Quản lý cơ hội việc làm"} /></h1><span><SystemText message={"Mọi thay đổi trạng thái đều được kiểm soát và ghi audit."} /></span></div><button onClick={startCreate} disabled={saving} type="button"><Plus aria-hidden="true" /><SystemText message={"Tạo cơ hội"} /></button></header>{error ? <p role="alert"><SystemText message={error} /></p> : null}<div className="admin-jobs__grid admin-list-only"><section className="admin-jobs__panel"><h2><BriefcaseBusiness aria-hidden="true" /><SystemText message={"Cơ hội ("} />{jobs.length})</h2>{loading ? <p role="status"><SystemText message="Đang tải…" /></p> : !error && jobs.length === 0 ? <p role="status">{t("Chưa có cơ hội việc làm.", "No job opportunities yet.")}</p> : null}<div className="admin-jobs__list">{jobs.map((job) => <div className="admin-action-row" key={job.id}><button className={selected?.id === job.id ? "admin-jobs__item active" : "admin-jobs__item"} onClick={() => { setMode("view"); void choose(job); }} aria-pressed={selected?.id === job.id} disabled={saving} type="button"><span><strong>{job.title}</strong><small>{job.companyName}</small></span><em>{jobStatusLabel(job.status, t)}</em></button><button className="admin-row-action admin-row-action--view" type="button" aria-label={t("Xem chi tiết", "View details") + " " + job.title} title={t("Xem chi tiết", "View details")} onClick={() => { setMode("view"); void choose(job); }}><Eye size={16} aria-hidden /></button>{job.status !== "closed" && <button className="admin-row-action" type="button" disabled={saving} aria-label={t("Chỉnh sửa", "Edit") + " " + job.title} title={t("Chỉnh sửa", "Edit")} onClick={() => { setMode("edit"); void choose(job); }}><Pencil size={16} aria-hidden /></button>}</div>)}</div></section>{mode && <AdminEditorPanel bodyClassName="admin-jobs" title={selected?.title ?? t("Tạo cơ hội", "Create opportunity")} busy={saving} onClose={() => { setSavedFeedback(false); setMode(null); setError(""); setConfirmDelete(false); }}>
          {error && <p role="alert"><SystemText message={error} /></p>}
          {savedFeedback && <p role="status">{t("Đã lưu thay đổi.", "Changes saved.")}</p>}
          {mode === "view" && selected ? <AdminRecordDetails fields={[
              [t("Công ty", "Company"), selected.companyName],
              [t("Trạng thái", "Status"), jobStatusLabel(selected.status, t)],
              [t("Tóm tắt", "Summary"), selected.summary],
              [t("Mô tả", "Description"), selected.description],
              [t("Địa điểm", "Location"), selected.location],
              [t("Hạn ứng tuyển", "Application deadline"), form.closesAt.replace("T", " ")],
              [t("Kỹ năng bắt buộc", "Required skills"), form.skills],
            ]} /> : <form onSubmit={save}><fieldset disabled={saving}><label><SystemText message={"Vị trí"} /><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label><label><SystemText message="Công ty" /><input required value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} /></label><label><SystemText message={"Tóm tắt"} /><textarea required maxLength={500} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></label><label><SystemText message="Mô tả" /><textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><div className="admin-jobs__split"><label><SystemText message="Địa điểm" /><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></label><label><SystemText message={"Hình thức"} /><select value={form.workMode} onChange={(e) => setForm({ ...form, workMode: e.target.value as Form["workMode"] })}><option value="remote"><SystemText message="Từ xa" /></option><option value="hybrid"><SystemText message={"Kết hợp"} /></option><option value="onsite"><SystemText message={"Tại văn phòng"} /></option></select></label><label><SystemText message={"Loại hợp đồng"} /><select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value as Form["employmentType"] })}><option value="full_time"><SystemText message="Toàn thời gian" /></option><option value="part_time"><SystemText message="Bán thời gian" /></option><option value="internship"><SystemText message={"Thực tập"} /></option><option value="contract"><SystemText message={"Hợp đồng"} /></option></select></label><label><SystemText message="Hạn ứng tuyển" /><input type="datetime-local" value={form.closesAt} onChange={(e) => setForm({ ...form, closesAt: e.target.value })} /></label></div><label><SystemText message={"Kỹ năng bắt buộc"} /><input placeholder="TypeScript, NestJS" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} /></label><button disabled={saving} type="submit"><Save aria-hidden="true" />{saving ? <SystemText message={"Đang lưu…"} /> : <SystemText message={"Lưu bản nháp"} />}</button></fieldset></form>}{selected && mode === "view" ? <div className="admin-jobs__actions">{selected.status === "draft" && <button disabled={saving} onClick={() => void action("publish")} type="button"><SystemText message="Xuất bản" /></button>}{selected.status === "published" && <button disabled={saving} onClick={() => void action("close")} type="button"><SystemText message={"Đóng tuyển"} /></button>}<button disabled={saving} onClick={() => setConfirmDelete(true)} type="button"><SystemText message="Xóa" /></button></div> : null}

          {confirmDelete && <div role="group" aria-label={t("Xác nhận xóa cơ hội", "Confirm opportunity deletion")}>
            <p>{t("Xóa cơ hội việc làm này?", "Delete this job opportunity?")}</p>
            <button type="button" disabled={saving} onClick={() => setConfirmDelete(false)}>{t("Hủy", "Cancel")}</button>
            <button type="button" disabled={saving} onClick={() => void action("delete")}>{t("Xác nhận xóa", "Confirm deletion")}</button>
          </div>}
        </AdminEditorPanel>}</div></div>;
}
