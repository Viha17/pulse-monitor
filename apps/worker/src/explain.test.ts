import { explainError } from "@pulse/core/explain";
import { describe, expect, it } from "vitest";

describe("explainError", () => {
  it.each([
    ["ENOTFOUND: getaddrinfo ENOTFOUND nope.invalid", "This web address could not be found"],
    ["HTTP 503", "The site answered with a server error (HTTP 503)"],
    ["HTTP 404", "The page was not found (HTTP 404)"],
    ["Timed out after 10000ms", "No answer within 10 seconds"],
    ['Keyword "healthy" not found in response', 'The page loaded, but the text "healthy" was missing'],
    ["CERT_HAS_EXPIRED: certificate has expired", "The security certificate (SSL) has expired"],
  ])("explains %s", (raw, plain) => {
    expect(explainError(raw)).toBe(plain);
  });

  it("passes unknown errors through unchanged", () => {
    expect(explainError("something odd")).toBe("something odd");
  });
});
