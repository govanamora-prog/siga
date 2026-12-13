"use client";
import {
  useContext,
  createContext,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import Budgets from "./budgets";
import { modules, type Role, type Module } from "../lib/modules";
type Row = Record<string, any>;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createClient(url, key) : null;
const labels: Record<string, string> = {
  title: "Título",
  name: "Nome",
  full_name: "Nome",
  status: "Status",
  priority: "Prioridade",
  due_date: "Prazo",
  pending_issue: "Pendência",
  description: "Descrição",
  estimated_amount: "Estimativa",
  contact_name: "Contato",
  phone: "Telefone",
  services: "Serviços",
  event_type: "Tipo",
  start_at: "Início",
  location: "Local",
  cost_price: "Custo",
  sale_price: "Venda",
  product_name: "Produto",
  stock_balance: "Saldo",
  stock_status: "Situação",
  reference_month: "Competência",
  net_amount: "Valor líquido",
  outstanding_amount: "Em aberto",
  amount: "Valor",
  transaction_date: "Data",
  institution: "Instituição",
  deadline: "Prazo",
  published: "Publicado",
  external_url: "Link",
  event_name: "Evento",
  justification_status: "Justificativa",
  created_at: "Criado em",
  read_at: "Lido em",
};
function display(v: any) {
  return v == null
    ? "—"
    : typeof v === "boolean"
      ? v
        ? "Sim"
        : "Não"
      : String(v);
}

const Hub = createContext<{
  cycle: string;
  user: string;
  create: boolean;
  query: string;
  refresh: () => void;
}>({ cycle: "", user: "", create: false, query: "", refresh: () => {} });
const money = (v: any) =>
  Number(v || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
const clean = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const local = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
const title = (r: Row) =>
  r.title ||
  r.name ||
  r.full_name ||
  r.product_name ||
  r.description ||
  r.sku ||
  r.table_name ||
  "Registro";
const scope = (m: Module) =>
  m.fields?.some((f) => ["cycle_id", "product_id"].includes(f.key)) ||
  [
    "v_materials_library",
    "v_attendance_list",
    "v_monthly_fee_balances",
    "v_pending_payments",
    "v_financial_by_project",
    "v_monthly_collection",
    "v_member_attendance_summary",
    "v_member_financial_summary",
    "v_grants_deadlines",
    "stock_movements",
  ].includes(m.table);
export default function Home() {
  const [profile, setProfile] = useState<Row | null>(null),
    [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [page, route] = useState("dashboard"),
    [cycles, C] = useState<Row[]>([]),
    [cycle, select] = useState(""),
    [fold, F] = useState(false),
    [drawer, D] = useState(false),
    [unread, N] = useState(0),
    [seq, R] = useState(0),
    [create, A] = useState(false),
    [query, Q] = useState("");
  function setPage(p: string, add = false, q = "") {
    route(p);
    A(add);
    Q(q);
    D(false);
    R((x) => x + 1);
    window.scrollTo(0, 0);
  }
  function refresh() {
    if (profile)
      void db!
        .from("v_my_notifications")
        .select("id", { head: true, count: "exact" })
        .is("read_at", null)
        .then((r) => N(r.count || 0));
  }
  useEffect(() => {
    if (!profile) {
      C([]);
      select("");
      N(0);
      return;
    }
    let alive = true;
    void db!
      .from("cycles")
      .select("*")
      .is("archived_at", null)
      .order("start_date", { ascending: false })
      .then(({ data }) => {
        if (!alive) return;
        C(data || []);
        select(
          data?.find((x) => x.id === localStorage.getItem("cycle" + profile.id))
            ?.id ||
            data?.find((x) => x.status === "ativo")?.id ||
            data?.[0]?.id ||
            "",
        );
      });
    refresh();
    return () => {
      alive = false;
    };
  }, [profile?.id]);
  useEffect(() => {
    refresh();
  }, [page]);
  useEffect(() => {
    if (!db) {
      setReady(true);
      return;
    }
    let alive = true;
    async function load() {
      const { data } = await db!.auth.getSession();
      if (!alive) return;
      if (!data.session) {
        setProfile(null);
        setReady(true);
        return;
      }
      const r = await db!
        .from("profiles")
        .select("id,full_name,role,active")
        .eq("id", data.session.user.id)
        .maybeSingle();
      if (!alive) return;
      setProfile(r.data?.active ? r.data : null);
      setError(
        r.error?.message ||
          (!r.data?.active ? "Perfil ainda não ativado pela Produção." : ""),
      );
      setReady(true);
    }
    void load();
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange(() => {
      setTimeout(() => void load(), 0);
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const data = new FormData(e.currentTarget);
    const r = await db!.auth.signInWithPassword({
      email: String(data.get("email")),
      password: String(data.get("password")),
    });
    if (r.error) setError(r.error.message);
  }
  if (!ready) return <main>Carregando sessão…</main>;
  if (!db)
    return (
      <div className="login">
        <img
          className="login-logo"
          src="/logo-siga-bem.svg"
          alt="SIGA BEM"
          width={164}
          height={134}
        />
        <p>
          Configure as variáveis do Supabase em .env.local para conectar o hub.
        </p>
      </div>
    );
  if (!profile)
    return (
      <div className="login">
        <img
          className="login-logo"
          src="/logo-siga-bem.svg"
          alt="SIGA BEM"
          width={164}
          height={134}
        />
        <p>Central de produção</p>
        <form onSubmit={login}>
          <label>
            E-mail
            <input name="email" type="email" required />
          </label>
          <label>
            Senha
            <input name="password" type="password" required />
          </label>
          <button>Entrar no hub</button>
        </form>
        {error && <p role="alert">{error}</p>}
        <button className="secondary" onClick={() => db!.auth.signOut()}>
          Limpar sessão
        </button>
      </div>
    );
  const role = profile.role as Role;
  const available = Object.entries(modules).filter(
    ([id, m]) =>
      !["saldos", "frequencia"].includes(id) && m.roles.includes(role),
  );
  const current = modules[page],
    active = cycles.find((x) => x.id === cycle);
  return (
    <Hub.Provider value={{ cycle, user: profile.id, create, query, refresh }}>
      <div
        key={profile.id}
        className={
          "shell figma-shell" +
          (fold ? " folded" : "") +
          (drawer ? " drawer" : "") +
          (page === "dashboard" ? " figma-dashboard" : "")
        }
      >
        <aside>
          <button className="phoneOnly" onClick={() => D(false)}>
            Fechar menu
          </button>
          <div className="brand">
            <img
              src="/logo-siga-bem.svg"
              alt="SIGA BEM"
              width={164}
              height={134}
            />
          </div>
          <small>{role.toUpperCase()}</small>
          <nav>
            <button
              aria-current={page === "dashboard" ? "page" : undefined}
              className={page === "dashboard" ? "active" : ""}
              onClick={() => setPage("dashboard")}
            >
              Dashboard
            </button>
            {Object.entries({
              Produção: [
                "frentes",
                "tarefas",
                "checklists",
                "cronograma",
                "membros",
                "materiais",
                "documentos",
                "editais",
              ],
              "Compras e estoque": [
                "orcamentos",
                "fornecedores",
                "estoque",
                "variacoes",
                "movimentos",
              ],
              Financeiro: [
                "mensalidades",
                "pagamentos",
                "financeiro",
                "conciliacao",
                "relatorios",
                "arrecadacao",
              ],
              Gestão: [
                "notificacoes",
                "auditoria",
                "ciclos",
                "categorias",
                "acessos",
              ],
            }).map(([heading, ids]) => {
              const entries = ids.filter((id) =>
                available.some(([k]) => k === id),
              );
              return entries.length ? (
                <div key={heading} className="navset">
                  <div>{heading}</div>
                  {entries.map((id) => (
                    <button
                      key={id}
                      aria-current={page === id ? "page" : undefined}
                      className={page === id ? "active" : ""}
                      onClick={() => setPage(id)}
                    >
                      {modules[id].title}
                    </button>
                  ))}
                </div>
              ) : null;
            })}
          </nav>
          <button
            className="secondary"
            onClick={async () => {
              await db!.auth.signOut();
              setPage("dashboard");
            }}
          >
            Sair
          </button>
        </aside>
        <main>
          <header className="figma-header">
            <div>
              <small>SIGA BEM · {role.toUpperCase()}</small>
              <h1>
                {page === "dashboard"
                  ? `Olá, ${profile.full_name}!`
                  : current?.title || "Dashboard"}
              </h1>
            </div>
            {page === "dashboard" ? (
              <Countdown date={active?.carnival_date} />
            ) : (
              <strong>Olá, {profile.full_name}!</strong>
            )}
          </header>
          <div className="hubbar">
            <button className="wideOnly secondary" onClick={() => F(!fold)}>
              {fold ? "Mostrar menu" : "Recolher menu"}
            </button>
            <select
              aria-label="Ciclo"
              value={cycle}
              onChange={(e) => {
                localStorage.setItem("cycle" + profile.id, e.target.value);
                select(e.target.value);
                setPage(page);
              }}
            >
              {cycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Finder role={role} go={setPage} key={seq} />
            <select
              aria-label="Criação rápida"
              value=""
              onChange={(e) => setPage(e.target.value, true)}
            >
              {available.some(([, m]) => m.write?.includes(role)) ? (
                <option disabled value="">
                  + Criar
                </option>
              ) : (
                <option value="">Atalhos</option>
              )}
              {available
                .filter(([, m]) => m.write?.includes(role) || role === "membro")
                .map(([k, m]) => (
                  <option key={k} value={k}>
                    {m.title}
                  </option>
                ))}
            </select>
            <button onClick={() => setPage("notificacoes")}>
              Notificações · {unread}
            </button>
          </div>
          <div key={seq + ":" + cycle} className="hubcontent">
            {page === "dashboard" ? (
              <Dashboard
                db={db}
                role={role}
                onTasks={() => setPage("tarefas")}
                onChecklist={() => setPage("checklists")}
                profileId={profile.id}
              />
            ) : current?.roles.includes(role) ? (
              page === "orcamentos" ? (
                <Budgets
                  cycleId={cycle}
                  quick={create}
                  initial={query}
                  db={db}
                  canCreateCategory={role === "producao"}
                />
              ) : (
                <>
                  <Records key={page} db={db} module={current} role={role} />
                  {page === "estoque" && (
                    <>
                      <h2>Saldos de estoque</h2>
                      <Records db={db} module={modules.saldos} role={role} />
                    </>
                  )}
                  {page === "membros" &&
                    modules.frequencia.roles.includes(role) && (
                      <>
                        <h2>Frequência</h2>
                        <Records
                          db={db}
                          module={modules.frequencia}
                          role={role}
                        />
                      </>
                    )}
                </>
              )
            ) : null}
          </div>
        </main>
        <div className="phoneOnly dock">
          {[
            "dashboard",
            role === "membro" ? "mensalidades" : "tarefas",
            "cronograma",
          ].map((p, i) => (
            <button
              aria-current={page === p ? "page" : undefined}
              key={p}
              onClick={() => setPage(p)}
            >
              {
                [
                  "Início",
                  role === "membro" ? "Mensalidades" : "Tarefas",
                  "Agenda",
                ][i]
              }
            </button>
          ))}
          <button onClick={() => D(!drawer)}>Menu</button>
        </div>
      </div>
    </Hub.Provider>
  );
}
function Countdown({ date }: { date?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  const seconds =
    now === null
      ? null
      : Math.max(
          0,
          Math.ceil(
            (Date.parse((date || "2027-02-07") + "T00:00:00-03:00") - now) /
              1000,
          ),
        );
  const units = [
    ["Dias", seconds === null ? null : Math.floor(seconds / 86400)],
    ["Horas", seconds === null ? null : Math.floor(seconds / 3600) % 24],
    ["Minutos", seconds === null ? null : Math.floor(seconds / 60) % 60],
    ["Segundos", seconds === null ? null : seconds % 60],
  ] as const;
  return (
    <section
      className="dash16-count"
      aria-label="Contagem regressiva para o Carnaval"
    >
      <div className="flip-clock">
        {units.map(([label, value]) => (
          <div className="flip-unit" key={label}>
            <div className="flip-card">
              {value === null ? "--" : String(value).padStart(2, "0")}
            </div>
            <span className="flip-label">{label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
function Dashboard({
  db,
  role,
  onTasks,
  onChecklist,
  profileId,
}: {
  db: SupabaseClient;
  role: Role;
  onTasks: () => void;
  onChecklist: () => void;
  profileId: string;
}) {
  const ctx = useContext(Hub);
  const [cycle, setCycle] = useState<Row | null>(null),
    [projects, setProjects] = useState<Row[]>([]),
    [events, setEvents] = useState<Row[]>([]),
    [tasks, setTasks] = useState<Row[]>([]),
    [expanded, setExpanded] = useState<string[]>([]),
    [err, setErr] = useState(""),
    [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    async function load() {
      const c = await db
        .from("cycles")
        .select("*")
        .eq(ctx.cycle ? "id" : "status", ctx.cycle || "ativo")
        .is("archived_at", null)
        .order("start_date", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (c.error) setErr(c.error.message);
      setCycle(c.data);
      if (!c.data) return;
      const id = c.data.id;
      const e = await db
        .from("events")
        .select("id,name,start_at,location,event_type,status")
        .eq("cycle_id", id)
        .is("archived_at", null)
        .order("start_at");
      setEvents(e.data || []);
      if (e.error) setErr(e.error.message);
      if (role !== "membro") {
        const [p, t] = await Promise.all([
          db
            .from("projects")
            .select("*")
            .eq("cycle_id", id)
            .is("archived_at", null),
          db
            .from("tasks")
            .select("*")
            .eq("cycle_id", id)
            .is("archived_at", null),
        ]);
        setProjects(p.data || []);
        setTasks(await assigned(db, t.data || [], role));
        if (p.error || t.error)
          setErr(p.error?.message || t.error?.message || "");
      }
    }
    void load();
  }, [db, role]);

  const taskCard = (t: Row, red = false) => (
    <button
      type="button"
      className={"task-design" + (red ? " task-red" : "")}
      key={t.id}
      onClick={onTasks}
    >
      <span className="task-priority-new">
        {String(t.priority || "Sem prioridade").replaceAll("_", " ")}
      </span>
      <span>
        <strong>{t.title}</strong>
        <small>
          {String(t.status || "Pendente").replaceAll("_", " ")} ·{" "}
          {t.responsible_name || t.assignee_name || "Sem responsável exibido"}
        </small>
      </span>
    </button>
  );
  return (
    <div className="dash16 dash-design">
      {err && <p role="alert">{err}</p>}
      <Indicators role={role} tasks={tasks} events={events} />
      <div className="figma-columns">
        {role !== "membro" && (
          <section className="design-fronts">
            <h2>FRENTES</h2>
            <p className="bold-sub">Acompanhe a produção</p>
            <div className="design-front-grid">
              {projects.map((p) => {
                const linked = tasks.filter((t) => t.project_id === p.id),
                  done = linked.filter((t) => t.status === "concluido").length,
                  percent = linked.length
                    ? Math.round((done / linked.length) * 100)
                    : 0,
                  open = expanded.includes(p.id);
                return (
                  <article
                    key={p.id}
                    className={"design-front" + (open ? " expanded" : "")}
                  >
                    <button
                      type="button"
                      className="front-heading"
                      aria-expanded={open}
                      onClick={() =>
                        setExpanded((old) =>
                          open
                            ? old.filter((id) => id !== p.id)
                            : [...old, p.id],
                        )
                      }
                    >
                      <span className="front-name">{p.name}</span>
                      <span className="front-percent">
                        {percent}% concluído
                      </span>
                      <progress
                        aria-label={`Progresso de ${p.name}`}
                        max={100}
                        value={percent}
                      />
                      {!open && (
                        <span className="front-count">VER PENDÊNCIAS ›</span>
                      )}
                    </button>
                    {open && (
                      <>
                        <div className="design-linked">
                          {linked
                            .filter((t) => t.status !== "concluido")
                            .map((t) => taskCard(t))}
                          {!linked.length && <p>Nenhuma tarefa vinculada.</p>}
                        </div>
                        {role === "producao" && (
                          <div className="front-actions">
                            <button onClick={onTasks}>DETALHES</button>
                          </div>
                        )}
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}
        <div className="figma-middle">
          <section className="figma-events">
            <h2>PRÓXIMOS EVENTOS</h2>
            {events
              .filter(
                (e) =>
                  e.status !== "cancelado" && Date.parse(e.start_at) >= now,
              )
              .slice(0, 10)
              .map((e) => (
                <article key={e.id} className="event-card-new">
                  <div className="event-date-new">
                    <strong>{new Date(e.start_at).getDate()}</strong>
                    <small>
                      {new Date(e.start_at)
                        .toLocaleDateString("pt-BR", { month: "short" })
                        .replace(".", "")}
                    </small>
                  </div>
                  <div>
                    <strong>{e.name}</strong>
                    <small>
                      {new Date(e.start_at).toLocaleTimeString("pt-BR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      · {e.location || "Local a definir"}
                    </small>
                  </div>
                </article>
              ))}
            {!events.some(
              (e) => e.status !== "cancelado" && Date.parse(e.start_at) >= now,
            ) && <p>Nenhum evento próximo.</p>}
          </section>
          <Calendar events={events} db={db} role={role} cycleId={cycle?.id} />
        </div>
        {role !== "membro" && (
          <section className="design-my">
            <h2>MINHAS TAREFAS</h2>
            <p className="bold-sub">Prioridades da semana</p>
            {tasks
              .filter(
                (t) =>
                  t.status !== "concluido" &&
                  (t.owners?.includes(profileId) ||
                    t.responsible_id === profileId ||
                    t.assignee_id === profileId),
              )
              .map((t) => taskCard(t, t.priority === "critica"))}
            <button onClick={onTasks}>Todas as tarefas</button>
          </section>
        )}
      </div>
    </div>
  );
}
function Calendar({
  events,
  db,
  role,
  cycleId,
}: {
  events: Row[];
  db: SupabaseClient;
  role: Role;
  cycleId?: string;
}) {
  const dayKey = (d: Date) =>
    d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const localKey = (d: Date) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  const [month, setMonth] = useState(() => {
      const d = new Date();
      return new Date(d.getFullYear(), d.getMonth(), 1);
    }),
    [selected, setSelected] = useState(() => dayKey(new Date())),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  const year = month.getFullYear(),
    m = month.getMonth(),
    offset = month.getDay();
  const matches = (d: Date) =>
    events.filter((e) => dayKey(new Date(e.start_at)) === localKey(d));
  async function attendance(event: Row) {
    if (!cycleId || role !== "producao") return;
    setBusy(true);
    setErr("");
    try {
      const r = await db
        .from("v_members_by_cycle")
        .select("full_name,section_name,status")
        .eq("cycle_id", cycleId)
        .eq("status", "ativo")
        .order("section_name")
        .order("full_name");
      if (r.error) throw r.error;
      const esc = (v: any) =>
        String(v ?? "").replace(
          /[&<>"']/g,
          (c) =>
            ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&#39;",
            })[c] || c,
        );
      const html =
        '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Lista de presença</title><style>body{font:14px Arial;margin:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #aaa;padding:8px;text-align:left}tr{break-inside:avoid}@media print{button{display:none}}</style><h1>SIGA BEM — Lista de presença</h1><h2>' +
        esc(event.name) +
        "</h2><p>" +
        esc(
          new Date(event.start_at).toLocaleDateString("pt-BR", {
            timeZone: "America/Sao_Paulo",
          }),
        ) +
        " · " +
        esc(event.location) +
        '</p><button onclick="window.print()">Imprimir / Salvar PDF</button><table><thead><tr><th>Nº</th><th>Nome</th><th>Naipe</th><th>Presença / assinatura</th></tr></thead><tbody>' +
        (r.data || [])
          .map(
            (x, i) =>
              "<tr><td>" +
              (i + 1) +
              "</td><td>" +
              esc(x.full_name) +
              "</td><td>" +
              esc(x.section_name) +
              "</td><td></td></tr>",
          )
          .join("") +
        "</tbody></table></html>";
      const url = URL.createObjectURL(
        new Blob([html], { type: "text/html;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download =
        "lista-presenca-" + dayKey(new Date(event.start_at)) + ".html";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="figma-calendar">
      <div className="calendar-nav">
        <button
          type="button"
          aria-label="Mês anterior"
          onClick={() => setMonth(new Date(year, m - 1, 1))}
        >
          ‹
        </button>
        <strong>
          {month.toLocaleDateString("pt-BR", {
            month: "long",
            year: "numeric",
          })}
        </strong>
        <button
          type="button"
          aria-label="Próximo mês"
          onClick={() => setMonth(new Date(year, m + 1, 1))}
        >
          ›
        </button>
      </div>
      <div className="calendar-grid">
        {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
          <small key={"w" + i}>{d}</small>
        ))}
        {Array.from({ length: 42 }, (_, i) => {
          const d = new Date(year, m, i - offset + 1),
            key = localKey(d),
            items = matches(d);
          return (
            <button
              type="button"
              key={key}
              title={items.map((e) => e.name).join(" · ")}
              aria-label={
                key + (items.length ? " — " + items.length + " atividades" : "")
              }
              aria-pressed={selected === key}
              className={[
                d.getMonth() !== m ? "outside" : "",
                items.length ? "calendar-event" : "",
                selected === key ? "calendar-selected" : "",
              ].join(" ")}
              onClick={() => setSelected(key)}
            >
              {d.getDate()}
              {items.length > 0 && (
                <span
                  className="calendar-activity-dot"
                  aria-hidden="true"
                  style={{
                    display: "block",
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: selected === key ? "#B20308" : "#FFC801",
                    margin: "2px auto 0",
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
      {err && <p role="alert">{err}</p>}
      {events
        .filter((e) => dayKey(new Date(e.start_at)) === selected)
        .map((e) => (
          <article className="event-card-new" key={e.id}>
            <div className="event-date-new">
              {new Date(e.start_at).toLocaleDateString("pt-BR", {
                month: "short",
                day: "numeric",
                timeZone: "America/Sao_Paulo",
              })}
            </div>
            <div>
              <strong>{e.name}</strong>
              {role === "producao" && (
                <button
                  type="button"
                  disabled={busy || !cycleId}
                  onClick={() => void attendance(e)}
                >
                  Gerar lista de presença
                </button>
              )}
            </div>
          </article>
        ))}
    </section>
  );
}
function Records({
  db,
  module: m,
  role,
}: {
  db: SupabaseClient;
  module: Module;
  role: Role;
}) {
  const ctx = useContext(Hub),
    primary = !["v_attendance_list", "v_stock_balance"].includes(m.table),
    key = ctx.user + ":" + m.table + ctx.cycle;
  const [layout, L] = useState(
      sessionStorage.getItem(key + "view") ||
        (m.table === "tasks"
          ? "Kanban"
          : m.table === "grants"
            ? "Etapas"
            : "Lista"),
    ),
    [favorites, Fav] = useState(false),
    [folder, Folder] = useState(""),
    [trash, Trash] = useState(false),
    [status, H] = useState(
      ctx.query ? "" : sessionStorage.getItem(key + "status") || "",
    ),
    [focus, J] = useState<Row | null>(null);
  const [rows, setRows] = useState<Row[]>([]),
    [err, setErr] = useState(""),
    [loading, setLoading] = useState(true),
    [search, setSearch] = useState(
      (primary && ctx.query) || sessionStorage.getItem(key) || "",
    ),
    [priorityFilter, setPriorityFilter] = useState(
      ctx.query ? "" : sessionStorage.getItem(key + "priority") || "",
    ),
    [edit, setEdit] = useState<Row | null>(null),
    [refs, setRefs] = useState<Record<string, Row[]>>({}),
    [busy, setBusy] = useState(false),
    [view, setView] = useState<Row | null>(null);
  const writable = m.write?.includes(role);
  useEffect(() => {
    sessionStorage.setItem(key, search);
    sessionStorage.setItem(key + "status", status);
    sessionStorage.setItem(key + "priority", priorityFilter);
    sessionStorage.setItem(key + "view", layout);
  }, [search, status, priorityFilter, layout]);
  useEffect(() => {
    if (primary && ctx.create && writable) void open({});
  }, []);
  useEffect(() => {
    if (edit || focus)
      document
        .querySelector(".hubcontent .editor")
        ?.scrollIntoView({ block: "start" });
  }, [edit, focus]);
  async function load() {
    setLoading(true);
    let q = db.from(m.table).select("*").limit(1000);
    if (!m.table.startsWith("v_") && m.table !== "stock_movements")
      q = trash ? q.not("archived_at", "is", null) : q.is("archived_at", null);
    if (scope(m) && ctx.cycle) q = q.eq("cycle_id", ctx.cycle);
    if (["v_my_notifications", "v_audit_history"].includes(m.table))
      q = q.order("created_at", { ascending: false });
    if (m.table === "events") q = q.order("start_at");
    if (m.table === "grants") q = q.order("deadline");
    if (m.table === "stock_movements")
      q = q.order("movement_date", { ascending: false });
    const r = await q;
    setRows(
      m.table === "tasks"
        ? await assigned(db, r.data || [], role)
        : r.data || [],
    );
    setErr(r.error?.message || "");
    setLoading(false);
  }
  useEffect(() => {
    void load();
  }, [m, trash]);
  async function open(row: Row) {
    J(null);
    setRefs({});
    setErr("");
    const entries = await Promise.all(
      (m.fields || [])
        .filter((f) => f.ref)
        .map(async (f) => {
          const [table, mod] = f.ref!.split(":");
          let q = db.from(table).select("*").limit(1000);
          if (table === "profiles")
            q = q.eq("active", true).eq("role", "producao");
          else q = q.is("archived_at", null);
          if (ctx.cycle && ["projects", "events"].includes(table))
            q = q.eq("cycle_id", ctx.cycle);
          if (mod) q = q.eq("module", mod).eq("active", true);
          const r = await q;
          if (r.error) setErr(r.error.message);
          return [f.key, r.data || []] as const;
        }),
    );
    setRefs(Object.fromEntries(entries));
    setEdit({ cycle_id: ctx.cycle, ...row });
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const form = new FormData(e.currentTarget);
    const payload: Row = {};
    for (const f of m.fields || []) {
      const v = String(form.get(f.key) || "");
      if (edit?.id && ["cycle_id", "product_id"].includes(f.key)) continue;
      if (v === "") {
        if (edit?.id) payload[f.key] = null;
        continue;
      }
      payload[f.key] =
        f.type === "number"
          ? Number(v)
          : f.type === "datetime-local"
            ? new Date(v).toISOString()
            : v;
    }
    let r;
    if (
      m.table === "stock_movements" &&
      !confirm(
        "Registrar movimentação de " +
          payload.quantity +
          " unidades? O histórico será preservado.",
      )
    ) {
      setBusy(false);
      return;
    }
    if (m.table === "tasks") {
      const { responsible_id, ...fields } = payload;
      r = await db.rpc("hub_save_task", {
        p_id: edit?.id || null,
        p_fields: fields,
        p_owner: responsible_id || null,
        p_previous: edit?.responsible_id || null,
      });
    } else if (m.table === "events" && !edit?.id) {
      const count = Number(form.get("repeat") || 1);
      r = await db.from("events").insert(
        Array.from({ length: count }, (_, i) => {
          const copy = { ...payload };
          for (const k of ["start_at", "end_at"])
            if (copy[k]) {
              const d = new Date(copy[k]);
              d.setDate(d.getDate() + 7 * i);
              copy[k] = d.toISOString();
            }
          return copy;
        }),
      );
    } else
      r = edit?.id
        ? await db.from(m.table).update(payload).eq("id", edit.id)
        : await db.from(m.table).insert(payload);
    setBusy(false);
    if (r.error) {
      setErr(r.error.message);
      return;
    }
    setEdit(null);
    await load();
  }
  async function archiveTask() {
    if (
      !writable ||
      !edit?.id ||
      !window.confirm("Mover este registro para a lixeira?")
    )
      return;
    setBusy(true);
    const r = await db
      .from(m.table)
      .update({ archived_at: new Date().toISOString() })
      .eq("id", edit.id);
    setBusy(false);
    if (r.error) {
      setErr(r.error.message);
      return;
    }
    setEdit(null);
    await load();
  }
  function inspect(r: Row) {
    setEdit(null);
    J(r);
  }
  const filtered = rows.filter(
    (r) =>
      (!favorites || localStorage.getItem(ctx.user + "fav" + r.id) === "1") &&
      (!folder || r.folder === folder) &&
      clean(JSON.stringify(r)).includes(clean(search)) &&
      (!status || r.status === status || r.type === status) &&
      (!priorityFilter || r.priority === priorityFilter),
  );
  return (
    <>
      <div
        className={m.table === "tasks" ? "toolbar tasks-toolbar" : "toolbar"}
      >
        {writable && !trash && (
          <button onClick={() => void open({})}>
            {m.table === "tasks" ? "+ NOVA TAREFA" : "Novo registro"}
          </button>
        )}
        <input
          placeholder={
            m.table === "tasks" ? "Buscar tarefa" : "Buscar registros"
          }
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {m.table === "tasks" && (
          <select
            aria-label="Filtrar por prioridade"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="">Todas as prioridades</option>
            {Array.from(
              new Set(
                rows.map((r) => String(r.priority || "")).filter(Boolean),
              ),
            ).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        )}
        <button className="secondary" onClick={() => void load()}>
          Atualizar
        </button>
      </div>
      <div className="hubbar">
        {[
          "Lista",
          ...(m.table === "tasks"
            ? ["Kanban", "Mês"]
            : m.table === "events"
              ? ["Semana", "Mês"]
              : m.table === "grants"
                ? ["Etapas"]
                : []),
        ].map((v) => (
          <button
            key={v}
            className={layout === v ? "" : "secondary"}
            onClick={() => L(v)}
          >
            {v}
          </button>
        ))}
        {m.table === "materials" && (
          <>
            <button
              aria-pressed={favorites}
              className={favorites ? "" : "secondary"}
              onClick={() => Fav(!favorites)}
            >
              Favoritos
            </button>
            <select
              aria-label="Pasta"
              value={folder}
              onChange={(e) => Folder(e.target.value)}
            >
              <option value="">Todas as pastas</option>
              {Array.from(
                new Set(rows.map((r) => r.folder).filter(Boolean)),
              ).map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </>
        )}
        {(m.columns.includes("status") || m.columns.includes("type")) && (
          <select
            aria-label="Filtrar situação"
            value={status}
            onChange={(e) => H(e.target.value)}
          >
            <option value="">Todos</option>
            {Array.from(
              new Set(rows.map((r) => r.status || r.type).filter(Boolean)),
            ).map((v) => (
              <option key={v} value={v}>
                {v.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        )}
        <button
          className="secondary"
          onClick={() => {
            setSearch("");
            Fav(false);
            Folder("");
            H("");
            setPriorityFilter("");
          }}
        >
          Limpar filtros
        </button>
        <button className="secondary" onClick={() => exportRows(m, filtered)}>
          Exportar CSV
        </button>
        {writable &&
          m.table !== "stock_movements" &&
          m.table !== "profiles" && (
            <button
              className="secondary"
              onClick={() => {
                Trash(!trash);
                setEdit(null);
                J(null);
                setView(null);
                H("");
                setSearch("");
                setPriorityFilter("");
              }}
            >
              {trash ? "Voltar aos ativos" : "Lixeira"}
            </button>
          )}
      </div>
      {!trash && <ToolsPanel m={m} role={role} rows={filtered} reload={load} />}
      {err && <p role="alert">{err}</p>}
      {focus && !trash && (
        <Detail
          key={
            focus.id ||
            focus.monthly_fee_id ||
            focus.payment_id ||
            focus.material_id ||
            title(focus)
          }
          m={m}
          role={role}
          r={focus}
          close={() => J(null)}
          editRecord={
            writable && m.table !== "stock_movements"
              ? () => void open(focus)
              : undefined
          }
          reload={load}
        />
      )}
      {edit && (
        <section
          className={m.table === "tasks" ? "editor task-editor" : "editor"}
        >
          <h2>
            {m.table === "tasks"
              ? edit.id
                ? "Tarefa"
                : "Nova tarefa"
              : edit.id
                ? "Editar"
                : "Novo registro"}
          </h2>
          <form key={String(edit.id || "new")} onSubmit={save}>
            {m.fields?.map((f) => (
              <label key={f.key} className={"field-" + f.key}>
                {f.label}
                {f.ref || f.options ? (
                  <select
                    name={f.key}
                    required={f.required}
                    defaultValue={edit[f.key] || ""}
                    disabled={
                      !!edit.id && ["cycle_id", "product_id"].includes(f.key)
                    }
                  >
                    <option value="">Selecionar</option>
                    {f.options?.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                    {refs[f.key]?.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name || r.title || r.full_name || r.sku || r.id}
                      </option>
                    ))}
                  </select>
                ) : f.type === "textarea" ? (
                  <textarea
                    name={f.key}
                    required={f.required}
                    defaultValue={edit[f.key] || ""}
                  />
                ) : (
                  <input
                    name={f.key}
                    type={f.type || "text"}
                    required={f.required}
                    step={f.type === "number" ? "0.01" : undefined}
                    defaultValue={
                      f.type === "datetime-local" && edit[f.key]
                        ? local(new Date(edit[f.key]))
                        : (edit[f.key] ?? "")
                    }
                  />
                )}
              </label>
            ))}
            {m.table === "events" && !edit.id && (
              <label>
                Ocorrências semanais
                <input
                  name="repeat"
                  type="number"
                  min="1"
                  max="52"
                  defaultValue="1"
                />
              </label>
            )}
            <div className="toolbar">
              <button type="submit" disabled={busy}>
                Salvar
              </button>
              {m.table !== "profiles" && edit.id && (
                <button
                  type="button"
                  className="danger"
                  disabled={busy}
                  onClick={() => void archiveTask()}
                >
                  Excluir
                </button>
              )}
              <button
                type="button"
                className="secondary"
                onClick={() => setEdit(null)}
              >
                Cancelar
              </button>
            </div>
          </form>
        </section>
      )}
      {m.table === "suppliers" && !loading && (
        <details className="supplier-pending17">
          <summary>
            Pendências de cadastro (
            {rows.filter((r) => !r.contact_name && !r.phone && !r.email).length}
            )
          </summary>
          {rows
            .filter((r) => !r.contact_name && !r.phone && !r.email)
            .map((r) => (
              <p key={r.id}>
                {r.name} — contato não informado{" "}
                {writable && (
                  <button className="secondary" onClick={() => void open(r)}>
                    Editar
                  </button>
                )}
              </p>
            ))}
        </details>
      )}
      {loading ? (
        <p>Carregando…</p>
      ) : trash ? (
        <section className="hubgrid">
          {filtered.map((r) => (
            <article key={r.id}>
              {title(r)}{" "}
              <button
                onClick={async () => {
                  if (!confirm("Restaurar este registro?")) return;
                  const x = await db
                    .from(m.table)
                    .update({ archived_at: null })
                    .eq("id", r.id)
                    .select("id")
                    .single();
                  if (x.error) setErr(x.error.message);
                  else await load();
                }}
              >
                Restaurar
              </button>
            </article>
          ))}
        </section>
      ) : layout === "Mês" || layout === "Semana" ? (
        <Agenda rows={filtered} layout={layout} choose={inspect} />
      ) : layout === "Etapas" ? (
        <div className="hubgrid">
          {Array.from(new Set(filtered.map((r) => r.status))).map((st) => (
            <article key={st}>
              <h3>
                {st?.replaceAll("_", " ")} ·{" "}
                {filtered.filter((r) => r.status === st).length}
              </h3>
              {filtered
                .filter((r) => r.status === st)
                .map((r) => (
                  <button
                    className="secondary"
                    key={r.id}
                    onClick={() => inspect(r)}
                  >
                    {r.title} · {fmt("deadline", r.deadline)}
                  </button>
                ))}
            </article>
          ))}
        </div>
      ) : m.table === "tasks" && layout === "Kanban" ? (
        <>
          <div className="kanban24">
            {[
              ["pendente", "PENDENTES"],
              ["em_andamento", "EM ANDAMENTO"],
              ["concluido", "CONCLUÍDAS"],
            ].map(([status, title]) => (
              <section key={status} className={"kanban24-column " + status}>
                <h2>{title}</h2>
                {filtered
                  .filter((r) => (r.status || "pendente") === status)
                  .map((r) => (
                    <article className="kanban24-card" key={r.id}>
                      <h3>{r.title}</h3>
                      <p className="kanban24-meta">
                        {r.responsible_name ||
                          r.assignee_name ||
                          "Responsável não exibido"}
                        {r.due_date
                          ? " · " +
                            String(r.due_date).split("-").reverse().join("/")
                          : ""}{" "}
                        · {r.priority || "—"}
                      </p>
                      {r.predecessor_id && (
                        <p>
                          Depende de:{" "}
                          {rows.find((t) => t.id === r.predecessor_id)?.title ||
                            r.predecessor_id}
                        </p>
                      )}
                      {r.pending_issue && <p>{r.pending_issue}</p>}
                      <div className="kanban24-actions">
                        {writable && status !== "concluido" && (
                          <button onClick={() => inspect(r)}>Detalhes</button>
                        )}
                        {status === "concluido" || !writable ? (
                          <button type="button" onClick={() => inspect(r)}>
                            VER
                          </button>
                        ) : (
                          <button type="button" onClick={() => void open(r)}>
                            EDITAR
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                {!filtered.some((r) => (r.status || "pendente") === status) && (
                  <p className="kanban24-empty">Nenhuma tarefa</p>
                )}
              </section>
            ))}
          </div>
          {view && (
            <section
              className="editor"
              role="dialog"
              aria-label="Detalhes da tarefa"
            >
              <h2>{view.title}</h2>
              {m.fields
                ?.filter((f) => !f.ref)
                .map((f) => (
                  <p key={f.key}>
                    <strong>{f.label}: </strong>
                    {display(view[f.key])}
                  </p>
                ))}
              <button type="button" onClick={() => setView(null)}>
                Fechar
              </button>
              {writable && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setView(null);
                    void open(view);
                  }}
                >
                  Editar
                </button>
              )}
            </section>
          )}
        </>
      ) : (
        <section className="tablewrap">
          <table>
            <thead>
              <tr>
                {m.columns.map((c) => (
                  <th key={c}>{labels[c] || c}</th>
                ))}
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => (
                <tr key={r.id || i}>
                  {m.columns.map((c) => (
                    <td key={c}>
                      {fmt(c, r[c])}
                      {c === "name" &&
                        m.table === "products" &&
                        Number(r.sale_price) > 0 && (
                          <small style={{ display: "block" }}>
                            Margem{" "}
                            {Math.round(
                              (100 * (r.sale_price - r.cost_price)) /
                                r.sale_price,
                            )}
                            %
                          </small>
                        )}
                      {c === "deadline" && r[c] && (
                        <small style={{ display: "block" }}>
                          {Math.ceil(
                            (Date.parse(r[c]) -
                              Date.parse(local(new Date()).slice(0, 10))) /
                              86400000,
                          )}{" "}
                          dias
                        </small>
                      )}
                    </td>
                  ))}
                  <td>
                    <button className="secondary" onClick={() => inspect(r)}>
                      Detalhes
                    </button>
                    {writable && m.table !== "stock_movements" && (
                      <button
                        className="secondary"
                        onClick={() => void open(r)}
                      >
                        Editar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && <p>Nenhum registro disponível.</p>}
          <small>
            {filtered.length} registros exibidos (limite de 1.000 por consulta).
          </small>
        </section>
      )}
    </>
  );
}
Object.assign(labels, {
  user_id: "Usuário",
  action: "Ação",
  table_name: "Tabela",
  type: "Tipo",
  role: "Perfil",
  active: "Ativo",
  color: "Cor",
  size: "Tamanho",
  minimum_stock: "Mínimo",
  current_stock: "Saldo",
  quantity: "Quantidade",
  movement_type: "Movimento",
  movement_date: "Data",
  reason: "Motivo",
  balance_after: "Saldo",
  paid_amount: "Pago",
  payment_date: "Pagamento",
  payment_method: "Meio",
  transaction_amount: "Lançamento",
  payment_amount: "Pagamento",
  difference: "Diferença",
  reconciliation_status: "Conciliação",
  project_name: "Frente",
  total_present: "Presenças",
  total_absences: "Faltas",
  attendance_percentage: "Frequência (%)",
  total_paid: "Pago",
  total_outstanding: "Em aberto",
  item_name: "Item",
  unit_price: "Unitário",
  total_price: "Total",
  delivery_date: "Entrega",
  budget_name: "Orçamento",
  requested_quantity: "Quantidade",
  allocated_quantity: "Reservado",
  allocated_amount: "Valor",
  remaining_quantity: "Restante",
  total_income: "Receitas",
  total_expenses: "Despesas",
  balance: "Saldo",
  collected_revenue: "Recebido",
  outstanding_revenue: "Em aberto",
  total_fees: "Mensalidades",
  paid_fees: "Pagas",
  overdue_fees: "Vencidas",
  section_name: "Naipe",
  folder: "Pasta",
  file_name: "Arquivo",
  responsible_name: "Responsável",
  message: "Mensagem",
  sku: "SKU",
  email: "E-mail",
});
function fmt(k: string, v: any) {
  if (v == null) return "—";
  if (
    /amount$|price$|revenue$|^balance$|^difference$|total_income|total_expenses/.test(
      k,
    )
  )
    return money(v);
  if (typeof v === "string" && /^\d{4}-\d\d-\d\d/.test(v))
    return v.length === 10
      ? v.split("-").reverse().join("/")
      : new Date(v).toLocaleString("pt-BR", {
          dateStyle: "short",
          timeStyle: "short",
        });
  return typeof v === "object"
    ? JSON.stringify(v)
    : display(v).replaceAll("_", " ");
}
async function assigned(client: SupabaseClient, rows: Row[], role: Role) {
  if (role !== "producao" || !rows.length) return rows;
  const [a, b] = await Promise.all([
    client
      .from("task_assignees")
      .select("task_id,profile_id")
      .is("archived_at", null),
    client.from("profiles").select("id,full_name"),
  ]);
  return rows.map((t) => {
    const ids =
      a.data?.filter((x) => x.task_id === t.id).map((x) => x.profile_id) || [];
    return {
      ...t,
      responsible_id: ids[0],
      owners: ids,
      responsible_name: ids
        .map((id) => b.data?.find((x) => x.id === id)?.full_name)
        .filter(Boolean)
        .join(", "),
    };
  });
}
function Finder({
  role,
  go,
}: {
  role: Role;
  go: (p: string, a?: boolean, q?: string) => void;
}) {
  const ctx = useContext(Hub),
    [q, Q] = useState(""),
    [results, S] = useState<Row[]>([]),
    [loading, B] = useState(false);
  useEffect(() => {
    let alive = true;
    S([]);
    if (q.trim().length < 2) {
      B(false);
      return;
    }
    B(true);
    const timer = setTimeout(async () => {
      const allowed = Object.entries(modules).filter(
        ([k, m]) =>
          m.roles.includes(role) && !["saldos", "frequencia"].includes(k),
      );
      const blocks = await Promise.all(
        allowed.map(async ([k, m]) => {
          const items = m.table === "budgets";
          const cols = items
            ? ["name", "description"]
            : m.columns.filter((x) =>
                [
                  "name",
                  "title",
                  "description",
                  "message",
                  "full_name",
                  "sku",
                  "product_name",
                  "institution",
                  "services",
                  "location",
                  "phone",
                ].includes(x),
              );
          if (!cols.length) return [];
          let req = db!
            .from(items ? "budget_items" : m.table)
            .select(
              items
                ? "name,description,budgets!inner(cycle_id,archived_at)"
                : cols.join(","),
            );
          if (!m.table.startsWith("v_")) req = req.is("archived_at", null);
          if (ctx.cycle && scope(m))
            req = req.eq(items ? "budgets.cycle_id" : "cycle_id", ctx.cycle);
          const r = await req.limit(1000);
          return ((r.data || []) as unknown as Row[])
            .filter((x) =>
              cols.some((c) =>
                clean(String(x[c] || "")).includes(clean(q.trim())),
              ),
            )
            .slice(0, 5)
            .map((r) => ({
              k,
              label: m.title + " · " + title(r),
              term: title(r),
            }));
        }),
      );
      if (alive) {
        S(
          [
            ...allowed
              .filter(([, m]) => clean(m.title).includes(clean(q)))
              .map(([k, m]) => ({ k, label: m.title, term: "" })),
            ...blocks.flat(),
          ].slice(0, 30),
        );
        B(false);
      }
    }, 340);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q, ctx.cycle, role]);
  return (
    <div className="finder">
      <input
        type="search"
        placeholder="Buscar no SIGA"
        aria-label="Busca global"
        value={q}
        onKeyDown={(e) => {
          if (e.key === "Escape") Q("");
        }}
        onChange={(e) => Q(e.target.value)}
      />
      {q.trim().length >= 2 && (
        <div>
          {loading
            ? "Buscando…"
            : results.length
              ? results.map((v, i) => (
                  <button
                    className="secondary"
                    key={i}
                    onClick={() => go(v.k, false, v.term)}
                  >
                    {v.label}
                  </button>
                ))
              : "Nenhum resultado"}
          <button onClick={() => Q("")}>Fechar</button>
        </div>
      )}
    </div>
  );
}
function Indicators({
  role,
  tasks,
  events,
}: {
  role: Role;
  tasks: Row[];
  events: Row[];
}) {
  const { cycle } = useContext(Hub),
    [summary, S] = useState<Row>({});
  useEffect(() => {
    if (cycle && role !== "membro")
      void db!
        .from("v_financial_summary")
        .select("*")
        .eq("cycle_id", cycle)
        .maybeSingle()
        .then((r) => S(r.data || {}));
  }, [cycle, role]);
  return (
    <section className="metrics">
      <article>
        Próximos eventos
        <b>
          {
            events.filter(
              (e) =>
                Date.parse(e.start_at) >= Date.now() &&
                e.status !== "cancelado",
            ).length
          }
        </b>
      </article>
      {role !== "membro" && (
        <>
          <article>
            Tarefas abertas
            <b>{tasks.filter((t) => t.status !== "concluido").length}</b>
          </article>
          <article>
            Atrasadas
            <b>
              {
                tasks.filter(
                  (t) =>
                    t.status !== "concluido" &&
                    t.due_date &&
                    t.due_date < local(new Date()).slice(0, 10),
                ).length
              }
            </b>
          </article>
          {summary.current_balance != null && (
            <article>
              Saldo do ciclo<b>{money(summary.current_balance)}</b>
            </article>
          )}
        </>
      )}
    </section>
  );
}
function Agenda({
  rows,
  layout,
  choose,
}: {
  rows: Row[];
  layout: string;
  choose: (r: Row) => void;
}) {
  const [date, S] = useState(new Date()),
    week = layout === "Semana",
    y = date.getFullYear(),
    m = date.getMonth(),
    first = new Date(y, m, 1),
    start = week ? date.getDate() - date.getDay() : 1 - first.getDay(),
    days = week
      ? 7
      : Math.ceil((new Date(y, m + 1, 0).getDate() + first.getDay()) / 7) * 7;
  const move = (n: number) =>
    S(week ? new Date(y, m, date.getDate() + 7 * n) : new Date(y, m + n, 1));
  return (
    <>
      <div className="hubbar">
        <button onClick={() => move(-1)}>Anterior</button>
        <b>
          {date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
        </b>
        <button onClick={() => S(new Date())}>Hoje</button>
        <button onClick={() => move(1)}>Próximo</button>
      </div>
      <div className="agenda">
        {Array.from({ length: days }, (_, idx) => {
          const d = new Date(y, m, start + idx),
            key = local(d).slice(0, 10);
          return (
            <article
              key={key}
              className={key === local(new Date()).slice(0, 10) ? "today" : ""}
            >
              {d.toLocaleDateString("pt-BR", {
                weekday: "short",
                day: "2-digit",
                month: "2-digit",
              })}
              {rows
                .filter(
                  (r) =>
                    (r.start_at
                      ? local(new Date(r.start_at)).slice(0, 10)
                      : r.due_date) === key,
                )
                .map((r) => (
                  <button key={r.id} onClick={() => choose(r)}>
                    {r.start_at && local(new Date(r.start_at)).slice(-5)}{" "}
                    {title(r)}
                  </button>
                ))}
            </article>
          );
        })}
      </div>
    </>
  );
}
function exportRows(m: Module, rows: Row[]) {
  const cols = Array.from(
    new Set([...m.columns, ...(m.fields || []).map((f) => f.key)]),
  );
  const csv = [cols, ...rows.map((r) => cols.map((c) => r[c]))]
    .map((line) =>
      line
        .map(
          (v) =>
            '"' +
            String(v ?? "")
              .replace(/^\s*[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(";"),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = m.title.replaceAll("/", "-") + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function parseCSV(text: string) {
  const sep = text.split(/\r?\n/)[0].includes(";") ? ";" : ",",
    lines: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? "\n";
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === sep || c === "\n")) {
      row.push(cell.trim());
      cell = "";
      if (c === "\n") {
        if (row.some(Boolean)) lines.push(row);
        row = [];
      }
    } else cell += c;
  }
  if (
    quoted ||
    lines.length < 2 ||
    lines.some((l) => l.length !== lines[0].length)
  )
    throw Error("Confira o cabeçalho e as colunas do CSV.");
  return lines;
}
function ToolsPanel({
  m,
  role,
  rows,
  reload,
}: {
  m: Module;
  role: Role;
  rows: Row[];
  reload: () => void;
}) {
  const ctx = useContext(Hub),
    [batch, S] = useState<Row[]>([]),
    [busy, B] = useState(false),
    [msg, E] = useState(""),
    t = m.table;
  const sum = (k: string) =>
    money(rows.reduce((n, r) => n + Number(r[k] || 0), 0));
  const metrics: Record<string, string[]> = {
    v_monthly_fee_balances: ["paid_amount", "outstanding_amount"],
    v_financial_by_project: ["total_income", "total_expenses", "balance"],
    v_monthly_collection: ["collected_revenue", "outstanding_revenue"],
  };
  return (
    <>
      {metrics[t] && (
        <div className="metrics">
          {metrics[t].map((k) => (
            <article key={k}>
              {labels[k]}
              <b>{sum(k)}</b>
            </article>
          ))}
        </div>
      )}
      {t === "v_my_notifications" && (
        <button
          onClick={async () => {
            const r = await db!.rpc("mark_all_notifications_read");
            if (r.error) alert(r.error.message);
            else {
              reload();
              ctx.refresh();
            }
          }}
        >
          Marcar todas como lidas
        </button>
      )}
      {m.write?.includes(role) &&
        [
          "suppliers",
          "products",
          "members",
          "materials",
          "events",
          "grants",
          "checklists",
          "projects",
        ].includes(t) && (
          <details className="hubbox">
            <summary>Importar CSV</summary>
            <p>
              Use os cabeçalhos do CSV exportado. A importação cria novos
              registros. Campos de vínculo usam IDs.
            </p>
            <input
              type="file"
              accept=".csv"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                S([]);
                E("");
                if (!f) return;
                try {
                  const [head, ...rest] = parseCSV(await f.text());
                  S(
                    rest.map((line, i) => {
                      const r: Row = {};
                      for (const field of m.fields || []) {
                        const val =
                          field.key === "cycle_id"
                            ? ctx.cycle
                            : line[head.indexOf(field.key)];
                        if (field.required && !val)
                          throw Error(
                            "Linha " +
                              (i + 2) +
                              " · " +
                              field.label +
                              " obrigatório",
                          );
                        if (val) r[field.key] = val;
                      }
                      return r;
                    }),
                  );
                } catch (x: any) {
                  E(x.message);
                }
              }}
            />
            {msg}
            {batch.length > 0 && (
              <>
                <p>
                  {batch.length} registros ·{" "}
                  {batch.slice(0, 3).map(title).join(", ")}
                </p>
                <button
                  disabled={busy}
                  onClick={async () => {
                    if (!confirm("Criar " + batch.length + " registros?"))
                      return;
                    B(true);
                    const r = await db!.from(t).insert(batch);
                    B(false);
                    if (r.error) E(r.error.message);
                    else {
                      S([]);
                      E("Importação concluída.");
                      reload();
                    }
                  }}
                >
                  Confirmar importação
                </button>
              </>
            )}
          </details>
        )}
    </>
  );
}

function Detail({
  editRecord,
  m,
  role,
  r,
  close,
  reload,
}: {
  m: Module;
  role: Role;
  r: Row;
  editRecord?: () => void;
  close: () => void;
  reload: () => void;
}) {
  const ctx = useContext(Hub),
    t = m.table,
    prod = role === "producao",
    client = db!,
    [data, S] = useState<Record<string, Row[]>>({}),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [rev, R] = useState(0),
    [fav, F] = useState(localStorage.getItem(ctx.user + "fav" + r.id) === "1"),
    [preview, V] = useState("");
  const current = data.self?.[0] || r,
    checks = data.items || [],
    done = checks.filter((x) => x.completed).length;
  useEffect(() => {
    let alive = true;
    const jobs: Record<string, PromiseLike<any>> = {};
    if (t === "tasks") {
      jobs.self = client.from(t).select("*").eq("id", r.id);
      jobs.links = client
        .from("v_task_budget_items")
        .select("*")
        .eq("task_id", r.id);
      jobs.deps = client
        .from("task_dependencies")
        .select("*")
        .eq("task_id", r.id)
        .is("archived_at", null);
      jobs.tasks = client
        .from("tasks")
        .select("id,title,status")
        .eq("cycle_id", r.cycle_id)
        .is("archived_at", null);
      if (prod)
        jobs.items = client
          .from("v_budget_item_summary")
          .select("budget_item_id,item_name,budget_id");
    }
    if (t === "checklists")
      jobs.items = client
        .from("checklist_items")
        .select("*")
        .eq("checklist_id", r.id)
        .is("archived_at", null)
        .order("position");
    if (t === "suppliers")
      jobs.history = client
        .from("v_quote_comparison")
        .select("item_name,unit_price,total_price,delivery_date,status")
        .eq("supplier_id", r.id);
    if (t === "members") {
      if (role !== "financeiro")
        jobs.attend = client
          .from("v_member_attendance_summary")
          .select("total_present,total_absences,attendance_percentage")
          .eq("member_id", r.id)
          .eq("cycle_id", ctx.cycle);
      jobs.fees = client
        .from("v_member_financial_summary")
        .select("total_paid,total_outstanding")
        .eq("member_id", r.id)
        .eq("cycle_id", ctx.cycle);
    }
    if (t === "products")
      jobs.stock = client
        .from("v_stock_balance")
        .select("sku,color,size,stock_balance,minimum_stock")
        .eq("product_id", r.id);
    if (t === "grants" && prod)
      jobs.docs = client
        .from("materials")
        .select("id,title,external_url")
        .eq("cycle_id", r.cycle_id)
        .is("archived_at", null);
    void Promise.all(
      Object.entries(jobs).map(async ([k, q]) => {
        const x = await q;
        if (x.error && alive) E(x.error.message);
        return [k, x.data || []];
      }),
    ).then((a) => {
      if (alive) S(Object.fromEntries(a));
    });
    return () => {
      alive = false;
    };
  }, [r, rev]);
  async function run(fn: () => PromiseLike<any>, end = false) {
    B(true);
    E("");
    try {
      const x = await fn();
      if (x?.error) throw x.error;
      R((n) => n + 1);
      reload();
      ctx.refresh();
      if (end) close();
    } catch (e: any) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  function update(fields: Row) {
    return client.from(t).update(fields).eq("id", r.id).select("id").single();
  }
  function taskPatch(fields: Row) {
    return client
      .from("tasks")
      .update(fields)
      .eq("id", r.id)
      .eq("updated_at", current.updated_at)
      .select("id")
      .single();
  }
  function submit(fn: (f: FormData) => PromiseLike<any>, end = false) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget,
        f = new FormData(form);
      void run(async () => {
        const x = await fn(f);
        if (!x?.error) form.reset();
        return x;
      }, end);
    };
  }
  async function signed(bucket: string, path: string) {
    const x = await client.storage.from(bucket).createSignedUrl(path, 300);
    if (x.error) E(x.error.message);
    else V(x.data.signedUrl);
  }
  const phone = String(r.phone || "").replace(/\D/g, ""),
    link = r.external_url || r.url;
  return (
    <section className="editor hubdetail">
      <div className="hubbar">
        <h2>{title(r)}</h2>
        {editRecord && <button onClick={editRecord}>Editar</button>}
        <button className="secondary" onClick={close}>
          Fechar
        </button>
      </div>
      {err && <p role="alert">{err}</p>}
      {Array.from(
        new Set([
          ...m.columns,
          ...(m.fields || []).filter((f) => !f.ref).map((f) => f.key),
        ]),
      )
        .filter((k) => r[k] != null && r[k] !== title(r))
        .map((k) => (
          <p key={k}>
            <b>
              {labels[k] || m.fields?.find((f) => f.key === k)?.label || k}{" "}
            </b>
            {fmt(k, r[k])}
          </p>
        ))}
      {phone.length >= 10 && (
        <a
          href={"https://wa.me/" + (phone.length <= 11 ? "55" : "") + phone}
          target="_blank"
          rel="noreferrer"
        >
          Abrir WhatsApp
        </a>
      )}
      {link && /^https:\/\//i.test(link) && (
        <p>
          <a href={link} target="_blank" rel="noreferrer">
            Abrir link
          </a>
          {/\.(png|jpg|jpeg|webp)$/i.test(link) && (
            <img alt={title(r)} src={link} />
          )}
        </p>
      )}
      {Object.entries({
        history: "Histórico de propostas",
        attend: "Frequência no ciclo",
        fees: "Pagamentos no ciclo",
        stock: "Estoque por variação",
        links: "Itens vinculados",
      }).map(([k, name]) =>
        data[k]?.length ? (
          <div key={k}>
            <h3>{name}</h3>
            {data[k].map((a, i) => (
              <p key={i}>
                {Object.entries(a)
                  .filter(
                    ([key, v]) =>
                      v != null && !key.endsWith("id") && key !== "task_title",
                  )
                  .map(
                    ([key, v]) =>
                      (labels[key] || key.replaceAll("_", " ")) +
                      " " +
                      fmt(key, v),
                  )
                  .join(" · ")}
              </p>
            ))}
          </div>
        ) : null,
      )}
      {t === "v_audit_history" && (
        <div>
          {Object.keys(r.new_data || r.old_data || {})
            .filter(
              (k) =>
                !k.endsWith("_id") &&
                !k.endsWith("_path") &&
                ![
                  "updated_at",
                  "created_at",
                  "updated_by",
                  "created_by",
                  "id",
                ].includes(k) &&
                JSON.stringify(r.old_data?.[k]) !==
                  JSON.stringify(r.new_data?.[k]),
            )
            .map((k) => (
              <p key={k}>
                <b>{labels[k] || k}</b> {fmt(k, r.old_data?.[k])} →{" "}
                {fmt(k, r.new_data?.[k])}
              </p>
            ))}
        </div>
      )}
      <fieldset disabled={busy}>
        {t === "grants" && prod && (
          <form
            onSubmit={submit(
              (f) =>
                update({
                  notes: [
                    r.notes,
                    ...(data.docs || [])
                      .filter((d) => f.getAll("docs").includes(d.id))
                      .map(
                        (d) =>
                          "Documento · " +
                          d.title +
                          " " +
                          (d.external_url || ""),
                      ),
                  ]
                    .filter(Boolean)
                    .join("\n"),
                }),
              true,
            )}
          >
            <label>
              Documentos da inscrição
              <select name="docs" required multiple>
                {data.docs?.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </label>
            <button>Adicionar às observações</button>
          </form>
        )}
        {t === "products" && (
          <p>
            Margem por unidade · {money(r.sale_price - r.cost_price)}{" "}
            {Number(r.sale_price) > 0 &&
              "(" +
                Math.round(
                  (100 * (r.sale_price - r.cost_price)) / r.sale_price,
                ) +
                "%)"}
          </p>
        )}
        {t === "profiles" && prod && r.id !== ctx.user && (
          <form
            onSubmit={submit((f) => {
              if (!confirm("Alterar o acesso de " + title(r) + "?"))
                throw Error("Alteração cancelada.");
              return update({ role: f.get("role"), active: f.has("active") });
            }, true)}
          >
            <select name="role" defaultValue={r.role}>
              {["producao", "financeiro", "membro"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <label>
              <input type="checkbox" name="active" defaultChecked={r.active} />{" "}
              Ativo
            </label>
            <button>Salvar acesso</button>
          </form>
        )}
        {t === "tasks" && (
          <>
            <h3>Subtarefas</h3>
            {current.subtasks?.map((x: Row, i: number) => (
              <label key={i}>
                <input
                  type="checkbox"
                  disabled={!prod}
                  checked={x.done}
                  onChange={() =>
                    run(() =>
                      taskPatch({
                        subtasks: current.subtasks.map((a: Row, j: number) =>
                          i === j ? { ...a, done: !a.done } : a,
                        ),
                      }),
                    )
                  }
                />
                {x.text}
              </label>
            ))}
            {prod && (
              <form
                onSubmit={submit((f) =>
                  taskPatch({
                    subtasks: [
                      ...current.subtasks,
                      { text: f.get("text"), done: false },
                    ],
                  }),
                )}
              >
                <input required name="text" placeholder="Nova subtarefa" />
                <button>Adicionar</button>
              </form>
            )}
            <h3>Comentários</h3>
            {current.hub_notes?.map((x: Row, i: number) => (
              <p key={i}>
                {fmt("created_at", x.at)} · {x.text}
              </p>
            ))}
            {prod && (
              <>
                <form
                  onSubmit={submit((f) =>
                    taskPatch({
                      hub_notes: [
                        ...current.hub_notes,
                        {
                          text: f.get("text"),
                          at: new Date().toISOString(),
                          author: ctx.user,
                        },
                      ],
                    }),
                  )}
                >
                  <textarea name="text" required placeholder="Comentário" />
                  <button>Comentar</button>
                </form>
                <h3>Dependências</h3>
                {data.deps?.map((d) => (
                  <p key={d.id}>
                    {data.tasks?.find((a) => a.id === d.predecessor_id)?.title}
                    <button
                      className="secondary"
                      onClick={() =>
                        run(() =>
                          client
                            .from("task_dependencies")
                            .update({ archived_at: new Date().toISOString() })
                            .eq("id", d.id),
                        )
                      }
                    >
                      Desvincular
                    </button>
                  </p>
                ))}
                <form
                  onSubmit={submit((f) =>
                    client
                      .from("task_dependencies")
                      .insert({ task_id: r.id, predecessor_id: f.get("id") }),
                  )}
                >
                  <select required name="id">
                    <option value="">Predecessora</option>
                    {data.tasks
                      ?.filter((a) => a.id !== r.id)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title}
                        </option>
                      ))}
                  </select>
                  <button>Vincular tarefa</button>
                </form>
                <form
                  onSubmit={submit((f) =>
                    client.rpc("link_task_budget_item", {
                      p_task_id: r.id,
                      p_budget_item_id: f.get("id"),
                    }),
                  )}
                >
                  <select required name="id">
                    <option value="">Item de orçamento</option>
                    {data.items?.map((a) => (
                      <option key={a.budget_item_id} value={a.budget_item_id}>
                        {a.item_name}
                      </option>
                    ))}
                  </select>
                  <button>Vincular item</button>
                </form>
              </>
            )}
          </>
        )}
        {t === "checklists" && (
          <>
            <p>
              {done} de {checks.length} concluídos
            </p>
            <progress value={done} max={checks.length || 1} />
            {checks.map((a) => (
              <label key={a.id}>
                <input
                  type="checkbox"
                  checked={a.completed}
                  onChange={() =>
                    run(() =>
                      client
                        .from("checklist_items")
                        .update({
                          completed: !a.completed,
                          completed_at: a.completed
                            ? null
                            : new Date().toISOString(),
                          completed_by: a.completed ? null : ctx.user,
                        })
                        .eq("id", a.id),
                    )
                  }
                />
                {a.title}
              </label>
            ))}
            <form
              onSubmit={submit((f) =>
                client.from("checklist_items").insert({
                  checklist_id: r.id,
                  title: f.get("name"),
                  position: checks.length + 1,
                }),
              )}
            >
              <input name="name" required placeholder="Novo item" />
              <button>Adicionar</button>
            </form>
            <button
              className="secondary"
              onClick={() =>
                run(
                  () => client.rpc("hub_copy_checklist", { source_id: r.id }),
                  true,
                )
              }
            >
              Duplicar como lista nova
            </button>
          </>
        )}
        {t === "materials" && (
          <>
            <button
              onClick={() => {
                localStorage.setItem(ctx.user + "fav" + r.id, fav ? "0" : "1");
                F(!fav);
              }}
            >
              {fav ? "Remover dos favoritos" : "Favoritar"}
            </button>
            {prod && (
              <>
                <button
                  onClick={() =>
                    run(
                      () =>
                        client.rpc("publish_material", {
                          p_material_id: r.id,
                          p_published: !r.published,
                        }),
                      true,
                    )
                  }
                >
                  {r.published ? "Despublicar" : "Publicar"}
                </button>
                <form
                  onSubmit={submit(async (f) => {
                    const file = f.get("file") as File,
                      path =
                        ctx.user +
                        "/" +
                        crypto.randomUUID() +
                        "." +
                        file.name.split(".").pop();
                    const u = await client.storage
                      .from("hub-resources")
                      .upload(path, file);
                    if (u.error) throw u.error;
                    const a = await client.rpc("register_resource_attachment", {
                      p_storage_path: path,
                      p_file_name: file.name,
                    });
                    if (a.error) throw a.error;
                    return update({ attachment_id: a.data });
                  }, true)}
                >
                  <input required type="file" name="file" />
                  <button>Anexar documento</button>
                </form>
              </>
            )}
          </>
        )}
        {r.storage_path && (
          <button onClick={() => signed("hub-resources", r.storage_path)}>
            Visualizar arquivo
          </button>
        )}
        {r.receipt_path && (
          <button onClick={() => signed("payment-receipts", r.receipt_path)}>
            Ver comprovante
          </button>
        )}
        {preview && (
          <>
            <a href={preview} target="_blank" rel="noreferrer">
              Abrir em nova aba
            </a>
            <iframe sandbox="" title="Prévia" src={preview} />
          </>
        )}
        {t === "v_my_notifications" && !r.read_at && (
          <button
            onClick={() =>
              run(
                () => client.rpc("mark_notification_read", { p_id: r.id }),
                true,
              )
            }
          >
            Marcar como lida
          </button>
        )}
        {t === "v_monthly_fee_balances" &&
          role !== "producao" &&
          Number(r.outstanding_amount) > 0 && (
            <form
              onSubmit={submit(async (f) => {
                const file = f.get("file") as File;
                let path = null;
                if (file?.size) {
                  path =
                    ctx.user +
                    "/" +
                    crypto.randomUUID() +
                    "." +
                    file.name.split(".").pop();
                  const x = await client.storage
                    .from("payment-receipts")
                    .upload(path, file);
                  if (x.error) throw x.error;
                }
                return client.rpc("submit_monthly_payment", {
                  p_monthly_fee_id: r.monthly_fee_id,
                  p_amount: Number(f.get("amount")),
                  p_payment_date: f.get("date"),
                  p_payment_method: f.get("method"),
                  p_receipt_path: path,
                });
              }, true)}
            >
              <input
                aria-label="Valor"
                name="amount"
                type="number"
                step=".01"
                min=".01"
                max={r.outstanding_amount}
                required
                defaultValue={r.outstanding_amount}
              />
              <input
                type="date"
                name="date"
                required
                defaultValue={local(new Date()).slice(0, 10)}
              />
              <select name="method">
                {["pix", "dinheiro", "transferencia", "cartao", "outro"].map(
                  (v) => (
                    <option key={v}>{v}</option>
                  ),
                )}
              </select>
              <input
                name="file"
                type="file"
                required={role === "membro"}
                accept="image/*,.pdf"
              />
              <button>Enviar pagamento</button>
            </form>
          )}
        {t === "v_pending_payments" &&
          role === "financeiro" &&
          [true, false].map((ok) => (
            <button
              key={String(ok)}
              onClick={() => {
                const reason = ok ? null : prompt("Motivo da recusa");
                if (!ok && !reason) return;
                if (
                  confirm(
                    (ok ? "Aprovar" : "Recusar") +
                      " pagamento de " +
                      money(r.amount) +
                      "?",
                  )
                )
                  void run(
                    () =>
                      client.rpc("review_monthly_payment", {
                        p_payment_id: r.payment_id,
                        p_approved: ok,
                        p_rejection_reason: reason,
                      }),
                    true,
                  );
              }}
            >
              {ok ? "Aprovar" : "Recusar"}
            </button>
          ))}
      </fieldset>
    </section>
  );
}
