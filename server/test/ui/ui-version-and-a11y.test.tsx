import { afterEach, expect, test } from "bun:test";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import axe from "axe-core";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { SWRConfig } from "swr";
import { ThemeLanguagePicker } from "@/features/account/ThemeLanguagePicker";
import { SignInPanel } from "@/features/auth/SignInPage";
import { Devices } from "@/features/devices/Devices";
import { DeviceUptime } from "@/features/devices/DeviceUptime";
import { FridgeSchematic } from "@/features/devices/FridgeSchematic";
import { summarizeDeviceHealth } from "@/features/devices/device-health";
import { Metrics } from "@/features/monitoring/Metrics";
import { GatewaySimulator } from "@/features/simulator/GatewaySimulator";
import { StatusAlert } from "@/components/status-alert";
import { words } from "@/i18n/words";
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

test("Metrics displays failure text alongside Retry even when stale latest readings exist", () => {
  const now = 1_800_000_000;
  render(
    <MemoryRouter>
      <Metrics
        fridgeId="kitchen"
        latest={{
          nodeId: "F0",
          timeS: now - 30,
          temperature: 4.5,
          voc: 110,
          light: 5,
        }}
        now={now}
        language="en"
        failed
        onRetry={() => {}}
      />
    </MemoryRouter>,
  );

  expect(screen.getByText(words.en.failed, { exact: false })).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Retry latest readings" }),
  ).toBeTruthy();
});

test("DeviceUptime shows exact remaining duration on uneven compact mobile merged bars", async () => {
  const originalMatchMedia = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches: query === "(max-width: 639px)",
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;

  try {
    const nowS = 1_800_000_000;
    const bucketS = 3600;
    const startS = nowS - 50 * bucketS;
    const buckets = Array.from({ length: 50 }, () => ({
      online: bucketS,
      offline: 0,
      unknown: 0,
    }));
    globalThis.fetch = Object.assign(
      async () =>
        new Response(
          JSON.stringify({
            startS,
            endS: nowS,
            bucketS,
            nodes: [{ id: "C0", buckets }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      { preconnect: originalFetch.preconnect },
    );

    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <DeviceUptime fridgeId="kitchen-uneven" language="en" />
      </SWRConfig>,
    );

    const c0Group = await screen.findByRole("group", {
      name: "Camera and gateway (C0)",
    });
    const bars = within(c0Group).getAllByRole("button");
    expect(bars).toHaveLength(17);

    fireEvent.click(bars[16]!);
    const popover = await waitFor(() => screen.getByRole("status"));
    expect(popover.textContent).toContain("Online 2h");
    expect(popover.textContent).not.toContain("Online 3h");
  } finally {
    window.matchMedia = originalMatchMedia;
  }
});

test("Devices counts degraded + missing nodes together and collapses initial node on first schematic tap", () => {
  const now = Math.floor(Date.now() / 1000);
  const { container } = render(
    <MemoryRouter>
      <Devices
        heartbeat={{
          gatewaySeenS: now,
          receivedS: now,
          nodes: [
            { id: "C0", reported: true, reportedS: now, lastKnownS: now },
            {
              id: "F0",
              reported: true,
              reportedS: now - 900,
              lastKnownS: now - 900,
            },
            { id: "D0", reported: false, reportedS: null, lastKnownS: null },
          ],
        }}
        doorEvents={[]}
        error={false}
        language="en"
      />
    </MemoryRouter>,
  );

  expect(screen.getByRole("alert").textContent).toContain(
    "2 device(s) need attention",
  );
  const details = container.querySelector("details")!;
  details.open = true;
  const f0Chip = within(details).getByRole("button", { name: /^F0 ·/ });
  expect(f0Chip.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(f0Chip);
  expect(f0Chip.getAttribute("aria-pressed")).toBe("false");
});

test("DeviceUptime supports < > historical navigation, Last active shortcut, and continuous bar hover", async () => {
  const nowS = Math.floor(Date.now() / 1000);
  const bucketS = 1200;
  const windowS = 72 * bucketS;
  const activeS = nowS - 4 * windowS;
  const earliestS = nowS - 6 * windowS;
  const requestedUrls: string[] = [];

  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      const parsed = new URL(url, "http://localhost");
      const endParam = parsed.searchParams.get("end");
      const endS = endParam ? Number(endParam) : nowS;
      const startS = endS - windowS;
      const isHistorical = endParam !== null;
      const buckets = Array.from({ length: 72 }, () =>
        isHistorical
          ? { online: bucketS, offline: 0, unknown: 0 }
          : { online: 0, offline: bucketS, unknown: 0 },
      );
      return new Response(
        JSON.stringify({
          startS,
          endS,
          bucketS,
          earliestS,
          latestActiveS: activeS,
          nodes: [{ id: "C0", buckets }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
    { preconnect: originalFetch.preconnect },
  );

  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <DeviceUptime fridgeId="kitchen-nav" language="en" />
    </SWRConfig>,
  );

  // "Last active" shortcut appears because live window has 0% online and latestActiveS is older.
  const lastActiveBtn = await screen.findByRole("button", {
    name: "Last active",
  });
  const nextBtn = screen.getByRole("button", { name: "Next period" });
  expect((nextBtn as HTMLButtonElement).disabled).toBe(true);

  // Clicking "Last active" loads historical window via ?end= and shows "Now" reset button.
  fireEvent.click(lastActiveBtn);
  await screen.findByRole("button", { name: "Now" });
  expect(requestedUrls.some((u) => u.includes("end="))).toBe(true);
  expect(
    (screen.getByRole("button", { name: "Next period" }) as HTMLButtonElement)
      .disabled,
  ).toBe(false);

  // Clicking "<" (Previous period) shifts back another window.
  const countBeforePrev = requestedUrls.length;
  fireEvent.click(screen.getByRole("button", { name: "Previous period" }));
  await waitFor(() =>
    expect(requestedUrls.length).toBeGreaterThan(countBeforePrev),
  );
  const c0Group = await screen.findByRole("group", {
    name: "Camera and gateway (C0)",
  });

  // Moving between bars within 60ms keeps the status popover mounted cleanly without flicker.
  const bars = within(c0Group).getAllByRole("button");
  fireEvent.pointerEnter(bars[10]!, { pointerType: "mouse" });
  const statusEl = screen.getByRole("status");
  expect(statusEl.textContent).toContain("Operational");
  fireEvent.pointerLeave(bars[10]!, { pointerType: "mouse" });
  fireEvent.pointerEnter(bars[11]!, { pointerType: "mouse" });
  expect(screen.getByRole("status")).toBe(statusEl);

  // Clicking "Now" returns to live view.
  fireEvent.click(screen.getByRole("button", { name: "Now" }));
  await screen.findByRole("button", { name: "Last active" });

  // Selecting "6h" requests ?range=6h.
  fireEvent.click(screen.getByRole("button", { name: "6h" }));
  await waitFor(() =>
    expect(requestedUrls.some((u) => u.includes("range=6h"))).toBe(true),
  );
});
