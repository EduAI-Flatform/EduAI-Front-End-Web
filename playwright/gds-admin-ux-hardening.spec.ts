import { expect, test } from "@playwright/test";
import { DEFAULT_PLATFORM_SETTINGS } from "../src/features/platform/platform.defaults";

const widths = [320, 375, 390, 412, 768, 1024, 1440];
const date = "2026-11-01T08:00:00Z";
const paged = (items: unknown[]) => ({ items, page: 1, pageSize: 20, total: items.length, totalPages: 1 });

test("admin career queues remain usable at seven widths and mobile menu restores focus", async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    localStorage.setItem("gds.locale.v1", "vi");
    localStorage.setItem("eduai.auth.session.v1", JSON.stringify({
      accessToken: "synthetic-admin-access", refreshToken: "synthetic-admin-refresh",
      expiresIn: 900, tokenType: "Bearer",
      user: { id: "admin-ux-test", email: "admin@example.test", fullName: "Admin UX", roles: ["platform_admin"], status: "active" }
    }));
  });
  await page.route("**/api/v1/**", async route => {
    const path = new URL(route.request().url()).pathname.replace("/api/v1", "");
    if (route.request().method() !== "GET") return route.abort();
    if (path === "/notifications/stream") return route.fulfill({ contentType: "text/event-stream", body: ": heartbeat\n\n" });
    if (!["/platform/settings", "/admin/platform/settings", "/admin/job-applications", "/admin/mentors",
      "/admin/vouchers", "/admin/scholarships", "/admin/tmi/rewards", "/admin/tmi/redemptions",
      "/admin/tmi/ledger", "/admin/jobs"].includes(path)) {
      return route.fulfill({ status: 503, json: { success: false, message: "Synthetic service unavailable" } });
    }
    let data: unknown = paged([]);
    if (path === "/platform/settings") data = { settings: DEFAULT_PLATFORM_SETTINGS };
    else if (path === "/admin/platform/settings") data = { settings: DEFAULT_PLATFORM_SETTINGS, revisions: [] };
    else if (path === "/admin/job-applications") data = paged([{ id: "application-ux", status: "submitted", submittedAt: date, job: { title: "Kỹ sư phần mềm UX", companyName: "Doanh nghiệp mẫu" }, user: { fullName: "Ứng viên mẫu", email: "candidate@example.test" }, history: [{ toStatus: "submitted", createdAt: date }], coverLetter: "Nội dung hồ sơ kiểm thử" }]);
    else if (path === "/admin/mentors") data = paged([{ id: "mentor-ux", status: "pending", headline: "Chuyên gia UX", user: { fullName: "Cố vấn mẫu" }, timezone: "Asia/Ho_Chi_Minh", availability: [], expertise: [{ name: "Thiết kế giao diện" }], bio: "Giới thiệu kiểm thử" }]);
    await route.fulfill({ json: { success: true, data, message: "ok" } });
  });
  for (const [path, heading] of [["job-applications", "Kỹ sư phần mềm UX"], ["mentors", "Cố vấn mẫu"]]) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/admin/dashboard/" + path);
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    }
  }
  const editors = [
    ["vouchers", "Tạo voucher", "Mã voucher"],
    ["scholarships", "Tạo chiến dịch", "Tiêu đề"],
    ["tmi", "Tạo phần thưởng", "Tiêu đề phần thưởng"],
    ["jobs", "Tạo cơ hội", "Vị trí"],
    ["membership", "Thêm hạng thẻ", "Mã"],
  ] as const;
  for (const [path, action, field] of editors) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/admin/dashboard/" + path);
    const trigger = page.getByRole("button", { name: action, exact: true });
    await expect(trigger).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await trigger.click();
    const panel = page.getByRole("dialog");
    await expect(panel.getByLabel(field, { exact: true })).toBeVisible();
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => panel.evaluate(node =>
        node.getBoundingClientRect().width <= innerWidth && node.scrollWidth <= node.clientWidth + 1)).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await expect(trigger).toBeFocused();
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const destinations = [
    "/admin/dashboard", "/admin/dashboard/finance", "/admin/dashboard/commerce",
    "/admin/dashboard/receipt-review", "/admin/dashboard/gds-withdrawals",
    "/admin/dashboard/revenue-sharing", "/admin/dashboard/users", "/admin/dashboard/moderation",
    "/admin/dashboard/vouchers", "/admin/dashboard/scholarships", "/admin/dashboard/tmi",
    "/admin/dashboard/membership", "/admin/dashboard/requests", "/admin/dashboard/jobs",
    "/admin/dashboard/job-applications", "/admin/dashboard/mentors",
    "/admin/dashboard/platform-settings", "/admin/dashboard/audit-logs",
    "/profile", "/billing", "/settings", "/support",
  ];
  for (const destination of destinations) {
    await page.goto(destination);
    await expect(page.locator(`.admin-dashboard__nav a[href="${destination}"]`)).toHaveAttribute("aria-current", "page");
  }
  await page.goto("/admin/dashboard/mentors");
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = page.getByRole("button", { name: "Menu quản trị", exact: true });
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("link", { name: "Trang chủ", exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(menu).toBeFocused();
});

test("mentor approval, instructor activation, revocation and resubmission have visible outcomes", async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  type Role = "platform_admin" | "instructor" | "student";
  let status: "pending" | "approved" | "rejected" = "pending";
  let isActive = false;
  const mentor = {
    id: "synthetic-mentor", headline: "Cố vấn sản phẩm mẫu", bio: "Hồ sơ dùng để kiểm thử",
    timezone: "Asia/Ho_Chi_Minh", user: { fullName: "Giảng viên thử nghiệm", avatarUrl: null },
    availability: [{ dayOfWeek: 1, startMinute: 540, endMinute: 600 }], expertise: [{ name: "Sản phẩm" }],
  };
  const current = () => ({ ...mentor, status, isActive });
  const contexts = await Promise.all(["platform_admin", "instructor", "student"].map(async value => {
    const role = value as Role;
    const context = await browser.newContext({ baseURL });
    await context.addInitScript(role => {
      localStorage.setItem("gds.locale.v1", "vi");
      localStorage.setItem("eduai.auth.session.v1", JSON.stringify({
        accessToken: "synthetic-" + role,
        refreshToken: "synthetic-refresh-" + role,
        expiresIn: 900,
        tokenType: "Bearer",
        user: { id: role, email: role + "@example.test", fullName: role, roles: [role], status: "active" },
      }));
    }, role);
    await context.route("**/api/v1/**", async route => {
      const method = route.request().method();
      const path = new URL(route.request().url()).pathname.replace("/api/v1", "");
      let data: unknown = paged([]);
      if (method === "GET") {
        if (path === "/platform/settings") data = { settings: DEFAULT_PLATFORM_SETTINGS };
        else if (path === "/admin/mentors" && role === "platform_admin") data = paged([current()]);
        else if (path === "/mentor/profile" && role === "instructor") data = current();
        else if (path === "/mentors" && role === "student") data = paged(status === "approved" && isActive ? [current()] : []);
      } else if (role === "platform_admin" && method === "PATCH" && path === "/admin/mentors/synthetic-mentor/approval") {
        status = route.request().postDataJSON().status;
        if (status === "rejected") isActive = false;
        data = current();
      } else if (role === "instructor" && method === "PATCH" && path === "/mentor/profile/active" && status === "approved") {
        isActive = route.request().postDataJSON().isActive;
        data = current();
      } else if (role === "instructor" && method === "PUT" && path === "/mentor/profile") {
        if (status === "rejected") status = "pending";
        data = current();
      } else {
        return route.abort();
      }
      await route.fulfill({ json: { success: true, data } });
    });
    return context;
  }));
  try {
    const [admin, instructor, student] = await Promise.all(contexts.map(context => context.newPage()));
    const profile = instructor.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/mentor/profile", { timeout: 15_000 });
    await instructor.goto("/instructor/dashboard/mentor");
    expect((await profile).status()).toBe(200);
    await expect(instructor.getByText("Chờ duyệt", { exact: true })).toBeVisible();
    await expect(instructor.getByRole("button", { name: "Bật hiển thị" })).toHaveCount(0);
    await admin.goto("/admin/dashboard/mentors");
    await admin.getByRole("button", { name: "Duyệt", exact: true }).click();
    await expect(admin.getByText("Chờ cố vấn bật hiển thị", { exact: true })).toBeVisible();
    await student.goto("/dashboard/mentors");
    await expect(student.getByText("Chưa có cố vấn phù hợp.")).toBeVisible();
    await expect(student.getByText(mentor.user.fullName)).toHaveCount(0);
    await instructor.reload();
    await instructor.getByRole("button", { name: "Bật hiển thị" }).click();
    await expect(instructor.getByRole("button", { name: "Tắt hiển thị" })).toBeVisible();
    await student.reload();
    await expect(student.getByText(mentor.user.fullName)).toBeVisible();
    await admin.reload();
    await expect(admin.getByText("Đang hiển thị trong danh bạ", { exact: true })).toBeVisible();
    await admin.getByText("Thao tác", { exact: true }).click();
    await admin.getByRole("button", { name: "Thu hồi phê duyệt" }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Xác nhận thay đổi" }).click();
    await expect(admin.getByText("Đã thu hồi phê duyệt.")).toBeVisible();
    await student.reload();
    await expect(student.getByText("Chưa có cố vấn phù hợp.")).toBeVisible();
    await expect(student.getByText(mentor.user.fullName)).toHaveCount(0);
    await instructor.reload();
    await expect(instructor.getByText("Đã từ chối", { exact: true })).toBeVisible();
    await instructor.getByRole("button", { name: "Lưu hồ sơ" }).click();
    await expect(instructor.getByText("Chờ duyệt", { exact: true })).toBeVisible();
    await admin.reload();
    await expect(admin.getByRole("button", { name: "Duyệt", exact: true })).toBeVisible();
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});
