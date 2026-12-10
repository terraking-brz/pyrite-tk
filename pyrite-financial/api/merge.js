// Merges a duplicate Braze profile into the primary one via the REST API.
// The REST key stays server-side. Use a dev/demo workspace only.
//
// Env vars:
//   BRAZE_REST_API_KEY   REST key with the users.merge permission
//   BRAZE_REST_ENDPOINT  e.g. https://rest.iad-01.braze.com
//   DEMO_PASSCODE        optional; if set, callers must send it in x-demo-passcode
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  const { BRAZE_REST_API_KEY, BRAZE_REST_ENDPOINT, DEMO_PASSCODE } = process.env;
  if (!BRAZE_REST_API_KEY || !BRAZE_REST_ENDPOINT) {
    return res.status(500).json({ error: "BRAZE_REST_API_KEY / BRAZE_REST_ENDPOINT not set" });
  }
  if (DEMO_PASSCODE && req.headers["x-demo-passcode"] !== DEMO_PASSCODE) {
    return res.status(401).json({ error: "Wrong demo passcode" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const keep = String(body.keep || "").trim();
  const merge = String(body.merge || "").trim();
  if (!keep || !merge || keep === merge) {
    return res.status(400).json({ error: "Provide two different external IDs: keep and merge" });
  }

  const r = await fetch(`${BRAZE_REST_ENDPOINT.replace(/\/$/, "")}/users/merge`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${BRAZE_REST_API_KEY}` },
    body: JSON.stringify({
      merge_updates: [
        { identifier_to_merge: { external_id: merge }, identifier_to_keep: { external_id: keep } },
      ],
    }),
  });
  const data = await r.json().catch(() => ({}));
  return res.status(r.ok ? 200 : r.status).json(r.ok ? data : { error: data.message || "Braze error", details: data });
}
