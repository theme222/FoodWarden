import { afterEach, expect, test } from "bun:test";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import axe from "axe-core";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { SWRConfig } from "swr";
import { ThemeLanguagePicker } from "@/features/account/ThemeLanguagePicker";
import { SignInPanel } from "@/features/auth/SignInPage";
import { DeviceUptime } from "@/features/devices/DeviceUptime";
import { FridgeSchematic } from "@/features/devices/FridgeSchematic";
import { summarizeDeviceHealth } from "@/features/devices/device-health";
import { Metrics } from "@/features/monitoring/Metrics";
import { GatewaySimulator } from "@/features/simulator/GatewaySimulator";
import { StatusAlert } from "@/components/status-alert";
import type { ColorTheme } from "@/lib/types";

const originalFetch = globalThis.fetch;

afterEach(() => {
  cleanup();
  localStorage.clear();
  globalThis.fetch = originalFetch;
});

test("ThemeLanguagePicker renders language and color palette selectors", () => {
  function ThemeProbe() {
    const [color, setColor] = useState<ColorTheme>("green");
    return (
      <ThemeLanguagePicker
        language="en"
        colorTheme={color}
        onLanguageChange={() => {}}
        onColorThemeChange={setColor}
      />
    );
  }

  render(<ThemeProbe />);
  expect(screen.getByRole("combobox", { name: "Language" })).toBeTruthy();
  expect(screen.getByRole("combobox", { name: "Color palette" })).toBeTruthy();
  expect(screen.queryByRole("combobox", { name: "Layout" })).toBeNull();
});

test("StatusAlert exposes accessible alert vs status semantic roles cleanly", () => {
  render(
    <div>
      <StatusAlert variant="destructive">High temp</StatusAlert>
      <StatusAlert variant="success">All devices online</StatusAlert>
    </div>,
  );
  expect(screen.getByRole("alert").textContent).toContain("High temp");
  expect(screen.getByRole("status").textContent).toContain(
    "All devices online",
  );
});

test("Metrics keeps temperature primary, leads with human verdicts for VOC/light, and toggles mobile collapse", () => {
  const now = 1_800_000_000;
  render(
    <MemoryRouter>
      <Metrics
        fridgeId="kitchen"
        now={now}
        failed={false}
        language="en"
        latest={{
          nodeId: "F0",
          timeS: now - 3600,
          temperature: 21.8,
          voc: 76,
          light: 248,
        }}
      />
    </MemoryRouter>,
  );

  expect(screen.getByText(/Last updated/)).toBeTruthy();
  const tempLink = screen.getByRole("link", { name: /Temperature/ });
  expect(tempLink.querySelector("strong")?.textContent).toBe("21.8 °C");
  const vocLink = screen.getByRole("link", { name: /Air quality/ });
  expect(vocLink.querySelector("strong")?.textContent).toBe("Smells fine");
  const lightLink = screen.getByRole("link", { name: /Fridge light/ });
  expect(lightLink.querySelector("strong")?.textContent).toBe("Light detected");

  const toggle = screen.getByRole("button", { name: /21\.8 °C · Too warm/ });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
});

test("Metrics collapsed mobile strip surfaces VOC and door alerts even when temperature is normal", () => {
  const now = 1_800_000_000;
  render(
    <MemoryRouter>
      <Metrics
        fridgeId="kitchen"
        now={now}
        failed={false}
        language="en"
        latest={{
          nodeId: "F0",
          timeS: now - 30,
          temperature: 4.2,
          voc: 310,
          light: 20,
        }}
        doorEvents={[
          {
            nodeId: "D0",
            timestampS: now - 15,
            status: "OBSTRUCTION_ERROR",
          },
        ]}
      />
    </MemoryRouter>,
  );

  const toggle = screen.getByRole("button", {
    name: /4\.2 °C · Possible spoilage · Last door event: Alert/,
  });
  expect(toggle.dataset.alert).toBe("true");
});

test("core UI components pass automated axe-core WCAG accessibility checks", async () => {
  const now = 1_800_000_000;
  const health = summarizeDeviceHealth(
    {
      receivedS: now - 10,
      gatewaySeenS: now - 10,
      nodes: [
        {
          id: "C0",
          reported: true,
          reportedS: now - 10,
          lastKnownS: now - 10,
        },
        {
          id: "F0",
          reported: true,
          reportedS: now - 40,
          lastKnownS: now - 40,
        },
        {
          id: "D0",
          reported: true,
          reportedS: now - 20,
          lastKnownS: now - 20,
        },
      ],
    },
    now,
  );
  const { container } = render(
    <MemoryRouter>
      <SignInPanel
        config={{ googleEnabled: true, devLoginEnabled: true }}
        language="en"
        signingIn={false}
        onGoogle={async () => {}}
        onDev={async () => {}}
      />
      <StatusAlert variant="destructive">High temp</StatusAlert>
      <ThemeLanguagePicker
        language="en"
        colorTheme="green"
        onLanguageChange={() => {}}
        onColorThemeChange={() => {}}
      />
      <Metrics
        fridgeId="kitchen"
        now={now}
        failed={false}
        language="en"
        latest={{
          nodeId: "F0",
          timeS: now - 30,
          temperature: 4.2,
          voc: 90,
          light: 20,
        }}
      />
      <FridgeSchematic
        summary={health}
        selectedId="C0"
        onSelect={() => {}}
        language="en"
      />
      <GatewaySimulator
        fridgeId="kitchen"
        gatewayToken="tok_test"
        language="en"
        defaultOpen
      />
    </MemoryRouter>,
  );

  const results = await axe.run(container, {
    rules: {
      "color-contrast": { enabled: false },
      "landmark-one-main": { enabled: false },
      "page-has-heading-one": { enabled: false },
      region: { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
});

test("DeviceUptime renders Statuspage bars, shows instant hover/click popover, and passes axe-core", async () => {
  const nowS = 1_800_000_000;
  const startS = nowS - 72 * 1200;
  const buckets = Array.from({ length: 72 }, (_, idx) =>
    idx === 71
      ? { online: 600, offline: 600, unknown: 0 }
      : { online: 1200, offline: 0, unknown: 0 },
  );
  const f0Buckets = Array.from({ length: 72 }, (_, idx) =>
    idx === 10
      ? { online: 1199, offline: 1, unknown: 0 }
      : { online: 1200, offline: 0, unknown: 0 },
  );
  globalThis.fetch = Object.assign(
    async () =>
      new Response(
        JSON.stringify({
          startS,
          endS: nowS,
          bucketS: 1200,
          nodes: [
            { id: "C0", buckets },
            { id: "F0", buckets: f0Buckets },
            {
              id: "D0",
              buckets: buckets.map(() => ({
                online: 1200,
                offline: 0,
                unknown: 0,
              })),
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    { preconnect: originalFetch.preconnect },
  );

  const { container } = render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <DeviceUptime fridgeId="kitchen" language="en" />
    </SWRConfig>,
  );

  expect(
    await screen.findByText("Interruptions detected in this period"),
  ).toBeTruthy();
  const c0Group = screen.getByRole("group", {
    name: "Camera and gateway (C0)",
  });
  const c0Bars = within(c0Group).getAllByRole("button");
  expect(c0Bars).toHaveLength(72);
  expect(container.querySelector("details")).toBeNull();
  // F0 has 1s offline out of 86,400s -> must NOT round up to 100% uptime.
  expect(container.textContent).toContain("99.9%");

  fireEvent.mouseEnter(c0Bars[71]!);
  const popover = screen.getByRole("status");
  expect(popover.textContent).toContain("Partial outage");
  expect(popover.textContent).toContain("Online 10m");
  expect(popover.textContent).toContain("Offline 10m");

  const results = await axe.run(container, {
    rules: {
      "color-contrast": { enabled: false },
      "landmark-one-main": { enabled: false },
      "page-has-heading-one": { enabled: false },
      region: { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
});

test("DeviceUptime supports iOS touch tap-to-open, tap-to-move, tap-again-to-close, outside dismiss, and desktop pin", async () => {
  const nowS = 1_800_000_000;
  const startS = nowS - 72 * 1200;
  const buckets = Array.from({ length: 72 }, (_, idx) =>
    idx === 71
      ? { online: 600, offline: 600, unknown: 0 }
      : { online: 1200, offline: 0, unknown: 0 },
  );
  globalThis.fetch = Object.assign(
    async () =>
      new Response(
        JSON.stringify({
          startS,
          endS: nowS,
          bucketS: 1200,
          nodes: [{ id: "C0", buckets }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    { preconnect: originalFetch.preconnect },
  );

  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <DeviceUptime fridgeId="kitchen-touch" language="en" />
    </SWRConfig>,
  );

  const c0Group = await screen.findByRole("group", {
    name: "Camera and gateway (C0)",
  });
  const bars = within(c0Group).getAllByRole("button");

  // Simulate iOS Safari touch tap sequence: pointerDown(touch) -> mouseEnter -> focus -> click.
  fireEvent.pointerDown(bars[71]!, { pointerType: "touch" });
  fireEvent.mouseEnter(bars[71]!);
  fireEvent.focus(bars[71]!);
  fireEvent.click(bars[71]!);
  expect(screen.getByRole("status").textContent).toContain("Partial outage");

  // Tapping another bar moves the popover cleanly.
  fireEvent.pointerDown(bars[0]!, { pointerType: "touch" });
  fireEvent.mouseEnter(bars[0]!);
  fireEvent.focus(bars[0]!);
  fireEvent.click(bars[0]!);
  expect(screen.getByRole("status").textContent).toContain("Operational");

  // Tapping the same bar again closes it even while focus remains on the button.
  fireEvent.pointerDown(bars[0]!, { pointerType: "touch" });
  fireEvent.click(bars[0]!);
  expect(screen.queryByRole("status")).toBeNull();

  // Tapping open -> tapping card heading (whitespace inside card) closes it.
  fireEvent.click(bars[71]!);
  expect(screen.getByRole("status")).toBeTruthy();
  fireEvent.pointerDown(
    screen.getByRole("heading", { name: "Connection history" }),
  );
  expect(screen.queryByRole("status")).toBeNull();

  // Desktop mouse hover + click pins the popover after mouseLeave.
  fireEvent.pointerEnter(bars[71]!, { pointerType: "mouse" });
  expect(screen.getByRole("status").textContent).toContain("Partial outage");
  fireEvent.click(bars[71]!);
  fireEvent.pointerLeave(bars[71]!, { pointerType: "mouse" });
  expect(screen.getByRole("status").textContent).toContain("Partial outage");
});
