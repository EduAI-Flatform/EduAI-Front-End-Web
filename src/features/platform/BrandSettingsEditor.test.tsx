import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BrandSettingsEditor } from "./BrandSettingsEditor";
import { DEFAULT_PLATFORM_SETTINGS } from "./platform.defaults";
import { platformSettingsService } from "../../services/platform-settings.service";
function Demo(){const [brand,setBrand]=useState(DEFAULT_PLATFORM_SETTINGS.branding);return <BrandSettingsEditor value={brand} onChange={setBrand}/>;}
afterEach(()=>vi.restoreAllMocks());
describe("BrandSettingsEditor",()=>{
 it("previews real assets, chooses colors, and resets the palette",()=>{
  render(<Demo/>);
  expect(screen.getByRole("img",{name:"Logo GDS"})).toHaveAttribute("src","/gds-logo.png");
  fireEvent.change(screen.getByLabelText("Tím GDS chọn màu"),{target:{value:"#123456"}});
  expect(screen.getByLabelText("Tím GDS HEX")).toHaveValue("#123456");
  fireEvent.click(screen.getByRole("button",{name:"Khôi phục màu mặc định"}));
  expect(screen.getByLabelText("Tím GDS HEX")).toHaveValue(DEFAULT_PLATFORM_SETTINGS.branding.colors.violet);
 });
 it("uploads only the selected image into the draft",async()=>{
  const upload=vi.spyOn(platformSettingsService,"uploadBrandAsset").mockResolvedValue({url:"/api/v1/media/public/brand-test"});
  render(<Demo/>);
  const file=new File(["png"],"logo.png",{type:"image/png"});
  fireEvent.change(screen.getByLabelText("Logo GDS tệp ảnh"),{target:{files:[file]}});
  await waitFor(()=>expect(screen.getByRole("img",{name:"Logo GDS"})).toHaveAttribute("src","/api/v1/media/public/brand-test"));
  expect(upload).toHaveBeenCalledWith(file);
  expect(screen.getByRole("img",{name:"Ảnh trang chủ"})).toHaveAttribute("src",DEFAULT_PLATFORM_SETTINGS.branding.heroImageUrl);
 });
});