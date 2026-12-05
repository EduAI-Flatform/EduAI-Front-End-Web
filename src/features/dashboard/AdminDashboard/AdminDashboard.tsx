import { SystemText, useSystemMessages } from '@/features/platform/SystemText';
import { AdminReceiptReviewPage } from './AdminReceiptReviewPage';
import { usePlatform } from '../../platform/PlatformProvider';
import { AdminPlatformSettingsPage } from '../../platform/AdminPlatformSettingsPage';
import { AdminRequestsPage } from '../../requests/PartnerApplicationPage';
import { GdsBrand } from '../../../components/brand/GdsBrand';
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  House,
  LayoutDashboard,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  UsersRound,
  Ticket,
  Coins,
  BriefcaseBusiness,
  ShoppingBag,
  Crown,
  UserRound,
  ReceiptText,
  Settings,
  LifeBuoy,
  ChevronDown, Wallet, BookOpen, Menu,
} from "lucide-react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuthSession } from "../../auth/auth-store";
import { DashboardRouteState } from "../DashboardRouteState";
import { AdminDashboardHome } from "./AdminDashboardHome";
import { AdminAuditLogPage } from "./AdminAuditLogPage";
import { AdminModerationPage } from "./AdminModerationPage";
import { AdminUserManagementPage } from "./AdminUserManagementPage";
import { AdminVoucherManagementPage } from "./AdminVoucherManagementPage";
import { AdminScholarshipManagementPage } from "./AdminScholarshipManagementPage";
import { AdminTmiManagementPage } from "./AdminTmiManagementPage";
import { AdminJobManagementPage } from "./AdminJobManagementPage";
import { AdminJobApplicationsPage } from "../../jobs/AdminJobApplicationsPage";
import { AdminMentorApprovalPage } from "../../mentors/AdminMentorApprovalPage";
import { AdminCommercePage } from "./AdminCommercePage";
import { AdminRevenueSharingPage } from "../../revenue-sharing/AdminRevenueSharingPage";
import { AdminGdsWithdrawalsPage } from "../../wallet/AdminGdsWithdrawalsPage";
import { StudentProfilePage } from "../StudentDashboard/StudentProfilePage";
import { BillingPage } from "../../account/BillingPage";
import { OrderDetailPage } from "../../commerce/OrderDetailPage";
import { AccountSettingsPage } from "../../account/AccountSettingsPage";
import { SupportPage } from "../../requests/SupportPage";
import { AdminFinancePanel } from "./AdminFinancePanel";
import "./AdminDashboard.css";
import "./AdminControlCenter.css";

export const adminSidebarItems = [
  { label: 'Yêu cầu và đối tác', path: '/admin/dashboard/requests', icon: UsersRound },
  { label: 'Cấu hình nền tảng', path: '/admin/dashboard/platform-settings', icon: ShieldCheck },
  { label: "Trang chủ", path: "/", icon: House },
  { label: "Tổng quan", path: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Tổng quan tài chính", path: "/admin/dashboard/finance", icon: Wallet },
  {
    label: "Nhật ký",
    path: "/admin/dashboard/audit-logs",
    icon: ScrollText,
  },
  {
    label: "Tài khoản",
    path: "/admin/dashboard/users",
    icon: UsersRound,
  },
  {
    label: "Kiểm duyệt",
    path: "/admin/dashboard/moderation",
    icon: ShieldAlert,
  },
  {
    label: "Voucher",
    path: "/admin/dashboard/vouchers",
    icon: Ticket,
  },
  {
    label: "Học bổng",
    path: "/admin/dashboard/scholarships",
    icon: Ticket,
  },
  { label: "Thẻ thành viên", path: "/admin/dashboard/membership", icon: Crown },
  { label: "Phí và doanh thu", path: "/admin/dashboard/revenue-sharing", icon: Coins },
  { label: "GDS Point Rewards", path: "/admin/dashboard/tmi", icon: Coins },
  { label: "Rút tiền GDS", path: "/admin/dashboard/gds-withdrawals", icon: Coins },
  { label: "Thương mại", path: "/admin/dashboard/commerce", icon: ShoppingBag },
  { label: 'Kiểm tra QR', path: '/admin/dashboard/receipt-review', icon: ShieldCheck },
  { label: "Việc làm", path: "/admin/dashboard/jobs", icon: BriefcaseBusiness },
  { label: "Hồ sơ ứng tuyển", path: "/admin/dashboard/job-applications", icon: BriefcaseBusiness },
  { label: "Cố vấn", path: "/admin/dashboard/mentors", icon: UsersRound },
];

const groups = [
  { id: "overview", label: "Tổng quan", en: "Overview", icon: LayoutDashboard, views: ["home", "public"] },
  { id: "finance", label: "Tài chính", en: "Finance", icon: Wallet, views: ["finance", "commerce", "receipt-review", "gds-withdrawals", "revenue-sharing"] },
  { id: "users", label: "Người dùng", en: "Users", icon: UsersRound, views: ["users"] },
  { id: "learning", label: "Đào tạo và ưu đãi", en: "Learning and benefits", icon: BookOpen, views: ["moderation", "vouchers", "scholarships", "tmi", "membership"] },
  { id: "partners", label: "Đối tác và nghề nghiệp", en: "Partners and careers", icon: BriefcaseBusiness, views: ["requests", "jobs", "job-applications", "mentors"] },
  { id: "system", label: "Hệ thống", en: "System", icon: Settings, views: ["platform-settings", "audit-logs"] },
];
const adminAccountItems = [
  { label: "Hồ sơ", english: "Profile", path: "/profile", icon: UserRound },
  { label: "Thanh toán", english: "Billing", path: "/billing", icon: ReceiptText },
  { label: "Cài đặt", english: "Settings", path: "/settings", icon: Settings },
  { label: "Hỗ trợ", english: "Support", path: "/support", icon: LifeBuoy },
];

export type AdminDashboardView =
  | "finance"
  | "profile"
  | "billing"
  | "billing-order"
  | "settings"
  | "support"
  | "requests"
  | "platform-settings"
  | "gds-withdrawals"
  | "receipt-review"
  | "home"
  | "users"
  | "audit-logs"
  | "moderation"
  | "vouchers"
  | "scholarships"
  | "tmi"
  | "commerce"
  | "revenue-sharing"
  | "membership"
  | "jobs"
  | "job-applications"
  | "mentors"
  | "unavailable";

export function getAdminDashboardView(pathname: string): AdminDashboardView {
  const path = pathname.replace(/\/$/, "");
  if (path === "/admin/dashboard/finance") return "finance";
  if (path === "/profile") return "profile";
  if (path === "/billing") return "billing";
  if (/^\/billing\/orders\/[^/]+$/.test(path)) return "billing-order";
  if (path === "/settings") return "settings";
  if (path === "/support") return "support";
  if (/^\/admin\/dashboard\/requests\/?$/.test(pathname)) return 'requests';
  if (/^\/admin\/dashboard\/platform-settings\/?$/.test(pathname)) return 'platform-settings';
  if (/^\/admin\/dashboard\/gds-withdrawals\/?$/.test(pathname)) return "gds-withdrawals";
  if (pathname.replace(/\/$/, '') === '/admin/dashboard/receipt-review') return 'receipt-review';
  if (/^\/admin\/dashboard\/revenue-sharing\/?$/.test(pathname)) return "revenue-sharing";
  if (/^\/admin\/dashboard\/?$/.test(pathname)) return "home";
  if (/^\/admin\/dashboard\/users\/?$/.test(pathname)) return "users";
  if (/^\/admin\/dashboard\/audit-logs\/?$/.test(pathname)) {
    return "audit-logs";
  }
  if (/^\/admin\/dashboard\/moderation\/?$/.test(pathname)) {
    return "moderation";
  }
  if (/^\/admin\/dashboard\/vouchers\/?$/.test(pathname)) {
    return "vouchers";
  }
  if (/^\/admin\/dashboard\/scholarships\/?$/.test(pathname)) {
    return "scholarships";
  }
  if (/^\/admin\/dashboard\/tmi\/?$/.test(pathname)) {
    return "tmi";
  }
  if (/^\/admin\/dashboard\/commerce\/?$/.test(pathname)) return "commerce";
  if (/^\/admin\/dashboard\/membership\/?$/.test(pathname)) return "membership";
  if (/^\/admin\/dashboard\/jobs\/?$/.test(pathname)) return "jobs";
  if (/^\/admin\/dashboard\/job-applications\/?$/.test(pathname)) return "job-applications";
  if (/^\/admin\/dashboard\/mentors\/?$/.test(pathname)) return "mentors";
  return "unavailable";
}

export function AdminDashboard() {
  const messageForUi = useSystemMessages();
  const { t } = usePlatform();
  const session = useAuthSession();
  const location = useLocation();

  const pageView = getAdminDashboardView(location.pathname);
  const navView = pageView === "platform-settings" && new URLSearchParams(location.search).get("group") === "membership" ? "membership" : pageView;
  const activeGroup = groups.find(group => group.views.includes(navView))?.id;
  const [expanded, setExpanded] = useState<string[]>(() => activeGroup && activeGroup !== "overview" ? ["overview", activeGroup] : ["overview"]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setMobileOpen(false); mobileMenuRef.current?.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);
  useEffect(() => {
    if (activeGroup) setExpanded(old => old.includes(activeGroup) ? old : [...old, activeGroup]);
    setMobileOpen(false);
  }, [activeGroup, location.pathname, location.search]);

  if (!session?.user.roles.includes("platform_admin")) {
    return <Navigate replace to="/dashboard" />;
  }

  let pageContent: ReactNode;

  if (pageView === "finance") {
    pageContent = <div className="admin-dashboard-home"><header><h1>{t("Tổng quan tài chính", "Financial overview")}</h1></header><AdminFinancePanel /></div>;
  } else if (pageView === "profile") {
    pageContent = <StudentProfilePage />;
  } else if (pageView === "billing") {
    pageContent = <BillingPage />;
  } else if (pageView === "billing-order") {
    pageContent = <OrderDetailPage />;
  } else if (pageView === "settings") {
    pageContent = <AccountSettingsPage />;
  } else if (pageView === "support") {
    pageContent = <SupportPage />;
  } else if (pageView === 'requests') {
    pageContent = <AdminRequestsPage />;
  } else if (pageView === 'platform-settings') {
    pageContent = <AdminPlatformSettingsPage key={new URLSearchParams(location.search).get("group") ?? "branding"} />;
  } else if (pageView === 'gds-withdrawals') {
    pageContent = <AdminGdsWithdrawalsPage />;
  } else if (pageView === 'receipt-review') {
    pageContent = <AdminReceiptReviewPage />;
  } else if (pageView === "home") {
    pageContent = <AdminDashboardHome fullName={session.user.fullName} />;
  } else if (pageView === "users") {
    pageContent = <AdminUserManagementPage />;
  } else if (pageView === "audit-logs") {
    pageContent = <AdminAuditLogPage />;
  } else if (pageView === "moderation") {
    pageContent = <AdminModerationPage />;
  } else if (pageView === "vouchers") {
    pageContent = <AdminVoucherManagementPage />;
  } else if (pageView === "scholarships") {
    pageContent = <AdminScholarshipManagementPage />;
  } else if (pageView === "tmi") {
    pageContent = <AdminTmiManagementPage />;
  } else if (pageView === "commerce") {
    pageContent = <AdminCommercePage />;
  } else if (pageView === "revenue-sharing") {
    pageContent = <AdminRevenueSharingPage />;
  } else if (pageView === "membership") {
    pageContent = <Navigate replace to="/admin/dashboard/platform-settings?group=membership" />;
  } else if (pageView === "jobs") {
    pageContent = <AdminJobManagementPage />;
  } else if (pageView === "job-applications") {
    pageContent = <AdminJobApplicationsPage />;
  } else if (pageView === "mentors") {
    pageContent = <AdminMentorApprovalPage />;
  } else {
    pageContent = <DashboardRouteState backPath="/admin/dashboard" />;
  }

  return (
    <section className="admin-dashboard">
      <aside className="admin-dashboard__sidebar" aria-label={messageForUi("Điều hướng quản trị")}>
        <Link className="admin-dashboard__brand" to="/">
          <GdsBrand />
          <span>
            <strong>GDS</strong>
            <small><SystemText message={"Cổng quản trị"} /></small>
          </span>
        </Link>

        <button ref={mobileMenuRef} className="admin-mobile-menu" type="button" aria-controls="admin-main-navigation admin-personal-navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(v => !v)}><Menu aria-hidden="true" />{t("Menu quản trị", "Admin menu")}</button>
        <nav id="admin-main-navigation" className={`admin-dashboard__nav admin-grouped-nav ${mobileOpen ? "admin-grouped-nav--open" : ""}`} aria-label={t("Nhóm quản trị", "Administration groups")}>
          {groups.map(group => {
            const Icon = group.icon;
            const open = expanded.includes(group.id);
            return <div className="admin-nav-group" key={group.id}>
              <button className="admin-nav-group__toggle" type="button" aria-expanded={open} aria-controls={`admin-nav-${group.id}`} onClick={() => setExpanded(old => old.includes(group.id) ? old.filter(id => id !== group.id) : [...old, group.id])}>
                <Icon aria-hidden="true" /><span>{t(group.label, group.en)}</span><ChevronDown className={open ? "is-expanded" : ""} aria-hidden="true" />
              </button>
              <div id={`admin-nav-${group.id}`} hidden={!open} className="admin-nav-group__links">
                {group.views.flatMap(view => adminSidebarItems.filter(item => (item.path === "/" ? "public" : getAdminDashboardView(item.path)) === view)).map(item => {
                  const ItemIcon = item.icon;
                  const active = item.path !== "/" && getAdminDashboardView(item.path) === navView;
                  return <Link className={active ? "admin-dashboard__nav-link admin-dashboard__nav-link--active" : "admin-dashboard__nav-link"} key={item.path} to={item.path} aria-current={active ? "page" : undefined}><ItemIcon aria-hidden="true" /><span>{t(item.label)}</span></Link>;
                })}
              </div>
            </div>;
          })}
        </nav>

        <nav id="admin-personal-navigation" className={`admin-dashboard__nav admin-dashboard__account-nav ${mobileOpen ? "admin-account-nav--open" : ""}`} aria-label={t("Tài khoản cá nhân", "Personal account")}>
          <span className="admin-dashboard__account-label">{t("Tài khoản cá nhân", "Personal account")}</span>
          {adminAccountItems.map(item => {
            const Icon = item.icon;
            const active = getAdminDashboardView(item.path) === pageView ||
              (item.path === "/billing" && pageView === "billing-order");
            return <Link key={item.path} to={item.path}
              aria-current={active ? "page" : undefined}
              className={active ? "admin-dashboard__nav-link admin-dashboard__nav-link--active" : "admin-dashboard__nav-link"}>
              <Icon aria-hidden="true" /><span>{t(item.label, item.english)}</span>
            </Link>;
          })}
        </nav>

        <div className="admin-dashboard__identity">
          <ShieldCheck aria-hidden="true" />
          <span>
            <strong>{session.user.fullName}</strong>
            <small><SystemText message={"Quản trị viên nền tảng"} /></small>
          </span>
        </div>
      </aside>

      <main className="admin-dashboard__content"><DashboardAccountBar /><div className="admin-content-body">{pageContent}</div></main>
    </section>
  );
}
import { DashboardAccountBar } from '../../../components/layout/DashboardAccountBar';
