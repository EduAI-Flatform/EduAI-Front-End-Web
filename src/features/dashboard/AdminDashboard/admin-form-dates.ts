export function toAdminDateTimeInput(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  const timestamp = date.getTime();
  if (!Number.isFinite(timestamp)) return "";
  const localTime = timestamp - date.getTimezoneOffset() * 60_000;
  return new Date(localTime).toISOString().slice(0, 16);
}
export function adminValidityLabel(startsAt: string, endsAt: string, t: (vi: string, en: string) => string): string | null {
  const now = Date.now();
  if (Date.parse(endsAt) <= now) return t("Đã hết hạn", "Expired");
  if (Date.parse(startsAt) > now) return t("Chưa đến ngày bắt đầu", "Scheduled");
  return null;
}
