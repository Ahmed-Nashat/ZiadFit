import { app, initializeServices } from "../backend/dist/app.js";

export default async function handler(req, res) {
  try {
    await initializeServices();
    const url = new URL(req.url, "http://localhost");
    const route = url.searchParams.get("__route") || "";
    url.searchParams.delete("__route");
    url.searchParams.delete("path");
    req.url = `/${route}${url.search}`;
    // Vercel may attach its parsed query to the request before Express runs.
    // Let Express parse the cleaned URL, without the internal routing parameter.
    delete req.query;
    return app(req, res);
  } catch {
    console.error("Backend initialization failed");
    return res.status(503).json({ msg: "Service temporarily unavailable" });
  }
}
