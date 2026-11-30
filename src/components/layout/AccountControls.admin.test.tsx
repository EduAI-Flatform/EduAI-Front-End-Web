import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AccountDropdown } from "./AccountControls";

const auth = vi.hoisted(() => ({ roles: ["platform_admin"] }));
vi.mock("../../features/auth/auth-store", () => ({
  useAuthSession: () => ({ user: { fullName: "Demo", email: "demo@example.test", roles: auth.roles } }),
  clearAuthSession: vi.fn(),
}));
vi.mock("../../features/platform/PlatformProvider", () => ({
  usePlatform: () => ({ t: (vi: string) => vi }),
}));

describe("AccountDropdown dashboard navigation", () => {
  it.each(["platform_admin", "student", "instructor"])("shows admin dashboard only to the admin role (%s)", role => {
    auth.roles = [role];
    const { container } = render(<MemoryRouter initialEntries={["/courses"]}><AccountDropdown /></MemoryRouter>);
    const details = container.querySelector("details")!;
    details.open = true;
    const menu = within(details);
    const dashboard = menu.queryByRole("link", { name: "Dashboard quản trị" });
    if (role === "platform_admin") {
      expect(dashboard).toHaveAttribute("href", "/admin/dashboard");
      expect(menu.queryByRole("link", { name: "Ví GDS" })).not.toBeInTheDocument();
    } else {
      expect(dashboard).not.toBeInTheDocument();
      expect(menu.getByRole("link", { name: "Ví GDS" })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "Hồ sơ" })).toHaveAttribute("href", "/profile");
  });
});
