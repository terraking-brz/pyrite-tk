// Serves the client-side Braze Web SDK settings from Vercel environment variables.
export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    brazeApiKey: process.env.BRAZE_WEB_API_KEY || "",
    brazeBaseUrl: process.env.BRAZE_SDK_ENDPOINT || "",
    brazeSdkVersion: process.env.BRAZE_SDK_VERSION || "5.6",
  });
}
