import type { Language } from "./types";

function locale(language: Language): string {
  return language === "th" ? "th-TH-u-ca-buddhist" : "en-GB";
}

export function expiryLabel(value: string, language: Language): string {
  const date = new Date(value + "T00:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return "—";
  }
  return new Intl.DateTimeFormat(locale(language), {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

export function localTimestamp(timeS: number, language: Language): string {
  return new Intl.DateTimeFormat(locale(language), {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Asia/Bangkok",
  }).format(new Date(timeS * 1000));
}
