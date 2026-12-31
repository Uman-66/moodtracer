import { NextRequest } from "next/server";

/**
 * Same-origin proxy to the FastAPI backend.
 * API_URL and APP_ACCESS_TOKEN are server-only environment variables, so neither
 * the backend address nor any shared secret reaches the browser.
 */
export const dynamic = "force-dynamic";

const API_URL = (process.env.API_URL ?? "http://127.0.0.1:8000").replace(/\/+$/, "");
const APP_ACCESS_TOKEN = process.env.APP_ACCESS_TOKEN ?? "";

const FORWARDED_RESPONSE_HEADERS = ["content-type", "content-disposition", "cache-control"];
const PREFIX = "/api";

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await context.params;
  const suffix = `${PREFIX}/${path.join("/")}${request.nextUrl.search}`;
  const target = `${API_URL}${suffix}`;

  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  if (APP_ACCESS_TOKEN) headers.set("x-app-token", APP_ACCESS_TOKEN);

  const init: RequestInit = { method: request.method, headers, cache: "no-store", redirect: "manual" };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.text();
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, init);
  } catch {
    return Response.json({ detail: "The Moodtracer API is unavailable right now. Try again soon." }, { status: 502 });
  }

  const responseHeaders = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  responseHeaders.set("cache-control", "no-store");
  // 204/205/304 responses must not carry a body; Response() throws if one is passed.
  if (upstream.status === 204 || upstream.status === 205 || upstream.status === 304) {
    return new Response(null, { status: upstream.status, headers: responseHeaders });
  }
  return new Response(await upstream.arrayBuffer(), { status: upstream.status, headers: responseHeaders });
}

export {
  proxy as GET,
  proxy as POST,
  proxy as PUT,
  proxy as DELETE,
  proxy as PATCH,
  proxy as OPTIONS,
};
