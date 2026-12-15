import React, { useEffect, useState } from "react";
import { Download, Send, MessageSquare, Check, X } from "lucide-react";
import { api } from "./api.js";

const date = (n) =>
  new Date(n).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });

function useSubmission(after) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState("");
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setPending(true);
    setResult("");
    try {
      const { count } = await api("contributions", data);
      form.reset();
      setResult(
        count === 1
          ? "Enviado para revisão."
          : count + " questões enviadas para revisão.",
      );
      after?.();
    } catch (e) {
      setResult(e.message);
    } finally {
      setPending(false);
    }
  }
  return { submit, pending, result };
}

export function Contribute() {
  const [kind, select] = useState("Questão");
  const [list, update] = useState([]);
  const [error, setError] = useState("");
  function load() {
    api("contributions")
      .then(update)
      .catch((e) => setError(e.message));
  }
  useEffect(load, []);
  return (
    <>
      <h1>Contribuir</h1>
      <p>
        A equipe revisa cada envio antes de publicar. Envie apenas materiais que
        você pode compartilhar.
      </p>
      <div className="actions">
        {["Questão", "Blog", "Guia", "Documento", "Livro", "Outro"].map((k) => (
          <button
            key={k}
            className={kind === k ? "primary" : "secondary"}
            aria-pressed={kind === k}
            onClick={() => select(k)}
          >
            {k === "Questão" ? "Questões" : k}
          </button>
        ))}
      </div>
      <SubmissionForm key={kind} kind={kind} after={load} />
      <div className="heading">
        <h2>Meus envios</h2>
        <button onClick={load}>Atualizar</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!list.length && <p>Suas contribuições e comentários aparecerão aqui.</p>}
      {list.map((item) => (
        <section className="box spaced submission" key={item.id}>
          <div className="row">
            <strong>{item.title}</strong>
            <small>{item.status}</small>
          </div>
          <small>
            {item.kind} · {date(item.created)}
          </small>
          {item.note && <p>Mensagem da equipe — {item.note}</p>}
        </section>
      ))}
    </>
  );
}

function SubmissionForm({ kind, after }) {
  const { pending, submit, result } = useSubmission(after);
  const required = ["Documento", "Livro"].includes(kind);
  return (
    <form className="box spaced" onSubmit={submit}>
      <input type="hidden" name="kind" value={kind} />
      {kind === "Questão" ? (
        <>
          <div className="heading">
            <h2>Enviar questões</h2>
            <a href="/modelo-questoes.json" download>
              <Download />
              Baixar modelo JSON
            </a>
          </div>
          <p>
            Use os tópicos 1 a 5 para Linux Essentials ou 101 a 110 para LPIC-1.
            Numere as alternativas a partir de 1. Para respostas escritas, deixe
            a lista de alternativas vazia e informe as respostas aceitas em
            “corretas”.
          </p>
          <label>
            Arquivo JSON · até 50 questões e 1 MB
            <input type="file" name="file" accept=".json" required />
          </label>
        </>
      ) : (
        <>
          <label>
            Título
            <input name="title" maxLength={160} required />
          </label>
          <label>
            {required ? "Descrição" : "Conteúdo"}
            <textarea name="body" rows={6} maxLength={30000} />
          </label>
          <label>
            Anexo {required ? "obrigatório" : "opcional"} · PDF, DOC, DOCX, ODT,
            PPTX, TXT ou MD · até 20 MB
            <input
              type="file"
              name="file"
              accept=".pdf,.doc,.docx,.odt,.pptx,.txt,.md"
              required={required}
            />
          </label>
        </>
      )}
      <button className="primary" disabled={pending}>
        <Send />
        Enviar para revisão
      </button>
      <p role="status">{result}</p>
    </form>
  );
}

export function Discussion({ post, loggedIn, go }) {
  const { pending, submit, result } = useSubmission();
  return (
    <section className="discussion">
      <h3>
        <MessageSquare /> Discussão ({post.comments.length})
      </h3>
      {post.comments.map((c) => (
        <div key={c.id}>
          <small>
            Participante {c.author} · {date(c.created)}
          </small>
          <article>{c.body}</article>
        </div>
      ))}
      {loggedIn ? (
        <form onSubmit={submit}>
          <input type="hidden" name="kind" value="Comentário" />
          <input type="hidden" name="parent" value={post.id} />
          <label>
            Seu comentário
            <textarea name="body" rows={3} maxLength={2000} required />
          </label>
          <button className="secondary" disabled={pending}>
            Enviar para revisão
          </button>
          <p role="status">{result}</p>
        </form>
      ) : (
        <button className="link" onClick={() => go("Conta")}>
          Entrar para comentar
        </button>
      )}
    </section>
  );
}

export function ReviewQueue({ refresh, run, pending }) {
  const [items, setItems] = useState([]);
  async function load() {
    setItems(await api("admin/contributions"));
  }
  useEffect(() => {
    run(load);
  }, []);
  function decide(event, id) {
    event.preventDefault();
    const status = event.nativeEvent.submitter.value;
    const note = new FormData(event.currentTarget).get("note");
    run(async () => {
      await api("admin/contributions/" + id, { status, note });
      await load();
      await refresh();
    });
  }
  return (
    <section className="box spaced submission">
      <div className="row">
        <h2>Contribuições pendentes ({items.length})</h2>
        <button className="link" disabled={pending} onClick={() => run(load)}>
          Atualizar fila
        </button>
      </div>
      {items.map((item) => {
        const q = item.question;
        return (
          <details key={item.id} className="review">
            <summary>
              {item.kind} · {item.title}
            </summary>
            <p>
              {item.email} · {date(item.created)}
            </p>
            {q ? (
              <>
                <strong>Tópico {q.topic}</strong>
                {q.options.length > 0 && (
                  <ol>
                    {q.options.map((answer, i) => (
                      <li key={i}>{answer}</li>
                    ))}
                  </ol>
                )}
                <p>
                  Gabarito —{" "}
                  {q.options.length
                    ? q.key.map((i) => q.options[i]).join(" · ")
                    : q.key.join(" / ")}
                </p>
                <article>{q.explanation}</article>
              </>
            ) : (
              <article>{item.body}</article>
            )}
            {item.filename && (
              <a href={"/api/admin/contributions/" + item.id + "/file"}>
                <Download />
                {item.filename}
              </a>
            )}
            <form onSubmit={(event) => decide(event, item.id)}>
              <label>
                Mensagem ao autor (opcional)
                <textarea name="note" maxLength={500} rows={2} />
              </label>
              <div className="actions">
                <button disabled={pending} className="primary" value="Aprovado">
                  <Check />
                  Aprovar e publicar
                </button>
                <button
                  disabled={pending}
                  className="secondary"
                  value="Recusado"
                >
                  <X />
                  Recusar
                </button>
              </div>
            </form>
          </details>
        );
      })}
    </section>
  );
}
