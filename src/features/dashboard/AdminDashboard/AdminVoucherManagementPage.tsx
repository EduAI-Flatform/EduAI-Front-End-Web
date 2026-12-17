import { adminValidityLabel, toAdminDateTimeInput } from "./admin-form-dates";
import { Eye, Pencil } from "lucide-react";
import { AdminEditorPanel, AdminRecordDetails } from "./AdminEditorPanel";
import { usePlatform } from '../../platform/PlatformProvider';
import { voucherStatusLabel } from '../../platform/system-enum-labels';
import { SystemValue } from '@/features/platform/SystemText';
import { currentSystemLocale } from "../../platform/translate-system-message";
import { SystemText, useSystemMessages } from "../../platform/SystemText";
import { Percent, Plus, Save, ShieldCheck, Ticket, X } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  adminVoucherService,
  getVoucherErrorMessage,
  type Voucher,
  type VoucherMutationInput,
  type VoucherPage,
  type VoucherRedemptionPage,
} from "../../../services/voucher.service";
import "./AdminVoucherManagementPage.css";

type VoucherForm = {
  code: string;
  kind: "percentage" | "fixed";
  value: string;
  currency: string;
  startsAt: string;
  endsAt: string;
  minimumCoursePriceMinor: string;
  maximumDiscountMinor: string;
  usageLimit: string;
  perUserLimit: string;
  courseIds: string;
  categorySlugs: string;
  eligibleUserIds: string;
  status: "draft" | "active" | "disabled";
};

const emptyForm: VoucherForm = {
  code: "",
  kind: "percentage",
  value: "20",
  currency: "VND",
  startsAt: "",
  endsAt: "",
  minimumCoursePriceMinor: "",
  maximumDiscountMinor: "",
  usageLimit: "",
  perUserLimit: "",
  courseIds: "",
  categorySlugs: "",
  eligibleUserIds: "",
  status: "draft",
};

export function AdminVoucherManagementPage() {
  const messageForUi = useSystemMessages();
  const { t } = usePlatform();
  const [page, setPage] = useState<VoucherPage | null>(null);
  const [selected, setSelected] = useState<Voucher | null>(null);
  const policyLocked = (selected?.redeemedCount ?? 0) > 0;
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [mode, setMode] = useState<"view" | "edit" | "create" | null>(null);
  const [history, setHistory] = useState<VoucherRedemptionPage | null>(null);
  const [form, setForm] = useState<VoucherForm>(emptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const historyRequest = useRef(0);
  const saveLock = useRef(false);

  async function loadVouchers() {
    setIsLoading(true);
    try {
      setPage(await adminVoucherService.list());
      setError(null);
    } catch (requestError) {
      setError(getVoucherErrorMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadVouchers();
    return () => { historyRequest.current++; };
  }, []);

  function startCreate() {
    setSavedFeedback(false);
    setMode("create");
    historyRequest.current++;
    setHistoryLoading(false);
    setHistoryError(null);
    setSelected(null);
    setHistory(null);
    setForm(emptyForm);
    setError(null);
  }

  async function loadHistory(id: string) {
    const requestId = ++historyRequest.current;
    setHistory(null);
    setHistoryError(null);
    setHistoryLoading(true);
    try {
      const result = await adminVoucherService.redemptions(id);
      if (requestId === historyRequest.current) setHistory(result);
    } catch (requestError) {
      if (requestId === historyRequest.current) setHistoryError(getVoucherErrorMessage(requestError));
    } finally {
      if (requestId === historyRequest.current) setHistoryLoading(false);
    }
  }

  async function selectVoucher(voucher: Voucher, showHistory = false) {
    setSelected(voucher);
    setForm(toForm(voucher));
    if (showHistory) await loadHistory(voucher.id);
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
    setIsSaving(true);
    setError(null);
    try {
      const input = toMutationInput(form);
      const update = policyLocked ? { status: input.status, courseIds: input.courseIds, categorySlugs: input.categorySlugs, eligibleUserIds: input.eligibleUserIds } : input;
      const saved = selected
        ? await adminVoucherService.update(selected.id, update)
        : await adminVoucherService.create(input);
      await loadVouchers();
      await selectVoucher(saved); setSavedFeedback(true);
    } catch (requestError) {
      setError(getVoucherErrorMessage(requestError));
    } finally {
      saveLock.current = false;
      setIsSaving(false);
    }
  }

  const title = selected ? `Voucher ${selected.code}` : t("Tạo voucher", "Create voucher");

  return (
    <div className="admin-voucher-page">
      <header className="admin-voucher-page__header">
        <div>
          <p><SystemText message={"Khuyến mãi có kiểm soát"} /></p>
          <h1><SystemText message={"Quản lý voucher"} /></h1>
          <span><SystemText message={"Giá và điều kiện luôn được hệ thống xác nhận."} /></span>
        </div>
        <button className="admin-voucher-page__primary" onClick={startCreate} disabled={isSaving} type="button">
          <Plus aria-hidden="true" /> <SystemText message={"Tạo voucher"} />
        </button>
      </header>

      {error ? <p className="admin-voucher-page__error" role="alert"><SystemText message={error} /></p> : null}

      <div className="admin-voucher-page__grid admin-list-only">
        <section className="admin-voucher-panel" aria-label={messageForUi("Danh sách voucher")}>
          <div className="admin-voucher-panel__heading">
            <div><Ticket aria-hidden="true" /><h2><SystemText message={"Chính sách voucher"} /></h2></div>
            <span>{page?.total ?? "—"} <SystemText message={"mã"} /></span>
          </div>
          {isLoading ? <p role="status"><SystemText message={"Đang tải voucher..."} /></p> : null}
          {!isLoading && !error && !page?.items.length ? <p className="admin-voucher-empty"><SystemText message={"Chưa có voucher."} /></p> : null}
          <div className="admin-voucher-list">
            {page?.items.map((voucher) => (
              <div className="admin-action-row" key={voucher.id}><button
                className={selected?.id === voucher.id ? "admin-voucher-list__item admin-voucher-list__item--active" : "admin-voucher-list__item"}
                onClick={() => { setMode("view"); void selectVoucher(voucher, true); }}
                aria-pressed={selected?.id === voucher.id}
                disabled={isSaving}
                type="button"
              >
                <span><strong>{voucher.code}</strong><small><SystemValue render={() => (voucher.kind === "percentage" ? `${voucher.value}%` : `${voucher.value.toLocaleString(currentSystemLocale())} ${voucher.currency}`)} /></small></span>
                <span className="admin-record-status"><em className={`admin-voucher-status admin-voucher-status--${voucher.status}`}>{voucherStatusLabel(voucher.status, t)}</em>{voucher.status === "active" && <span className="admin-record-validity">{adminValidityLabel(voucher.startsAt, voucher.endsAt, t)}</span>}</span>
              </button><button className="admin-row-action admin-row-action--view" type="button" aria-label={t("Xem chi tiết", "View details") + " " + voucher.code} title={t("Xem chi tiết", "View details")} onClick={() => { setMode("view"); void selectVoucher(voucher, true); }}><Eye size={16} aria-hidden /></button><button className="admin-row-action" type="button" disabled={isSaving} aria-label={t("Chỉnh sửa", "Edit") + " " + voucher.code} title={t("Chỉnh sửa", "Edit")} onClick={() => { setMode("edit"); void selectVoucher(voucher); }}><Pencil size={16} aria-hidden /></button></div>
            ))}
          </div>
        </section>

        {mode && <AdminEditorPanel title={selected?.code ?? t("Tạo voucher", "Create voucher")} busy={isSaving} onClose={() => { setSavedFeedback(false); setMode(null); setError(null); }}>
          {error && <p role="alert"><SystemText message={error} /></p>}
          {savedFeedback && <p role="status">{t("Đã lưu thay đổi.", "Changes saved.")}</p>}
          {policyLocked && mode === "edit" && <p>{t("Một số điều khoản đã được sử dụng và được khóa để giữ lịch sử.", "Some terms have been used and are locked to preserve history.")}</p>}
          {mode === "view" && selected ? <AdminRecordDetails fields={[
              [t("Loại và giá trị", "Type and value"), selected.kind === "percentage" ? selected.value + "%" : selected.value + " " + selected.currency],
              [t("Trạng thái", "Status"), voucherStatusLabel(selected.status, t)],
              [t("Bắt đầu", "Starts"), form.startsAt.replace("T", " ")],
              [t("Kết thúc", "Ends"), form.endsAt.replace("T", " ")],
              [t("Lượt đã dùng", "Redemptions"), selected.redeemedCount],
              [t("Tổng lượt", "Total limit"), form.usageLimit],
              [t("Lượt/người", "Per person"), form.perUserLimit],
              [t("Giá tối thiểu", "Minimum price"), form.minimumCoursePriceMinor],
              [t("Giảm tối đa", "Maximum discount"), form.maximumDiscountMinor],
              [t("Mã khóa học", "Course IDs"), form.courseIds],
              [t("Đường dẫn danh mục", "Category slugs"), form.categorySlugs],
              [t("Người dùng đủ điều kiện", "Eligible users"), form.eligibleUserIds],
            ]} /> : <form className="admin-voucher-form" onSubmit={save}><fieldset className="admin-voucher-form__fields" disabled={isSaving}>
            <label><SystemText message={"Mã voucher"} /><input required value={form.code} disabled={policyLocked} onChange={(event) => setForm({ ...form, code: event.target.value })} /></label>
            <div className="admin-voucher-form__split">
              <label><SystemText message={"Loại"} /><select value={form.kind} disabled={policyLocked} onChange={(event) => setForm({ ...form, kind: event.target.value as VoucherForm["kind"] })}><option value="percentage"><SystemText message={"Phần trăm"} /></option><option value="fixed"><SystemText message={"Số tiền cố định"} /></option></select></label>
              <label><SystemText message={"Giá trị"} /><input required min="1" type="number" value={form.value} disabled={policyLocked} onChange={(event) => setForm({ ...form, value: event.target.value })} /></label>
              <label><SystemText message={"Tiền tệ"} /><input maxLength={3} required value={form.currency} disabled={policyLocked} onChange={(event) => setForm({ ...form, currency: event.target.value.toUpperCase() })} /></label>
            </div>
            <div className="admin-voucher-form__split">
              <label><SystemText message="Bắt đầu" /><input required type="datetime-local" value={form.startsAt} disabled={policyLocked} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} /></label>
              <label><SystemText message={"Kết thúc"} /><input required type="datetime-local" value={form.endsAt} disabled={policyLocked} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} /></label>
              {selected ? <label><SystemText message="Trạng thái" /><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as VoucherForm["status"] })}><option value="draft"><SystemText message={"Nháp"} /></option><option value="active"><SystemText message={"Đang bật"} /></option><option value="disabled"><SystemText message={"Đã tắt"} /></option></select></label> : <p>{t("Mục mới được lưu ở trạng thái nháp.", "New entries are saved as drafts.")}</p>}
            </div>
            <div className="admin-voucher-form__split admin-voucher-form__split--four">
              <OptionalNumber label={messageForUi("Giá tối thiểu")} value={form.minimumCoursePriceMinor} disabled={policyLocked} onChange={(value) => setForm({ ...form, minimumCoursePriceMinor: value })} />
              <OptionalNumber label={messageForUi("Giảm tối đa")} value={form.maximumDiscountMinor} disabled={policyLocked} onChange={(value) => setForm({ ...form, maximumDiscountMinor: value })} />
              <OptionalNumber label={messageForUi("Tổng lượt")} value={form.usageLimit} disabled={policyLocked} onChange={(value) => setForm({ ...form, usageLimit: value })} />
              <OptionalNumber label={messageForUi("Lượt/người")} value={form.perUserLimit} disabled={policyLocked} onChange={(value) => setForm({ ...form, perUserLimit: value })} />
            </div>
            <label><SystemText message={"Phạm vi mã khóa học"} /><small><SystemText message={"Phân cách bằng dấu phẩy"} /></small><input value={form.courseIds} onChange={(event) => setForm({ ...form, courseIds: event.target.value })} /></label>
            <label><SystemText message={"Phạm vi đường dẫn danh mục"} /><input value={form.categorySlugs} onChange={(event) => setForm({ ...form, categorySlugs: event.target.value })} /></label>
            <label><SystemText message={"Phạm vi người dùng đủ điều kiện"} /><input value={form.eligibleUserIds} onChange={(event) => setForm({ ...form, eligibleUserIds: event.target.value })} /></label>
            <button className="admin-voucher-page__primary" disabled={isSaving} type="submit"><Save aria-hidden="true" />{isSaving ? <SystemText message={"Đang lưu..."} /> : <SystemText message={"Lưu chính sách"} />}</button>
          </fieldset></form>}

          {selected && mode === "view" ? (
        <section className="admin-voucher-panel admin-voucher-history" aria-label={messageForUi("Lịch sử redemption")}>
          <div className="admin-voucher-panel__heading"><div><Percent aria-hidden="true" /><h2><SystemText message={"Lịch sử sử dụng"} /></h2></div><span>{history?.total ?? "—"} <SystemText message={"lượt sử dụng"} /></span></div>
{historyLoading ? <p role="status">{t("Đang tải lịch sử…", "Loading history…")}</p> : historyError ? <div role="alert"><SystemText message={historyError} /> <button type="button" onClick={() => void loadHistory(selected.id)}>{t("Thử lại", "Retry")}</button></div> : !history?.items.length ? <p className="admin-voucher-empty">{t("Chưa có lượt sử dụng.", "No redemptions yet.")}</p> : <div className="admin-voucher-history__table"><table><thead><tr><th><SystemText message={"Người dùng"} /></th><th><SystemText message="Khóa học" /></th><th><SystemText message={"Giảm"} /></th><th><SystemText message={"Thời điểm"} /></th></tr></thead><tbody>{history.items.map((item) => <tr key={item.id}><td data-label={messageForUi("Người dùng")}>{item.userId}</td><td data-label={messageForUi("Khóa học")}>{item.courseId}</td><td data-label={messageForUi("Giảm")}><SystemValue render={() => (item.discountAmountMinor.toLocaleString(currentSystemLocale()))} /> {item.currency}</td><td data-label={messageForUi("Thời điểm")}><SystemValue render={() => (new Date(item.createdAt).toLocaleString(currentSystemLocale()))} /></td></tr>)}</tbody></table></div>}
        </section>
      ) : null}
        </AdminEditorPanel>}
      </div>


    </div>
  );
}

function OptionalNumber({ label, value, onChange, disabled }: { label: string; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  return <label>{label}<input min="0" type="number" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} /></label>;
}

function toForm(voucher: Voucher): VoucherForm {
  return {
    code: voucher.code, kind: voucher.kind, value: String(voucher.value), currency: voucher.currency,
    startsAt: toAdminDateTimeInput(voucher.startsAt), endsAt: toAdminDateTimeInput(voucher.endsAt),
    minimumCoursePriceMinor: String(voucher.minimumCoursePriceMinor ?? ""), maximumDiscountMinor: String(voucher.maximumDiscountMinor ?? ""),
    usageLimit: String(voucher.usageLimit ?? ""), perUserLimit: String(voucher.perUserLimit ?? ""),
    courseIds: voucher.courseIds.join(", "), categorySlugs: voucher.categorySlugs.join(", "), eligibleUserIds: voucher.eligibleUserIds.join(", "), status: voucher.status,
  };
}

function toMutationInput(form: VoucherForm): VoucherMutationInput {
  const optionalNumber = (value: string) => (value.trim() ? Number(value) : null);
  const split = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean);
  return {
    code: form.code, kind: form.kind, value: Number(form.value), currency: form.currency,
    startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString(), status: form.status,
    minimumCoursePriceMinor: optionalNumber(form.minimumCoursePriceMinor), maximumDiscountMinor: optionalNumber(form.maximumDiscountMinor),
    usageLimit: optionalNumber(form.usageLimit), perUserLimit: optionalNumber(form.perUserLimit),
    courseIds: split(form.courseIds), categorySlugs: split(form.categorySlugs), eligibleUserIds: split(form.eligibleUserIds),
  };
}
