import { app, initializeServices } from "../backend/dist/app.js";

export function stripApiPrefix(url) {
  return url.replace(/^\/api(?=\/|\?|$)/, "") || "/";
}

export default async function handler(req, res) {
  try {
    await initializeServices();
    req.url = stripApiPrefix(req.url);
    return app(req, res);
  } catch {
    console.error("Backend initialization failed");
    return res.status(503).json({ msg: "Service temporarily unavailable" });
  }
}
