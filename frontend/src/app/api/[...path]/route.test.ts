import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET } from "./route";

function context(path: string[]) {
  return { params: Promise.resolve({ path }) };
}

afterEach(() => vi.unstubAllGlobals());

describe("API proxy route", () => {
  it("forwards a 204 No Content without a body (delete)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    const request = new NextRequest("http://localhost:3000/api/entries/abc", { method: "DELETE" });

    const response = await DELETE(request, context(["entries", "abc"]));

    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/entries\/abc$/),
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("forwards JSON bodies and error statuses unchanged", async () => {
    const body = JSON.stringify({ detail: "Entry not found" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body, { status: 404, headers: { "content-type": "application/json" } })));
    const request = new NextRequest("http://localhost:3000/api/entries/abc");

    const response = await GET(request, context(["entries", "abc"]));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ detail: "Entry not found" });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
