import { expect, test } from "@playwright/test";
import { DEFAULT_PLATFORM_SETTINGS } from "../src/features/platform/platform.defaults";

const widths = [320, 375, 390, 412, 768, 1024, 1440];
const date = "2026-11-01T08:00:00Z";
const paged = (items: unknown[]) => ({ items, page: 1, pageSize: 20, total: items.length, totalPages: 1 });

test("admin career queues remain usable at seven widths and mobile menu restores focus", async ({ page }) => {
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
    let data: unknown = paged([]);
    if (path === "/platform/settings") data = { settings: DEFAULT_PLATFORM_SETTINGS };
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
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = page.getByRole("button", { name: "Menu quản trị", exact: true });
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(menu).toBeFocused();
});
