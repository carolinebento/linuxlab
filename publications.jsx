import React, { useState } from "react";
import { Download } from "lucide-react";
export function Publications({
  posts: all,
  actions,
  discussion,
  fileBase = "/api/files/",
}) {
  const [filter, select] = useState("Todos");
  const posts = all.filter((p) => filter === "Todos" || p.kind === filter);
  return (
    <>
      {!actions && <h1>Biblioteca</h1>}
      <div className="actions">
        {["Todos", "Guia", "Documento", "Livro", "Blog", "Outro"].map((f) => (
          <button
            key={f}
            className={filter === f ? "primary" : "secondary"}
            onClick={() => select(f)}
          >
            {f}
          </button>
        ))}
      </div>
      {!posts.length && <p>Nenhuma publicação nesta categoria.</p>}
      {posts.map((p) => (
        <details className="box spaced" key={p.id}>
          <summary>
            {p.title}{" "}
            <small>
              {p.kind} {p.published ? "" : "· Rascunho"}
            </small>
          </summary>
          <article>{p.body}</article>
          {p.filename && (
            <a href={fileBase + p.id}>
              <Download />
              {p.filename}
            </a>
          )}
          {p.kind === "Blog" && discussion?.(p)}
          {actions?.(p)}
        </details>
      ))}
    </>
  );
}
