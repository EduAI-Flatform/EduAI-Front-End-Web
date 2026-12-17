import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminScholarshipService } from "../../../services/scholarship.service";
import { AdminScholarshipManagementPage } from "./AdminScholarshipManagementPage";

vi.mock("../../../services/scholarship.service", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../services/scholarship.service")>();
  return { ...original, adminScholarshipService: { ...original.adminScholarshipService, list: vi.fn(), applications: vi.fn() } };
});

const listMock = vi.mocked(adminScholarshipService.list);

describe("AdminScholarshipManagementPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listMock.mockResolvedValue({ items: [], page: 1, pageSize: 20, total: 0, totalPages: 0 });
  });

  it("loads the protected campaign management surface", async () => {
    render(<AdminScholarshipManagementPage />);
    expect(await screen.findByRole("heading", { name: "Quản lý học bổng" })).toBeInTheDocument();
    expect(screen.getByText("Chưa có chiến dịch.")).toBeInTheDocument();
    expect(listMock).toHaveBeenCalledWith();
  });
});


it("does not display history from a previously selected record", async () => {
 const common = { id: "first", code: "FIRST-UX", title: "FIRST-UX", status: "active", kind: "fixed", value: 100, currency: "VND", startsAt: "2026-01-01T00:00:00Z", endsAt: "2027-01-01T00:00:00Z", courseIds: [], categorySlugs: [], eligibleUserIds: [], redeemedCount: 0, awardedCount: 0, quota: null, benefitKind: "course_access", benefitValue: 1, applicationMode: "application" };
 listMock.mockResolvedValue({ items: [common, { ...common, id: "second", code: "SECOND-UX", title: "SECOND-UX" }], page: 1, pageSize: 20, total: 2, totalPages: 1 } as never);
 const history = (id: string) => ({ items: [{ id, userId: id + "-user", courseId: id + "-course", status: "pending", discountAmountMinor: 100, currency: "VND", createdAt: "2026-01-01T00:00:00Z" }], page: 1, pageSize: 20, total: 1, totalPages: 1 });
 let resolveFirst!: (value: never) => void;
 const first = new Promise<never>(resolve => { resolveFirst = resolve; });
 vi.mocked(adminScholarshipService.applications).mockImplementation(id => id === "first" ? first : Promise.resolve(history(id) as never));
 render(<AdminScholarshipManagementPage />);
 fireEvent.click(await screen.findByRole("button", { name: /^FIRST-UX/ }));
 fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
 fireEvent.click(screen.getByRole("button", { name: /^SECOND-UX/ }));
 expect(await screen.findByText("second-user")).toBeInTheDocument();
 await act(async () => { resolveFirst(history("first") as never); });
 expect(screen.queryByText("first-user")).not.toBeInTheDocument();
 expect(screen.getByText("second-user")).toBeInTheDocument();
});
