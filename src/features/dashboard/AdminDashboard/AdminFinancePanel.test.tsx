import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminFinancePanel, adminFinanceService, type FinanceReport } from "./AdminFinancePanel";
const amounts={collectionsMinor:"9007199254740993",topupsMinor:"100",refundsMinor:"20",withdrawalsMinor:"30",incomeMinor:"9007199254741093",expenseMinor:"50",netMinor:"9007199254741043"};
const report=(period:FinanceReport["period"]):FinanceReport=>({period,currency:"VND",timezone:"Asia/Ho_Chi_Minh",from:"2026-01-01T00:00:00Z",until:"2026-12-05T00:00:00Z",totals:amounts,series:[{bucket:"2026-12",...amounts}]});
afterEach(()=>vi.restoreAllMocks());
describe("AdminFinancePanel",()=>{
 it("renders exact monetary values and changes reporting periods",async()=>{
  const api=vi.spyOn(adminFinanceService,"report").mockImplementation(async period=>report(period));
  render(<MemoryRouter><AdminFinancePanel/></MemoryRouter>);
  expect(await screen.findByText("Tổng thu")).toBeVisible();
  expect(screen.getByText((_,element)=>element?.tagName==="STRONG" && element.textContent?.replace(/\\s/g," ").includes(new Intl.NumberFormat("vi-VN",{style:"currency",currency:"VND",maximumFractionDigits:0}).format(BigInt(amounts.incomeMinor)).replace(/\\s/g," "))===true)).toBeVisible();
  await userEvent.click(screen.getByRole("button",{name:"30 ngày"}));
  await waitFor(()=>expect(api).toHaveBeenLastCalledWith("day"));
  await userEvent.click(screen.getByRole("button",{name:"5 năm"}));
  await waitFor(()=>expect(api).toHaveBeenLastCalledWith("year"));
 });
 it("shows unavailable state, never fabricated zero values, and retries",async()=>{
  const api=vi.spyOn(adminFinanceService,"report").mockRejectedValueOnce(new Error("offline")).mockResolvedValue(report("month"));
  render(<MemoryRouter><AdminFinancePanel/></MemoryRouter>);
  expect(await screen.findByText(/Chưa tải được dữ liệu tài chính/)).toBeVisible();
  expect(screen.queryByText("Tổng thu")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button",{name:"Tải lại báo cáo"}));
  expect(await screen.findByText("Tổng thu")).toBeVisible();
  expect(api).toHaveBeenCalledTimes(2);
 });
});