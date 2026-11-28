import { afterEach, expect, test } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { ThemeLanguagePicker } from "@/features/account/ThemeLanguagePicker";
import { Metrics } from "@/features/monitoring/Metrics";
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
  expect(toggle.className).toContain("sensor-toggle-alert");
});
