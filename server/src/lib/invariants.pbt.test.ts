import { expect, test } from "bun:test";
import fc from "fast-check";
import { foodGroups } from "@/features/inventory/fefo";
import {
  buildFavoriteShelves,
  summarizeInventory,
} from "@/features/inventory/inventory-selectors";
import { mergeDoorEvents, mergeTelemetrySamples } from "@/lib/parsers";
import type { DoorEvent, DoorEventStatus, Food, Sample } from "@/lib/types";

const CATEGORIES = [
  "Dairy",
  "Produce",
  "Meat",
  "Seafood",
  "Beverage",
  "Condiments",
  "Leftovers",
  "Bakery",
  "Snacks",
  "Other",
] as const;

const DOOR_STATUSES: readonly DoorEventStatus[] = [
  "CLOSING",
  "SUCCESS",
  "OBSTRUCTION_ERROR",
  "ABORTED",
  "TIMEOUT_ERROR",
  "FAULT_LOCKOUT",
  "CONTRADICTION_ERROR",
];

const EXPIRIES = [
  "2026-12-01",
  "2026-12-06",
  "2026-12-08",
  "2026-12-10",
  "2027-01-15",
  "",
] as const;

const NAMES = [
  { en: "Milk", th: "นม" },
  { en: "Whole Milk", th: "นม" },
  { en: "Tea", th: "ชา" },
  { en: "นมสด", th: "นมสด" },
  { en: "", th: "ไข่ไก่" },
  { en: "Butter", th: "" },
] as const;

const foodArb: fc.Arbitrary<Food> = fc
  .record({
    idx: fc.integer({ min: 0, max: 999_999 }),
    name: fc.constantFrom(...NAMES),
    expiry: fc.constantFrom(...EXPIRIES),
    category: fc.constantFrom(...CATEGORIES),
    hasPhoto: fc.boolean(),
  })
  .map(({ idx, name, expiry, category, hasPhoto }) => ({
    id: `item-${idx}`,
    nameEn: name.en,
    nameTh: name.th,
    expiry,
    category,
    adviceEn: "",
    adviceTh: "",
    hasPhoto,
  }));

const sampleArb: fc.Arbitrary<Sample> = fc.record({
  nodeId: fc.constantFrom("F0", "F1", "C0"),
  timeS: fc.integer({ min: 1_795_000_000, max: 1_795_010_000 }),
  temperature: fc.option(fc.integer({ min: -20, max: 40 }), { nil: null }),
  voc: fc.option(fc.integer({ min: 1, max: 500 }), { nil: null }),
  light: fc.option(fc.integer({ min: 0, max: 4095 }), { nil: null }),
});

const doorEventArb: fc.Arbitrary<DoorEvent> = fc.record({
  nodeId: fc.constantFrom("D0", "D1"),
  timestampS: fc.integer({ min: 1_795_000_000, max: 1_795_010_000 }),
  status: fc.constantFrom(...DOOR_STATUSES),
});

test("PBT: foodGroups preserves items, isolates categories/expiries, and orders FEFO", () => {
  fc.assert(
    fc.property(
      fc.uniqueArray(foodArb, { selector: (item) => item.id, maxLength: 40 }),
      (items) => {
        const groups = foodGroups(items);
        const flattened = groups.flat();
        expect(flattened).toHaveLength(items.length);
        expect(new Set(flattened.map((item) => item.id))).toEqual(
          new Set(items.map((item) => item.id)),
        );

        for (let i = 0; i < groups.length; i += 1) {
          const group = groups[i]!;
          expect(group.length).toBeGreaterThan(0);
          const first = group[0]!;
          for (const member of group) {
            expect(member.expiry).toBe(first.expiry);
            expect(member.category).toBe(first.category);
          }
          if (i > 0) {
            const prevKey = groups[i - 1]![0]!.expiry || "9999-99-99";
            const currKey = first.expiry || "9999-99-99";
            expect(prevKey.localeCompare(currKey)).toBeLessThanOrEqual(0);
          }
        }
      },
    ),
    { numRuns: 100 },
  );
});

test("PBT: buildFavoriteShelves accounts for every item in a starred category", () => {
  const nowS = 1_796_515_200;
  fc.assert(
    fc.property(
      fc.uniqueArray(foodArb, { selector: (item) => item.id, maxLength: 40 }),
      fc.constantFrom(...CATEGORIES),
      (items, starredCategory) => {
        const shelves = buildFavoriteShelves(
          items,
          { items: [], categories: [starredCategory] },
          nowS,
        );
        const expectedCount = items.filter(
          (item) => item.category === starredCategory,
        ).length;
        const shelf = shelves.find((s) => s.category === starredCategory);
        const actualCount =
          shelf?.entries.reduce((sum, entry) => sum + entry.count, 0) ?? 0;
        expect(actualCount).toBe(expectedCount);
      },
    ),
    { numRuns: 100 },
  );
});

test("PBT: mergeTelemetrySamples is idempotent, bounded, windowed, and sorted", () => {
  const nowS = 1_795_008_000;
  const minTimeS = Math.max(0, nowS - 3600);
  fc.assert(
    fc.property(
      fc.array(sampleArb, { maxLength: 60 }),
      fc.array(sampleArb, { maxLength: 60 }),
      (existing, incoming) => {
        const merged = mergeTelemetrySamples(existing, incoming, nowS);
        const reapplied = mergeTelemetrySamples(merged, incoming, nowS);
        expect(reapplied).toEqual(merged);
        expect(merged.length).toBeLessThanOrEqual(2000);

        const seen = new Set<string>();
        for (let i = 0; i < merged.length; i += 1) {
          const sample = merged[i]!;
          expect(sample.timeS).toBeGreaterThanOrEqual(minTimeS);
          const key = `${sample.nodeId}\0${sample.timeS}`;
          expect(seen.has(key)).toBe(false);
          seen.add(key);
          if (i > 0) {
            const prev = merged[i - 1]!;
            const order =
              prev.timeS - sample.timeS ||
              prev.nodeId.localeCompare(sample.nodeId);
            expect(order).toBeLessThan(0);
          }
        }
      },
    ),
    { numRuns: 100 },
  );
});

test("PBT: mergeDoorEvents is idempotent, bounded, deduplicated, and descending", () => {
  fc.assert(
    fc.property(
      fc.array(doorEventArb, { maxLength: 70 }),
      fc.array(doorEventArb, { maxLength: 70 }),
      (existing, incoming) => {
        const merged = mergeDoorEvents(existing, incoming);
        const reapplied = mergeDoorEvents(merged, incoming);
        expect(reapplied).toEqual(merged);
        expect(merged.length).toBeLessThanOrEqual(50);

        const seen = new Set<string>();
        for (let i = 0; i < merged.length; i += 1) {
          const event = merged[i]!;
          const key = `${event.nodeId}\0${event.timestampS}\0${event.status}`;
          expect(seen.has(key)).toBe(false);
          seen.add(key);
          if (i > 0) {
            const prev = merged[i - 1]!;
            expect(prev.timestampS).toBeGreaterThanOrEqual(event.timestampS);
          }
        }
      },
    ),
    { numRuns: 100 },
  );
});

test("PBT: summarizeInventory partitions items cleanly", () => {
  const nowS = 1_796_515_200;
  fc.assert(
    fc.property(fc.array(foodArb, { maxLength: 50 }), (items) => {
      const summary = summarizeInventory(items, nowS);
      expect(summary.total).toBe(items.length);
      expect(
        summary.expired + summary.soon + summary.fresh + summary.unknown,
      ).toBe(summary.total);
    }),
    { numRuns: 100 },
  );
});
