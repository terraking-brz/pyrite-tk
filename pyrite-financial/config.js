// Fallback Braze config for local preview. On Vercel, set environment variables
// instead (BRAZE_WEB_API_KEY, BRAZE_SDK_ENDPOINT) and /api/config serves them.
// The Web SDK key is a client-side key, so it is safe to expose in the browser.
window.PYRITE_CONFIG = {
  brazeApiKey: "",          // e.g. "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
  brazeBaseUrl: "",         // e.g. "sdk.iad-01.braze.com"
  brazeSdkVersion: "5.6",   // loaded from js.appboycdn.com/web-sdk/<version>/braze.min.js
};
