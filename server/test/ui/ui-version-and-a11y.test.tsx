import { afterEach, expect, test } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { ThemeLanguagePicker } from "@/features/account/ThemeLanguagePicker";
import { SignInPanel } from "@/features/auth/SignInPage";
import { FridgeSchematic } from "@/features/devices/FridgeSchematic";
import { summarizeDeviceHealth } from "@/features/devices/device-health";
import { Metrics } from "@/features/monitoring/Metrics";
import { GatewaySimulator } from "@/features/simulator/GatewaySimulator";
import { StatusAlert } from "@/components/status-alert";
import type { ColorTheme } from "@/lib/types";

afterEach(() => {
  cleanup();
  localStorage.clear();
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
