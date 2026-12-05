import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Header from "../../components/layout/header";
import {
  adminSidebarItems,
  getAdminDashboardView,
} from "./AdminDashboard/AdminDashboard";
import {
  getInstructorDashboardView,
  instructorSidebarItems,
} from "./InstructorDashboard/InstructorDashboard";
import {
  getStudentDashboardView,
} from "./StudentDashboard/StudentDashboard";
import { StudentSidebar } from "./StudentDashboard/StudentSidebar";

vi.mock("../auth/auth-store", () => ({
  clearAuthSession: vi.fn(),
  useAuthSession: () => ({
    accessToken: "access-token",
    refreshToken: "refresh-token",
    user: {
      email: "student@example.com",
      fullName: "Học viên Demo",
      roles: ["student"],
    },
  }),
}));

describe("dashboard navigation integrity", () => {
  it("exposes only implemented administrator destinations", () => {
    expect(adminSidebarItems.map(({ path }) => path)).toEqual([
      "/admin/dashboard/requests",
      "/admin/dashboard/platform-settings",
      "/",
      "/admin/dashboard",
      "/admin/dashboard/finance",
      "/admin/dashboard/audit-logs",
      "/admin/dashboard/users",
      "/admin/dashboard/moderation",
      "/admin/dashboard/vouchers",
      "/admin/dashboard/scholarships",
      "/admin/dashboard/membership",
      "/admin/dashboard/revenue-sharing",
      "/admin/dashboard/tmi",
      "/admin/dashboard/gds-withdrawals",
      "/admin/dashboard/commerce",
      "/admin/dashboard/receipt-review",
      "/admin/dashboard/jobs",
      "/admin/dashboard/job-applications",
      "/admin/dashboard/mentors",
    ]);
    expect(getAdminDashboardView("/admin/dashboard/revenue-sharing")).toBe("revenue-sharing");
    expect(getAdminDashboardView("/admin/dashboard/platform-settings")).toBe("platform-settings");
    expect(getAdminDashboardView("/admin/dashboard/gds-withdrawals")).toBe("gds-withdrawals");
    expect(getAdminDashboardView("/admin/dashboard")).toBe("home");
    expect(getAdminDashboardView("/admin/dashboard/audit-logs")).toBe(
      "audit-logs",
    );
    expect(getAdminDashboardView("/admin/dashboard/users")).toBe("users");
    expect(getAdminDashboardView("/admin/dashboard/moderation")).toBe(
      "moderation",
    );
    expect(getAdminDashboardView("/admin/dashboard/vouchers")).toBe("vouchers");
    expect(getAdminDashboardView("/admin/dashboard/scholarships")).toBe("scholarships");
    expect(getAdminDashboardView("/admin/dashboard/membership")).toBe("membership");
    expect(getAdminDashboardView("/admin/dashboard/tmi")).toBe("tmi");
    expect(getAdminDashboardView("/admin/dashboard/commerce")).toBe("commerce");
    expect(getAdminDashboardView("/admin/dashboard/jobs")).toBe("jobs");
    expect(getAdminDashboardView("/admin/dashboard/job-applications")).toBe("job-applications");
    expect(getAdminDashboardView("/admin/dashboard/mentors")).toBe("mentors");
  });

  it("does not expose unsupported instructor destinations", () => {
    expect(instructorSidebarItems.map(({ path }) => path)).toEqual([
      "/instructor/dashboard",
      "/instructor/dashboard/courses",
      "/instructor/dashboard/classrooms",
      "/instructor/dashboard/mentor",
      "/instructor/dashboard/mentor-bookings",
      "/profile",
      "/membership-cards",
      "/billing",
      "/settings",
      "/support",
      "/affiliate",
      "/instructor/dashboard/revenue-sharing",
    ]);
  });

  it("resolves unknown instructor destinations to an explicit unavailable state", () => {
    expect(getInstructorDashboardView("/instructor/dashboard/settings")).toBe(
      "unavailable",
    );
    expect(getInstructorDashboardView("/instructor/dashboard/revenue-sharing")).toBe("revenue-sharing");
    expect(getInstructorDashboardView("/instructor/dashboard")).toBe("home");
    expect(getInstructorDashboardView("/instructor/dashboard/mentor")).toBe("mentor");
    expect(getInstructorDashboardView("/instructor/dashboard/mentor-bookings")).toBe("mentor-bookings");
    expect(getInstructorDashboardView("/billing")).toBe("billing");
    expect(getInstructorDashboardView("/wallet/gds")).toBe("wallet");
    expect(getInstructorDashboardView("/profile")).toBe("profile");
  });

  it("resolves unknown student destinations to an explicit unavailable state", () => {
    expect(getStudentDashboardView("/dashboard/not-a-page")).toBe("unavailable");
    expect(getStudentDashboardView("/dashboard")).toBe("home");
    expect(getStudentDashboardView("/dashboard/tmi")).toBe("tmi");
    expect(getStudentDashboardView("/dashboard/learning-path")).toBe("learning-path");
    expect(getStudentDashboardView("/dashboard/mentors")).toBe("mentors");
    expect(getStudentDashboardView("/dashboard/mentor-bookings")).toBe("mentor-bookings");
    expect(getStudentDashboardView("/billing")).toBe("billing");
    expect(getStudentDashboardView("/billing/orders/test-order")).toBe("billing-order");
    expect(getStudentDashboardView("/membership-cards")).toBe("membership");
    expect(getStudentDashboardView("/wallet/gds")).toBe("wallet");
    expect(getStudentDashboardView("/settings")).toBe("settings");
    expect(getStudentDashboardView("/support")).toBe("support");
  });

  it("hides the dead pricing destination from global and student navigation", () => {
    const { unmount } = render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>,
    );

    expect(screen.queryAllByRole("link", { name: "Bảng giá" })).toHaveLength(0);
    unmount();

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <StudentSidebar />
      </MemoryRouter>,
    );

    expect(screen.queryByRole("link", { name: "Nâng cấp Pro" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Thư viện" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Trợ lý AI" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Chứng chỉ" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Thanh toán" })).toHaveAttribute("href", "/billing");
    expect(screen.getByRole("link", { name: "Thẻ thành viên" })).toHaveAttribute("href", "/membership-cards");
  });
});
