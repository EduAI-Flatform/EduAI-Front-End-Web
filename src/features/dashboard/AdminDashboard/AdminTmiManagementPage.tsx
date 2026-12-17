import { adminValidityLabel, toAdminDateTimeInput } from "./admin-form-dates";
import { Eye, Pencil } from "lucide-react";
import { AdminEditorPanel, AdminRecordDetails } from "./AdminEditorPanel";
import { usePlatform } from "../../platform/PlatformProvider";
import { tmiLedgerKindLabel, tmiLedgerSourceLabel, tmiRewardKindLabel, tmiRewardStatusLabel } from "../../platform/system-enum-labels";
import { SystemValue } from '@/features/platform/SystemText';
import { currentSystemLocale } from "../../platform/translate-system-message";
import { SystemText, useSystemMessages } from "../../platform/SystemText";
import { Coins, History, Plus, Save, ShieldCheck, Undo2 } from "lucide-react";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  adminTmiService,
  getTmiErrorMessage,
  type TmiAdminLedgerEntry,
  type TmiAdminRedemption,
  type TmiReward,
  type TmiRewardMutationInput,
  type TmiRewardStatus,
} from "../../../services/tmi.service";
import "./AdminTmiManagementPage.css";

type RewardForm = {
  title: string;
  description: string;
  kind: "course_access" | "voucher" | "gift";
  cost: string;
  startsAt: string;
  endsAt: string;
  quota: string;
  status: TmiRewardStatus;
  inventoryMetadata: string;
};

const emptyForm: RewardForm = {
  title: "",
  description: "",
  kind: "gift",
  cost: "50",
  startsAt: "",
  endsAt: "",
  quota: "",
  status: "draft",
  inventoryMetadata: "",
};

function toForm(reward: TmiReward): RewardForm {
  return {
    title: reward.title,
    description: reward.description ?? "",
    kind: reward.kind as RewardForm["kind"],
    cost: String(reward.cost),
    startsAt: toAdminDateTimeInput(reward.startsAt),
    endsAt: toAdminDateTimeInput(reward.endsAt),
    quota: reward.quota === null ? "" : String(reward.quota),
    status: reward.status as TmiRewardStatus,
    inventoryMetadata: reward.inventoryMetadata ? JSON.stringify(reward.inventoryMetadata) : "",
  };
}

function toInput(form: RewardForm): TmiRewardMutationInput {
  const metadata = form.inventoryMetadata.trim() ? JSON.parse(form.inventoryMetadata) as Record<string, unknown> : null;
  return {
    title: form.title,
    description: form.description.trim() || null,
    kind: form.kind,
    cost: Number(form.cost),
    startsAt: new Date(form.startsAt).toISOString(),
    endsAt: new Date(form.endsAt).toISOString(),
    quota: form.quota.trim() ? Number(form.quota) : null,
    status: form.status,
    inventoryMetadata: metadata,
  };
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(currentSystemLocale(), { dateStyle: "medium" }).format(new Date(value));
}

export function AdminTmiManagementPage() {
  const messageForUi = useSystemMessages();
  const { t } = usePlatform();
  const [rewards, setRewards] = useState<TmiReward[]>([]);
  const [redemptions, setRedemptions] = useState<TmiAdminRedemption[]>([]);
  const [ledger, setLedger] = useState<TmiAdminLedgerEntry[]>([]);
  const [selected, setSelected] = useState<TmiReward | null>(null);
  const policyLocked = (selected?.redeemedCount ?? 0) > 0;
  const [mode, setMode] = useState<"view" | "edit" | "create" | null>(null);
  const [form, setForm] = useState<RewardForm>(emptyForm);
  const [adjustmentOpen, setAdjustmentOpen] = useState(false);
  const [adjustment, setAdjustment] = useState({ userId: "", amount: "10", direction: "credit" as "credit" | "debit", adjustmentKey: "", reason: "" });
  const [pendingRefund, setPendingRefund] = useState<TmiAdminRedemption | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const operationLock = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rewardPage, redemptionPage, ledgerPage] = await Promise.all([
        adminTmiService.listRewards(),
        adminTmiService.listRedemptions(),
        adminTmiService.listLedger(),
      ]);
      setRewards(rewardPage.items);
      setRedemptions(redemptionPage.items);
      setLedger(ledgerPage.items);
    } catch (requestError) {
      setError(getTmiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function startCreate() {
    setMode("create");
    setSelected(null);
    setForm(emptyForm);
    setSuccess(null);
  }

  function selectReward(reward: TmiReward) {
    setSelected(reward);
    setForm(toForm(reward));
    setSuccess(null);
  }

  async function saveReward(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "view") return;
    if (!policyLocked && !(Date.parse(form.endsAt) > Date.parse(form.startsAt))) {
      setError(t("Ngày kết thúc phải sau ngày bắt đầu.", "The end date must be after the start date."));
      return;
    }
    if (operationLock.current) return;
    operationLock.current = true;
    setSaving(true);
    setError(null);
    try {
      const input = toInput(form);
      const update = policyLocked ? { title: input.title, description: input.description, status: input.status } : input;
      const saved = selected ? await adminTmiService.updateReward(selected.id, update) : await adminTmiService.createReward(input);
      setSelected(saved);
      setForm(toForm(saved));
      setSuccess("Đã lưu phần thưởng GDS Point.");
      await load();
    } catch (requestError) {
      setError(getTmiErrorMessage(requestError));
    } finally {
      operationLock.current = false;
      setSaving(false);
    }
  }

  async function adjustBalance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (operationLock.current) return;
    operationLock.current = true;
    setMutating(true);
    setError(null);
    try {
      await adminTmiService.adjustBalance({ ...adjustment, amount: Number(adjustment.amount) });
      setSuccess("Đã ghi nhận điều chỉnh GDS Point có audit.");
      setAdjustment({ ...adjustment, adjustmentKey: "", reason: "" });
      await load();
    } catch (requestError) {
      setError(getTmiErrorMessage(requestError));
    } finally {
      operationLock.current = false;
      setMutating(false);
    }
  }

  async function confirmRefund() {
    if (!pendingRefund || operationLock.current) return;
    operationLock.current = true;
    setMutating(true);
    setError(null);
    try {
      await adminTmiService.refund(pendingRefund.id, { reason: "Admin TMI refund" });
      setPendingRefund(null);
      setSuccess("Đã hoàn GDS Point và thu hồi entitlement.");
      await load();
    } catch (requestError) {
      setError(getTmiErrorMessage(requestError));
    } finally {
      operationLock.current = false;
      setMutating(false);
    }
  }

  return (
    <div className="admin-tmi-page">
      <header className="admin-tmi-page__header">
        <div>
          <p><SystemText message={"GDS Point Rewards có kiểm soát"} /></p>
          <h1><SystemText message={"Quản lý GDS Point Rewards"} /></h1>
          <span><SystemText message={"Danh mục, lịch sử điểm và các thay đổi đều được hệ thống xác nhận theo quyền quản trị."} /></span>
        </div>
        <button className="admin-tmi-page__primary" type="button" onClick={startCreate} disabled={saving || mutating}><Plus aria-hidden="true" /> <SystemText message={"Tạo phần thưởng"} /></button>
      </header>

      {error ? <p className="admin-tmi-page__alert" role="alert"><SystemText message={error} /></p> : null}
      {success ? <p className="admin-tmi-page__success" role="status"><SystemText message={success} /></p> : null}

      <div className="admin-tmi-page__grid admin-list-only">
        <section className="admin-tmi-panel" aria-label={messageForUi("Danh sách phần thưởng GDS Point")}>
          <div className="admin-tmi-panel__heading"><div><Coins aria-hidden="true" /><h2><SystemText message={"Danh mục"} /></h2></div><span>{rewards.length} <SystemText message={"phần thưởng"} /></span></div>
          {loading ? <p role="status"><SystemText message={"Đang tải catalog..."} /></p> : null}
          {!loading && !rewards.length ? <p className="admin-tmi-page__empty"><SystemText message={"Chưa có phần thưởng."} /></p> : null}
          <div className="admin-tmi-list">
            {rewards.map((reward) => <div className="admin-action-row" key={reward.id}><button className={selected?.id === reward.id ? "admin-tmi-list__item admin-tmi-list__item--active" : "admin-tmi-list__item"} type="button" onClick={() => { setMode("view"); void selectReward(reward); }} aria-pressed={selected?.id === reward.id} disabled={saving || mutating}><span><strong>{reward.title}</strong><small><SystemValue render={() => (reward.cost.toLocaleString(currentSystemLocale()))} /> GDS Point · {tmiRewardKindLabel(reward.kind, t)}</small></span><span className="admin-record-status"><em className={`admin-tmi-status admin-tmi-status--${reward.status}`}>{tmiRewardStatusLabel(reward.status, t)}</em>{reward.status === "active" && <span className="admin-record-validity">{adminValidityLabel(reward.startsAt, reward.endsAt, t)}</span>}</span></button><button className="admin-row-action admin-row-action--view" type="button" aria-label={t("Xem chi tiết", "View details") + " " + reward.title} title={t("Xem chi tiết", "View details")} onClick={() => { setMode("view"); void selectReward(reward); }}><Eye size={16} aria-hidden /></button><button className="admin-row-action" type="button" disabled={saving} aria-label={t("Chỉnh sửa", "Edit") + " " + reward.title} title={t("Chỉnh sửa", "Edit")} onClick={() => { setMode("edit"); void selectReward(reward); }}><Pencil size={16} aria-hidden /></button></div>)}
          </div>
        </section>

        {mode && <AdminEditorPanel title={selected?.title ?? t("Tạo phần thưởng", "Create reward")} busy={saving} onClose={() => { setMode(null); setError(null); }}>
          {error && <p role="alert"><SystemText message={error} /></p>}
          {success && <p role="status"><SystemText message={success} /></p>}
          {policyLocked && mode === "edit" && <p>{t("Một số điều khoản đã được sử dụng và được khóa để giữ lịch sử.", "Some terms have been used and are locked to preserve history.")}</p>}
          {mode === "view" && selected ? <AdminRecordDetails fields={[
              [t("Mô tả", "Description"), selected.description],
              [t("Loại", "Type"), tmiRewardKindLabel(selected.kind, t)],
              [t("Trạng thái", "Status"), tmiRewardStatusLabel(selected.status, t)],
              [t("Chi phí GDS Point", "GDS Point cost"), selected.cost],
              [t("Đã đổi / Hạn mức", "Redeemed / Quota"), selected.redeemedCount + "/" + (selected.quota ?? "∞")],
              [t("Bắt đầu", "Starts"), form.startsAt.replace("T", " ")],
              [t("Kết thúc", "Ends"), form.endsAt.replace("T", " ")],
              [t("Siêu dữ liệu kho quà", "Inventory metadata"), form.inventoryMetadata],
            ]} /> : <form className="admin-tmi-form" onSubmit={saveReward}><fieldset disabled={saving}>
            <label><SystemText message={"Tiêu đề phần thưởng"} /><input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
            <label><SystemText message="Mô tả" /><textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
            <div className="admin-tmi-form__split">
              <label><SystemText message={"Loại"} /><select value={form.kind} disabled={policyLocked} onChange={(event) => setForm({ ...form, kind: event.target.value as RewardForm["kind"] })}><option value="gift"><SystemText message={"Quà tặng"} /></option><option value="voucher"><SystemText message={"Mã ưu đãi"} /></option><option value="course_access"><SystemText message={"Quyền truy cập khóa học"} /></option></select></label>
              <label><SystemText message={"Chi phí GDS Point"} /><input required min="1" type="number" value={form.cost} disabled={policyLocked} onChange={(event) => setForm({ ...form, cost: event.target.value })} /></label>
              <label><SystemText message={"Hạn mức"} /><input min="1" type="number" value={form.quota} disabled={policyLocked} onChange={(event) => setForm({ ...form, quota: event.target.value })} /></label>
            </div>
            <div className="admin-tmi-form__split">
              <label><SystemText message="Bắt đầu" /><input required type="datetime-local" value={form.startsAt} disabled={policyLocked} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} /></label>
              <label><SystemText message={"Kết thúc"} /><input required type="datetime-local" value={form.endsAt} disabled={policyLocked} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} /></label>
              {selected ? <label><SystemText message="Trạng thái" /><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as TmiRewardStatus })}><option value="draft"><SystemText message={"Nháp"} /></option><option value="active"><SystemText message={"Đang bật"} /></option><option value="disabled"><SystemText message={"Đã tắt"} /></option><option value="expired"><SystemText message={"Hết hạn"} /></option></select></label> : <p>{t("Mục mới được lưu ở trạng thái nháp.", "New entries are saved as drafts.")}</p>}
            </div>
            <label><SystemText message={"Siêu dữ liệu kho quà (JSON)"} /><small><SystemText message={"Không nhập secret hoặc dữ liệu thanh toán."} /></small><textarea value={form.inventoryMetadata} disabled={policyLocked} onChange={(event) => setForm({ ...form, inventoryMetadata: event.target.value })} /></label>
            <button className="admin-tmi-page__primary" disabled={saving || mutating} type="submit"><Save aria-hidden="true" /> {saving ? <SystemText message={"Đang lưu..."} /> : <SystemText message={"Lưu phần thưởng"} />}</button>
          </fieldset></form>}


        </AdminEditorPanel>}
      </div>

      <section className="admin-tmi-panel" aria-label={messageForUi("Điều chỉnh số dư GDS Point")}>
        <div className="admin-tmi-panel__heading"><div><ShieldCheck aria-hidden="true" /><h2><SystemText message={"Điều chỉnh số dư"} /></h2></div><button type="button" className="admin-tmi-page__primary" disabled={saving || mutating} onClick={() => { setError(null); setAdjustmentOpen(true); }}>{t("Điều chỉnh", "Adjust")}</button></div>
        {adjustmentOpen && <AdminEditorPanel title={t("Điều chỉnh số dư", "Adjust balance")} busy={mutating} onClose={() => { setAdjustmentOpen(false); setError(null); }}>
        {error && <p role="alert"><SystemText message={error} /></p>}
        {success && <p role="status"><SystemText message={success} /></p>}
        <p>{t("Bắt buộc nhập lý do và mã điều chỉnh", "Reason and adjustment key are required")}</p>
        <form className="admin-tmi-form admin-tmi-form--adjustment" onSubmit={adjustBalance}>
          <label><SystemText message={"Mã người dùng"} /><input required aria-label={messageForUi("User ID điều chỉnh")} value={adjustment.userId} onChange={(event) => setAdjustment({ ...adjustment, userId: event.target.value })} /></label>
          <label><SystemText message={"Số GDS Point"} /><input required min="1" type="number" value={adjustment.amount} onChange={(event) => setAdjustment({ ...adjustment, amount: event.target.value })} /></label>
          <label><SystemText message={"Hướng"} /><select value={adjustment.direction} onChange={(event) => setAdjustment({ ...adjustment, direction: event.target.value as "credit" | "debit" })}><option value="credit"><SystemText message={"Cộng"} /></option><option value="debit"><SystemText message={"Trừ"} /></option></select></label>
          <label><SystemText message={"Mã điều chỉnh"} /><input required minLength={8} value={adjustment.adjustmentKey} onChange={(event) => setAdjustment({ ...adjustment, adjustmentKey: event.target.value })} /></label>
          <label><SystemText message={"Lý do"} /><input required minLength={3} value={adjustment.reason} onChange={(event) => setAdjustment({ ...adjustment, reason: event.target.value })} /></label>
          <button className="admin-tmi-page__primary" disabled={saving || mutating} type="submit">{mutating ? <SystemText message={"Đang ghi..."} /> : <SystemText message={"Ghi điều chỉnh"} />}</button>
        </form>
        </AdminEditorPanel>}
      </section>

      <div className="admin-tmi-page__history-grid">
        <section className="admin-tmi-panel" aria-label={messageForUi("Lịch sử redemption GDS Point")}>
          <div className="admin-tmi-panel__heading"><div><Undo2 aria-hidden="true" /><h2><SystemText message={"Lượt đổi thưởng"} /></h2></div><span>{redemptions.length} <SystemText message={"bản ghi"} /></span></div>
          {!redemptions.length ? <p className="admin-tmi-page__empty">{t("Chưa có lượt đổi thưởng.", "No redemptions yet.")}</p> : <div className="admin-tmi-table-wrap"><table><thead><tr><th><SystemText message={"Người dùng"} /></th><th><SystemText message={"Phần thưởng"} /></th><th><SystemText message={"Chi phí"} /></th><th><SystemText message={"Thao tác"} /></th></tr></thead><tbody>{redemptions.map((item) => <tr key={item.id}><td data-label={messageForUi("Người dùng")}>{item.userId}</td><td data-label={messageForUi("Phần thưởng")}>{item.reward.title}</td><td data-label={messageForUi("Chi phí")}><SystemValue render={() => (item.cost.toLocaleString(currentSystemLocale()))} /> GDS Point</td><td data-label={messageForUi("Thao tác")}><button type="button" onClick={() => setPendingRefund(item)} disabled={saving || mutating}><SystemText message={"Hoàn"} /></button></td></tr>)}</tbody></table></div>}
        </section>
        <section className="admin-tmi-panel" aria-label={messageForUi("Lịch sử ledger GDS Point")}>
          <div className="admin-tmi-panel__heading"><div><History aria-hidden="true" /><h2><SystemText message={"Sổ giao dịch"} /></h2></div><span>{ledger.length} <SystemText message={"bản ghi"} /></span></div>
          {!ledger.length ? <p className="admin-tmi-page__empty">{t("Chưa có giao dịch.", "No ledger entries yet.")}</p> : <div className="admin-tmi-table-wrap"><table><thead><tr><th><SystemText message={"Người dùng"} /></th><th><SystemText message={"Loại"} /></th><th>{t("Số điểm", "Points")}</th><th><SystemText message={"Nguồn"} /></th></tr></thead><tbody>{ledger.map((item) => <tr key={item.id}><td data-label={messageForUi("Người dùng")}>{item.userId}</td><td data-label={messageForUi("Loại")}>{tmiLedgerKindLabel(item.kind, t)}</td><td data-label={t("Số điểm", "Points")}><SystemValue render={() => (item.amount.toLocaleString(currentSystemLocale()))} /> GDS Point</td><td data-label={messageForUi("Nguồn")}>{tmiLedgerSourceLabel(item.sourceType, t)}<small><SystemValue render={() => (formatDate(item.occurredAt))} /></small></td></tr>)}</tbody></table></div>}
        </section>
      </div>

      {pendingRefund ? <div className="admin-tmi-dialog-backdrop"><div className="admin-tmi-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-tmi-refund-title"><h2 id="admin-tmi-refund-title"><SystemText message={"Xác nhận hoàn GDS Point"} /></h2><p><SystemText message={"Hoàn"} /> <SystemValue render={() => (pendingRefund.cost.toLocaleString(currentSystemLocale()))} /> <SystemText message={"GDS Point cho redemption của user này?"} /></p><div><button type="button" onClick={() => setPendingRefund(null)} disabled={mutating}><SystemText message="Hủy" /></button><button type="button" onClick={() => void confirmRefund()} disabled={mutating}><SystemText message={"Xác nhận hoàn"} /></button></div></div></div> : null}
    </div>
  );
}
