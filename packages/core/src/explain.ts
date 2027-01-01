/**
 * Turns a raw check error ("ENOTFOUND: getaddrinfo ...") into a sentence anyone can read.
 * Kept free of imports so the browser bundle can use it too.
 */
export function explainError(raw: string | null | undefined): string {
  if (!raw) return "The check failed for an unknown reason";

  const http = raw.match(/^HTTP (\d{3})$/);
  if (http) {
    const code = Number(http[1]);
    if (code === 404) return "The page was not found (HTTP 404)";
    if (code === 401 || code === 403) return `The site refused access (HTTP ${code})`;
    if (code === 429) return "The site says we are checking too often (HTTP 429)";
    if (code >= 500) return `The site answered with a server error (HTTP ${code})`;
    return `The site answered with an error (HTTP ${code})`;
  }

  const timeout = raw.match(/^Timed out after (\d+)ms$/);
  if (timeout) return `No answer within ${Number(timeout[1]) / 1000} seconds`;

  const keyword = raw.match(/^Keyword "(.*)" not found/);
  if (keyword) return `The page loaded, but the text "${keyword[1]}" was missing`;

  const expected = raw.match(/^Expected HTTP (\d+), got (\d+)$/);
  if (expected) return `Expected HTTP ${expected[1]} but got HTTP ${expected[2]}`;

  if (/ENOTFOUND/.test(raw)) return "This web address could not be found";
  if (/EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|EACCES/.test(raw)) return "Pulse could not reach the internet";
  if (/ECONNREFUSED/.test(raw)) return "The server is refusing connections";
  if (/ECONNRESET|UND_ERR_SOCKET/.test(raw)) return "The server dropped the connection";
  if (/ETIMEDOUT|UND_ERR_CONNECT_TIMEOUT/.test(raw)) return "The server did not answer in time";
  if (/CERT_HAS_EXPIRED/.test(raw)) return "The security certificate (SSL) has expired";
  if (/CERT|SELF_SIGNED|SSL|UNABLE_TO_VERIFY/i.test(raw)) return "There is a problem with the security certificate (SSL)";
  return raw;
}
