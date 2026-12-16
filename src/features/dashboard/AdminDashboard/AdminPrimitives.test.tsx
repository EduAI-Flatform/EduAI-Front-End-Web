import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AdminEditorToggle, AdminEmptyState, AdminStatus } from "./AdminPrimitives";

describe("shared Admin primitives", () => {
  it("exposes an accessible create action and opens only on request", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<AdminEditorToggle open={false} onClick={onClick} createLabel="Tạo mới" />);
    const create = screen.getByRole("button", { name: "Tạo mới" });
    expect(create).toHaveAttribute("aria-expanded", "false");
    await user.click(create);
    expect(onClick).toHaveBeenCalledOnce();
    rerender(<AdminEditorToggle open onClick={onClick} createLabel="Tạo mới" />);
    expect(screen.getByRole("button", { name: "Đóng biểu mẫu" })).toHaveAttribute("aria-expanded", "true");
  });

  it("renders neutral empty state and semantic status", () => {
    render(<><AdminEmptyState title="Chưa có dữ liệu" description="Chọn tạo mới để bắt đầu." /><AdminStatus tone="success">Đã duyệt</AdminStatus></>);
    expect(screen.getByRole("status")).toHaveTextContent("Chưa có dữ liệu");
    expect(screen.getByText("Đã duyệt")).toHaveClass("admin-status--success");
  });
});
