# Pyrite Financial — Braze identity demo

A one-page mortgage demo site for a fictional bank. It shows the Braze Web SDK
going from an anonymous visitor to a known user, then creates a duplicate
profile on purpose and merges it away.

No build step: static HTML/CSS/JS plus two Vercel serverless functions in `api/`.

## Deploy to Vercel

1. Push this folder to a GitHub repo and import it in Vercel, **or** run `npx vercel` from this folder.
   Framework preset: **Other**. No build command, no output directory.
2. Add these environment variables in **Vercel → Project → Settings → Environment Variables**, then redeploy:

| Variable | Value | Used by |
|---|---|---|
| `BRAZE_WEB_API_KEY` | Web app API key (Braze → Settings → App Settings) | Browser SDK |
| `BRAZE_SDK_ENDPOINT` | e.g. `sdk.iad-01.braze.com` | Browser SDK |
| `BRAZE_REST_API_KEY` | REST key with the `users.merge` permission | `/api/merge` (server only) |
| `BRAZE_REST_ENDPOINT` | e.g. `https://rest.iad-01.braze.com` | `/api/merge` |
| `DEMO_PASSCODE` | any string (recommended) | Guards `/api/merge` |
| `BRAZE_SDK_VERSION` | optional, defaults to `5.6` | Browser SDK |

Use a **dev/demo workspace**. Anyone who can reach `/api/merge` can merge
users in that workspace, so set `DEMO_PASSCODE`.

For local preview without Vercel, put the Web SDK key and endpoint in `config.js`
and open `index.html` or serve the folder with any static server. The merge button needs Vercel
(`npx vercel dev`) because it calls the API route.

## Demo script

Open the **Braze demo** button (bottom right). It shows the current Braze user,
device ID, and each call sent to Braze.

### 1. Anonymous → known

1. Start fresh: **Log out → new anonymous visitor** in the panel.
2. Browse while logged out: click **View details** on a couple of rates, change
   the calculator, click **Save this estimate**.
   Events: `mortgage_page_viewed`, `mortgage_rate_viewed`, `mortgage_estimate_saved`;
   attributes: `last_viewed_mortgage_product`, `mortgage_estimated_payment`, `mortgage_home_price`.
3. In Braze, search the device ID from the panel (User Search → Braze ID / device)
   to show the anonymous profile holding that activity.
4. Click **Get pre-qualified** → log in with a **new** customer ID (e.g. `cust_10421`),
   first name, and email. The SDK calls `changeUser()`.
5. In Braze, open `cust_10421`: the anonymous browsing events and attributes are
   now on the known profile, followed by `signed_in` and `prequalification_started`.

Use a customer ID that has never existed in the workspace. Braze merges the
anonymous data cleanly when it identifies a new user; if the external ID already
exists, check current Braze docs on how anonymous data is handled.

### 2. Create a duplicate, then fix it

The story: the mortgage app keys users by email, while online banking uses a
customer ID, so the same person ends up with two profiles.

1. While logged in as `cust_10421`, click **Create duplicate** in the panel.
   It calls `changeUser("flora@pyrite.test")` (the email, or whatever you type)
   and sets the same email and first name.
2. In Braze, search by email: two profiles, `cust_10421` and `flora@pyrite.test`.
3. Click **Fix: merge into primary**. `/api/merge` calls
   `POST /users/merge` with the email-keyed profile as `identifier_to_merge`
   and `cust_10421` as `identifier_to_keep`. The device is switched back to `cust_10421`.
4. Refresh the email search after a minute: one profile, `cust_10421`, carrying
   the events from both.

You can also fix it from the dashboard's duplicate-user tools instead of the button.

## Files

- `index.html` — the mortgage page, header, sign-in dialog, demo panel
- `styles.css` — styling based on the design reference
- `app.js` — rates, calculator, Braze wrapper, demo flows
- `config.js` — local fallback for Web SDK settings
- `api/config.js` — serves Web SDK settings from env vars
- `api/merge.js` — server-side call to Braze `/users/merge`
