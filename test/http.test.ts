import { describe, expect, it } from "vitest";
import { createFetcher } from "../src/collect/http.ts";
import { HttpError } from "../src/collect/types.ts";

function fakeFetch(responses: (Response | Error)[]) {
  const calls: { url: string; userAgent: string | null }[] = [];
  const impl = async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(url), userAgent: new Headers(init?.headers).get("user-agent") });
    const next = responses.shift();
    if (!next) throw new Error("no more responses");
    if (next instanceof Error) throw next;
    return next;
  };
  return { impl: impl as typeof fetch, calls };
}

const options = { userAgent: "RegulaOS-test", delayMs: 0, timeoutMs: 1000 };

describe("createFetcher", () => {
  it("returns the body and sends a generic user agent", async () => {
    const { impl, calls } = fakeFetch([new Response("ok")]);
    await expect(createFetcher({ ...options, fetchImpl: impl })("https://a.test/")).resolves.toBe("ok");
    expect(calls).toEqual([{ url: "https://a.test/", userAgent: "RegulaOS-test" }]);
  });

  it("does not retry a 404", async () => {
    const { impl, calls } = fakeFetch([new Response("", { status: 404 })]);
    await expect(createFetcher({ ...options, fetchImpl: impl })("https://a.test/")).rejects.toEqual(new HttpError(404));
    expect(calls).toHaveLength(1);
  });

  it("retries once on server and network errors", async () => {
    const ok = fakeFetch([new Response("", { status: 500 }), new Response("ok")]);
    await expect(createFetcher({ ...options, fetchImpl: ok.impl })("https://a.test/")).resolves.toBe("ok");

    const bad = fakeFetch([new TypeError("fetch failed"), new Response("", { status: 502 })]);
    await expect(createFetcher({ ...options, fetchImpl: bad.impl })("https://a.test/")).rejects.toEqual(new HttpError(502));
    expect(bad.calls).toHaveLength(2);
  });
});
