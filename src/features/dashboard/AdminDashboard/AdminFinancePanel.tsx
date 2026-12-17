import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Wallet, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { usePlatform } from "../../platform/PlatformProvider";
import { ApiClient } from "../../../services/api-client";
import { getAuthSession } from "../../../services/auth.service";

export type FinancePeriod = "day" | "month" | "year";
type FinanceAmounts = { collectionsMinor: string; topupsMinor: string; refundsMinor: string; withdrawalsMinor: string; incomeMinor: string; expenseMinor: string; netMinor: string };
export type FinanceReport = { period: FinancePeriod; currency: "VND"; timezone: string; from: string; until: string; totals: FinanceAmounts; series: (FinanceAmounts & { bucket: string })[] };
const api = new ApiClient({ getAccessToken: () => getAuthSession()?.accessToken });
export const adminFinanceService = { report: (period: FinancePeriod) => api.get<FinanceReport>(`/admin/reports/finance?period=${period}`) };
const money = (value: string, locale: string) => new Intl.NumberFormat(locale, { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(BigInt(value));

export function AdminFinancePanel() {
  const { t, locale } = usePlatform();
  const [period, setPeriod] = useState<FinancePeriod>("month");
  const [report, setReport] = useState<FinanceReport | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    setReport(null); setError(false);
    adminFinanceService.report(period).then(value => { if (current) setReport(value); })
      .catch(() => { if (current) setError(true); });
    return () => { current = false; };
  }, [period, retry]);
  const lang = locale === "vi" ? "vi-VN" : "en-US";
  const periods: [FinancePeriod, string, string][] = [["day","30 ngày","30 days"],["month","12 tháng","12 months"],["year","5 năm","5 years"]];
  const maximum = report?.series.reduce((max, row) => [BigInt(row.incomeMinor), BigInt(row.expenseMinor)].reduce((a,b) => a > b ? a : b, max), 0n) ?? 0n;
  const height = (amount: string) => maximum > 0n ? Number(BigInt(amount) * 10000n / maximum) / 100 : 0;
  return <section className="admin-finance" aria-label={t("Báo cáo thu chi", "Cash flow report")}>
    <header className="admin-finance__header"><div><h2>{t("Dòng tiền nền tảng", "Platform cash flow")}</h2><p>{t("Giao dịch đã ghi nhận · VND · giờ Việt Nam", "Recorded transactions · VND · Vietnam time")}</p></div>
      <div className="admin-finance__controls" role="group" aria-label={t("Khoảng thời gian", "Reporting period")}>{periods.map(([key, vi, en]) => <button type="button" key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}>{t(vi,en)}</button>)}</div>
    </header>
    {error ? <div className="admin-finance__state" role="status"><p>{t("Chưa tải được dữ liệu tài chính. Không hiển thị số liệu giả.", "Financial data unavailable. No estimated figures are shown.")}</p><button type="button" onClick={() => setRetry(n => n+1)}><RefreshCw size={16} />{t("Tải lại báo cáo", "Retry report")}</button></div> : !report ? <p role="status" className="admin-finance__state">{t("Đang tải báo cáo tài chính…", "Loading financial report…")}</p> : <>
      <div className="admin-finance__metrics">
        {([{ label:t("Tổng thu","Total inflows"), amount:report.totals.incomeMinor, icon:ArrowDownLeft, tone:"in" },{ label:t("Tổng chi","Total outflows"),amount:report.totals.expenseMinor,icon:ArrowUpRight,tone:"out" },{label:t("Dòng tiền thuần","Net cash flow"),amount:report.totals.netMinor,icon:Wallet,tone:"net"}]).map(item => <article key={item.tone} className={`admin-finance__metric admin-finance__metric--${item.tone}`}><item.icon size={20} aria-hidden="true"/><span>{item.label}</span><strong>{money(item.amount,lang)}</strong></article>)}
      </div>
      <div className="admin-finance__chart-card"><h3>{t("Biểu đồ thu – chi","Cash flow trend")}</h3><div className="admin-finance__legend"><span><i className="in"/>{t("Thu","Inflows")}</span><span><i className="out"/>{t("Chi","Outflows")}</span></div>
        <div className="admin-finance__chart-scroll"><div className="admin-finance__chart" style={{gridTemplateColumns:`repeat(${report.series.length}, minmax(32px, 1fr))`}} aria-hidden="true">{report.series.map(row => <div className="admin-finance__bucket" key={row.bucket} title={`${row.bucket}: ${money(row.incomeMinor,lang)} / ${money(row.expenseMinor,lang)}`}><div className="admin-finance__bars"><i className="in" style={{height:`${height(row.incomeMinor)}%`}}/><i className="out" style={{height:`${height(row.expenseMinor)}%`}}/></div><small>{period === "year" ? row.bucket : period === "month" ? row.bucket.slice(5) + "/" + row.bucket.slice(2,4) : row.bucket.slice(8) + "/" + row.bucket.slice(5,7)}</small></div>)}</div></div>
        <details className="admin-finance__data"><summary>{t("Xem bảng số liệu chi tiết","View detailed data")}</summary><div className="admin-finance__chart-scroll"><table><thead><tr><th>{t("Thời gian","Period")}</th><th>{t("Thu","Inflows")}</th><th>{t("Chi","Outflows")}</th><th>{t("Thuần","Net")}</th></tr></thead><tbody>{report.series.map(row => <tr key={row.bucket}><td>{row.bucket}</td><td>{money(row.incomeMinor,lang)}</td><td>{money(row.expenseMinor,lang)}</td><td>{money(row.netMinor,lang)}</td></tr>)}</tbody></table></div></details>
      </div>
      <div className="admin-finance__breakdown">{([[t("Thu đơn hàng qua cổng thanh toán","Order collections"),report.totals.collectionsMinor],[t("Nạp ví đã đối soát","Reconciled wallet top-ups"),report.totals.topupsMinor],[t("Hoàn tiền đã ghi nhận","Recorded refunds"),report.totals.refundsMinor],[t("Rút ví đã chuyển khoản","Paid withdrawals"),report.totals.withdrawalsMinor]]).map(([label,amount]) => <div key={label}><span>{label}</span><strong>{money(amount,lang)}</strong></div>)}</div>
    </>}
    <p className="admin-finance__note">{t("Không tính thanh toán nội bộ bằng ví lần thứ hai. Dòng tiền thuần không phải lợi nhuận; báo cáo không bao gồm chi phí vận hành ngoài hệ thống.", "Internal wallet spending is not counted twice. Net cash flow is not profit; external operating costs are not included.")}</p>
    <div className="admin-finance__links"><Link to="/admin/dashboard/commerce?tab=orders">{t("Đơn hàng và đối soát","Orders and reconciliation")}</Link><Link to="/admin/dashboard/commerce?tab=reviews">{t("Đối soát thanh toán","Payment reconciliation")}</Link><Link to="/admin/dashboard/commerce?tab=refunds">{t("Hoàn tiền","Refunds")}</Link><Link to="/admin/dashboard/gds-withdrawals">{t("Rút tiền GDS","GDS withdrawals")}</Link><Link to="/admin/dashboard/revenue-sharing">{t("Phí và chia doanh thu","Fees and revenue sharing")}</Link></div>
  </section>;
}
