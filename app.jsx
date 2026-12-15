import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Terminal,
  Sun,
  Moon,
  LockKeyhole,
  ArrowRight,
  ArrowUpRight,
  Clock3,
  ListChecks,
  BookOpen,
  ChevronRight,
  ChevronLeft,
  Flag,
  Download,
  Layers,
  Plus,
  History,
  Trash2,
  Pencil,
  CodeXml,
  Network,
  Cpu,
  HardDrive,
  Monitor,
  Users,
  Settings,
  Shield,
} from "lucide-react";

const topics = [
  "Arquitetura do sistema",
  "Instalação e gerenciamento de pacotes",
  "Comandos GNU e Unix",
  "Dispositivos e sistemas de arquivos",
  "Shells e scripts",
  "Interfaces de usuário e desktops",
  "Tarefas administrativas",
  "Serviços essenciais do sistema",
  "Fundamentos de redes",
  "Segurança",
];
const icons = [
  Cpu,
  Layers,
  Terminal,
  HardDrive,
  CodeXml,
  Monitor,
  Users,
  Settings,
  Network,
  Shield,
];
const labs = [
  "Inspecione os módulos com lsmod e compare as mensagens de dmesg e journalctl -b.",
  "Desenhe o particionamento de uma VM e localize o pacote de um executável com dpkg ou rpm.",
  "Filtre um log com grep, ordene os resultados com sort e edite uma cópia no vi.",
  "Em uma pasta temporária, crie links físicos e simbólicos e compare os inodes com ls -li.",
  'Crie um script que percorra "$@" e teste nomes com espaços.',
  "Identifique a sessão gráfica e experimente o teclado virtual e as opções de contraste.",
  "Leia as contas com getent e escreva uma expressão cron para os dias úteis.",
  "Consulte o fuso com timedatectl e filtre o journal por serviço.",
  "Compare ip addr, ip route e getent hosts para diagnosticar a conectividade de uma VM.",
  "Revise permissões dos arquivos pessoais e explique a diferença entre chaves públicas e privadas.",
];
const pages = [
  "Início",
  "Simulados",
  "Plano de estudos",
  "Biblioteca",
  "Histórico",
];
const date = (n) =>
  new Date(n).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
async function api(path, data, method) {
  const form = data instanceof FormData;
  const r = await fetch("/api/" + path, {
    method: method || (data ? "POST" : "GET"),
    headers: form ? {} : { "Content-Type": "application/json" },
    body: form ? data : JSON.stringify(data),
  });
  if (!r.ok) throw Error(await r.text());
  return r.json();
}
const essentialsTopics = [
  [
    "Comunidade Linux e código aberto",
    "Compare duas distribuições, suas licenças e os aplicativos disponíveis em cada uma.",
  ],
  [
    "Navegação no Linux",
    "Use pwd, cd e ls para percorrer diretórios. Consulte o manual com man e compare caminhos relativos e absolutos.",
  ],
  [
    "Poder da linha de comando",
    "Filtre um arquivo com grep, redirecione o resultado e crie um script simples para repetir a tarefa.",
  ],
  [
    "Sistema operacional Linux",
    "Identifique o hardware e os processos com lsblk e ps. Consulte a configuração de rede com ip addr.",
  ],
  [
    "Segurança e permissões",
    "Confira sua identidade com id. Em uma pasta de teste, compare as permissões antes e depois de chmod 640 em um arquivo.",
  ],
];
function Resources() {
  return (
    <details className="box spaced">
      <summary>Linux Essentials · Informações e materiais oficiais</summary>
      <p>
        Certificado vitalício, sem pré-requisitos. A prova tem 40 questões e
        dura 60 minutos. A versão atual é a 2.0 (010-200). O banco de 321
        questões comentadas é da versão 1.6 (010-160), disponível até abril de
        2027.
      </p>
      <div className="actions">
        <a
          target="_blank"
          href="https://www.lpi.org/pt-br/our-certifications/linux-essentials-overview/"
        >
          Visão geral ↗
        </a>
        <a
          target="_blank"
          href="https://www.lpi.org/pt-br/exam-010-objectives/"
        >
          Objetivos 010-200 ↗
        </a>
        {["010-160", "010-200"].map((code) => (
          <a
            key={code}
            target="_blank"
            href={
              "https://learning.lpi.org/pdfstore/LPI-Learning-Material-" +
              code +
              "-pt.pdf"
            }
          >
            <Download />
            Material {code} (PDF)
          </a>
        ))}
      </div>
    </details>
  );
}
function Account({ home, run, refresh, go }) {
  const [register, toggle] = useState(false);
  const [pending, setPending] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setPending(true);
    await run(async () => {
      await api("account/" + (register ? "register" : "login"), {
        email: data.get("email"),
        password: data.get("password"),
        importGuest: data.has("importGuest"),
      });
      await refresh();
      go("Início");
    });
    setPending(false);
  }
  if (home.email)
    return (
      <section className="box spaced login">
        <h2>Minha conta</h2>
        <p>{home.email}</p>
        <button
          className="secondary"
          onClick={() =>
            run(async () => {
              await api("account/logout", {});
              await refresh();
              go("Início");
            })
          }
        >
          Sair da conta
        </button>
      </section>
    );
  return (
    <form className="box spaced login" onSubmit={submit}>
      <h2>{register ? "Criar conta" : "Entrar no LinuxLab"}</h2>
      <label>
        E-mail
        <input
          type="email"
          name="email"
          autoComplete="email"
          required
          maxLength={254}
        />
      </label>
      <label>
        Senha
        <input
          type="password"
          name="password"
          autoComplete={register ? "new-password" : "current-password"}
          placeholder="Mínimo de 8 caracteres"
          minLength={8}
          maxLength={128}
          required
        />
      </label>
      {(home.history.length > 0 || home.plan.length > 0) && (
        <label className="choice">
          <input type="checkbox" name="importGuest" />
          Transferir o histórico e o progresso deste navegador para a conta
        </label>
      )}
      <div className="actions">
        <button disabled={pending} className="primary">
          {register ? "Cadastrar" : "Entrar"}
        </button>
        <button
          disabled={pending}
          type="button"
          onClick={() => toggle(!register)}
        >
          {register ? "Já tenho conta" : "Criar conta"}
        </button>
      </div>
    </form>
  );
}

function App() {
  const [le, changeCourse] = useState(localStorage.course === "le");
  const switcher = (
    <div className="courses" role="group" aria-label="Certificação">
      {["LPIC-1", "Linux Essentials"].map((label, i) => (
        <button
          key={label}
          aria-pressed={le === Boolean(i)}
          onClick={() => {
            changeCourse(Boolean(i));
            localStorage.course = i ? "le" : "lpic";
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );

  const [home, setHome] = useState(),
    [page, setPage] = useState("Início"),
    [bank, setBank] = useState("all"),
    [attempt, setAttempt] = useState(),
    [error, setError] = useState(""),
    [dark, setDark] = useState(() =>
      localStorage.theme
        ? localStorage.theme === "dark"
        : matchMedia("(prefers-color-scheme: dark)").matches,
    );
  const planQueue = useRef(Promise.resolve());
  async function run(fn) {
    try {
      setError("");
      await fn();
    } catch (e) {
      setError(e.message);
    }
  }
  async function refresh() {
    setHome(await api("home"));
  }
  useEffect(() => {
    run(refresh);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  function go(p) {
    if (p === "Início") setBank("all");
    setPage(p);
    setError("");
    window.scrollTo(0, 0);
    if (p !== "Plano de estudos") run(refresh);
  }
  function open(data) {
    run(async () => {
      const a =
        typeof data === "number"
          ? await api("attempts/" + data)
          : await api("attempts", { ...data, bank });
      setAttempt(a);
      go("Tentativa");
    });
  }
  if (!home) return <main>{error || "Carregando…"}</main>;

  const active = home.history.find(
    (a) => !a.finished && a.title.startsWith("Linux Essentials") === le,
  );
  const lpicDone = home.plan.filter((t) => !t.startsWith("le-")).length;
  const essentialsExam = (
    <>
      <div className="heading">
        <h2>Simulado Linux Essentials</h2>
      </div>
      <button
        className="box exam full"
        onClick={() => open({ exam: "010-160" })}
      >
        <span className="square">
          <Terminal />
        </span>
        <div>
          <h3>Exame 010-160</h3>
          <p>Versão 1.6 · 321 questões no banco</p>
          <div className="meta">
            <ListChecks />
            40 questões <Clock3 />
            60 min
          </div>
        </div>
        <span className="circle">
          <ArrowUpRight />
        </span>
      </button>
      <Resources />
    </>
  );
  function savePlan(title, checked) {
    const items = checked
      ? [...home.plan, title]
      : home.plan.filter((x) => x !== title);
    setHome({ ...home, plan: items });
    planQueue.current = planQueue.current.then(() =>
      run(async () => {
        await api("plan", { items });
      }),
    );
  }

  const exams = le ? (
    essentialsExam
  ) : (
    <>
      <div className="heading">
        <h2>Simulados por exame</h2>
        {page === "Início" ? (
          <button className="link" onClick={() => go("Simulados")}>
            Ver simulados <ArrowRight />
          </button>
        ) : (
          <select
            aria-label="Banco"
            value={bank}
            onChange={(e) => setBank(e.target.value)}
          >
            <option value="all">Todos os bancos</option>
            <option value="study">4Linux + complementar</option>
            <option value="site">LCNSQR</option>
          </select>
        )}
      </div>
      <div className="pair">
        {[101, 102].map((n, i) => (
          <button
            className="exam box"
            key={n}
            onClick={() => open({ exam: n })}
          >
            <span className="square">{i ? <Layers /> : <Terminal />}</span>
            <div>
              <h3>Exame {n}-500</h3>
              <p>Tópicos {i ? "105 a 110" : "101 a 104"}</p>
              <div className="meta">
                <ListChecks />
                {bank === "site" && !i ? 40 : 60} questões <Clock3 />
                90 min
              </div>
            </div>
            <span className="circle">
              <ArrowUpRight />
            </span>
          </button>
        ))}
      </div>
    </>
  );
  const practice = (
    <>
      <div className="heading">
        <h2>Praticar por tópico</h2>
      </div>
      <div className="pair topics">
        {(le ? essentialsTopics.map(([name]) => name) : topics).map(
          (name, i) => {
            const topic = (le ? 1 : 101) + i;
            const Icon = icons[i];
            return (
              <button
                key={name}
                className="box row"
                onClick={() => open({ topic })}
              >
                <Icon />
                <b>{topic}</b>
                <span>{name}</span>
                <small>
                  {le
                    ? home.counts[topic]
                    : bank === "site"
                      ? 10
                      : home.counts[101 + i] - (bank === "study" ? 10 : 0)}{" "}
                  questões
                </small>
                <ChevronRight />
              </button>
            );
          },
        )}
      </div>
    </>
  );
  return (
    <>
      <header>
        <div className="wrap top">
          <button className="brand" onClick={() => go("Início")}>
            <span>
              <Terminal />
            </span>
            LinuxLab
          </button>
          <nav>
            {pages.map((p) => (
              <button
                className={p === page ? "selected" : ""}
                key={p}
                onClick={() => go(p)}
              >
                {p}
              </button>
            ))}
          </nav>
          <div className="tools">
            <button className="account" onClick={() => go("Conta")}>
              {home.email ? "Minha conta" : "Entrar"}
            </button>
            <button
              title="Alternar tema"
              onClick={() => {
                localStorage.theme = dark ? "light" : "dark";
                setDark(!dark);
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button className="admin" onClick={() => go("Administração")}>
              <LockKeyhole />
              Admin
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {error && <p role="alert">{error}</p>}
        {page === "Conta" && <Account {...{ home, run, refresh, go }} />}
        {["Início", "Simulados", "Plano de estudos"].includes(page) && switcher}
        {page === "Biblioteca" && <Resources />}
        {page === "Início" && (
          <>
            <section className="hero">
              <div>
                <span className="eyebrow">
                  <span /> CERTIFICAÇÃO LINUX
                </span>
                <h1>{le ? "Linux Essentials" : "Prepare-se para a LPIC-1"}</h1>
                <p>
                  Pratique com simulados, revise suas respostas e acompanhe
                  <br className="wide" /> seu progresso{" "}
                  {le ? "no exame 010-160." : "nos exames 101 e 102."}
                </p>
                <div className="actions">
                  <button
                    className="primary"
                    onClick={() => (active ? open(active.id) : go("Simulados"))}
                  >
                    {active ? "Continuar simulado" : "Iniciar simulado"}{" "}
                    <ArrowRight />
                  </button>
                  <button
                    className="secondary"
                    onClick={() => go("Plano de estudos")}
                  >
                    <BookOpen /> Plano de estudos
                  </button>
                </div>
              </div>
              <img src="/linux.svg" alt="Pinguim Linux usando um notebook" />
            </section>
            {exams}
            {practice}
          </>
        )}
        {page === "Simulados" && (
          <>
            <h1>Simulados</h1>
            {exams}
            {practice}
          </>
        )}
        {page === "Histórico" && (
          <>
            <h1>Histórico</h1>
            <p>
              {home.email
                ? "Tentativas de " + home.email
                : "Suas tentativas neste navegador"}
            </p>
            {!home.history.length && (
              <button className="primary" onClick={() => go("Simulados")}>
                Iniciar simulado <ArrowRight />
              </button>
            )}
            {home.history.map((a) => (
              <div className="row box spaced" key={a.id}>
                <History />
                <div>
                  <strong>{a.title}</strong>
                  <p>
                    {date(a.date)} ·{" "}
                    {a.finished
                      ? a.score + " acertos"
                      : a.answered + " respondidas"}{" "}
                    de {a.total}
                  </p>
                </div>
                {a.finished && (
                  <a href={"/api/attempts/" + a.id + "/pdf"}>
                    <Download /> PDF
                  </a>
                )}
                <button className="secondary" onClick={() => open(a.id)}>
                  {a.finished ? "Revisar" : "Continuar"}
                </button>
              </div>
            ))}
          </>
        )}
        {page === "Plano de estudos" && le && (
          <>
            <h1>Plano de estudos</h1>
            <p>
              Linux Essentials 010-160 · 5 semanas sugeridas ·{" "}
              {home.plan.length - lpicDone} de 5 concluídas
            </p>
            <progress max="5" value={home.plan.length - lpicDone} />
            <Resources />
            {essentialsTopics.map(([name, lab], i) => (
              <section className="box spaced" key={name}>
                <h3>
                  Semana {i + 1} · {name}
                </h3>
                <p>{lab}</p>
                <div className="actions">
                  <button
                    className="secondary"
                    onClick={() => open({ topic: i + 1 })}
                  >
                    Praticar tópico {i + 1}
                  </button>
                  <label>
                    <input
                      type="checkbox"
                      checked={home.plan.includes("le-" + (i + 1))}
                      onChange={(e) =>
                        savePlan("le-" + (i + 1), e.target.checked)
                      }
                    />{" "}
                    Concluído
                  </label>
                </div>
              </section>
            ))}
            <button
              className="primary"
              onClick={() => open({ exam: "010-160" })}
            >
              Fazer simulado de 60 minutos
            </button>
          </>
        )}
        {page === "Plano de estudos" && !le && (
          <>
            <h1>Plano de estudos</h1>
            <p>
              LPIC-1 v5.0 · 10 semanas sugeridas · {lpicDone} de 42 objetivos
              concluídos
            </p>
            <progress max="42" value={lpicDone} />
            <p>
              Reserve mais tempo para os objetivos de maior peso. Ao terminar as
              semanas 4 e 10, faça a prova correspondente em 90 minutos e revise
              os erros.
            </p>
            <div className="actions">
              <a
                href="https://www.lpi.org/pt-br/our-certifications/lpic-1-overview/"
                target="_blank"
              >
                Visão geral do LPI ↗
              </a>
              <a
                href="https://www.lpi.org/pt-br/exam-101-102-objectives/"
                target="_blank"
              >
                Objetivos oficiais ↗
              </a>
            </div>
            {topics.map((t, i) => (
              <details className="box spaced" key={t} open={i === 0}>
                <summary>
                  Semana {i + 1} · {101 + i} — {t}{" "}
                  <small>Exame {i < 4 ? 101 : 102}-500</small>
                </summary>
                <p>{labs[i]}</p>
                {home.objectives
                  .filter(([title]) => title.startsWith(String(101 + i)))
                  .map(([title, w]) => (
                    <label key={title} className="choice">
                      <input
                        type="checkbox"
                        checked={home.plan.includes(title)}
                        onChange={(e) => savePlan(title, e.target.checked)}
                      />
                      {title} <small>Peso {w}</small>
                    </label>
                  ))}
                <button
                  className="primary"
                  onClick={() => open({ topic: i + 101 })}
                >
                  Praticar tópico <ArrowRight />
                </button>
              </details>
            ))}
          </>
        )}
        {page === "Tentativa" && (
          <Quiz key={attempt.id} initial={attempt} run={run} go={go} />
        )}
        {["Biblioteca", "Administração"].includes(page) && (
          <LibraryPage
            key={page}
            admin={page === "Administração"}
            {...{ home, refresh, run }}
          />
        )}
      </main>
    </>
  );
}
function Quiz({ initial, run, go }) {
  const [a, set] = useState(initial),
    [index, move] = useState(0),
    [now, time] = useState(Date.now()),
    [answers, update] = useState(initial.answers),
    [saving, busy] = useState(false);
  const queue = useRef(Promise.resolve());
  const q = a.items[index],
    value = answers[q.id] ?? (q.options.length ? [] : "");
  function send(action, v = value) {
    const id = q.id;
    busy(true);
    const pending = queue.current.then(() =>
      api("attempts/" + a.id, { id, value: v, action }),
    );
    queue.current = pending.catch(() => {});
    run(async () => {
      try {
        const next = await pending;
        set(next);
        if (next.finished) update(next.answers);
      } finally {
        if (queue.current === tail) busy(false);
      }
    });
    const tail = queue.current;
  }
  useEffect(() => {
    if (!a.end || a.finished) return;
    const timer = setInterval(() => {
      time(Date.now());
      if (Date.now() >= a.end) {
        clearInterval(timer);
        send("finish");
      }
    }, 500);
    return () => clearInterval(timer);
  }, [a.finished]);
  const seconds = Math.max(0, Math.ceil((a.end - now) / 1000));
  function choose(v) {
    update({ ...answers, [q.id]: v });
    send("save", v);
  }
  return (
    <>
      <div className="heading">
        <h2>{a.title}</h2>
        {a.finished ? (
          <a className="primary" href={"/api/attempts/" + a.id + "/pdf"}>
            <Download /> Baixar PDF
          </a>
        ) : a.end ? (
          <strong>
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </strong>
        ) : (
          <span>Prática livre</span>
        )}
      </div>
      {a.finished && (
        <div className="box spaced">
          <h2>
            {a.score} de {a.items.length} acertos ·{" "}
            {Math.round((a.score * 100) / a.items.length)}%
          </h2>
          <p>
            {[...new Set(a.items.map((x) => x.topic))]
              .sort()
              .map((t) => {
                const group = a.items.filter((x) => x.topic === t);
                return (
                  t +
                  " — " +
                  group.filter((x) => x.right).length +
                  "/" +
                  group.length
                );
              })
              .join("   ·   ")}
          </p>
        </div>
      )}
      <div className="workspace">
        <section className="box spaced">
          <div className="row">
            <small>
              Questão {index + 1} de {a.items.length} · Tópico {q.topic}
            </small>
            {!a.finished && (
              <button onClick={() => send("flag")}>
                <Flag />
                {a.flags.includes(q.id) ? "Desmarcar" : "Marcar"}
              </button>
            )}
          </div>
          <h3 className="prompt">{q.prompt}</h3>
          {q.options.length ? (
            q.order.map((k) => (
              <label className="choice" key={k}>
                <input
                  disabled={!!q.key}
                  type={q.multiple ? "checkbox" : "radio"}
                  name="answer"
                  checked={value.includes(k)}
                  onChange={(e) =>
                    choose(
                      q.multiple
                        ? e.target.checked
                          ? [...value, k]
                          : value.filter((x) => x !== k)
                        : [k],
                    )
                  }
                />
                {q.options[k]}
              </label>
            ))
          ) : (
            <input
              disabled={!!q.key}
              placeholder="Digite sua resposta"
              maxLength={500}
              value={value}
              onChange={(e) => choose(e.target.value)}
            />
          )}
          {q.key ? (
            <div className="feedback">
              <strong>
                {q.right
                  ? "Resposta correta"
                  : value.length
                    ? "Resposta incorreta"
                    : "Sem resposta"}
              </strong>
              <p>
                Gabarito —{" "}
                {q.options.length
                  ? q.key.map((i) => q.options[i]).join(" · ")
                  : q.key.join(" / ")}
              </p>
              {q.explanation}
              <p>
                {q.source}{" "}
                {q.reference && (
                  <a href={q.reference} target="_blank">
                    Material de estudo ↗
                  </a>
                )}
              </p>
            </div>
          ) : (
            !a.end && (
              <button
                className="primary"
                disabled={!value.length || saving}
                onClick={() => send("check")}
              >
                Conferir resposta
              </button>
            )
          )}
          <div className="heading">
            <button
              className="secondary"
              disabled={!index}
              onClick={() => move(index - 1)}
            >
              <ChevronLeft />
              Anterior
            </button>
            <button
              className="secondary"
              disabled={index === a.items.length - 1}
              onClick={() => move(index + 1)}
            >
              Próxima <ChevronRight />
            </button>
          </div>
        </section>
        <aside className="box spaced">
          <strong>
            {a.items.filter((x) => answers[x.id]?.length).length} de{" "}
            {a.items.length} respondidas
          </strong>
          <div className="numbers">
            {a.items.map((x, i) => (
              <button
                key={x.id}
                className={
                  (x.key
                    ? x.right
                      ? "good"
                      : "bad"
                    : answers[x.id]?.length
                      ? "filled"
                      : "") +
                  (index === i ? " current" : "") +
                  (a.flags.includes(x.id) ? " flagged" : "")
                }
                onClick={() => move(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          {a.finished ? (
            <button onClick={() => go("Histórico")}>Voltar ao histórico</button>
          ) : (
            <button
              className="primary"
              disabled={saving}
              onClick={() =>
                confirm("Finalizar e corrigir esta tentativa?") &&
                send("finish")
              }
            >
              Finalizar e corrigir
            </button>
          )}
        </aside>
      </div>
    </>
  );
}
function LibraryPage({ admin, home, refresh, run }) {
  const [edit, editing] = useState(null),
    [filter, select] = useState("Todos");
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    run(async () => {
      if (home.admin) {
        form.set("published", e.nativeEvent.submitter.value);
        await api("posts", form);
        editing(null);
      } else await api("login", { password: form.get("password") });
      await refresh();
    });
  }
  if (admin && !home.admin)
    return (
      <form onSubmit={submit} className="box spaced login">
        <h2>Administração</h2>
        <label>
          Senha de administrador
          <input name="password" type="password" required />
        </label>
        <button className="primary">Entrar</button>
      </form>
    );
  const posts = home.posts.filter(
    (p) => (admin || p.published) && (filter === "Todos" || filter === p.kind),
  );
  return (
    <>
      <div className="heading">
        <h1>{admin ? "Administração" : "Biblioteca"}</h1>
        {admin && (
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
        )}
      </div>
      {admin && edit && (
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
      <div className="actions">
        {["Todos", "Guia", "Documento", "Blog"].map((f) => (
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
            <a href={"/api/files/" + p.id}>
              <Download />
              {p.filename}
            </a>
          )}
          {admin && (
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
        </details>
      ))}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
