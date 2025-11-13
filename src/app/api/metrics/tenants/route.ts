export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const windowParam = url.searchParams.get("window") ?? "24h";

    const api = process.env.CHATBOT_API_URL || process.env.NEXT_PUBLIC_CHATBOT_API_URL;
    const key = process.env.DASHBOARD_API_KEY;

    if (!api) return new Response("CHATBOT_API_URL not set", { status: 500 });
    if (!key) return new Response("DASHBOARD_API_KEY not set", { status: 500 });

    const r = await fetch(`${api}/metrics/tenants?window=${encodeURIComponent(windowParam)}`, {
      headers: { "x-api-key": key },
    });

    const body = await r.text();
    return new Response(body, {
      status: r.status,
      headers: { "content-type": r.headers.get("content-type") ?? "application/json" },
    });
  } catch (e: any) {
    return new Response(`metrics/tenants proxy error: ${e?.message || e}`, { status: 500 });
  }
}
