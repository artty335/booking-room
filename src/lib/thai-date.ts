import { TIMEZONE } from "@/lib/booking-rules";

// "20 ธันวาคม 2569" — th-TH uses the Buddhist calendar by default.
export function thaiLongDate(date: Date): string {
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: TIMEZONE,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function thaiDateTime(date: Date): string {
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: TIMEZONE,
    dateStyle: "long",
    timeStyle: "medium",
  }).format(date);
}
