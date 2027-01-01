import { describe, expect, it, vi } from "vitest";
import { createOfflineDetector, isLocalUrl } from "./connectivity";

describe("isLocalUrl", () => {
  it.each(["http://localhost:3000", "http://127.0.0.1", "http://192.168.1.20", "http://172.20.0.3", "http://nas", "http://printer.local", "http://[::1]:80"])(
    "%s is local",
    (url) => expect(isLocalUrl(url)).toBe(true),
  );
  it.each(["https://example.com", "http://8.8.8.8", "http://172.32.0.1", "https://local.example.com"])("%s is on the internet", (url) =>
    expect(isLocalUrl(url)).toBe(false),
  );
});

describe("createOfflineDetector", () => {
  const setup = (results: boolean[]) => {
    let time = 0;
    const connect = vi.fn(async () => results.shift() ?? false);
    const isOffline = createOfflineDetector(["a:1"], connect, () => time, 5000);
    return { isOffline, connect, wait: (ms: number) => (time += ms) };
  };

  it("reports offline once a working connection is lost, and online when it returns", async () => {
    const t = setup([true, false, true]);
    expect(await t.isOffline()).toBe(false);
    t.wait(6000);
    expect(await t.isOffline()).toBe(true);
    t.wait(6000);
    expect(await t.isOffline()).toBe(false);
  });

  it("never hides outages on a network where the probe has never worked", async () => {
    const t = setup([false]);
    expect(await t.isOffline()).toBe(false);
  });

  it("shares one probe between sites that fail together", async () => {
    const t = setup([true]);
    await Promise.all([t.isOffline(), t.isOffline(), t.isOffline()]);
    expect(t.connect).toHaveBeenCalledTimes(1);
  });

  it("can be switched off", async () => {
    expect(await createOfflineDetector([])()).toBe(false);
  });
});
