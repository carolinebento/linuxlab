import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
const digest = (value) => createHash("sha256").update(value).digest("hex");
const lifetime = 30 * 86400000;

export function installAccounts(app, db, cookie) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL, hash BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      digest TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
      expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
  `);
  const failures = new Map();
  const findSession = db.prepare(`SELECT users.id, users.email FROM sessions
    JOIN users ON users.id = sessions.user_id WHERE digest=? AND expires>?`);
  app.use("/api", (req, res, next) => {
    req.sessionHash = digest(req.cookies.account || "");
    req.user = findSession.get(req.sessionHash, Date.now());
    if (req.user) req.owner = "user:" + req.user.id;
    next();
  });
  app.post("/api/account/logout", (req, res) => {
    db.prepare("DELETE FROM sessions WHERE digest=?").run(req.sessionHash);
    res.clearCookie("account", cookie).json(true);
  });
  app.post(
    ["/api/account/login", "/api/account/register"],
    async (req, res) => {
      if (req.user)
        return res.status(409).send("Saia da conta atual primeiro.");
      const register = req.path.endsWith("/register");
      const email = String(req.body.email || "")
        .trim()
        .toLowerCase();
      const password = req.body.password;
      if (
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        typeof password !== "string" ||
        password.length < 8 ||
        password.length > 128
      )
        return res
          .status(400)
          .send("Use um e-mail válido e senha de 8 a 128 caracteres.");
      const now = Date.now();
      const hits = (failures.get(req.ip) || []).filter((t) => now - t < 300000);
      if (hits.length >= 10)
        return res.status(429).send("Tente novamente em cinco minutos.");
      failures.set(req.ip, [...hits, now]);
      const user = db.prepare("SELECT * FROM users WHERE email=?").get(email);
      const salt = user?.salt || randomBytes(16).toString("hex");
      const hash = await derive(password, salt, 64);
      if (!register && (!user || !timingSafeEqual(hash, user.hash)))
        return res.status(401).send("E-mail ou senha inválidos.");
      const sid = randomBytes(32).toString("hex");
      db.exec("BEGIN IMMEDIATE");
      try {
        let id = user?.id;
        if (register) {
          const result = db
            .prepare(
              "INSERT OR IGNORE INTO users(email,salt,hash) VALUES(?,?,?)",
            )
            .run(email, salt, hash);
          if (!result.changes) {
            db.exec("ROLLBACK");
            return res
              .status(409)
              .send("E-mail já cadastrado. Entre na sua conta.");
          }
          id = result.lastInsertRowid;
        }
        if (req.body.importGuest === true) {
          const owner = "user:" + id;
          db.prepare("UPDATE attempts SET owner=? WHERE owner=?").run(
            owner,
            req.owner,
          );
          const plans = db
            .prepare("SELECT items FROM plans WHERE owner IN (?,?)")
            .all(owner, req.owner);
          const combined = [
            ...new Set(plans.flatMap((p) => JSON.parse(p.items))),
          ];
          db.prepare("INSERT OR REPLACE INTO plans VALUES(?,?)").run(
            owner,
            JSON.stringify(combined),
          );
          db.prepare("DELETE FROM plans WHERE owner=?").run(req.owner);
        }
        db.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
        db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
          digest(sid),
          id,
          now + lifetime,
        );
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      failures.delete(req.ip);
      res.cookie("account", sid, { ...cookie, maxAge: lifetime }).json(true);
    },
  );
}
