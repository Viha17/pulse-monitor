import { createThrottle } from "@pulse/core/throttle";
import { describe, expect, it } from "vitest";

const MINUTE = 60_000;

describe("createThrottle", () => {
  const setup = () => {
    let time = 0;
    const t = createThrottle({ perKey: 5, total: 20, windowMs: 15 * MINUTE, now: () => time });
    const fail = (key: string, n: number) => Array.from({ length: n }, () => t.fail(key));
    return { t, fail, wait: (ms: number) => (time += ms) };
  };

  it("blocks a visitor after five wrong tries, and only that visitor", () => {
    const { t, fail } = setup();
    fail("a", 4);
    expect(t.waitMs("a")).toBe(0);
    fail("a", 1);
    expect(t.waitMs("a")).toBe(15 * MINUTE);
    expect(t.waitMs("b")).toBe(0);
  });

  it("lets them try again when the window has passed", () => {
    const { t, fail, wait } = setup();
    fail("a", 5);
    wait(15 * MINUTE);
    expect(t.waitMs("a")).toBe(0);
  });

  it("blocks everyone when guesses come from many addresses", () => {
    const { t, fail } = setup();
    for (let i = 0; i < 20; i++) fail(`ip-${i}`, 1);
    expect(t.waitMs("new-ip")).toBeGreaterThan(0);
  });

  it("forgets mistakes after a correct password", () => {
    const { t, fail } = setup();
    fail("a", 4);
    t.clear("a");
    fail("a", 4);
    expect(t.waitMs("a")).toBe(0);
  });
});
