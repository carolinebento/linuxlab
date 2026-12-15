const text = (v, max) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;
function parseQuestions(file) {
  if (!file || !/\.json$/i.test(file.originalname) || file.size > 1024 * 1024)
    throw Error("Envie um arquivo JSON de até 1 MB.");
  let batch;
  try {
    batch = JSON.parse(
      file.buffer.toString("utf8").replace(/^\uFEFF/, ""),
    ).questoes;
  } catch {
    throw Error("JSON inválido. Confira a sintaxe e o modelo.");
  }
  if (!Array.isArray(batch) || !batch.length || batch.length > 50)
    throw Error('Inclua de 1 a 50 itens na lista "questoes".');
  return batch.map((item, index) => {
    const {
      topico: topic,
      enunciado: prompt,
      alternativas: options,
      corretas: answers,
      explicacao: explanation,
    } = item || {};
    function fail(msg) {
      throw Error("Questão " + (index + 1) + " — " + msg);
    }
    if (
      !Number.isInteger(topic) ||
      !((topic >= 1 && topic <= 5) || (topic >= 101 && topic <= 110))
    )
      fail("Use um tópico de 1 a 5 ou de 101 a 110.");
    if (!text(prompt, 3000) || !text(explanation, 3000))
      fail(
        "Preencha o enunciado e a explicação com até 3.000 caracteres cada.",
      );
    if (
      !Array.isArray(options) ||
      options.length === 1 ||
      options.length > 8 ||
      !options.every((o) => text(o, 500)) ||
      new Set(options.map((o) => o.trim())).size !== options.length
    )
      fail("Use de 2 a 8 alternativas distintas ou uma lista vazia.");
    if (
      !Array.isArray(answers) ||
      !answers.length ||
      answers.length > 10 ||
      new Set(answers).size !== answers.length
    )
      fail("Informe as respostas corretas sem repetições.");
    if (
      options.length &&
      !answers.every(
        (n) => Number.isInteger(n) && n >= 1 && n <= options.length,
      )
    )
      fail("Numere as alternativas corretas a partir de 1.");
    if (!options.length && !answers.every((v) => text(v, 500)))
      fail("Informe as respostas por escrito.");
    return {
      topic,
      prompt: prompt.trim(),
      options,
      key: options.length
        ? answers.map((n) => n - 1)
        : answers.map((v) => v.trim()),
      explanation: explanation.trim(),
      source: "Comunidade",
    };
  });
}

export function installContributions(app, db, upload, validAttachment, byId) {
  db.exec(`CREATE TABLE IF NOT EXISTS contributions(
 id INTEGER PRIMARY KEY AUTOINCREMENT, author INTEGER NOT NULL REFERENCES users(id),
 kind TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,filename TEXT,file BLOB,
 question TEXT, parent INTEGER REFERENCES posts(id) ON DELETE CASCADE,
 created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'Pendente',note TEXT NOT NULL DEFAULT '');
 CREATE INDEX IF NOT EXISTS contribution_queue ON contributions(status,kind);
 CREATE INDEX IF NOT EXISTS contribution_author ON contributions(author,id);
 CREATE TRIGGER IF NOT EXISTS detach_discussion AFTER UPDATE OF kind ON posts
 WHEN OLD.kind='Blog' AND NEW.kind!='Blog' BEGIN
 DELETE FROM contributions WHERE parent=OLD.id;
 END;`);
  function register(row) {
    const question = { ...JSON.parse(row.question), id: "community-" + row.id };
    byId.set(question.id, question);
  }
  for (const row of db
    .prepare(
      "SELECT id,question FROM contributions WHERE kind='Questão' AND status='Aprovado'",
    )
    .all())
    register(row);
  const post = db.prepare(
    "SELECT title FROM posts WHERE id=? AND kind='Blog' AND published=1",
  );
  const insert = db.prepare(
    "INSERT INTO contributions(author,kind,title,body,filename,file,question,parent,created) VALUES(?,?,?,?,?,?,?,?,?)",
  );
  const pending = db.prepare(
    "SELECT COUNT(*) AS total FROM contributions WHERE author=? AND status='Pendente'",
  );
  app.use("/api/contributions", (req, res, next) =>
    req.user
      ? next()
      : res.status(401).send("Entre na sua conta para contribuir."),
  );
  app.get("/api/contributions", (req, res) => {
    res.json(
      db
        .prepare(
          "SELECT id,kind,title,created,status,note FROM contributions WHERE author=? ORDER BY id DESC",
        )
        .all(req.user.id),
    );
  });
  app.post("/api/contributions", upload.single("file"), (req, res) => {
    const { kind, title, body = "", parent } = req.body;
    const author = req.user.id;
    const created = Date.now();
    let entries;
    if (kind === "Questão") {
      try {
        entries = parseQuestions(req.file).map((q) => [
          q.prompt,
          "",
          null,
          null,
          JSON.stringify(q),
          null,
        ]);
      } catch (e) {
        return res.status(400).send(e.message);
      }
    } else if (kind === "Comentário") {
      const blog = post.get(parent || null);
      if (!blog || req.file || !text(body, 2000))
        return res
          .status(400)
          .send(
            "Selecione um artigo publicado e escreva até 2.000 caracteres.",
          );
      entries = [[blog.title, body.trim(), null, null, null, parent]];
    } else {
      if (
        !["Guia", "Blog", "Documento", "Livro", "Outro"].includes(kind) ||
        !text(title, 160) ||
        typeof body !== "string" ||
        body.length > 30000 ||
        (!body.trim() && !req.file)
      )
        return res
          .status(400)
          .send("Preencha o título e inclua texto ou anexo.");
      if (req.file && !validAttachment(req.file))
        return res.status(400).send("Confira o formato do anexo.");
      if (["Documento", "Livro"].includes(kind) && !req.file)
        return res.status(400).send("Anexe o arquivo.");
      const filename = req.file
        ? Buffer.from(req.file.originalname, "latin1").toString()
        : null;
      entries = [
        [
          title.trim(),
          body.trim(),
          filename,
          req.file?.buffer || null,
          null,
          null,
        ],
      ];
    }
    if (pending.get(author).total + entries.length > 50)
      return res
        .status(429)
        .send("O limite é de 50 contribuições pendentes por conta.");
    db.exec("BEGIN IMMEDIATE");
    try {
      for (const entry of entries) insert.run(author, kind, ...entry, created);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    res.status(201).json({ count: entries.length });
  });
  app.get("/api/admin/contributions", (req, res) => {
    const rows = db
      .prepare(
        `SELECT c.id,c.title,c.kind,c.body,c.created,c.filename,c.question,c.parent,u.email
 FROM contributions c JOIN users u ON u.id=c.author WHERE c.status='Pendente' ORDER BY c.id`,
      )
      .all();
    res.json(rows.map((r) => ({ ...r, question: JSON.parse(r.question) })));
  });
  app.get("/api/admin/contributions/:id/file", (req, res) => {
    const row = db
      .prepare(
        "SELECT filename,file FROM contributions WHERE id=? AND status='Pendente'",
      )
      .get(req.params.id);
    if (!row?.file) return res.sendStatus(404);
    res
      .attachment(row.filename)
      .type("application/octet-stream")
      .set("Content-Security-Policy", "default-src 'none'; sandbox")
      .send(Buffer.from(row.file));
  });
  app.post("/api/admin/contributions/:id", (req, res) => {
    const { status, note = "" } = req.body;
    if (
      !["Aprovado", "Recusado"].includes(status) ||
      typeof note !== "string" ||
      note.length > 500
    )
      return res.sendStatus(400);
    db.exec("BEGIN IMMEDIATE");
    let row;
    try {
      row = db
        .prepare("SELECT * FROM contributions WHERE id=? AND status='Pendente'")
        .get(req.params.id);
      if (!row) {
        db.exec("ROLLBACK");
        return res
          .status(409)
          .send("Item já avaliado ou removido. Atualize a fila.");
      }
      if (status === "Aprovado") {
        if (row.parent && !post.get(row.parent)) {
          db.exec("ROLLBACK");
          return res.status(409).send("O artigo precisa estar publicado.");
        }
        if (!row.question && !row.parent)
          db.prepare(
            "INSERT INTO posts(title,kind,body,filename,file,published) VALUES(?,?,?,?,?,1)",
          ).run(row.title, row.kind, row.body, row.filename, row.file);
      }
      db.prepare(
        "UPDATE contributions SET status=?,note=?,file=NULL WHERE id=?",
      ).run(status, note.trim(), row.id);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    if (row.question && status === "Aprovado") register(row);
    res.json(true);
  });
}
