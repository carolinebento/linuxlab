import {
  createHmac,
  createHash,
  randomBytes,
  timingSafeEqual,
  scrypt,
} from "node:crypto";
import { promisify } from "node:util";
import fs from "node:fs";
const derive = promisify(scrypt);
const digest = (value) => createHash("sha256").update(value).digest("hex");
export const production = process.env.NODE_ENV === "production";
export const siteKey = process.env.RECAPTCHA_SITE_KEY || "";
const secret = process.env.RECAPTCHA_SECRET_KEY;
const origin = process.env.PUBLIC_ORIGIN
  ? new URL(process.env.PUBLIC_ORIGIN)
  : null;
if (
  production &&
  (!siteKey ||
    !secret ||
    origin?.protocol !== "https:" ||
    (process.env.ADMIN_PASSWORD?.length || 0) < 16 ||
    !process.env.DATA_DIR)
)
  throw Error(
    "Produção requer PUBLIC_ORIGIN HTTPS, DATA_DIR, ADMIN_PASSWORD (mínimo 16 caracteres), RECAPTCHA_SITE_KEY e RECAPTCHA_SECRET_KEY.",
  );
if (Boolean(siteKey) !== Boolean(secret))
  throw Error("Configure as duas chaves do reCAPTCHA.");
export const cookie = {
  httpOnly: true,
  sameSite: "strict",
  secure: production || process.env.COOKIE_SECURE === "1",
};

export function protect(app) {
  app.disable("x-powered-by");
  if (process.env.TRUST_PROXY) app.set("trust proxy", process.env.TRUST_PROXY);
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Content-Security-Policy":
        "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/; frame-src https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/; connect-src 'self' https://www.google.com/recaptcha/; style-src 'self' 'unsafe-inline'; img-src 'self' data:",
    });
    if (production) res.set("Strict-Transport-Security", "max-age=31536000");
    if (req.method !== "GET" && req.method !== "HEAD") {
      const expected =
        origin?.origin || req.protocol + "://" + req.headers.host;
      if (
        req.headers["sec-fetch-site"] === "cross-site" ||
        ((production || req.headers.origin) && req.headers.origin !== expected)
      )
        return res.sendStatus(403);
    }
    next();
  });
}
async function verify(req, res, next) {
  if (!siteKey) return next();
  const response = req.body?.captcha;
  if (typeof response !== "string" || !response || response.length > 8192)
    return res.status(403).send("Confirme o reCAPTCHA.");
  try {
    const check = await fetch(
      "https://www.google.com/recaptcha/api/siteverify",
      {
        method: "POST",
        body: new URLSearchParams({ secret, response }),
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!check.ok) throw Error();
    const result = await check.json();
    if (
      result.success !== true ||
      result.hostname !== (origin?.hostname || req.hostname)
    )
      return res
        .status(403)
        .send(
          "Validação recusada ou expirada. Confirme o reCAPTCHA novamente.",
        );
  } catch {
    return res
      .status(503)
      .send("Serviço reCAPTCHA indisponível. Tente novamente.");
  }
  next();
}
export async function installSecurity(app, db, dir) {
  db.exec(`CREATE TABLE IF NOT EXISTS admin_sessions(digest TEXT PRIMARY KEY,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS auth_limits(ip TEXT PRIMARY KEY, hits INTEGER, expires INTEGER);
 CREATE INDEX IF NOT EXISTS auth_expiry ON auth_limits(expires);`);
  const path = dir + "/admin.txt";
  if (!process.env.ADMIN_PASSWORD && !fs.existsSync(path))
    fs.writeFileSync(path, randomBytes(16).toString("hex"), { mode: 0o600 });
  const password =
    process.env.ADMIN_PASSWORD || fs.readFileSync(path, "utf8").trim();
  if (!password) throw Error("Senha administrativa vazia.");
  const salt = randomBytes(16);
  const expected = await derive(password, salt, 32);
  const sessionDigest = (value) =>
    createHmac("sha256", password).update(value).digest("hex");
  const adminCookie = { ...cookie, path: "/api/admin" };
  const increment = db.prepare(
    `INSERT INTO auth_limits VALUES(?,1,?) ON CONFLICT(ip) DO UPDATE SET hits=hits+1 RETURNING hits`,
  );
  app.post(
    ["/api/admin/login", "/api/account/login", "/api/account/register"],
    (req, res, next) => {
      const now = Date.now();
      db.prepare("DELETE FROM auth_limits WHERE expires<=?").run(now);
      const route = req.path.toLowerCase().replace(/\/$/, "");
      const key = digest(req.ip + "|" + route);
      req.limitKey = key;
      if (
        increment.get(key, now + 300000).hits >
        (route === "/api/admin/login" ? 6 : 10)
      )
        return res
          .status(429)
          .send("Limite de tentativas atingido. Aguarde cinco minutos.");
      next();
    },
    verify,
  );
  app.use("/api/admin", (req, res, next) => {
    req.adminHash = sessionDigest(req.cookies.admin || "");
    req.admin = !!db
      .prepare("SELECT 1 FROM admin_sessions WHERE digest=? AND expires>?")
      .get(req.adminHash, Date.now());
    next();
  });
  app.post("/api/admin/login", async (req, res) => {
    const input = req.body?.password;
    if (
      typeof input !== "string" ||
      input.length > 1024 ||
      !timingSafeEqual(expected, await derive(input, salt, 32))
    )
      return res.status(401).send("Senha inválida.");
    db.prepare("DELETE FROM auth_limits WHERE ip=?").run(req.limitKey);
    const sid = randomBytes(32).toString("hex");
    const maxAge = 8 * 3600000;
    db.prepare("DELETE FROM admin_sessions WHERE expires<=? OR digest=?").run(
      Date.now(),
      req.adminHash,
    );
    db.prepare("INSERT INTO admin_sessions VALUES(?,?)").run(
      sessionDigest(sid),
      Date.now() + maxAge,
    );
    res.cookie("admin", sid, { ...adminCookie, maxAge }).json(true);
  });
  app.post("/api/admin/logout", (req, res) => {
    db.prepare("DELETE FROM admin_sessions WHERE digest=?").run(req.adminHash);
    res.clearCookie("admin", adminCookie).json(true);
  });
  app.get("/api/admin/home", (req, res) => {
    const posts = req.admin
      ? db
          .prepare(
            "SELECT id,title,kind,body,published,filename FROM posts ORDER BY id DESC",
          )
          .all()
      : [];
    res.json({ admin: req.admin, posts, siteKey });
  });
  app.use("/api/admin", (req, res, next) =>
    req.admin ? next() : res.sendStatus(401),
  );
}
