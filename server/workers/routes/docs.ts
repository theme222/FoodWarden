import { Scalar } from "@scalar/hono-api-reference";
import { Hono } from "hono";
import { SCALAR_ASSET_PATH } from "../../scalar-assets";
import { openApiDocument } from "../lib/openapi";
import type { AppBindings } from "../types";
import { requireUser } from "./middleware";

export const docsRoutes = new Hono<{ Bindings: AppBindings }>();

docsRoutes.get("/openapi.json", async (c) => {
  const user = await requireUser(c);
  if (user instanceof Response) return user;
  return c.json(openApiDocument);
});

docsRoutes.get(
  "/reference",
  async (c, next) => {
    c.header("Vary", "Accept");
    const user = await requireUser(c);
    if (user instanceof Response) {
      if ((c.req.header("accept") ?? "").includes("text/html")) {
        c.header("Cache-Control", "private, no-store");
        return c.redirect("/?next=%2Fapi%2Freference", 302);
      }
      return user;
    }
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "same-origin");
    return next();
  },
  Scalar((c) => {
    const nonce = btoa(
      String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))),
    );
    c.header(
      "Content-Security-Policy",
      [
        "default-src 'none'",
        `script-src 'self' 'nonce-${nonce}'`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self'",
        "worker-src 'self' blob:",
        "frame-ancestors 'none'",
        "base-uri 'none'",
        "form-action 'self'",
      ].join("; "),
    );
    return {
      nonce,
      url: "/api/openapi.json",
      pageTitle: "FoodWarden API Reference",
      theme: "purple",
      cdn: SCALAR_ASSET_PATH,
      proxyUrl: "",
      persistAuth: false,
      telemetry: false,
      withDefaultFonts: false,
      customCss:
        ':root{--scalar-font:"Lexend","Noto Sans Thai","Sarabun","Tahoma",system-ui,-apple-system,"Segoe UI",sans-serif;}',
    };
  }),
);
