import { expect, jest, test } from "bun:test";
import type { WebContents } from "electron";
import { mockElectronModule } from "../test-electron-mock";

type Listener = (event: { sender: unknown }, ...args: unknown[]) => void;
const listeners = new Map<string, Listener>();
mockElectronModule({
  ipcMain: {
    handle: () => undefined,
    on: (channel: string, listener: Listener) =>
      listeners.set(channel, listener),
  },
});
const { createAgentToolBridge } = await import("./agent-tool-bridge");

const setup = () => {
  const sent: unknown[][] = [];
  const renderer = {
    isDestroyed: () => false,
    on: () => undefined,
    send: (...args: unknown[]) => sent.push(args),
  };
  const bridge = createAgentToolBridge(
    () => renderer as unknown as WebContents
  );
  const reply = (value: unknown) =>
    listeners.get("agent:tool-result")?.({ sender: renderer }, sent[0][1], {
      ok: true,
      value,
    });
  return { bridge, reply, sent };
};

test("a tool that runs past its own limit is canceled in the editor", async () => {
  const { bridge, reply, sent } = setup();
  const call = bridge.request({ kind: "config" }, { timeoutMs: 20 });
  await expect(call).rejects.toThrow("did not answer within 0.02 s");
  expect(sent[1]).toEqual(["agent:tool-cancel", sent[0][1]]);
  reply("late");
});

test("a longer limit lets a slow tool answer", async () => {
  jest.useFakeTimers();
  try {
    const { bridge, reply, sent } = setup();
    const call = bridge.request({ kind: "config" }, { timeoutMs: 240_000 });
    jest.advanceTimersByTime(200_000);
    reply("done");
    expect(await call).toBe("done");
    expect(sent).toHaveLength(1);
  } finally {
    jest.useRealTimers();
  }
});

test("an agent that cancels stops the work in the editor", async () => {
  const { bridge, sent } = setup();
  const controller = new AbortController();
  const call = bridge.request(
    { kind: "config" },
    { signal: controller.signal, timeoutMs: 1000 }
  );
  controller.abort();
  await expect(call).rejects.toThrow("canceled");
  expect(sent[1][0]).toBe("agent:tool-cancel");
});
