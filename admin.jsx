import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Terminal, Plus, Pencil, Trash2 } from "lucide-react";
import { api as request } from "./api.js";
import { Captcha } from "./captcha.jsx";
import { Publications } from "./publications.jsx";
const api = (path, ...args) => request("admin/" + path, ...args);
document.documentElement.dataset.theme =
  localStorage.theme ||
  (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
function Panel() {
  const [home, setHome] = useState(null);
  const [error, setError] = useState("");
  const [challenge, reset] = useState(0);
  const [pending, setPending] = useState(false);
  const [edit, editing] = useState(null);
  async function refresh() {
    setHome(await api("home"));
  }
  async function run(fn) {
    setError("");
    setPending(true);
    try {
      await fn();
    } catch (e) {
      setError(e.message);
      if (e.message === "Unauthorized") {
        editing(null);
        await refresh();
      }
    } finally {
      setPending(false);
      reset((v) => v + 1);
    }
  }
  useEffect(() => {
    run(refresh);
  }, []);
  return (
    <>
      <header>
        <div className="wrap top panel">
          <a className="brand" href="/">
            <span>
              <Terminal />
            </span>
            LinuxLab
          </a>
          <a href="/">Voltar ao site</a>
        </div>
      </header>
      <main className="wrap">
        {error && <p role="alert">{error}</p>}
        {home && (
          <Editor
            {...{ home, edit, editing, pending, challenge, refresh, run }}
          />
        )}
      </main>
    </>
  );
}
function Editor({ home, edit, editing, pending, challenge, refresh, run }) {
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    run(async () => {
      if (home.admin) {
        form.set("published", e.nativeEvent.submitter.value);
        await api("posts", form);
        editing(null);
      } else
        await api("login", {
          captcha: form.get("g-recaptcha-response"),
          password: form.get("password"),
        });
      await refresh();
    });
  }
  if (!home.admin)
    return (
      <form onSubmit={submit} className="box spaced login">
        <h2>Administração</h2>
        <label>
          Senha de administrador
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <Captcha key={challenge} siteKey={home.siteKey} />
        <button disabled={pending} className="primary">
          Entrar
        </button>
      </form>
    );
  return (
    <>
      <div className="heading">
        <h1>Administração</h1>
        {
          <div className="actions">
            <button className="primary" onClick={() => editing({})}>
              <Plus />
              Criar conteúdo
            </button>
            <button
              onClick={() =>
                run(async () => {
                  await api("logout", {});
                  editing(null);
                  await refresh();
                })
              }
            >
              Sair
            </button>
          </div>
        }
      </div>
      {edit && (
        <form className="box spaced" key={edit.id || "new"} onSubmit={submit}>
          <input type="hidden" name="id" value={edit.id || ""} />
          <label>
            Categoria
            <select name="kind" defaultValue={edit.kind}>
              <option>Guia</option>
              <option>Blog</option>
              <option>Documento</option>
            </select>
          </label>
          <label>
            Título
            <input required name="title" defaultValue={edit.title} />
          </label>
          <label>
            Conteúdo
            <textarea name="body" rows="8" defaultValue={edit.body} />
          </label>
          <label>
            Anexo · até 20 MB {edit.filename}
            <input
              type="file"
              name="file"
              accept=".pdf,.doc,.docx,.txt,.md,.odt,.pptx"
            />
          </label>
          <div className="actions">
            <button className="primary" value="1">
              Publicar
            </button>
            <button className="secondary" value="0">
              Salvar rascunho
            </button>
            <button type="button" onClick={() => editing(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      <Publications
        posts={home.posts}
        fileBase="/api/admin/files/"
        actions={(p) => (
          <div className="actions">
            <button
              onClick={() => {
                editing(p);
                window.scrollTo(0, 0);
              }}
            >
              <Pencil />
              Editar
            </button>
            <button
              onClick={() =>
                confirm("Excluir esta publicação?") &&
                run(async () => {
                  await api("posts/" + p.id, undefined, "DELETE");
                  editing(null);
                  await refresh();
                })
              }
            >
              <Trash2 />
              Excluir
            </button>
          </div>
        )}
      />
    </>
  );
}
createRoot(document.getElementById("root")).render(<Panel />);
