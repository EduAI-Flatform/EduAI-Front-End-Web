import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, Palette, RotateCcw } from "lucide-react";
import { usePlatform } from "./PlatformProvider";
import { DEFAULT_PLATFORM_SETTINGS } from "./platform.defaults";
import { platformSettingsService } from "../../services/platform-settings.service";

type Branding = typeof DEFAULT_PLATFORM_SETTINGS.branding;
type AssetKey = "logoUrl" | "heroImageUrl" | "mascotUrl" | "pointImageUrl";
const assets: [AssetKey,string,string][] = [["logoUrl","Logo GDS","GDS logo"],["heroImageUrl","Ảnh trang chủ","Homepage artwork"],["mascotUrl","Ảnh trợ lý AI","AI assistant"],["pointImageUrl","Biểu tượng GDS Point","GDS Point icon"]];
const colors: [keyof Branding["colors"],string,string][] = [["magenta","Hồng GDS","GDS magenta"],["violet","Tím GDS","GDS violet"],["teal","Xanh ngọc GDS","GDS teal"],["gray","Xám","Gray"],["periwinkle","Xanh tím nhạt","Periwinkle"],["mint","Xanh bạc hà","Mint"],["pink","Hồng nhạt","Light pink"],["lavender","Tím nhạt","Lavender"]];
const hex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);

function AssetEditor({ label, value, original, onChange, disabled }: { label: string; value: string; original: string; onChange: (url: string) => void; disabled: boolean }) {
  const { t } = usePlatform(); const id = useId(); const input = useRef<HTMLInputElement>(null);
  const change = useRef(onChange); change.current = onChange;
  const mounted = useRef(true);
  const [uploading,setUploading] = useState(false); const [error,setError] = useState(""); const [broken,setBroken] = useState(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { setBroken(false); }, [value]);
  async function upload(file?: File) {
    if (!file || uploading || disabled) return;
    setError("");
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024 || file.size === 0) {
      setError(t("Chọn ảnh PNG, JPG hoặc WebP tối đa 5 MB.", "Choose PNG, JPG or WebP up to 5 MB.")); return;
    }
    setUploading(true);
    try { const result = await platformSettingsService.uploadBrandAsset(file); if (mounted.current) change.current(result.url); }
    catch { if (mounted.current) setError(t("Không tải được ảnh. Kiểm tra kết nối hoặc kho lưu trữ và thử lại.", "Image upload failed. Check storage or connection and retry.")); }
    finally { if (mounted.current) setUploading(false); if (input.current) input.current.value = ""; }
  }
  return <article className="brand-asset"><div className="brand-asset__preview">{value && !broken ? <img src={value} alt={label} onError={() => setBroken(true)} /> : <ImagePlus aria-hidden="true" />}</div>
    <div className="brand-asset__body"><strong>{label}</strong><small>{t("PNG, JPG, WebP · tối đa 5 MB", "PNG, JPG, WebP · up to 5 MB")}</small>
      <div className="brand-asset__actions"><button type="button" disabled={disabled || uploading} onClick={() => input.current?.click()}>{uploading ? t("Đang tải…","Uploading…") : t("Thay ảnh","Change image")}</button><button type="button" disabled={disabled || uploading} onClick={() => onChange(original)}><RotateCcw size={14} aria-hidden="true"/>{t("Mặc định","Default")}</button></div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label={label + " " + t("tệp ảnh","image file")} onChange={e => void upload(e.target.files?.[0])} />
      {error && <small role="alert" className="platform-settings__error">{error}</small>}
      {broken && <small>{t("Không hiển thị được ảnh hiện tại.", "Current image could not be displayed.")}</small>}
      <details><summary>{t("Đường dẫn nâng cao","Advanced image URL")}</summary><label htmlFor={id}>{label} URL</label><input id={id} disabled={disabled || uploading} value={value} onChange={e => onChange(e.target.value)} maxLength={2000}/></details>
    </div></article>;
}

export function BrandSettingsEditor({value,onChange,disabled=false}: {value: Branding; onChange: (next: Branding) => void; disabled?: boolean}) {
  const { t, locale } = usePlatform();
  const latest = useRef(value); latest.current = value;
  const change = (next: Branding) => { latest.current = next; onChange(next); };
  const patch = (key: keyof Branding, next: Branding[keyof Branding]) => change({...latest.current,[key]:next});
  const palette = value.colors;
  const safe = (key: keyof Branding["colors"]) => hex(palette[key]) ? palette[key] : DEFAULT_PLATFORM_SETTINGS.branding.colors[key];
  return <div className="brand-editor">
    <section className="brand-editor__section"><h3><ImagePlus size={18} aria-hidden="true"/>{t("1. Hình ảnh thương hiệu","1. Brand images")}</h3><p>{t("Chọn ảnh mới để xem trước. Ảnh chỉ được sử dụng sau khi bản nháp được áp dụng.", "Choose images to preview. They are only used after the draft is activated.")}</p><div className="brand-assets">{assets.map(([key,vi,en]) => <AssetEditor key={key} label={t(vi,en)} value={value[key]} original={DEFAULT_PLATFORM_SETTINGS.branding[key]} disabled={disabled} onChange={url => patch(key,url)}/>)}</div></section>
    <section className="brand-editor__section"><div className="brand-editor__heading"><h3><Palette size={18} aria-hidden="true"/>{t("2. Bảng màu thương hiệu","2. Brand palette")}</h3><button type="button" disabled={disabled} onClick={() => patch("colors",{...DEFAULT_PLATFORM_SETTINGS.branding.colors})}>{t("Khôi phục màu mặc định","Reset palette")}</button></div><div className="brand-colors">{colors.map(([key,vi,en]) => <div className="brand-color" key={key}><label>{t(vi,en)}<input type="color" aria-label={t(vi,en)+" "+t("chọn màu","color picker")} disabled={disabled} value={safe(key)} onChange={e => patch("colors",{...latest.current.colors,[key]:e.target.value.toUpperCase()})}/></label><input aria-label={t(vi,en)+" HEX"} disabled={disabled} value={palette[key]} pattern="#[0-9a-fA-F]{6}" maxLength={7} required onChange={e => patch("colors",{...latest.current.colors,[key]:e.target.value})}/></div>)}</div></section>
    <section className="brand-editor__section"><h3>{t("3. Tên và nội dung","3. Name and content")}</h3><label>{t("Tên thương hiệu","Brand name")}<input required disabled={disabled} value={value.name} onChange={e => patch("name",e.target.value)} maxLength={2000}/></label><div className="brand-text-grid">{(["vi","en"] as const).map(lang => <div key={lang}><strong>{lang === "vi" ? t("Tiếng Việt","Vietnamese") : t("Tiếng Anh","English")}</strong><label>{t("Tiêu đề trang chủ","Homepage title")}<input disabled={disabled} value={value.heroTitle[lang]} onChange={e => patch("heroTitle",{...latest.current.heroTitle,[lang]:e.target.value})} maxLength={2000}/></label><label>{t("Mô tả trang chủ","Homepage description")}<textarea disabled={disabled} value={value.heroDescription[lang]} onChange={e => patch("heroDescription",{...latest.current.heroDescription,[lang]:e.target.value})} rows={4} maxLength={2000}/></label></div>)}</div><div className="brand-text-grid"><label>{t("Email hỗ trợ","Support email")}<input type="email" disabled={disabled} value={value.supportEmail} onChange={e => patch("supportEmail",e.target.value)}/></label><label>{t("Liên kết hỗ trợ","Support link")}<input disabled={disabled} value={value.supportUrl} onChange={e => patch("supportUrl",e.target.value)}/></label></div></section>
    <section className="brand-editor__section"><h3>{t("4. Xem trước phối màu","4. Preview palette")}</h3><div className="brand-live-preview" style={{background:`linear-gradient(125deg,${safe("lavender")}44,${safe("mint")}44,${safe("pink")}44)`}}><div className="brand-live-preview__hero" style={{background:`linear-gradient(120deg,${safe("violet")},${safe("magenta")})`}}><strong>{value.heroTitle[locale]}</strong><span>{value.heroDescription[locale]}</span></div><div className="brand-live-preview__buttons"><span style={{background:safe("violet")}}>{t("Nút chính","Primary")}</span><span style={{background:safe("teal")}}>{t("Nút bổ trợ","Secondary")}</span></div></div><small>{t("Bản xem trước chỉ minh họa, chưa thay đổi cấu hình đang áp dụng.","Illustrative preview only; active settings are unchanged.")}</small></section>
  </div>;
}
