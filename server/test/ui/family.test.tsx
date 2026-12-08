import { afterEach, test, expect, spyOn } from "bun:test";
import {
  cleanup,
  render,
  renderHook,
  screen,
  waitFor,
  fireEvent,
  act,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig, useSWRConfig } from "swr";
import { MemoryRouter } from "react-router-dom";
import { ConfirmationProvider } from "@/components/confirmation";
import { Inventory } from "@/features/inventory/Inventory";
import { LineConnection } from "@/features/line/LineConnection";
import { GatewaySimulator } from "@/features/simulator/GatewaySimulator";
import type { Food } from "@/lib/types";
const originalFetch = globalThis.fetch;
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
  globalThis.fetch = originalFetch;
});
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
test("LINE pairing shows direct-chat instructions, updates connection status and confirms disconnect", async () => {
  let linked = false;
  const mutations: string[] = [];
  let refresh: () => Promise<unknown> = async () => {};
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (method !== "GET") mutations.push(method + " " + url);
      if (url.endsWith("/pair"))
        return json({
          code: "FW-ABCD-EFGH",
          expires_at_s: Math.floor(Date.now() / 1000) + 600,
        });
      if (method === "DELETE") {
        linked = false;
        return json({ ok: true });
      }
      if (url.endsWith("/test")) return json({ queued: true }, 202);
      return json({
        linked,
        ready: true,
        friend_url: "https://line.me/R/ti/p/%40foodwarden",
      });
    },
    { preconnect: originalFetch.preconnect },
  );
  function Probe() {
    const { mutate } = useSWRConfig();
    refresh = () => mutate("/api/me/line");
    return <LineConnection language="en" />;
  }
  function renderConnection() {
    return render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <ConfirmationProvider language="en">
          <MemoryRouter>
            <Probe />
          </MemoryRouter>
        </ConfirmationProvider>
      </SWRConfig>,
    );
  }
  renderConnection();
  const user = userEvent.setup({ document });
  await user.click(
    await screen.findByRole("button", { name: "Create connection code" }),
  );
  expect(await screen.findByText("FW-ABCD-EFGH")).toBeTruthy();
  expect(
    screen.getByText("Send personal codes in a direct chat, never in a group."),
  ).toBeTruthy();
  expect(screen.getByTitle("Scan to add FoodWarden")).toBeTruthy();
  cleanup();
  renderConnection();
  expect(await screen.findByText("FW-ABCD-EFGH")).toBeTruthy();
  expect(
    mutations.filter((value) => value === "POST /api/me/line/pair"),
  ).toHaveLength(1);
  linked = true;
  await act(async () => {
    await refresh();
  });
  expect(
    sessionStorage.getItem("foodwarden_line_pair:/api/me/line"),
  ).toBeNull();
  await user.click(await screen.findByRole("button", { name: "Disconnect" }));
  expect(screen.getByRole("alertdialog")).toBeTruthy();
  expect(mutations.some((value) => value.startsWith("DELETE"))).toBe(false);
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await user.click(screen.getByRole("button", { name: "Send test" }));
  expect(mutations).toContain("POST /api/me/line/test");
  expect(
    screen.queryByRole("button", { name: "Send live alert now" }),
  ).toBeNull();
});

test("Family LINE sends live alert from real telemetry and handles normal 409 cleanly", async () => {
  const calls: string[] = [];
  let alertStatus = 202;
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (method !== "GET") calls.push(method + " " + url);
      if (url.endsWith("/alert-now")) {
        return alertStatus === 202
          ? json({ queued: false, status: "accepted" }, 202)
          : json({ error: "CONFLICT", message: "No active alert" }, 409);
      }
      return json({
        linked: true,
        kind: "group",
        ready: true,
        friend_url: "https://line.me/R/ti/p/%40foodwarden",
      });
    },
    { preconnect: originalFetch.preconnect },
  );

  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <ConfirmationProvider language="en">
        <MemoryRouter>
          <LineConnection
            language="en"
            fridgeId="kitchen"
            fridgeName="Kitchen"
          />
        </MemoryRouter>
      </ConfirmationProvider>
    </SWRConfig>,
  );

  const user = userEvent.setup({ document });
  const btn = await screen.findByRole("button", {
    name: "Send live alert now",
  });
  await user.click(btn);
  expect(calls).toContain("POST /api/fridges/kitchen/line/alert-now");

  alertStatus = 409;
  await user.click(btn);
  expect(
    await screen.findByText(
      "Current temperature and air quality are normal — no active alert to send.",
    ),
  ).toBeTruthy();
});
const food: Food = {
  id: "milk",
  nameEn: "Milk",
  nameTh: "นม",
  expiry: "2030-01-01",
  category: "Dairy",
  adviceEn: "",
  adviceTh: "",
  hasPhoto: false,
};
test("inventory search, private favorites and bulk removal use real scoped endpoints", async () => {
  const calls: string[] = [];
  let favorite = false;
  let reloads = 0;
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      calls.push(method + " " + url);
      if (method === "PUT" && url.endsWith("/favorites/milk")) {
        favorite = true;
        return json({ ok: true });
      }
      if (method === "DELETE") return json({ ok: true });
      return json({
        items: favorite
          ? [
              {
                item_key: "a".repeat(64),
                name_th: "นม",
                name_en: "Milk",
                category: "Dairy",
                count: 1,
              },
            ]
          : [],
        categories: [],
        category_counts: { Dairy: 1 },
      });
    },
    { preconnect: originalFetch.preconnect },
  );
  render(
    <MemoryRouter>
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <ConfirmationProvider language="en">
          <Inventory
            fridgeId="kitchen"
            language="en"
            items={[
              food,
              {
                ...food,
                id: "apple",
                nameEn: "Apple",
                nameTh: "แอปเปิล",
                category: "Produce",
              },
            ]}
            onChanged={() => reloads++}
          />
        </ConfirmationProvider>
      </SWRConfig>
    </MemoryRouter>,
  );
  const user = userEvent.setup({ document });
  await waitFor(() =>
    expect(
      (
        screen.getByRole("button", {
          name: "Favorite: Milk",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false),
  );
  await user.click(screen.getByRole("button", { name: "Favorite: Milk" }));
  await waitFor(() => {
    expect(
      screen.getByRole("button", { name: "Favorite: Milk", pressed: true }),
    ).toBeTruthy();
  });
  fireEvent.change(screen.getByRole("searchbox", { name: "Search food" }), {
    target: { value: "Milk" },
  });
  expect(screen.queryByText("Apple")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Select" }));
  await user.click(
    screen.getByRole("button", { name: "Select all visible food" }),
  );
  await user.click(screen.getByRole("button", { name: "Take out" }));
  expect(calls.some((value) => value.startsWith("DELETE"))).toBe(false);
  await user.click(screen.getByRole("button", { name: /^Take out$/ }));
  await waitFor(() => expect(reloads).toBe(1));
  expect(calls).toContain("DELETE /api/fridges/kitchen/inventory/milk");
  expect(calls).not.toContain("DELETE /api/fridges/kitchen/inventory/apple");
});

test("charts keep sensor histories separate, support pagination page jump, and show the selected metric", async () => {
  const { Charts } = await import("@/features/monitoring/Charts");
  const urls: string[] = [];
  const now = Math.floor(Date.now() / 1000);
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      if (url.includes("mode=page")) {
        const parsed = new URL(url, "http://localhost");
        const node = parsed.searchParams.get("node");
        const page = Number(parsed.searchParams.get("page") ?? "1");
        if (node === "F1") {
          return json({
            samples: [
              {
                node_id: "F1",
                timestamp_s: now,
                temp_celsius: 20,
                voc_index: 250,
                light_ldr: 200,
              },
            ],
            total: 1,
            page: 1,
            pageSize: 10,
            totalPages: 1,
          });
        }
        return json({
          samples:
            page === 2
              ? [
                  {
                    node_id: "F0",
                    timestamp_s: now - 60,
                    temp_celsius: 4,
                    voc_index: 100,
                    light_ldr: 10,
                  },
                ]
              : [
                  {
                    node_id: "F0",
                    timestamp_s: now - 30,
                    temp_celsius: 6,
                    voc_index: 120,
                    light_ldr: 20,
                  },
                ],
          total: 25,
          page,
          pageSize: 10,
          totalPages: 3,
        });
      }
      return json({
        samples: [
          {
            node_id: "F0",
            timestamp_s: now - 60,
            temp_celsius: 4,
            voc_index: 100,
            light_ldr: 10,
          },
          {
            node_id: "F0",
            timestamp_s: now - 30,
            temp_celsius: 6,
            voc_index: 120,
            light_ldr: 20,
          },
          {
            node_id: "F1",
            timestamp_s: now,
            temp_celsius: 20,
            voc_index: 250,
            light_ldr: 200,
          },
        ],
      });
    },
    { preconnect: originalFetch.preconnect },
  );
  const { container } = render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <MemoryRouter>
        <Charts
          fridgeId="kitchen"
          language="en"
          latest={{
            nodeId: "F1",
            timeS: now,
            temperature: 20,
            voc: 250,
            light: 200,
          }}
        />
      </MemoryRouter>
    </SWRConfig>,
  );
  const user = userEvent.setup({ document });
  const sensor = await screen.findByRole("combobox", { name: "Sensor" });
  await waitFor(() =>
    expect(
      container.querySelector('[data-slot="table"] tbody')?.textContent,
    ).toContain("20"),
  );
  expect(urls.some((url) => url.includes("mode=page"))).toBe(false);
  await user.click(sensor);
  await user.click(await screen.findByRole("option", { name: "F0" }));
  await waitFor(() =>
    expect(
      container.querySelector('[data-slot="table"] tbody')?.textContent,
    ).toContain("6"),
  );
  expect(urls.some((url) => url.includes("mode=page"))).toBe(false);
  await user.click(screen.getByText("Readings table"));
  await waitFor(() =>
    expect(urls.some((url) => url.includes("mode=page"))).toBe(true),
  );
  const pageInput = await screen.findByRole("textbox", {
    name: "Current page",
  });
  fireEvent.change(pageInput, { target: { value: "2" } });
  fireEvent.keyDown(pageInput, { key: "Enter" });
  await waitFor(() =>
    expect(
      urls.some((url) => url.includes("mode=page") && url.includes("page=2")),
    ).toBe(true),
  );
  await waitFor(() =>
    expect(
      container.querySelector('[data-slot="table"] tbody')?.textContent,
    ).toContain("4"),
  );
  await user.click(screen.getByRole("checkbox", { name: "Light" }));
  expect(
    (screen.getByRole("checkbox", { name: "Temperature" }) as HTMLInputElement)
      .checked,
  ).toBe(true);
  expect(
    container.querySelector('[data-slot="table"] th:last-child')?.textContent,
  ).toBe("Light (LDR)");
  await user.click(screen.getByRole("checkbox", { name: "Temperature" }));
  expect(container.textContent).not.toContain("Temperature (°C)");
  await user.click(screen.getByRole("button", { name: "7d" }));
  await waitFor(() =>
    expect(urls.some((url) => url.endsWith("range=7d"))).toBe(true),
  );
  await user.click(screen.getByRole("button", { name: "All" }));
  await waitFor(() =>
    expect(urls.some((url) => url.endsWith("range=all"))).toBe(true),
  );
});

test("private account preferences save selected values and favorite changes stay scoped", async () => {
  const { MyAccount } = await import("@/features/account/MyAccount");
  const { FridgeFavorites } =
    await import("@/features/inventory/FridgeFavorites");
  const changes: { url: string; method: string; body: unknown }[] = [];
  let preferences = {
    morning_enabled: true,
    morning_time: "07:30",
    inst_obstruct: true,
    inst_warm: true,
    inst_spoil: true,
  };
  let categories: string[] = [];
  let items = [
    {
      item_key: "b".repeat(64),
      name_th: "นม",
      name_en: "Milk",
      category: "Dairy",
      count: 0,
    },
  ];
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body: unknown = init?.body
        ? JSON.parse(String(init.body))
        : undefined;
      if (method !== "GET") changes.push({ url, method, body });
      if (method === "PATCH") {
        preferences = {
          ...preferences,
          ...(body as Partial<typeof preferences>),
        };
        return json({ ok: true });
      }
      if (method === "PUT") {
        categories = (body as { categories: string[] }).categories;
        return json({ ok: true });
      }
      if (method === "DELETE") {
        items = [];
        return json({ ok: true });
      }
      if (url.endsWith("/line"))
        return json({
          linked: true,
          ready: true,
          friend_url: null,
          ...preferences,
        });
      return json({ items, categories, category_counts: { Dairy: 0 } });
    },
    { preconnect: originalFetch.preconnect },
  );
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <ConfirmationProvider language="en">
        <MemoryRouter>
          <MyAccount language="en" />
        </MemoryRouter>
        <FridgeFavorites fridgeId="kitchen" language="en" />
      </ConfirmationProvider>
    </SWRConfig>,
  );
  const user = userEvent.setup({ document });
  const warm = await screen.findByRole("checkbox", {
    name: "The fridge gets too warm",
  });
  await waitFor(() =>
    expect(warm.getAttribute("aria-disabled")).not.toBe("true"),
  );
  await user.click(warm);
  fireEvent.change(screen.getByLabelText("Time (Asia/Bangkok)"), {
    target: { value: "08:15" },
  });
  await user.click(screen.getByRole("button", { name: "Save preferences" }));
  await waitFor(() =>
    expect(changes.find((change) => change.method === "PATCH")?.body).toEqual({
      morning_enabled: true,
      morning_time: "08:15",
      inst_obstruct: true,
      inst_warm: false,
      inst_spoil: true,
    }),
  );
  await user.click(await screen.findByText("Favorite food types"));
  await user.click(await screen.findByRole("button", { name: "Dairy (0)" }));
  expect(changes.find((change) => change.method === "PUT")).toEqual({
    url: "/api/fridges/kitchen/favorites/categories",
    method: "PUT",
    body: { categories: ["Dairy"] },
  });
  const remove = screen.getByRole("button", { name: "Remove favorite Milk" });
  await waitFor(() =>
    expect((remove as HTMLButtonElement).disabled).toBe(false),
  );
  await user.click(remove);
  await waitFor(() => expect(screen.queryByText("Milk")).toBeNull());
  expect(changes.find((change) => change.method === "DELETE")?.url).toBe(
    "/api/fridges/kitchen/favorites/" + "b".repeat(64),
  );
});

test("bulk editing patches only supplied fields and preserves failed items for retry", async () => {
  const patches: { url: string; body: unknown }[] = [];
  let reloads = 0;
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === "PATCH") {
        patches.push({ url, body: JSON.parse(String(init.body)) });
        return json(
          { ok: !url.endsWith("/apple") },
          url.endsWith("/apple") ? 500 : 200,
        );
      }
      return json({ items: [], categories: [], category_counts: {} });
    },
    { preconnect: originalFetch.preconnect },
  );
  render(
    <MemoryRouter>
      <SWRConfig value={{ provider: () => new Map() }}>
        <ConfirmationProvider language="en">
          <Inventory
            fridgeId="kitchen"
            language="en"
            items={[
              food,
              { ...food, id: "apple", nameEn: "Apple", nameTh: "แอปเปิล" },
            ]}
            onChanged={() => reloads++}
          />
        </ConfirmationProvider>
      </SWRConfig>
    </MemoryRouter>,
  );
  const user = userEvent.setup({ document });
  await user.click(screen.getByRole("button", { name: "Select" }));
  await user.click(
    screen.getByRole("button", { name: "Select all visible food" }),
  );
  await user.click(screen.getByRole("button", { name: "Edit" }));
  const dialog = within(screen.getByRole("dialog"));
  await user.click(dialog.getByRole("combobox", { name: "Food type" }));
  await user.click(await screen.findByRole("option", { name: "Meat" }));
  await user.click(dialog.getByRole("button", { name: "Save" }));
  await dialog.findByText("Edit 1 pieces");
  expect(
    dialog.getByRole("combobox", { name: "Food type" }).textContent,
  ).toContain("Meat");
  await user.keyboard("{Escape}");
  await screen.findByText("1 selected");
  expect(reloads).toBe(1);
  expect(patches).toHaveLength(2);
  expect(
    patches.every(
      (patch) => JSON.stringify(patch.body) === '{"category":"Meat"}',
    ),
  ).toBe(true);
  expect(
    screen.getByRole("checkbox", { name: "Select Apple", checked: true }),
  ).toBeTruthy();
  expect(
    screen.getByRole("checkbox", { name: "Select Milk", checked: false }),
  ).toBeTruthy();
});

test("GatewaySimulator flag toggles panel and posts telemetry, door events, and device status with gateway Bearer token", async () => {
  const user = userEvent.setup({ document });
  const calls: Array<{
    url: string;
    method: string;
    auth: string | null;
    credentials: RequestCredentials | undefined;
    body: unknown;
  }> = [];

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    const headers = new Headers(init?.headers);
    const bodyText = typeof init?.body === "string" ? init.body : "";
    calls.push({
      url,
      method: init?.method ?? "GET",
      auth: headers.get("Authorization"),
      credentials: init?.credentials,
      body: bodyText ? JSON.parse(bodyText) : null,
    });
    return new Response(JSON.stringify({ ok: true, accepted: 1 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as unknown as typeof fetch;

  const { container } = render(
    <GatewaySimulator
      fridgeId="fridge_sim_1"
      gatewayToken="tok_secret_sim"
      language="en"
    />,
  );

  expect(screen.queryByRole("button", { name: "Send Telemetry" })).toBeNull();

  await user.click(
    screen.getByRole("button", { name: "Enable Gateway Simulator" }),
  );
  expect(localStorage.getItem("foodwarden_gateway_sim")).toBe("1");

  await user.click(screen.getByRole("button", { name: "Send Telemetry" }));
  await screen.findByText(/200 POST \/api\/telemetry(?!\?)/);

  const telemetryDetails = container.querySelector("details");
  if (telemetryDetails) telemetryDetails.open = true;
  await user.click(
    screen.getByRole("checkbox", { name: /Bypass LINE alert cooldown/i }),
  );
  await user.click(screen.getByRole("button", { name: /15m sustained/i }));
  await user.click(screen.getByRole("button", { name: "Send Telemetry" }));
  await screen.findByText(/200 POST \/api\/telemetry\?bypass_cooldown=1/);

  await user.click(screen.getByRole("tab", { name: "Door" }));
  await user.click(screen.getByRole("button", { name: "Send Door Event" }));
  await screen.findByText(/200 POST \/api\/door_events(?!\?)/);

  await user.click(screen.getByRole("tab", { name: "Devices" }));
  await user.click(screen.getByRole("button", { name: "Send Device Status" }));
  await screen.findByText(/200 POST \/api\/status/);

  expect(calls.length).toBe(4);
  expect(calls[0]).toMatchObject({
    url: "/api/telemetry",
    method: "POST",
    auth: "Bearer tok_secret_sim",
    credentials: "same-origin",
  });
  expect(calls[1]).toMatchObject({
    url: "/api/telemetry?bypass_cooldown=1",
    method: "POST",
    auth: "Bearer tok_secret_sim",
    credentials: "same-origin",
  });
  expect(
    (calls[1]?.body as { samples?: unknown[] } | null)?.samples?.length,
  ).toBe(4);
  expect(calls[2]).toMatchObject({
    url: "/api/door_events",
    method: "POST",
    auth: "Bearer tok_secret_sim",
    credentials: "same-origin",
  });
  expect(calls[3]).toMatchObject({
    url: "/api/status",
    method: "POST",
    auth: "Bearer tok_secret_sim",
    credentials: "same-origin",
  });
});

test("AddFood starts photo-first, auto-fills via AI analyze, allows editing, and saves", async () => {
  const { AddFood } = await import("@/features/inventory/AddFood");
  const requests: { url: string; body: Record<string, unknown> }[] = [];
  let added = 0;

  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body =
        typeof init?.body === "string"
          ? (JSON.parse(init.body) as Record<string, unknown>)
          : {};
      requests.push({ url, body });
      if (url.endsWith("/inventory/analyze")) {
        return json({
          name_th: "โยเกิร์ตธรรมชาติ",
          name_en: "Plain Yogurt",
          category: "Dairy",
          category_th: "นมและผลิตภัณฑ์นม",
          estimated_shelf_life_days: 7,
          estimated_expiry_date: "2027-02-01",
          storage_recommendation_th: "แช่เย็น 2-4°C",
          storage_recommendation_en: "Keep chilled at 2-4°C",
          confidence: 0.94,
          unit_count: 1,
        });
      }
      return json({ item_id: body.item_id ?? "id" }, 201);
    },
    { preconnect: originalFetch.preconnect },
  );

  render(
    <MemoryRouter>
      <AddFood
        fridgeId="kitchen"
        language="en"
        onAdded={() => {
          added++;
        }}
        preparePhoto={async () => "ZmFrZS1qcGVn"}
      />
    </MemoryRouter>,
  );

  expect(screen.getByText("Start with a photo of your food")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Enter manually without photo" }),
  ).toBeTruthy();

  const user = userEvent.setup({ document });
  await user.click(screen.getByRole("button", { name: "Choose photo" }));
  const fileInput = document.querySelector('input[type="file"]')!;
  const file = new File([new Uint8Array([1, 2, 3])], "yogurt.jpg", {
    type: "image/jpeg",
  });
  fireEvent.change(fileInput, { target: { files: [file] } });

  const analyzeBtn = await screen.findByRole("button", {
    name: "Analyze with AI",
  });
  await user.click(analyzeBtn);

  await waitFor(() =>
    expect(
      requests.some((r) => r.url === "/api/fridges/kitchen/inventory/analyze"),
    ).toBe(true),
  );
  const nameInput = (await screen.findByLabelText(
    "Food name",
  )) as HTMLInputElement;
  expect(nameInput.value).toBe("Plain Yogurt");
  expect((screen.getByLabelText("Expires") as HTMLInputElement).value).toBe(
    "2027-02-01",
  );
  expect(screen.getByText(/Keep chilled at 2-4°C/)).toBeTruthy();

  fireEvent.change(nameInput, { target: { value: "Greek Yogurt" } });
  await user.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() =>
    expect(
      requests.some((r) => r.url === "/api/fridges/kitchen/inventory"),
    ).toBe(true),
  );
  const saveCall = requests.find(
    (r) => r.url === "/api/fridges/kitchen/inventory",
  )!;
  expect(saveCall.body.name).toBe("Greek Yogurt");
  expect(saveCall.body.name_en).toBe("Greek Yogurt");
  expect(saveCall.body.jpeg_base64).toBe("ZmFrZS1qcGVn");
  expect(saveCall.body.storage_recommendation_en).toBe("Keep chilled at 2-4°C");
  expect(added).toBe(1);
});

test("MemberSettings switches member role inline and locks the last owner", async () => {
  const { Settings } = await import("@/features/settings/Settings");
  let members: { email: string; role: "owner" | "member" }[] = [
    { email: "owner1@example.com", role: "owner" },
    { email: "owner2@example.com", role: "owner" },
  ];
  const calls: { url: string; method: string; body: unknown }[] = [];
  let fridgesChanged = 0;

  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body: unknown = init?.body
        ? JSON.parse(String(init.body))
        : undefined;
      if (method !== "GET") calls.push({ url, method, body });
      if (method === "POST" && url.endsWith("/members")) {
        const next = body as { email: string; role: "owner" | "member" };
        members = members.map((entry) =>
          entry.email === next.email ? { ...entry, role: next.role } : entry,
        );
        return json({ ok: true, ...next }, 201);
      }
      if (url.endsWith("/line")) {
        return json({ linked: false, ready: true, friend_url: null });
      }
      return json({
        id: "kitchen",
        name: "Kitchen",
        has_gemini_api_key: false,
        line_target_id: null,
        gateway_token: "tok_test",
        nodes: [],
        members,
      });
    },
    { preconnect: originalFetch.preconnect },
  );

  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <ConfirmationProvider language="en">
        <MemoryRouter>
          <Settings
            fridgeId="kitchen"
            language="en"
            onFridgesChanged={() => {
              fridgesChanged++;
            }}
          />
        </MemoryRouter>
      </ConfirmationProvider>
    </SWRConfig>,
  );

  const owner2Select = await screen.findByRole("combobox", {
    name: "Role for owner2@example.com",
  });
  const owner1Select = screen.getByRole("combobox", {
    name: "Role for owner1@example.com",
  });
  expect(owner1Select.hasAttribute("data-disabled")).toBe(false);
  expect(owner2Select.hasAttribute("data-disabled")).toBe(false);

  const user = userEvent.setup({ document });
  await user.click(owner2Select);
  await user.click(await screen.findByRole("option", { name: "Member" }));

  await waitFor(() =>
    expect(calls).toContainEqual({
      url: "/api/fridges/kitchen/members",
      method: "POST",
      body: { email: "owner2@example.com", role: "member" },
    }),
  );
  expect(fridgesChanged).toBe(1);

  await waitFor(() =>
    expect(
      screen
        .getByRole("combobox", { name: "Role for owner1@example.com" })
        .hasAttribute("data-disabled"),
    ).toBe(true),
  );
  const removeButtons = screen.getAllByRole("button", { name: "Remove" });
  expect((removeButtons[0] as HTMLButtonElement).disabled).toBe(true);
  expect((removeButtons[1] as HTMLButtonElement).disabled).toBe(false);
});

test("PageErrorBoundary recovers when resetKey changes without remounting", async () => {
  const { PageErrorBoundary } =
    await import("@/components/page-error-boundary");
  let mounts = 0;

  function StableWrapper({ shouldThrow }: { shouldThrow: boolean }) {
    if (shouldThrow) throw new Error("boom");
    mounts++;
    return <div>Recovered {mounts}</div>;
  }

  const originalError = console.error;
  console.error = () => {};
  try {
    const { rerender } = render(
      <PageErrorBoundary language="en" resetKey="/a">
        <StableWrapper shouldThrow={true} />
      </PageErrorBoundary>,
    );
    expect(screen.getByText("This page could not be displayed.")).toBeTruthy();

    rerender(
      <PageErrorBoundary language="en" resetKey="/b">
        <StableWrapper shouldThrow={false} />
      </PageErrorBoundary>,
    );
    expect(await screen.findByText("Recovered 1")).toBeTruthy();
  } finally {
    console.error = originalError;
  }
});

test("AddFood photo picker buttons create fresh inputs on each tap, survive cancels, and replace photos cleanly", async () => {
  const { AddFood } = await import("@/features/inventory/AddFood");
  let resolveFirst!: (value: string) => void;
  let calls = 0;

  const { container } = render(
    <MemoryRouter>
      <AddFood
        fridgeId="kitchen-photo-test"
        language="en"
        onAdded={() => {}}
        preparePhoto={() => {
          calls++;
          if (calls === 1) {
            return new Promise<string>((resolve) => {
              resolveFirst = resolve;
            });
          }
          return Promise.resolve("ZmFrZS1zZWNvbmQ=");
        }}
      />
    </MemoryRouter>,
  );

  const proto = HTMLInputElement.prototype as HTMLInputElement & {
    showPicker?: () => void;
  };
  const clickSpy = spyOn(proto, "click").mockImplementation(() => {});
  const showPickerSpy =
    typeof proto.showPicker === "function"
      ? spyOn(proto, "showPicker").mockImplementation(() => {})
      : null;
  const openedCount = () =>
    clickSpy.mock.calls.length + (showPickerSpy?.mock.calls.length ?? 0);
  const user = userEvent.setup({ document });
  let firstCameraInput!: HTMLInputElement;

  try {
    await user.click(screen.getByRole("button", { name: "Take photo" }));
    expect(openedCount()).toBe(1);
    const cam1 = document.body.querySelector(
      'input[type="file"][capture="environment"]',
    ) as HTMLInputElement | null;
    expect(cam1).toBeTruthy();

    // Native cancel event removes the input; tapping again mounts a fresh input.
    fireEvent(cam1!, new Event("cancel"));
    expect(cam1?.isConnected).toBe(false);

    await user.click(screen.getByRole("button", { name: "Choose photo" }));
    expect(openedCount()).toBe(2);
    const gal1 = document.body.querySelector(
      'input[type="file"]:not([capture])',
    ) as HTMLInputElement | null;
    expect(gal1).toBeTruthy();

    // Even if cancel never fired (e.g. Android Photo Picker backdrop tap), tapping again replaces old input cleanly.
    await user.click(screen.getByRole("button", { name: "Take photo" }));
    expect(openedCount()).toBe(3);
    expect(gal1?.isConnected).toBe(false);
    firstCameraInput = document.body.querySelector(
      'input[type="file"][capture="environment"]',
    ) as HTMLInputElement;
    expect(firstCameraInput).toBeTruthy();
    expect(firstCameraInput).not.toBe(cam1);

    const firstFile = new File([new Uint8Array([1, 2])], "first.jpg", {
      type: "image/jpeg",
    });
    const secondFile = new File([new Uint8Array([3, 4])], "second.jpg", {
      type: "image/jpeg",
    });
    fireEvent.change(firstCameraInput, { target: { files: [firstFile] } });
    expect(firstCameraInput.isConnected).toBe(false);
    expect(
      (
        screen.getByRole("button", {
          name: "Choose photo",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    await act(async () => {
      resolveFirst("ZmFrZS1maXJzdA==");
    });
    await waitFor(() =>
      expect(container.querySelector("img")?.getAttribute("src")).toBe(
        "data:image/jpeg;base64,ZmFrZS1maXJzdA==",
      ),
    );

    await user.click(screen.getByRole("button", { name: "Choose photo" }));
    const secondGalleryInput = document.body.querySelector(
      'input[type="file"]:not([capture])',
    ) as HTMLInputElement;
    expect(secondGalleryInput).toBeTruthy();
    fireEvent.change(secondGalleryInput, { target: { files: [secondFile] } });

    await waitFor(() =>
      expect(container.querySelector("img")?.getAttribute("src")).toBe(
        "data:image/jpeg;base64,ZmFrZS1zZWNvbmQ=",
      ),
    );
  } finally {
    clickSpy.mockRestore();
    showPickerSpy?.mockRestore();
  }
});

test("CameraCaptureDialog displays explicit error and user-gesture fallback actions when getUserMedia fails", async () => {
  const { CameraCaptureDialog } =
    await import("@/features/inventory/CameraCaptureDialog");
  const originalMedia = navigator.mediaDevices;
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: async () => {
        throw new DOMException("Permission denied", "NotAllowedError");
      },
    },
  });

  let closed = 0;
  let deviceCameraClicks = 0;
  let galleryClicks = 0;
  try {
    render(
      <CameraCaptureDialog
        open
        language="en"
        onOpenChange={(next) => {
          if (!next) closed++;
        }}
        onCapture={() => {}}
        onOpenDeviceCamera={() => {
          deviceCameraClicks++;
        }}
        onChooseGallery={() => {
          galleryClicks++;
        }}
      />,
    );

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Camera permission was denied");
    expect(deviceCameraClicks).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: "Open device camera" }));
    expect(deviceCameraClicks).toBe(1);
    expect(closed).toBe(1);

    fireEvent.click(
      screen.getByRole("button", { name: "Choose existing photo" }),
    );
    expect(galleryClicks).toBe(1);
  } finally {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: originalMedia,
    });
  }
});

test("NotificationPreferences uses 24h time input, validates cleared morning time, and blocks concurrent double submits", async () => {
  const { NotificationPreferences } =
    await import("@/features/account/NotificationPreferences");
  const patches: unknown[] = [];
  let resolvePatch!: () => void;

  globalThis.fetch = Object.assign(
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "PATCH") {
        patches.push(JSON.parse(String(init.body)));
        await new Promise<void>((resolve) => {
          resolvePatch = resolve;
        });
        return json({ ok: true });
      }
      return json({
        linked: true,
        ready: true,
        friend_url: null,
        morning_enabled: true,
        morning_time: "07:30",
        inst_obstruct: true,
        inst_warm: true,
        inst_spoil: true,
      });
    },
    { preconnect: originalFetch.preconnect },
  );

  const { container } = render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <NotificationPreferences language="th" />
    </SWRConfig>,
  );

  const timeInput = (await screen.findByLabelText(
    "เวลา (ประเทศไทย)",
  )) as HTMLInputElement;
  expect(timeInput.type).toBe("time");
  expect(timeInput.className).toContain("min-h-11");
  expect(timeInput.className).toContain("text-base");

  // Clearing time while morning summary is enabled blocks submit with Thai alert.
  const user = userEvent.setup({ document });
  const form = container.querySelector("form")!;
  fireEvent.change(timeInput, { target: { value: "" } });
  fireEvent.submit(form);
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(patches).toHaveLength(0);

  // Turning off morning summary allows submitting without time (no required block).
  const morningToggle = screen.getByRole("checkbox", {
    name: "ส่งสรุปให้ฉันทุกเช้า",
  });
  await user.click(morningToggle);
  expect(timeInput.required).toBe(false);

  // Turning morning summary back on and entering 08:45 submits once even on double submit.
  await user.click(morningToggle);
  expect(timeInput.required).toBe(true);
  fireEvent.change(timeInput, { target: { value: "08:45" } });
  expect(timeInput.value).toBe("08:45");

  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(patches).toEqual([
    {
      morning_enabled: true,
      morning_time: "08:45",
      inst_obstruct: true,
      inst_warm: true,
      inst_spoil: true,
    },
  ]);

  await act(async () => {
    resolvePatch();
  });
});

test("useAsyncActionLock ignores concurrent calls until the active task settles", async () => {
  const { useAsyncActionLock } = await import("@/lib/use-async-action-lock");
  let runs = 0;
  let finish!: () => void;
  const { result } = renderHook(() => useAsyncActionLock());

  act(() => {
    void result.current.run(async () => {
      runs++;
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
    });
    void result.current.run(async () => {
      runs++;
    });
  });

  expect(runs).toBe(1);
  expect(result.current.busy).toBe(true);

  await act(async () => {
    finish();
  });
  expect(result.current.busy).toBe(false);
});

test("Inventory selecting mode toggles selection on row tap, limits bulk edits to visible items, exits when emptied, and provides search clear button", async () => {
  const deletedUrls: string[] = [];
  const items: Food[] = [
    {
      id: "milk-1",
      nameEn: "Milk",
      nameTh: "นมสด",
      expiry: "2030-01-01",
      category: "Dairy",
      adviceEn: "",
      adviceTh: "",
      hasPhoto: false,
    },
    {
      id: "egg-1",
      nameEn: "Eggs",
      nameTh: "ไข่ไก่",
      expiry: "2030-01-02",
      category: "Dairy",
      adviceEn: "",
      adviceTh: "",
      hasPhoto: false,
    },
  ];
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === "DELETE") deletedUrls.push(url);
      return json({ items: [], categories: [], category_counts: {} });
    },
    { preconnect: originalFetch.preconnect },
  );

  let viewItems = items;
  const { rerender } = render(
    <MemoryRouter>
      <SWRConfig value={{ provider: () => new Map() }}>
        <ConfirmationProvider language="en">
          <Inventory
            fridgeId="kitchen"
            language="en"
            items={viewItems}
            onChanged={() => {}}
          />
        </ConfirmationProvider>
      </SWRConfig>
    </MemoryRouter>,
  );

  const user = userEvent.setup({ document });
  await user.click(screen.getByRole("button", { name: "Select" }));

  // Row body should be a toggle button, not a navigation link, during selection mode.
  const milkRowBtn = screen.getByRole("button", { name: /Milk/ });
  expect(milkRowBtn.closest("a")).toBeNull();
  await user.click(milkRowBtn);
  await user.click(screen.getByRole("button", { name: /Eggs/ }));
  expect(screen.getByText("2 selected")).toBeTruthy();

  // Filter to Milk only -> chosen shrinks to 1 visible item (Eggs is hidden).
  const searchbox = screen.getByRole("searchbox", { name: "Search food" });
  fireEvent.change(searchbox, { target: { value: "Milk" } });
  expect(screen.getByText("1 selected")).toBeTruthy();

  // Clear search with size-11 Clear button -> shows all 2 items again.
  const clearBtn = screen.getByRole("button", { name: "Clear search" });
  expect(clearBtn.className).toContain("size-11");
  await user.click(clearBtn);
  expect(screen.getByText("2 selected")).toBeTruthy();

  // Bulk delete all items -> once items array becomes empty, selection mode exits automatically.
  await user.click(screen.getByRole("button", { name: "Take out" }));
  const confirmDialog = within(await screen.findByRole("alertdialog"));
  await user.click(confirmDialog.getByRole("button", { name: "Take out" }));
  await waitFor(() => expect(deletedUrls).toHaveLength(2));

  viewItems = [];
  rerender(
    <MemoryRouter>
      <SWRConfig value={{ provider: () => new Map() }}>
        <ConfirmationProvider language="en">
          <Inventory
            fridgeId="kitchen"
            language="en"
            items={viewItems}
            onChanged={() => {}}
          />
        </ConfirmationProvider>
      </SWRConfig>
    </MemoryRouter>,
  );
  expect(
    screen.queryByRole("button", { name: "Select all visible food" }),
  ).toBeNull();
});

test("AddFood aborts in-flight AI analysis when switching to manual entry and FoodPhoto resets error when food changes", async () => {
  const { AddFood } = await import("@/features/inventory/AddFood");
  const { FoodPhoto } = await import("@/features/inventory/FoodPhoto");
  let aborted = false;

  globalThis.fetch = Object.assign(
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      await new Promise<void>((_, reject) => {
        init?.signal?.addEventListener("abort", () => {
          aborted = true;
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
      return json({});
    },
    { preconnect: originalFetch.preconnect },
  );

  render(
    <MemoryRouter>
      <AddFood
        fridgeId="kitchen-abort"
        language="en"
        onAdded={() => {}}
        preparePhoto={async () => "ZmFrZS1waG90bw=="}
      />
    </MemoryRouter>,
  );

  const user = userEvent.setup({ document });
  await user.click(screen.getByRole("button", { name: "Take photo" }));
  const file = new File([new Uint8Array([1, 2])], "milk.jpg", {
    type: "image/jpeg",
  });
  const cameraInput = document.body.querySelector(
    'input[type="file"][capture]',
  ) as HTMLInputElement;
  fireEvent.change(cameraInput, { target: { files: [file] } });

  const analyzeBtn = await screen.findByRole("button", {
    name: "Analyze with AI",
  });
  await user.click(analyzeBtn);

  const cancelAiBtn = await screen.findByRole("button", {
    name: "Cancel AI & fill manually",
  });
  await user.click(cancelAiBtn);

  expect(aborted).toBe(true);
  expect(await screen.findByLabelText("Food name")).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();

  // FoodPhoto resets failed state when food.id changes without needing an external key.
  const baseFood: Food = {
    id: "p1",
    nameEn: "Apple",
    nameTh: "แอปเปิล",
    expiry: "2030-01-01",
    category: "Produce",
    adviceEn: "",
    adviceTh: "",
    hasPhoto: true,
  };
  const photoView = render(
    <FoodPhoto fridgeId="kitchen" food={baseFood} language="en" />,
  );
  const firstImg = photoView.container.querySelector("img")!;
  fireEvent.error(firstImg);
  expect(photoView.getByText("No photo for this item.")).toBeTruthy();

  photoView.rerender(
    <FoodPhoto
      fridgeId="kitchen"
      food={{ ...baseFood, id: "p2" }}
      language="en"
    />,
  );
  const secondImg = photoView.container.querySelector("img");
  expect(secondImg?.getAttribute("src")).toContain("/p2/photo");
});

test("FridgeFavorites coalesces rapid category toggles, encodes item keys on delete, and falls back names", async () => {
  const { FridgeFavorites } =
    await import("@/features/inventory/FridgeFavorites");

  const putBodies: string[][] = [];
  const deleteUrls: string[] = [];
  let releaseFirstPut!: () => void;
  let putCount = 0;

  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (method === "PUT" && url.endsWith("/categories")) {
        putCount++;
        const parsed = JSON.parse(String(init?.body)) as {
          categories: string[];
        };
        putBodies.push(parsed.categories);
        if (putCount === 1) {
          await new Promise<void>((resolve) => {
            releaseFirstPut = resolve;
          });
        }
        return json({ ok: true });
      }
      if (method === "DELETE") {
        deleteUrls.push(url);
        return json({ ok: true });
      }
      return json({
        categories: [],
        category_counts: { Produce: 1, Dairy: 2 },
        items: [
          {
            item_key: "sauce/a?b#1",
            name_en: "",
            name_th: "ซอสลับ",
            category: "Condiments",
            count: 1,
          },
        ],
      });
    },
    { preconnect: originalFetch.preconnect },
  );

  const { container } = render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <FridgeFavorites fridgeId="kitchen" language="en" />
    </SWRConfig>,
  );

  const summary = await screen.findByText("Favorite food types");
  expect(summary.className).toContain("min-h-11");

  const user = userEvent.setup({ document });
  await user.click(summary);

  const produceBtn = screen.getByRole("button", { name: /^Produce/ });
  const dairyBtn = screen.getByRole("button", { name: /^Dairy/ });
  expect(produceBtn.className).toContain("min-h-11");

  // Rapidly click two categories back-to-back while the first PUT is still pending.
  await user.click(produceBtn);
  await user.click(dairyBtn);
  expect(produceBtn.getAttribute("aria-pressed")).toBe("true");
  expect(dairyBtn.getAttribute("aria-pressed")).toBe("true");

  await act(async () => {
    releaseFirstPut();
  });
  await waitFor(() => expect(putBodies).toHaveLength(2));
  expect(putBodies[0]).toEqual(["Produce"]);
  expect(putBodies[1]).toEqual(["Produce", "Dairy"]);

  // Thai-only favorite falls back to name_th in EN UI and encodes item_key on DELETE.
  expect(screen.getByText("ซอสลับ")).toBeTruthy();
  const removeFavBtn = screen.getByRole("button", {
    name: "Remove favorite ซอสลับ",
  });
  await user.click(removeFavBtn);
  await waitFor(() =>
    expect(deleteUrls).toContain(
      "/api/fridges/kitchen/favorites/sauce%2Fa%3Fb%231",
    ),
  );
  expect(container).toBeTruthy();
});

test("FoodDetail isolates onChanged errors after a successful PATCH and double-click delete opens confirm once", async () => {
  const { FoodDetail } = await import("@/features/inventory/FoodDetail");
  const originalFormData = globalThis.FormData;
  globalThis.FormData = window.FormData;

  const foodItem: Food = {
    id: "fd-1",
    nameEn: "Butter",
    nameTh: "เนย",
    expiry: "2030-05-01",
    category: "Dairy",
    adviceEn: "",
    adviceTh: "",
    hasPhoto: false,
  };
  let detailDeletes = 0;
  globalThis.fetch = Object.assign(
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "DELETE") detailDeletes++;
      return json({ ok: true });
    },
    { preconnect: originalFetch.preconnect },
  );

  try {
    render(
      <MemoryRouter>
        <ConfirmationProvider language="en">
          <FoodDetail
            fridgeId="kitchen"
            itemId="fd-1"
            items={[foodItem]}
            language="en"
            onChanged={() => Promise.reject(new Error("Refresh glitch"))}
          />
        </ConfirmationProvider>
      </MemoryRouter>,
    );

    const user = userEvent.setup({ document });
    await user.click(screen.getByRole("button", { name: "Edit item" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Item updated")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    // Rapid double-click on Delete opens confirm once.
    const delBtn = screen.getByRole("button", { name: "Take out" });
    fireEvent.click(delBtn);
    fireEvent.click(delBtn);
    const alerts = await screen.findAllByRole("alertdialog");
    expect(alerts).toHaveLength(1);
    expect(detailDeletes).toBe(0);
  } finally {
    globalThis.FormData = originalFormData;
  }
});

test("Charts drops stale ?node= query values and hides results while loading even when latest exists", async () => {
  const { Charts } = await import("@/features/monitoring/Charts");
  const now = Math.floor(Date.now() / 1000);
  let resolveFetch: ((res: Response) => void) | null = null;
  globalThis.fetch = Object.assign(
    () =>
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      }),
    { preconnect: originalFetch.preconnect },
  );

  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <MemoryRouter
        initialEntries={[
          "/fridges/kitchen/monitoring?node=stale-node&range=1h",
        ]}
      >
        <Charts
          fridgeId="kitchen"
          language="en"
          latest={{
            nodeId: "F0",
            timeS: now,
            temperature: 4.2,
            voc: 95,
            light: 12,
          }}
        />
      </MemoryRouter>
    </SWRConfig>,
  );

  // While initial range fetch is pending, loading skeleton shows without simultaneous chart/table output.
  expect(screen.getByText("Loading…")).toBeTruthy();
  expect(screen.queryByText("Readings table")).toBeNull();

  await act(async () => {
    resolveFetch?.(
      json({
        samples: [
          {
            node_id: "F0",
            timestamp_s: now - 120,
            temp_celsius: 4.1,
            voc_index: 90,
            light_ldr: 10,
          },
        ],
      }),
    );
  });

  expect(await screen.findByText("Readings table")).toBeTruthy();
  expect(screen.queryByText("No sensor readings in this period.")).toBeNull();
});

test("ReadingTable Escape cancels edit, Older clears pending draft without blur race, and page errors hide stale rows", async () => {
  const { Charts } = await import("@/features/monitoring/Charts");
  const now = Math.floor(Date.now() / 1000);
  let failPageThree = false;
  const pageCalls: number[] = [];

  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("mode=page")) {
        const parsed = new URL(url, "http://localhost");
        const page = Number(parsed.searchParams.get("page") ?? "1");
        pageCalls.push(page);
        if (page === 3 && failPageThree) {
          return json({ error: "Server error" }, 500);
        }
        return json({
          samples: [
            {
              node_id: "F0",
              timestamp_s: now - page * 60,
              temp_celsius: page === 1 ? 4.4 : 7.7,
              voc_index: 100,
              light_ldr: 10,
            },
          ],
          total: 25,
          page,
          pageSize: 10,
          totalPages: 3,
        });
      }
      return json({
        samples: [
          {
            node_id: "F0",
            timestamp_s: now - 60,
            temp_celsius: 4.4,
            voc_index: 100,
            light_ldr: 10,
          },
        ],
      });
    },
    { preconnect: originalFetch.preconnect },
  );

  const { container } = render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <MemoryRouter>
        <Charts
          fridgeId="kitchen"
          language="en"
          latest={{
            nodeId: "F0",
            timeS: now,
            temperature: 4.4,
            voc: 100,
            light: 10,
          }}
        />
      </MemoryRouter>
    </SWRConfig>,
  );

  const user = userEvent.setup({ document });
  await user.click(await screen.findByText("Readings table"));
  await waitFor(() => expect(pageCalls).toContain(1));

  const pageInput = (await screen.findByRole("textbox", {
    name: "Current page",
  })) as HTMLInputElement;

  // Escape after typing "3" cancels cleanly and keeps page 1 even when blur follows.
  fireEvent.focus(pageInput);
  fireEvent.change(pageInput, { target: { value: "3" } });
  fireEvent.keyDown(pageInput, { key: "Escape" });
  fireEvent.blur(pageInput);
  expect(pageInput.value).toBe("1");
  expect(pageCalls).not.toContain(3);

  // Typing "5" then tapping "Older" discards draft, jumps to page 2, and clears "5" from input.
  fireEvent.focus(pageInput);
  fireEvent.change(pageInput, { target: { value: "5" } });
  const olderBtn = screen.getByRole("button", { name: "Older" });
  fireEvent.pointerDown(olderBtn);
  fireEvent.blur(pageInput);
  fireEvent.click(olderBtn);

  await waitFor(() => expect(pageInput.value).toBe("2"));
  expect(pageCalls).not.toContain(5);
  await waitFor(() =>
    expect(
      container.querySelector('[data-slot="table"] tbody')?.textContent,
    ).toContain("7.7"),
  );

  // Move from page 2 to an uncached failing page 3 -> shows alert instead of stale page 2 rows while keeping Newer working.
  failPageThree = true;
  await user.click(screen.getByRole("button", { name: "Older" }));
  expect(await screen.findByText("Could not load readings table")).toBeTruthy();
  expect(container.querySelector('[data-slot="table"]')).toBeNull();
  expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "Newer" }));
  await waitFor(() => expect(pageInput.value).toBe("2"));
  await waitFor(() =>
    expect(
      container.querySelector('[data-slot="table"] tbody')?.textContent,
    ).toContain("7.7"),
  );
});

test("Settings separates fridge name and Gemini key saves and handles self-demote and self-remove cleanly", async () => {
  const {
    MemoryRouter: Router,
    Route,
    Routes,
  } = await import("react-router-dom");
  const { Settings } = await import("@/features/settings/Settings");
  const putPayloads: Array<Record<string, unknown>> = [];
  let revokingSelf = false;
  let currentName = "Kitchen";

  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = init?.body
        ? (JSON.parse(String(init.body)) as Record<string, unknown>)
        : undefined;
      if (url.endsWith("/line")) {
        return json({ linked: false, ready: true, friend_url: null });
      }
      if (method === "PUT" && url.endsWith("/settings")) {
        putPayloads.push(body ?? {});
        if (typeof body?.name === "string") currentName = body.name;
        return json({
          id: "kitchen",
          name: currentName,
          has_gemini_api_key: Boolean(body?.gemini_api_key),
          line_target_id: null,
          gateway_token: "tok_test",
          nodes: [],
          members: [
            { email: "owner1@example.com", role: "owner", added_at_s: 1 },
            { email: "owner2@example.com", role: "owner", added_at_s: 1 },
          ],
        });
      }
      if (method === "POST" && url.endsWith("/members")) {
        revokingSelf = true;
        return json({ ok: true }, 201);
      }
      if (method === "DELETE" && url.includes("/members/")) {
        revokingSelf = true;
        return json({ ok: true });
      }
      if (url.endsWith("/settings") && revokingSelf) {
        return json(
          { error: "FORBIDDEN", message: "Owner role required." },
          403,
        );
      }
      return json({
        id: "kitchen",
        name: currentName,
        has_gemini_api_key: false,
        line_target_id: null,
        gateway_token: "tok_test",
        nodes: [],
        members: [
          { email: "owner1@example.com", role: "owner", added_at_s: 1 },
          { email: "owner2@example.com", role: "owner", added_at_s: 1 },
        ],
      });
    },
    { preconnect: originalFetch.preconnect },
  );

  const user = userEvent.setup({ document });
  const renderSettingsRoute = (onFridgesChanged = () => {}) =>
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <ConfirmationProvider language="en">
          <Router initialEntries={["/fridges/kitchen/settings"]}>
            <Routes>
              <Route
                path="/fridges/:fridgeId/settings"
                element={
                  <Settings
                    fridgeId="kitchen"
                    language="en"
                    onFridgesChanged={onFridgesChanged}
                  />
                }
              />
              <Route
                path="/fridges/:fridgeId"
                element={<div>Fridge dashboard route</div>}
              />
              <Route path="/fridges" element={<div>Fridge hub route</div>} />
            </Routes>
          </Router>
        </ConfirmationProvider>
      </SWRConfig>,
    );

  // 1) Split form saves: pending Gemini key must NOT piggyback on Fridge name save, and vice versa.
  const firstRender = renderSettingsRoute();
  const nameInput = await screen.findByLabelText("Fridge name");
  await user.click(screen.getByRole("button", { name: /Gemini API Key/i }));
  const geminiInput = await screen.findByLabelText("Gemini API Key");
  await user.type(geminiInput, "AIzaDraftSecret");

  await user.clear(nameInput);
  await user.type(nameInput, "Upstairs");
  const saveButtons = screen.getAllByRole("button", { name: "Save" });
  await user.click(saveButtons[0]!);
  await waitFor(() => expect(putPayloads).toHaveLength(1));
  expect(putPayloads[0]).toEqual({ name: "Upstairs" });

  await user.click(screen.getAllByRole("button", { name: "Save" })[1]!);
  await waitFor(() => expect(putPayloads).toHaveLength(2));
  expect(putPayloads[1]).toEqual({ gemini_api_key: "AIzaDraftSecret" });

  // 2) Self-demote navigates back to fridge dashboard without showing an error alert.
  let fridgesChanged = 0;
  firstRender.unmount();
  revokingSelf = false;
  renderSettingsRoute(() => {
    fridgesChanged++;
  });
  const roleTrigger = await screen.findByRole("combobox", {
    name: "Role for owner1@example.com",
  });
  await user.click(roleTrigger);
  await user.click(await screen.findByRole("option", { name: "Member" }));
  expect(await screen.findByText("Fridge dashboard route")).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(fridgesChanged).toBeGreaterThanOrEqual(1);

  // 3) Self-remove navigates cleanly to fridge hub without showing an error alert.
  cleanup();
  revokingSelf = false;
  renderSettingsRoute();
  const removeButtons = await screen.findAllByRole("button", {
    name: "Remove",
  });
  await user.click(removeButtons[0]!);
  const confirmDialog = await screen.findByRole("alertdialog");
  await user.click(
    within(confirmDialog).getByRole("button", { name: "Remove" }),
  );
  expect(await screen.findByText("Fridge hub route")).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("Inventory shows single Add food link pointing to /food/add in empty, populated, filtered, and favorites-shelves states", async () => {
  let favoritesPayload: {
    items: Array<{
      item_key: string;
      name_th: string;
      name_en: string;
      category: string;
      count: number;
    }>;
    categories: string[];
    category_counts: Record<string, number>;
  } = { items: [], categories: [], category_counts: {} };

  globalThis.fetch = Object.assign(async () => json(favoritesPayload), {
    preconnect: originalFetch.preconnect,
  });

  const sampleFood: Food = {
    id: "milk-1",
    nameEn: "Milk",
    nameTh: "นมสด",
    expiry: "2030-01-01",
    category: "Dairy",
    adviceEn: "",
    adviceTh: "",
    hasPhoto: false,
  };

  function renderInventory(items: Food[]) {
    return (
      <MemoryRouter>
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
          <ConfirmationProvider language="en">
            <Inventory
              fridgeId="hello-9379de7e"
              language="en"
              items={items}
              onChanged={() => {}}
            />
          </ConfirmationProvider>
        </SWRConfig>
      </MemoryRouter>
    );
  }

  // 1) Empty fridge without saved favorites -> single centered CTA with /food/add link.
  const { rerender } = render(renderInventory([]));
  expect(screen.getByText("Your fridge is empty")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Select" })).toBeNull();
  const emptyLinks = screen.getAllByRole("link", { name: "Add food" });
  expect(emptyLinks).toHaveLength(1);
  expect(emptyLinks[0]!.getAttribute("href")).toBe(
    "/fridges/hello-9379de7e/food/add",
  );

  // 2) Populated fridge -> single toolbar CTA, even when search filters match nothing.
  rerender(renderInventory([sampleFood]));
  const populatedLinks = screen.getAllByRole("link", { name: "Add food" });
  expect(populatedLinks).toHaveLength(1);
  expect(populatedLinks[0]!.getAttribute("href")).toBe(
    "/fridges/hello-9379de7e/food/add",
  );

  const searchbox = screen.getByRole("searchbox", { name: "Search food" });
  fireEvent.change(searchbox, { target: { value: "not-found-item" } });
  expect(screen.getByText("No food matches these filters")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Reset filters" })).toBeTruthy();
  const filteredEmptyLinks = screen.getAllByRole("link", { name: "Add food" });
  expect(filteredEmptyLinks).toHaveLength(1);
  expect(filteredEmptyLinks[0]!.getAttribute("href")).toBe(
    "/fridges/hello-9379de7e/food/add",
  );

  // 3) Empty fridge with saved favorites in Favorites view -> toolbar CTA remains visible.
  cleanup();
  favoritesPayload = {
    items: [
      {
        item_key: "milk::Dairy",
        name_th: "นมสด",
        name_en: "Milk",
        category: "Dairy",
        count: 1,
      },
    ],
    categories: [],
    category_counts: {},
  };
  render(renderInventory([]));
  const user = userEvent.setup({ document });
  const favoritesBtn = await screen.findByRole("button", {
    name: "Favorites",
  });
  await user.click(favoritesBtn);

  expect(screen.queryByText("Your fridge is empty")).toBeNull();
  expect(screen.getAllByText("Milk").length).toBeGreaterThanOrEqual(1);
  const favLinks = screen
    .getAllByRole("link", { name: "Add food" })
    .filter(
      (link) =>
        link.getAttribute("href") === "/fridges/hello-9379de7e/food/add",
    );
  expect(favLinks).toHaveLength(1);
});
