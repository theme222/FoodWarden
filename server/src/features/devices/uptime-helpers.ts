import { words } from "@/i18n/words";
import type { Language } from "@/lib/types";

export type Bucket = { online: number; offline: number; unknown: number };
export type MergedBucket = Bucket & {
  startIndex: number;
  bucketCount: number;
};

export type Uptime = {
  startS: number;
  endS: number;
  bucketS: number;
  earliestS?: number | null;
  latestActiveS?: number | null;
  nodes: { id: string; buckets: Bucket[] }[];
};

export type BucketStatus = "operational" | "partial" | "outage" | "nodata";

function isOptionalInteger(value: unknown): boolean {
  return value === undefined || value === null || Number.isSafeInteger(value);
}

export function readUptime(value: unknown): Uptime {
  if (typeof value !== "object" || !value)
    throw new Error("Invalid uptime response.");
  const report = value as Partial<Uptime>;
  const { startS, endS, bucketS, earliestS, latestActiveS, nodes } = report;
  if (
    !Number.isSafeInteger(startS) ||
    !Number.isSafeInteger(endS) ||
    !Number.isSafeInteger(bucketS) ||
    !isOptionalInteger(earliestS) ||
    !isOptionalInteger(latestActiveS) ||
    !Array.isArray(nodes) ||
    nodes.some(
      (node) =>
        typeof node?.id !== "string" ||
        !Array.isArray(node.buckets) ||
        node.buckets.length < 1 ||
        node.buckets.length > 120 ||
        node.buckets.some(
          (bucket) =>
            !bucket ||
            (["online", "offline", "unknown"] as const).some((key) => {
              const duration = bucket[key];
              return !Number.isSafeInteger(duration) || duration < 0;
            }),
        ),
    )
  ) {
    throw new Error("Invalid uptime response.");
  }
  return report as Uptime;
}

export function nodeTitle(id: string, language: Language): string {
  const t = words[language];
  if (id.startsWith("C")) return t.gateway;
  if (id.startsWith("F")) return t.fridgeSensor;
  if (id.startsWith("D")) return t.doorCloser;
  return t.otherDevice;
}

export function classifyBucket(bucket: Bucket): BucketStatus {
  if (bucket.online === 0 && bucket.offline === 0) return "nodata";
  if (bucket.offline === 0) return "operational";
  if (bucket.online === 0) return "outage";
  return "partial";
}

export function formatDuration(seconds: number, th: boolean): string {
  if (seconds <= 0) return th ? "0 นาที" : "0m";
  if (seconds < 60) return th ? "< 1 นาที" : "< 1m";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours === 0) return th ? `${minutes} นาที` : `${minutes}m`;
  if (minutes === 0) return th ? `${hours} ชม.` : `${hours}h`;
  return th ? `${hours} ชม. ${minutes} นาที` : `${hours}h ${minutes}m`;
}

export function formatUptimePercent(
  online: number,
  total: number,
  language: Language,
): string {
  if (total <= 0) return "";
  const ratio = online / total;
  const value =
    online < total ? Math.min(0.999, Math.floor(ratio * 1000) / 1000) : ratio;
  return new Intl.NumberFormat(language, {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value);
}

export function summarizeOverallStatus(
  nodes: Uptime["nodes"],
): "operational" | "degraded" | "collecting" {
  let hasMeasuredNode = false;
  let hasInterruption = false;
  for (const { buckets } of nodes) {
    const known = buckets.reduce((s, b) => s + b.online + b.offline, 0);
    if (known >= 60) hasMeasuredNode = true;
    if (buckets.some((b) => b.offline > 0)) hasInterruption = true;
  }
  if (!hasMeasuredNode) return "collecting";
  return hasInterruption ? "degraded" : "operational";
}

export function mergeBuckets(
  buckets: Bucket[],
  groupSize: number,
): MergedBucket[] {
  if (groupSize <= 1 || buckets.length <= groupSize) {
    return buckets.map((bucket, index) => ({
      ...bucket,
      startIndex: index,
      bucketCount: 1,
    }));
  }
  const merged: MergedBucket[] = [];
  for (let i = 0; i < buckets.length; i += groupSize) {
    let online = 0;
    let offline = 0;
    let unknown = 0;
    const end = Math.min(i + groupSize, buckets.length);
    for (let j = i; j < end; j++) {
      const bucket = buckets[j]!;
      online += bucket.online;
      offline += bucket.offline;
      unknown += bucket.unknown;
    }
    merged.push({
      online,
      offline,
      unknown,
      startIndex: i,
      bucketCount: end - i,
    });
  }
  return merged;
}
