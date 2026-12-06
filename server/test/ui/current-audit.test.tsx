import { test, expect, afterEach, mock } from "bun:test";
import { renderHook, waitFor, act, cleanup } from "@testing-library/react";
import { SWRConfig } from "swr";
import type { ReactNode } from "react";
import { useFridgeRoom } from "../../src/features/fridges/useFridgeRoom";
import { useSimulatorSender } from "../../src/features/simulator/useSimulatorSender";
const originalFetch = globalThis.fetch;
const originalWebSocket = globalThis.WebSocket;
const originalFormData = globalThis.FormData;
afterEach(() => {
  cleanup();
  globalThis.fetch = originalFetch;
  globalThis.WebSocket = originalWebSocket;
  globalThis.FormData = originalFormData;
});
class Socket extends EventTarget {
  static OPEN = 1;
  static CLOSED = 3;
  static sockets: Socket[] = [];
  readyState = 0;
  constructor(public url: string | URL) {
    super();
    Socket.sockets.push(this);
  }
  send() {}
  open() {
    this.readyState = 1;
    this.dispatchEvent(new Event("open"));
  }
  message(data: unknown) {
    const event = new Event("message");
    Object.defineProperty(event, "data", { value: JSON.stringify(data) });
    this.dispatchEvent(event);
  }
  close(code = 1000) {
    this.readyState = 3;
    const event = new Event("close");
    Object.defineProperty(event, "code", { value: code });
    this.dispatchEvent(event);
  }
}
function wrapper({ children }: { children: ReactNode }) {
  return (
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      {children}
    </SWRConfig>
  );
}
test("regression: delayed older WebSocket status cannot replace newer displayed heartbeat", async () => {
  globalThis.WebSocket = Socket as unknown as typeof WebSocket;
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL) => {
      const url = String(input);
      let value: unknown = { events: [] };
      if (url.endsWith("/inventory")) value = { items: [] };
      if (url.includes("/telemetry")) value = { samples: [] };
      if (url.endsWith("/status")) value = { status: null };
      return new Response(JSON.stringify(value), {
        headers: { "Content-Type": "application/json" },
      });
    },
    { preconnect: originalFetch.preconnect },
  );
  const view = renderHook(() => useFridgeRoom("audit-fridge", null), {
    wrapper,
  });
  await waitFor(() => expect(view.result.current.history).toEqual([]));
  const socket = Socket.sockets.at(-1)!;
  act(() => socket.open());
  const status = (n: number) => ({
    type: "status",
    status: {
      gateway_seen_s: n,
      received_s: n,
      nodes: [{ node_id: "F0", last_seen_s: n }],
    },
  });
  act(() => socket.message(status(2000)));
  await waitFor(() =>
    expect(view.result.current.heartbeat?.gatewaySeenS).toBe(2000),
  );
  act(() => socket.message(status(1000)));
  await waitFor(() =>
    expect(view.result.current.heartbeat?.gatewaySeenS).toBe(2000),
  );
});

test("regression: stale WebSocket close cannot downgrade an active replacement socket", async () => {
  Socket.sockets = [];
  globalThis.WebSocket = Socket as unknown as typeof WebSocket;
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL) => {
      const url = String(input);
      let value: unknown = { events: [] };
      if (url.endsWith("/inventory")) value = { items: [] };
      if (url.includes("/telemetry")) value = { samples: [] };
      if (url.endsWith("/status")) value = { status: null };
      return new Response(JSON.stringify(value), {
        headers: { "Content-Type": "application/json" },
      });
    },
    { preconnect: originalFetch.preconnect },
  );

  const view = renderHook(() => useFridgeRoom("stale-ws-fridge", null), {
    wrapper,
  });
  await waitFor(() => expect(view.result.current.history).toEqual([]));
  const firstSocket = Socket.sockets[0]!;
  act(() => firstSocket.open());
  expect(view.result.current.connectionState).toBe("live");

  // Simulate closing firstSocket cleanly before online event triggers a replacement,
  // then simulate an unexpected delayed close on the stale firstSocket after secondSocket is live.
  act(() => firstSocket.close(1006));
  expect(view.result.current.connectionState).toBe("reconnecting");

  act(() => {
    window.dispatchEvent(new Event("online"));
  });
  const secondSocket = Socket.sockets[1]!;
  expect(secondSocket).toBeDefined();
  act(() => secondSocket.open());
  expect(view.result.current.connectionState).toBe("live");

  act(() => firstSocket.close(4003));
  expect(view.result.current.connectionState).toBe("live");
});
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, useParams } from "react-router-dom";
import { FoodDetail } from "../../src/features/inventory/FoodDetail";
import type { Food } from "../../src/lib/types";
import { ConfirmationProvider } from "../../src/components/confirmation";
import { Toaster } from "../../src/components/ui/sonner";
test("regression: switching matching items while editing clears the previous draft", async () => {
  globalThis.FormData = window.FormData;
  const patches: { url: string; body: Record<string, unknown> }[] = [];
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      patches.push({
        url: String(input),
        body: JSON.parse(String(init?.body)),
      });
      return new Response("{}", { status: 200 });
    },
    { preconnect: originalFetch.preconnect },
  );
  const sample: Food = {
    id: "a",
    nameEn: "Milk",
    nameTh: "นม",
    expiry: "2030-01-01",
    category: "Dairy",
    adviceEn: "",
    adviceTh: "",
    hasPhoto: false,
  };
  function ItemRoute() {
    const { itemId = "a" } = useParams();
    return (
      <>
        <output data-testid="selected-id">{itemId}</output>
        <FoodDetail
          itemId={itemId}
          items={[sample, { ...sample, id: "b" }]}
          fridgeId="audit-fridge"
          language="en"
          onChanged={() => {}}
        />
      </>
    );
  }
  render(
    <MemoryRouter initialEntries={["/fridges/audit-fridge/food/a"]}>
      <ConfirmationProvider language="en">
        <Routes>
          <Route
            path="/fridges/:fridgeId/food/:itemId"
            element={<ItemRoute />}
          />
        </Routes>
      </ConfirmationProvider>
    </MemoryRouter>,
  );
  const user = userEvent.setup({ document });
  await user.click(screen.getByRole("button", { name: "Edit item" }));
  fireEvent.change(screen.getByLabelText("English name"), {
    target: { value: "Pending change for A" },
  });
  await user.click(screen.getByRole("link", { name: "Item 2" }));
  expect(screen.getByTestId("selected-id").textContent).toBe("b");
  expect(screen.queryByLabelText("English name")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Edit item" }));
  expect(
    (screen.getByLabelText("English name") as HTMLInputElement).value,
  ).toBe("Milk");
  fireEvent.change(screen.getByLabelText("English name"), {
    target: { value: "New change for B" },
  });
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(patches).toHaveLength(1));
  expect(patches[0]!.url).toBe("/api/fridges/audit-fridge/inventory/b");
  expect(patches[0]!.body.name_en).toBe("New change for B");
});

test("regression: deleting from FoodDetail shows visible Undo action that restores the item and refreshes inventory", async () => {
  const calls: {
    url: string;
    method: string;
    body: Record<string, unknown> | null;
  }[] = [];
  let changedCalls = 0;
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const body =
        typeof init?.body === "string"
          ? (JSON.parse(init.body) as Record<string, unknown>)
          : null;
      calls.push({ url: String(input), method, body });
      return new Response(
        JSON.stringify({ item_id: body?.item_id ?? "restored-1" }),
        { status: method === "POST" ? 201 : 200 },
      );
    },
    { preconnect: originalFetch.preconnect },
  );
  const sample: Food = {
    id: "item-del-1",
    nameEn: "Greek Yogurt",
    nameTh: "โยเกิร์ตกรีก",
    expiry: "2027-02-23",
    category: "Dairy",
    adviceEn: "",
    adviceTh: "",
    hasPhoto: false,
  };
  render(
    <MemoryRouter initialEntries={["/fridges/audit-fridge/food/item-del-1"]}>
      <ConfirmationProvider language="th">
        <Routes>
          <Route
            path="/fridges/:fridgeId/food/:itemId"
            element={
              <FoodDetail
                itemId="item-del-1"
                items={[sample]}
                fridgeId="audit-fridge"
                language="th"
                onChanged={() => {
                  changedCalls++;
                }}
              />
            }
          />
          <Route path="/fridges/:fridgeId" element={<p>Inventory Home</p>} />
        </Routes>
        <Toaster />
      </ConfirmationProvider>
    </MemoryRouter>,
  );

  const user = userEvent.setup({ document });
  await user.click(screen.getByRole("button", { name: "นำออก" }));
  const confirmDialog = await screen.findByRole("alertdialog");
  await user.click(
    [...confirmDialog.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("นำออก"),
    )!,
  );

  await waitFor(() => expect(calls).toHaveLength(1));
  expect(calls[0]!.method).toBe("DELETE");
  expect(calls[0]!.url).toBe("/api/fridges/audit-fridge/inventory/item-del-1");
  expect(changedCalls).toBe(1);

  const undoBtn = await screen.findByRole("button", { name: "เลิกทำ" });
  expect(await screen.findByText(/นำ "โยเกิร์ตกรีก" ออกแล้ว/)).toBeTruthy();

  await user.click(undoBtn);
  await waitFor(() =>
    expect(calls.some((call) => call.method === "POST")).toBe(true),
  );
  const postCall = calls.find((call) => call.method === "POST")!;
  expect(postCall.url).toBe(
    "/api/fridges/audit-fridge/inventory/item-del-1/restore",
  );
  await waitFor(() => expect(changedCalls).toBe(2));
});

test("regression: simulator keeps the HTTP status when the response body fails", async () => {
  globalThis.fetch = Object.assign(
    async () => {
      const response = new Response(null, { status: 503 });
      response.text = async () => {
        throw new Error("Response stream interrupted");
      };
      return response;
    },
    { preconnect: originalFetch.preconnect },
  );
  const onSuccess = mock(() => {});
  const { result } = renderHook(() =>
    useSimulatorSender("test", false, onSuccess),
  );

  await act(async () => {
    expect(await result.current.send("/api/test", {})).toBe(false);
  });

  expect(result.current.logs[0]).toMatchObject({
    ok: false,
    status: 503,
    responseText: "Could not read the response body",
  });
  expect(onSuccess).not.toHaveBeenCalled();
});
