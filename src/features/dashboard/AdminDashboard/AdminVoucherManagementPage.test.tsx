import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminVoucherManagementPage } from "./AdminVoucherManagementPage";
import { adminVoucherService } from "../../../services/voucher.service";

vi.mock("../../../services/voucher.service", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../services/voucher.service")>();
  return {
    ...original,
    adminVoucherService: {
      ...original.adminVoucherService,
      list: vi.fn(),
      redemptions: vi.fn(),
      update: vi.fn(),
    },
  };
});

const listMock = vi.mocked(adminVoucherService.list);

describe("AdminVoucherManagementPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listMock.mockResolvedValue({ items: [], page: 1, pageSize: 20, total: 0, totalPages: 0 });
  });

  it("loads the protected voucher management surface and empty state", async () => {
    render(<AdminVoucherManagementPage />);

    expect(await screen.findByRole("heading", { name: "Quản lý voucher" })).toBeInTheDocument();
    expect(screen.getByText("Chưa có voucher.")).toBeInTheDocument();
    expect(listMock).toHaveBeenCalledWith();
  });
});

it('localizes the persisted voucher status without changing its code', async () => {
 listMock.mockResolvedValue({ items: [{ id: 'v', code: 'active', status: 'disabled', kind: 'fixed', value: 100, currency: 'VND', courseIds: [], categorySlugs: [], eligibleUserIds: [] }], total: 1, totalPages: 1, page: 1, pageSize: 20 } as never);
 render(<AdminVoucherManagementPage />);
 expect(await screen.findByText('Đã tắt', { selector: 'em' })).toBeInTheDocument();
 expect(screen.getByText('active', { selector: 'strong' })).toBeInTheDocument();
});


it("does not display history from a previously selected record", async () => {
 const common = { id: "first", code: "FIRST-UX", title: "FIRST-UX", status: "active", kind: "fixed", value: 100, currency: "VND", startsAt: "2026-01-01T00:00:00Z", endsAt: "2027-01-01T00:00:00Z", courseIds: [], categorySlugs: [], eligibleUserIds: [], redeemedCount: 0, awardedCount: 0, quota: null, benefitKind: "course_access", benefitValue: 1, applicationMode: "application" };
 listMock.mockResolvedValue({ items: [common, { ...common, id: "second", code: "SECOND-UX", title: "SECOND-UX" }], page: 1, pageSize: 20, total: 2, totalPages: 1 } as never);
 const history = (id: string) => ({ items: [{ id, userId: id + "-user", courseId: id + "-course", status: "pending", discountAmountMinor: 100, currency: "VND", createdAt: "2026-01-01T00:00:00Z" }], page: 1, pageSize: 20, total: 1, totalPages: 1 });
 let resolveFirst!: (value: never) => void;
 const first = new Promise<never>(resolve => { resolveFirst = resolve; });
 vi.mocked(adminVoucherService.redemptions).mockImplementation(id => id === "first" ? first : Promise.resolve(history(id) as never));
 render(<AdminVoucherManagementPage />);
 fireEvent.click(await screen.findByRole("button", { name: /^FIRST-UX/ }));
 fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
 fireEvent.click(screen.getByRole("button", { name: /^SECOND-UX/ }));
 expect(await screen.findByText("second-user")).toBeInTheDocument();
 await act(async () => { resolveFirst(history("first") as never); });
 expect(screen.queryByText("first-user")).not.toBeInTheDocument();
 expect(screen.getByText("second-user")).toBeInTheDocument();
});

it("can disable a redeemed voucher without resending locked terms", async () => {
  const voucher = { id: "redeemed", code: "USED-UX", status: "active", kind: "fixed", value: 100, currency: "VND",
    startsAt: "2026-01-01T00:00:00Z", endsAt: "2099-01-01T00:00:00Z", courseIds: [], categorySlugs: [], eligibleUserIds: [], redeemedCount: 1 };
  listMock.mockResolvedValue({ items: [voucher], total: 1, totalPages: 1, page: 1, pageSize: 20 } as never);
  const update = vi.mocked(adminVoucherService.update);
  update.mockResolvedValue({ ...voucher, status: "disabled" } as never);
  render(<AdminVoucherManagementPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Chỉnh sửa USED-UX" }));
  expect(screen.getByLabelText("Mã voucher")).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Trạng thái"), { target: { value: "disabled" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu chính sách" }));
  expect(await screen.findByText("Đã lưu thay đổi.")).toBeVisible();
  expect(update).toHaveBeenCalledWith("redeemed", { status: "disabled", courseIds: [], categorySlugs: [], eligibleUserIds: [] });
});
