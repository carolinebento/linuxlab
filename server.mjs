import express from "express";
import multer from "multer";
import PDFDocument from "pdfkit";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  randomInt,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import fs from "node:fs";
import { build } from "esbuild";
import { installAccounts } from "./accounts.mjs";
import essentials from "./essentials.json" with { type: "json" };
import questions from "./questions.json" with { type: "json" };
import objectives from "./objectives.json" with { type: "json" };
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
await build({
  entryPoints: ["app.jsx"],
  bundle: true,
  minify: true,
  outfile: "public/app.js",
  define: { "process.env.NODE_ENV": '"production"' },
});
fs.copyFileSync(
  "node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  "public/font.woff2",
);
const app = express();
const dir = process.env.DATA_DIR || "data";
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(dir + "/linux.db");
db.exec(`CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY,owner TEXT, state TEXT);
CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY,title TEXT,kind TEXT,body TEXT,published INTEGER,filename TEXT,file BLOB);
CREATE TABLE IF NOT EXISTS plans(owner TEXT PRIMARY KEY,items TEXT);`);
if (db.prepare("PRAGMA user_version").get().user_version === 0) {
  db.exec("BEGIN");
  const guide = db.prepare(
    "INSERT INTO posts(title,kind,body,published) VALUES(?, 'Guia', ?, 1)",
  );
  guide.run(
    "Exame 101-500 · Laboratório de comandos e arquivos",
    `1. Em uma VM de estudos, use pwd e crie uma pasta vazia com mktemp -d. Entre no caminho exibido e crie um arquivo de texto com três linhas, duas delas iguais.

2. Execute sort arquivo | uniq -c, substituindo arquivo pelo nome escolhido. Verifique a contagem de cada linha. Explique por que a ordenação vem antes da contagem.

3. Crie uma segunda referência com ln arquivo copia e um link simbólico com ln -s arquivo atalho. Compare os números em ls -li. Quais entradas compartilham o inode?

4. Faça o tópico 103 e o 104. Revise no PDF as diferenças entre filtros, permissões e links antes de iniciar a prova completa.`,
  );
  guide.run(
    "Exame 102-500 · Roteiro de revisão em uma VM",
    `1. Consulte id e getent passwd para relacionar nomes, UIDs e grupos. Escreva uma expressão cron para executar uma tarefa às 8h nos dias úteis. Confira se chegou a 0 8 * * 1-5.

2. Em um sistema com systemd, use timedatectl e journalctl -b. Localize a zona de tempo e identifique uma mensagem do boot atual.

3. Compare ip addr, ip route e getent hosts localhost. Anote qual consulta mostra endereços, qual mostra a rota padrão e qual resolve nomes.

4. Revise a diferença entre authorized_keys e known_hosts. Pratique os tópicos 107 a 110 e refaça os exercícios que geraram dúvidas.`,
  );
  db.exec("PRAGMA user_version=1; COMMIT");
}
const token = () => randomBytes(32).toString("hex");
const secretPath = dir + "/admin.txt";
if (!process.env.ADMIN_PASSWORD && !fs.existsSync(secretPath))
  fs.writeFileSync(secretPath, token().slice(0, 20), { mode: 0o600 });
const salt = token();
const password = scryptSync(
  process.env.ADMIN_PASSWORD || fs.readFileSync(secretPath, "utf8").trim(),
  salt,
  32,
);
const admins = new Map(),
  failures = new Map();
const cookie = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.COOKIE_SECURE === "1",
};
app.use(express.static("public"), express.json({ limit: "256kb" }));
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (
    req.method !== "GET" &&
    req.headers.origin &&
    new URL(req.headers.origin).host !== req.headers.host
  )
    return res.sendStatus(403);
  const cookies = Object.fromEntries(
    (req.headers.cookie || "").split("; ").map((s) => s.split("=")),
  );
  req.cookies = cookies;
  req.owner = cookies.student;
  if (!/^[a-f0-9]{64}$/.test(req.owner || "")) {
    req.owner = token();
    res.cookie("student", req.owner, { ...cookie, maxAge: 31536000000 });
  }
  req.sid = cookies.admin;
  req.admin = admins.get(req.sid) > Date.now();
  next();
});
installAccounts(app, db, cookie);
app.post("/api/login", (req, res) => {
  const now = Date.now();
  const hits = (failures.get(req.ip) || []).filter((t) => now - t < 300000);
  if (hits.length >= 6)
    return res.status(429).send("Tente de novo em cinco minutos.");
  if (
    !timingSafeEqual(password, scryptSync(String(req.body.password), salt, 32))
  ) {
    failures.set(req.ip, [...hits, now]);
    return res.status(401).send("Senha inválida.");
  }
  failures.delete(req.ip);
  const sid = token();
  admins.set(sid, now + 28800000);
  res.cookie("admin", sid, { ...cookie, maxAge: 28800000 }).json(true);
});
app.post("/api/logout", (req, res) => {
  admins.delete(req.sid);
  res.clearCookie("admin", cookie).json(true);
});
const byId = new Map([...questions, ...essentials].map((q) => [q.id, q]));
function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function grade(q, value) {
  if (!q.options.length) return q.key.includes((value || "").trim());
  return (
    value?.length === q.key.length && q.key.every((k) => value.includes(k))
  );
}
function details(a) {
  const items = a.items.map(({ id, order }) => {
    const { key, explanation, reference, ...q } = byId.get(id);
    const show = a.finished || a.checked.includes(id);
    return {
      ...q,
      multiple: q.options.length > 0 && key.length > 1,
      order,
      ...(show
        ? {
            key,
            explanation,
            reference,
            right: grade(byId.get(id), a.answers[id]),
          }
        : {}),
    };
  });
  return { ...a, items, score: items.filter((q) => q.right).length };
}
function persist(a) {
  db.prepare("UPDATE attempts SET state=? WHERE id=?").run(
    JSON.stringify(a),
    a.id,
  );
}
function load(row) {
  const a = { ...JSON.parse(row.state), id: row.id };
  if (!a.finished && a.end && Date.now() >= a.end) {
    a.finished = a.end;
    persist(a);
  }
  return a;
}
app.get("/api/home", (req, res) => {
  const history = db
    .prepare("SELECT * FROM attempts WHERE owner=? ORDER BY id DESC")
    .all(req.owner)
    .map((row) => {
      const a = load(row);
      return {
        id: a.id,
        title: a.title,
        date: a.date,
        finished: a.finished,
        total: a.items.length,
        answered: Object.keys(a.answers).length,
        score: details(a).score,
      };
    });
  const posts = db
    .prepare(
      "SELECT id,title,kind,body,published,filename FROM posts WHERE published=1 OR ? ORDER BY id DESC",
    )
    .all(+req.admin);
  const plan = JSON.parse(
    db.prepare("SELECT items FROM plans WHERE owner=?").get(req.owner)?.items ||
      "[]",
  );
  res.json({
    admin: req.admin,
    email: req.user?.email,
    history,
    posts,
    plan,
    objectives,
    counts: [...questions, ...essentials].reduce((acc, q) => {
      acc[q.topic] = (acc[q.topic] || 0) + 1;
      return acc;
    }, {}),
  });
});
app.post("/api/plan", (req, res) => {
  const plan = [
    ...objectives.map(([name]) => name),
    ...[1, 2, 3, 4, 5].map((n) => "le-" + n),
  ].filter((name) => req.body.items.includes(name));
  db.prepare("INSERT OR REPLACE INTO plans VALUES(?,?)").run(
    req.owner,
    JSON.stringify(plan),
  );
  res.json(plan);
});
app.post("/api/attempts", (req, res) => {
  const { exam, topic, bank } = req.body;
  const pool = questions.filter((q) =>
    bank === "site"
      ? q.source === "LCNSQR"
      : bank === "study"
        ? q.source !== "LCNSQR"
        : true,
  );
  const weights = {};
  for (const [name, w] of objectives) {
    const t = name.slice(0, 3);
    weights[t] = (weights[t] || 0) + w;
  }
  const isEssentials = exam === "010-160" || [1, 2, 3, 4, 5].includes(topic);
  const selected = isEssentials
    ? [1, 2, 3, 4, 5].flatMap((t) => {
        const group = essentials.filter((q) => q.topic === t);
        if (topic) return topic === t ? group : [];
        return shuffle(group).slice(0, [7, 9, 9, 8, 7][t - 1]);
      })
    : topic
      ? pool.filter((q) => q.topic === topic)
      : Object.keys(weights)
          .filter((t) => (+t < 105 ? 101 : 102) === exam)
          .flatMap((t) => {
            const available = shuffle(pool.filter((q) => q.topic === +t));
            return bank === "site" ? available : available.slice(0, weights[t]);
          });
  if (!selected.length) return res.sendStatus(400);
  const date = Date.now();
  const a = {
    date,
    title: isEssentials
      ? "Linux Essentials 010-160" + (topic ? " · Tópico " + topic : "")
      : topic
        ? "Tópico " + topic
        : "Exame " + exam + "-500",
    end: topic ? null : date + (isEssentials ? 3600000 : 5400000),
    answers: {},
    checked: [],
    flags: [],
    items: shuffle(selected).map((q) => ({
      id: q.id,
      order: shuffle(q.options.map((_, i) => i)),
    })),
  };
  a.id = Number(
    db
      .prepare("INSERT INTO attempts(owner,state) VALUES(?,?)")
      .run(req.owner, JSON.stringify(a)).lastInsertRowid,
  );
  res.json(details(a));
});
app.use("/api/attempts/:id", (req, res, next) => {
  const row = db
    .prepare("SELECT * FROM attempts WHERE owner=? AND id=?")
    .get(req.owner, req.params.id);
  if (!row) return res.sendStatus(404);
  req.attempt = load(row);
  next();
});
app.get("/api/attempts/:id", (req, res) => res.json(details(req.attempt)));
app.post("/api/attempts/:id", (req, res) => {
  const a = req.attempt;
  if (!a.finished) {
    const { id, value, action } = req.body;
    if (action === "finish") a.finished = Date.now();
    else {
      if (!a.items.some((q) => q.id === id)) return res.sendStatus(400);
      const q = byId.get(id);
      if (action === "flag")
        a.flags = a.flags.includes(id)
          ? a.flags.filter((x) => x !== id)
          : [...a.flags, id];
      else if (!a.checked.includes(id)) {
        if (
          q.options.length
            ? !Array.isArray(value) ||
              value.some(
                (i) => !Number.isInteger(i) || q.options[i] === undefined,
              ) ||
              new Set(value).size !== value.length
            : typeof value !== "string" || value.length > 500
        )
          return res.sendStatus(400);
        if (value.length) a.answers[id] = value;
        else delete a.answers[id];
        if (!a.end && action === "check" && value.length) a.checked.push(id);
      }
    }
    persist(a);
  }
  res.json(details(a));
});
app.get("/api/attempts/:id/pdf", (req, res) => {
  const a = details(req.attempt);
  if (!a.finished) return res.sendStatus(409);
  const pdf = new PDFDocument({ size: "A4", margin: 48 });
  res.attachment("LPIC-" + a.id + ".pdf");
  pdf.pipe(res);
  pdf
    .fontSize(19)
    .text("LinuxLab   /   " + a.title)
    .fontSize(12)
    .text(
      new Date(a.date).toLocaleString("pt-BR") +
        "   •   " +
        a.score +
        " de " +
        a.items.length +
        " acertos",
    );
  a.items.forEach((q, i) => {
    if (pdf.y > 640) pdf.addPage();
    const format = (v) =>
      Array.isArray(v)
        ? v.map((k) => q.options[k]).join(" / ")
        : v || "Em branco";
    pdf
      .moveDown()
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor("#171717")
      .text(i + 1 + ". " + q.prompt);
    pdf
      .font("Helvetica")
      .text(
        (q.right ? "Correta" : "Incorreta") +
          " — Sua resposta: " +
          format(a.answers[q.id]),
      );
    pdf
      .text(
        "Gabarito: " + (q.options.length ? format(q.key) : q.key.join(" / ")),
      )
      .fillColor("#585858")
      .text(q.explanation);
  });
  pdf.end();
});
app.get("/api/files/:id", (req, res) => {
  const item = db
    .prepare(
      "SELECT filename,file FROM posts WHERE id=? AND (published=1 OR ?)",
    )
    .get(req.params.id, +req.admin);
  if (!item?.file) return res.sendStatus(404);
  res
    .attachment(item.filename)
    .set("X-Content-Type-Options", "nosniff")
    .send(Buffer.from(item.file));
});
app.use("/api/posts", (req, res, next) =>
  req.admin ? next() : res.sendStatus(401),
);
const upload = multer({
  limits: { fileSize: 20 * 1024 * 1024, files: 1, fields: 6 },
});
app.post("/api/posts", upload.single("file"), (req, res) => {
  const { id, title, body, kind, published } = req.body;
  const old = id ? db.prepare("SELECT * FROM posts WHERE id=?").get(id) : null;
  const filename = req.file
    ? Buffer.from(req.file.originalname, "latin1").toString()
    : old?.filename;
  if (
    !title?.trim() ||
    !["Guia", "Blog", "Documento"].includes(kind) ||
    (!body?.trim() && !filename) ||
    (filename && !/\.(pdf|docx?|txt|md|odt|pptx)$/i.test(filename))
  )
    return res
      .status(400)
      .send("Informe título e conteúdo ou anexe um documento válido.");
  const values = [
    title,
    kind,
    body,
    +(published === "1"),
    filename || null,
    req.file?.buffer || old?.file || null,
  ];
  if (old)
    db.prepare(
      "UPDATE posts SET title=?,kind=?,body=?,published=?,filename=?,file=? WHERE id=?",
    ).run(...values, id);
  else
    db.prepare(
      "INSERT INTO posts(title,kind,body,published,filename,file) VALUES(?,?,?,?,?,?)",
    ).run(...values);
  res.json(true);
});
app.delete("/api/posts/:id", (req, res) => {
  db.prepare("DELETE FROM posts WHERE id=?").run(req.params.id);
  res.json(true);
});
app.use((err, req, res, next) => {
  console.error(err.message);
  res
    .status(400)
    .send(
      err.code === "LIMIT_FILE_SIZE"
        ? "Arquivo maior que 20 MB."
        : "Não foi possível processar os dados.",
    );
});
app.listen(process.env.PORT || 3000, process.env.HOST || "127.0.0.1", () =>
  console.log("LinuxLab disponível na porta " + (process.env.PORT || 3000)),
);
