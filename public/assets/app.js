import { familyHelp, adminHelp } from "./help.js?v=sys2";
import { messages } from "../locales/pt-BR.js?v=audit1";
const t = (key) => messages[key] ?? key;
const quantityLabel = (value, singular, plural) =>
  `${value} ${t(Number(value) === 1 ? singular : plural)}`;
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const app = document.querySelector("#app"),
  dialog = document.querySelector("#modal");
const S = {
  user: null,
  csrf: "",
  local: false,
  page: "home",
  month: new Date().toLocaleDateString("en-CA").slice(0, 7),
  person: "",
  data: null,
  summary: null,
  entries: [],
  total: 0,
  p: 1,
  tab: "goals",
  day: null,
  hide: false,
};
// Explicit timezone-local calendar date; no UTC conversion that shifts midnight.
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
S.month = today().slice(0, 7);
const money = (n) =>
  S.hide
    ? "••••"
    : new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "USD",
      }).format(Number(n) / 100);
const calendarDate = (value) => {
  const text = String(value ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const parsed = new Date(text + "T12:00:00");
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};
const dateLabel = (value) => {
  const parsed = calendarDate(value);
  return parsed
    ? new Intl.DateTimeFormat("pt-BR", {
        day: "2-digit",
        month: "short",
      }).format(parsed)
    : String(value ?? "—");
};
const fullDateLabel = (value) => {
  const parsed = calendarDate(value);
  return parsed
    ? new Intl.DateTimeFormat("pt-BR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(parsed)
    : String(value ?? "");
};
const monthLabel = () =>
  new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(
    new Date(S.month + "-01T12:00:00"),
  );
const monthEnd = () => {
  let d = new Date(S.month + "-01T12:00:00");
  d.setMonth(d.getMonth() + 1, 0);
  return `${S.month}-${d.getDate()}`;
};
const paths = {
  home: "M3 10l9-7 9 7M5 9v12h5v-7h4v7h5V9",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  calendar:
    "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2M7 14h2M13 14h2M7 18h2",
  target: "M20 12a8 8 0 1 1-8-8M16 12a4 4 0 1 1-4-4M12 12l9-9M17 3h4v4",
  users:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  wallet:
    "M20 8V5H5a2 2 0 0 1 0-4h14M3 3v15a3 3 0 0 0 3 3h15V8H6M21 12h-5v5h5M17 14h.01",
  down: "M12 3v14M6 11l6 6 6-6M5 21h14",
  up: "M12 17V3M6 9l6-6 6 6M5 21h14",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  chevron: "M9 5l7 7-7 7",
  left: "M15 5l-7 7 7 7",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
  check: "M5 12l4 4L19 6",
  x: "M6 6l12 12M6 18L18 6",
  edit: "M16 3l5 5-12 12H4v-5L16 3M14 5l5 5",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7",
  settings:
    "M9 4l1-2h4l1 2 3 2 2 1v4l-2 2-1 3 1 3-3 2-3-1-3 1-3-2 1-3-1-3-2-2V7l2-1 3-2M15 11a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  logout: "M9 3H3v18h6M9 12h12M17 8l4 4-4 4",
  shield: "M12 2l8 3v7c0 5-8 10-8 10S4 17 4 12V5l8-3M8 12l3 3 5-6",
  star: "M12 2l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-7",
  flower:
    "M12 8c-6-10-12 0-5 4-9 3-2 12 3 5 2 10 12 4 6-2 10 0 7-11 0-7 3-9-8-9-4 0M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  heart: "M20 4c-3-3-7-1-8 2-1-3-5-5-8-2-5 5 3 12 8 16 5-4 13-11 8-16",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 1v2M12 21v2M1 12h2M21 12h2M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2",
  leaf: "M20 3C5 2 0 11 7 17s16-1 13-14M4 21l12-12",
  info: "M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
  repeat: "M4 7h14l-3-3M20 17H6l3 3M20 7v5M4 17v-5",
  card: "M3 5h18v14H3V5M3 10h18M6 15h4",
  download: "M12 2v13M7 10l5 5 5-5M4 16v5h16v-5",
  copy: "M9 9h12v12H9V9M5 15H3V3h12v2",
  lock: "M6 10V7a6 6 0 0 1 12 0v3M4 10h16v12H4V10M12 15v3",
  transfer: "M3 7h17l-4-4M21 17H4l4 4",
  clock: "M12 7v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
};
const icon = (n) =>
  `<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[n] ?? paths.wallet}"/></svg>`;
const avatar = (p) =>
  `<span class="avatar ${esc(p?.color ?? "green")}">${icon(p?.icon ?? "users")}</span>`;
const member = (id) => S.data?.members.find((p) => Number(p.id) === Number(id));
const personName = (id) =>
  id ? (member(id)?.name ?? t("Membro anterior")) : t("Casal");
const category = (id) => {
  const c = S.data?.categories.find((c) => Number(c.id) === Number(id));
  return c ? t(c.locale_key ?? c.name) : t("Transferência");
};
const button = (label, act, cls = "", attrs = "") =>
  `<button class="btn ${cls}" data-action="${act}" ${attrs}>${label}</button>`;
const empty = (title, desc = "") =>
  `<div class="empty">${icon("leaf")}<h3>${t(title)}</h3><p>${t(desc)}</p></div>`;
const errorBox = () => '<div class="error" role="alert"></div>';
let toastTimer;
let sessionReady = null;
function toast(s) {
  const e = document.querySelector("#toast");
  e.textContent = t(s);
  e.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => e.classList.remove("show"), 4000);
}
async function api(action, data = null) {
  if (data && !data.$get && sessionReady) await sessionReady;
  const url = new URL("api.php", location.href);
  url.searchParams.set("action", action);
  let body = null;
  const get = data?.$get;
  if (get) {
    for (const [k, v] of Object.entries(data))
      if (k !== "$get") url.searchParams.set(k, v);
  } else if (data) body = JSON.stringify(data);
  const r = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: body
      ? { "Content-Type": "application/json", "X-CSRF-Token": S.csrf }
      : {},
    body,
    credentials: "same-origin",
    cache: "no-store",
  });
  const j = await r.json();
  if (!r.ok) {
    if (r.status === 401 && !["login", "session"].includes(action)) {
      S.user = null;
      renderAuth();
    }
    throw new Error(t("errors." + j.error));
  }
  return j;
}
let loadSequence = 0;
async function load() {
  if (!S.user) return;
  if (Number(S.user.must_change)) {
    passwordModal(true);
    return;
  }
  const seq = ++loadSequence;
  if (S.user.role === "admin") {
    const r = await api("admin", {
      $get: true,
      section: S.adminSection ?? "families",
      page: S.adminPage ?? 1,
      q: S.adminQuery ?? "",
      status: S.adminStatus ?? "",
    });
    if (seq !== loadSequence || !S.user) return;
    S.admin = r;
    render();
    return;
  }
  if (S.page === "agenda" && (!S.day || !S.day.startsWith(S.month)))
    S.day = S.month === today().slice(0, 7) ? today() : S.month + "-01";
  const r = await api("view", {
    $get: true,
    view: S.page,
    month: S.month,
    person: S.person,
    page: S.p,
    day: S.day ?? S.month + "-01",
    day_page: S.dayPage ?? 1,
  });
  if (seq !== loadSequence || !S.user) return;
  S.data = r.data;
  S.summary = r.summary;
  S.entries = r.entries.items;
  S.total = r.entries.total;
  if (r.upcoming) S.upcoming = r.upcoming;
  if (r.calendar) S.calendar = r.calendar;
  render();
}

const navItems = [
  ["home", "home", "Início"],
  ["movements", "list", "Movimentos"],
  ["agenda", "calendar", "Agenda"],
  ["plans", "target", "Planos"],
  ["family", "users", "Família"],
];
const period = () =>
  `<div class="period"><button data-action="prev-month" aria-label="${t("Mês anterior")}">${icon("left")}</button><span>${esc(monthLabel())}</span><button data-action="next-month" aria-label="${t("Próximo mês")}">${icon("chevron")}</button></div>`;
const chips = () =>
  `<div class="chips"><button class="chip ${!S.person ? "active" : ""}" data-person="">${icon("users")}${t("Casal")}</button>${S.data.members
    .filter((m) => m.status === "active")
    .map(
      (p) =>
        `<button class="chip ${String(p.id) === S.person ? "active" : ""}" data-person="${p.id}">${avatar(p)}${esc(p.name.split(" ")[0])}</button>`,
    )
    .join("")}</div>`;
function render() {
  if (!S.user) {
    renderAuth();
    return;
  }
  if (Number(S.user.must_change)) return;
  if (!S.data && S.user.role !== "admin") return;
  const admin = S.user.role === "admin";
  const title = admin
    ? t("Administração")
    : t(navItems.find((x) => x[0] === S.page)?.[2] ?? "Configurações");
  const nav = admin ? [["admin", "shield", "Visão administrativa"]] : navItems;
  app.innerHTML = `<aside class="sidebar"><div class="brand">vida<span>em dia</span></div><p class="tagline" style="padding-left:11px">${t("Um passo de cada vez.")}</p><nav class="nav" aria-label="${t("Navegação principal")}">${nav.map(([p, i, n]) => `<button data-page="${p}" class="${S.page === p || admin ? "active" : ""}" ${S.page === p ? 'aria-current="page"' : ""}>${icon(i)}${t(n)}</button>`).join("")}</nav><div class="sidebar-bottom">${button(icon("settings") + t("Meu perfil"), "settings", "link")}<p>${t("Seu espaço é privado.")}<br>${t("Seu progresso é de vocês.")}</p>${button(icon("logout") + t("Sair"), "logout", "link")}</div></aside><div class="workspace">${S.local ? `<div class="local-banner">${t("Ambiente local · Dados fictícios · Nada é enviado à hospedagem")}</div>` : ""}<header class="topbar"><span class="breadcrumb">${admin ? t("Vida em Dia / Administração") : t("Meu espaço") + " / " + title}</span><div class="brand mobile-brand">vida<span>em dia</span></div><div class="row"><button class="icon-button" data-action="privacy" aria-label="${t("Mostrar ou ocultar valores")}">${icon("eye")}</button><button class="profile" data-action="settings" aria-label="${t("Meu perfil")}">${avatar(S.user)}<span class="profile-label">${esc(S.user.name)}<small class="muted">${t(admin ? "Administrador" : "Meu perfil")}</small></span></button><button class="icon-button mobile-only" data-action="logout" aria-label="${t("Sair")}">${icon("logout")}</button></div></header><main class="content">${admin ? renderAdmin() : ({ home: renderHome, movements: renderMovements, agenda: renderAgenda, plans: renderPlans, family: renderFamily }[S.page] ?? renderHome)()}<footer class="footer-note">${button(t("Ajuda — Como usar"), "help", "link")}<span>${t("Vida em Dia · Feito para cuidar do que importa.")}</span><span>${t("Valores em dólares americanos (USD)")}</span></footer></main></div>${!admin ? `<nav class="bottom-nav" aria-label="${t("Navegação principal")}">${navItems.map(([p, i, n]) => `<button data-page="${p}" class="${S.page === p ? "active" : ""}" ${S.page === p ? 'aria-current="page"' : ""}>${icon(i)}<span>${t(n)}</span></button>`).join("")}</nav>` : ""}`;
}
function head(title, sub, extra = period()) {
  return `<div class="page-head"><div><p class="eyebrow">${t("VIDA FINANCEIRA EM FAMÍLIA")}</p><h1>${t(title)}</h1><p class="subtitle">${t(sub)}</p></div>${extra}</div>`;
}
function metric(label, value, i, cls = "", foot = "") {
  return `<div class="metric"><div class="metric-top"><span class="bubble ${cls}">${icon(i)}</span>${t(label)}</div><div class="metric-value">${money(value)}</div><small>${t(foot)}</small></div>`;
}
function entryRow(e, compact = false) {
  if (e.virtual_card)
    return `<div class="list-row"><span class="bubble expense">${icon("card")}</span><div class="main"><strong>${esc(e.description)}</strong><small>${dateLabel(e.date)} · ${t(e.estimated ? "Fatura em formação" : "Fatura fechada")} · ${t("Valor restante")}</small></div><div class="amount-col"><strong class="amount expense">${money(e.amount_cents)}</strong>${button(t("Ver fatura"), "card-detail", "link", `data-id="${e.card_id}"`)}</div></div>`;
  const planned = e.status === "planned";
  const expired = planned && e.date < today();
  const p = member(e.person_id);
  const ac = S.data.accounts.find((a) => Number(a.id) === Number(e.account_id));
  return `<div class="list-row financial-entry"><span class="bubble ${e.kind === "income" ? "" : e.kind === "expense" ? "expense" : "blue"}">${icon(e.kind === "income" ? "down" : e.kind === "expense" ? "up" : "transfer")}</span><div class="main"><strong>${esc(e.description)}</strong><small>${dateLabel(e.date)} · ${esc(category(e.category_id))}${!compact ? " · " + esc(ac?.name ?? "") : ""}</small><small>${esc(personName(e.person_id))} · ${t("Registrado por")} ${esc(personName(e.created_by))}</small></div><div class="entry-money" style="text-align:right"><div class="amount ${e.kind === "income" ? "income" : e.kind === "expense" ? "expense" : ""}">${e.kind === "income" ? "+ " : e.kind === "expense" ? "− " : ""}${money(e.amount_cents)}</div><span class="badge ${planned ? (expired ? "danger" : "amber") : "neutral"}">${t(planned ? (expired ? "Atrasado" : "Previsto") : "Confirmado")}</span></div>${!compact && S.user.role !== "viewer" ? `<button class="entry-action" data-action="edit-entry" data-id="${e.id}" aria-label="${t("Editar")} ${esc(e.description)}">${icon("edit")}</button>` : ""}</div>`;
}
function billRow(b, compact = false) {
  const remaining = Number(
      b.remaining_cents ??
        Number(b.amount_cents) -
          Number(b.paid_cents ?? 0) -
          Number(b.carried_cents ?? 0),
    ),
    status = b.display_status ?? b.status,
    labels = {
      paid: "Pago",
      received: "Recebido",
      partial: "Parcial",
      overdue: "Atrasado",
      planned: "A vencer",
    },
    classes = {
      paid: "success",
      received: "success",
      partial: "amber",
      overdue: "danger",
      planned: "neutral",
    },
    income = b.kind === "income",
    canAct =
      remaining > 0 &&
      ["planned", "partial", "overdue"].includes(status) &&
      S.user.role !== "viewer";
  return `<div class="list-row financial-entry bill-row"><span class="bubble ${income ? "" : "expense"}">${icon(income ? "down" : "calendar")}</span><div class="main"><strong>${esc(b.description)}</strong><small>${dateLabel(b.due_date ?? b.date)} · ${esc(category(b.category_id))}${!compact ? " · " + esc(S.data.accounts.find((a) => Number(a.id) === Number(b.account_id))?.name ?? "") : ""}</small><small>${esc(personName(b.person_id))} · ${t("Registrado por")} ${esc(personName(b.created_by))}</small></div><div class="entry-money"><div class="amount ${income ? "income" : "expense"}">${income ? "+ " : "− "}${money(remaining || b.amount_cents)}</div><span class="badge ${classes[status] ?? "neutral"}">${labels[status] ?? status}</span>${Number(b.paid_cents) > 0 ? `<small>${money(b.paid_cents)} ${income ? "recebido" : "pago"}</small>` : ""}</div>${canAct ? `<div class="bill-actions">${button(income ? "Recebido" : "Pagar", "bill-pay", "soft", `data-id="${b.id}"`)}${!income ? button("Parcial", "bill-partial", "link", `data-id="${b.id}"`) : ""}${button(icon("edit"), "bill-edit", "link", `data-id="${b.id}" aria-label="Editar ${esc(b.description)}"`)}</div>` : ""}</div>`;
}
function renderHome() {
  const s = S.summary,
    monthBills = (S.upcoming ?? []).filter((b) => b.kind === "expense"),
    goal = S.data.goals[0];
  return `${head("Seu dinheiro, com clareza.", "Organize o presente. Cuide do que vem pela frente.")}${chips()}<div class="dashboard-top"><section class="hero"><span class="hero-mark">${icon("wallet")}</span><div class="hero-label">${t("Saldo registrado do casal")} ${icon("wallet")}</div><div class="hero-value">${money(s.cash)}</div><p class="hero-foot">${t("Contas e dinheiro · Cartões separados abaixo")}</p><div class="row between section-gap small"><span>${t("Separado para metas")}</span><strong>${money(s.reserved)}</strong></div><div class="actions">${button(icon("plus") + t("Recebi dinheiro"), "add-income", "primary")}${button(icon("minus") + t("Gastei dinheiro"), "add-expense", "expense")}</div></section><div class="metrics">${metric("Entradas", s.income, "down", "", "Confirmadas no período")}${metric("Saídas", s.expense, "up", "expense", "Confirmadas no período")}${metric("Contas pagas", s.paid_bills ?? 0, "check", "blue", "Pagas neste mês")}${metric("A pagar", s.pending_cash_out, "calendar", "amber", "Saldo das contas do mês")}</div></div>${accountOverview(true)}<div class="grid-two"><div class="stack"><section class="panel"><div class="panel-title"><h2>${t("Contas do mês")}</h2>${button(t("Ver agenda") + icon("chevron"), "go-agenda", "link")}</div>${
    monthBills.length
      ? monthBills
          .slice(0, S.upcomingExpanded ? monthBills.length : 4)
          .map((b) => billRow(b, true))
          .join("")
      : empty(
          "Tudo em dia neste mês",
          "Não há contas cadastradas para o mês atual.",
        )
  }${monthBills.length > 4 ? button(t(S.upcomingExpanded ? "Mostrar menos" : "Mostrar mais") + (!S.upcomingExpanded ? " (" + (monthBills.length - 4) + ")" : ""), "toggle-upcoming", "link", `aria-expanded="${!!S.upcomingExpanded}"`) : ""}<div class="hint">${icon("info")}<span>${t("Aqui aparecem apenas contas cadastradas, como luz, água, aluguel, financiamento e cartão.")}</span></div></section><section class="panel"><div class="panel-title"><h2>${t("Últimos movimentos")}</h2>${button(t("Ver todos"), "go-movements", "link")}</div>${
    S.entries
      .filter((e) => e.status === "confirmed")
      .slice(0, 3)
      .map((e) => entryRow(e, true))
      .join("") ||
    empty(
      "Seu primeiro passo começa aqui",
      "Registre o que entrou ou saiu hoje.",
    )
  }</section></div><div class="stack"><section class="panel"><div class="panel-title"><h2>${t("Construindo nossa reserva")}</h2><span class="bubble blue">${icon("heart")}</span></div>${goal ? `<p class="small muted">${esc(goal.name)}</p><p class="goal-amount section-gap">${money(goal.saved_cents)} <span class="goal-sub">${t("de")} ${money(goal.target_cents)}</span></p><div class="progress blue" role="progressbar" aria-label="${esc(goal.name)}" aria-valuenow="${Math.min(100, Math.round((goal.saved_cents / goal.target_cents) * 100))}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.min(100, (goal.saved_cents / goal.target_cents) * 100)}%"></span></div><div class="row between small" style="margin-top:9px"><span class="muted">${t("Cada contribuição conta.")}</span><strong>${Math.round((goal.saved_cents / goal.target_cents) * 100)}%</strong></div><div class="actions section-gap">${button(icon("plus") + t("Guardar dinheiro"), "contribute", "soft", `data-id="${goal.id}"`)}${button(t("Ver metas"), "go-plans", "link")}</div>` : empty("Um objetivo de cada vez", "Crie sua primeira meta em Planos.")}<div class="hint">${icon("leaf")}<span>${t("Dinheiro separado continua nas suas contas. Não é uma nova despesa.")}</span></div></section><section class="panel"><div class="panel-title"><h2>${t("Para onde foi o dinheiro")}</h2>${icon("list")}</div>${categoryChart(s.categories)}<p class="small muted">${t("Despesas confirmadas no período selecionado.")}</p></section></div></div>${verseCard()}`;
}
function usableAccounts() {
  return S.data.accounts.filter(
    (a) => !String(a.name).startsWith("Histórico consolidado"),
  );
}
function accountOverview(compact = false) {
  const accounts = usableAccounts();
  return `<div class="toolbar section-gap"><h2>${compact ? "Saldos por conta" : t("Contas e cartões")}</h2>${compact ? "" : `<div class="actions">${button(t("Categorias"), "categories")}${button(icon("card") + t("Novo cartão"), "new-card")}${button(icon("plus") + t("Adicionar conta"), "add-account")}</div>`}</div><div class="account-grid">${accounts.map((a) => `<section class="panel"><div class="row between account-card-header"><h3>${esc(a.name)}</h3><div class="account-card-actions"><span class="bubble ${a.type === "credit" ? "expense" : ""}">${icon(a.type === "credit" ? "card" : "wallet")}</span>${a.type !== "credit" && !compact ? button(icon("edit"), "account-edit", "account-icon-action", `data-id="${a.id}" aria-label="Editar ${esc(a.name)}" title="Editar conta"`) + button(icon("trash"), "account-delete", "account-icon-action delete", `data-id="${a.id}" aria-label="Excluir ${esc(a.name)}" title="Excluir conta"`) : ""}</div></div><div class="metric-value">${money(a.type === "credit" ? Math.max(0, -a.balance_cents) : a.balance_cents)}</div><p class="small muted">${t(a.type === "credit" ? "Saldo devedor" : "Saldo registrado")}</p>${a.type !== "credit" && a.balance_date ? `<p class="account-balance-date">${t("Saldo conferido em")} ${dateLabel(a.balance_date)}</p>` : ""}${a.type === "credit" ? `<p class="small muted" style="margin-top:8px">${t("Vence dia")} ${a.due_day} · ${t("Mínimo")} ${money(a.minimum_cents)}</p><div class="actions">${button(t("Ver fatura"), "card-detail", "soft", `data-id="${a.id}"`)}${button(t("Pagar cartão"), "pay-card", "link", `data-id="${a.id}"`)}</div>` : ""}</section>`).join("")}</div>`;
}
function renderMovements() {
  return `${head("Entradas e saídas", "O que aconteceu com seu dinheiro, em um só lugar.")}<div class="toolbar">${chips()}<div class="actions">${button(icon("plus") + t("Receita"), "add-income", "primary")}${button(icon("minus") + t("Despesa"), "add-expense")}${button(icon("transfer") + t("Transferir"), "add-transfer")}${button(icon("download") + t("Importar PDF"), "import-pdf")}</div></div>${accountOverview()}<div class="hint">${icon("info")}<span>${t("Compras no cartão são despesas. Pagar a fatura é transferência, sem contar o gasto duas vezes.")}</span></div><section class="panel transaction-list section-gap">${S.entries.map((e) => entryRow(e)).join("") || empty("Nenhum movimento neste período", "Registre uma receita ou despesa para começar.")}<div class="row between section-gap"><span class="small muted">${quantityLabel(S.total, "registro", "registros")}</span><div class="actions">${button(icon("left"), "prev-page", "", S.p === 1 ? "disabled" : 'aria-label="' + t("Página anterior") + '"')}<span class="small">${S.p}</span>${button(icon("chevron"), "next-page", "", S.p * 30 >= S.total ? "disabled" : 'aria-label="' + t("Próxima página") + '"')}</div></div></section>`;
}
function renderAgenda() {
  const first = new Date(S.month + "-01T12:00:00").getDay(),
    days = Number(monthEnd().slice(-2)),
    selected = S.day ?? today(),
    monthBills = S.upcoming ?? [];
  return `${head("Sua agenda financeira", "Veja as contas do mês e o que está para entrar.")}<div class="grid-two agenda-grid"><section class="panel agenda-panel"><div class="panel-title"><h2>${esc(monthLabel())}</h2>${icon("calendar")}</div><div class="calendar">${["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => `<span class="weekday">${t(d)}</span>`).join("")}${"<span></span>".repeat(first)}${Array.from(
    { length: days },
    (_, i) => {
      const date = S.month + "-" + String(i + 1).padStart(2, "0"),
        es = (S.calendar?.days ?? []).filter((e) => e.date === date);
      return `<button class="cal-day ${date === today() ? "today" : ""} ${selected === date ? "selected" : ""}" data-day="${date}" aria-label="${dateLabel(date)} · ${quantityLabel(es.reduce((n, e) => n + Number(e.n), 0), "conta", "contas")}">${i + 1}<span class="dots">${es
        .slice(0, 3)
        .map(
          (e) => `<i class="dot ${e.kind === "income" ? "income" : ""}"></i>`,
        )
        .join("")}</span></button>`;
    },
  ).join(
    "",
  )}</div><div class="calendar-info"><h3>${dateLabel(selected)}</h3>${(S.calendar?.items ?? []).map((b) => billRow(b)).join("") || empty("Nenhuma conta neste dia")}</div></section><section class="panel agenda-panel"><div class="panel-title"><h2>${t("Contas do mês")}</h2><div class="actions">${button(icon("plus") + t("Conta"), "schedule", "soft")}${button(icon("plus") + t("A receber"), "schedule-income", "link")}</div></div>${monthBills.map((b) => billRow(b)).join("") || empty("Tudo em dia por aqui", "Cadastre contas como luz, água, telefone, aluguel, financiamento ou cartão.")}</section></div><section class="panel section-gap"><div class="panel-title"><h2>${t("Contas recorrentes")}</h2>${icon("repeat")}</div>${
    (S.data.bill_series ?? [])
      .filter((s) => Number(s.active))
      .map(
        (s) =>
          `<div class="list-row"><div class="main"><strong>${esc(s.description)}</strong><small>${t("freq." + s.frequency)} · ${t("A partir de")} ${dateLabel(s.start_date)}</small></div>${button(t("Encerrar"), "stop-bill-series", "", `data-id="${s.id}"`)}</div>`,
      )
      .join("") || empty("Sem contas recorrentes por enquanto")
  }<div class="hint">${icon("info")}<span>${t("As repetições criam contas mensais. Encerrar preserva pagamentos e meses anteriores.")}</span></div></section>`;
}
function renderPlans() {
  return `${head("Seus planos, juntos.", "Pequenos passos hoje. Mais tranquilidade amanhã.")}<div class="tabs"><button class="tab ${S.tab === "goals" ? "active" : ""}" data-tab="goals">${t("Reservas e metas")}</button><button class="tab ${S.tab === "budgets" ? "active" : ""}" data-tab="budgets">${t("Limites por categoria")}</button></div>${
    S.tab === "goals"
      ? `<div class="toolbar"><h2>${t("Nossa poupança")}</h2>${button(icon("plus") + t("Nova meta"), "add-goal", "primary")}</div><div class="grid-two">${
          S.data.goals
            .map(
              (g) =>
                `<section class="panel"><div class="panel-title"><h2>${esc(g.name)}</h2><span class="bubble blue">${icon("target")}</span></div><p class="goal-amount">${money(g.saved_cents)} <span class="goal-sub">${t("de")} ${money(g.target_cents)}</span></p><div class="progress blue"><span style="width:${Math.max(0, Math.min(100, (g.saved_cents / g.target_cents) * 100))}%"></span></div><p class="small muted" style="margin-top:10px">${Math.round((g.saved_cents / g.target_cents) * 100)}% · ${g.target_date ? dateLabel(g.target_date) : t("No ritmo da família")}</p><div class="actions section-gap">${button(icon("plus") + t("Guardar"), "contribute", "primary", `data-id="${g.id}"`)}${button(t("Retirar"), "withdraw", "", `data-id="${g.id}"`)}</div><details><summary>${t("Contribuições do casal")}</summary>${
                  S.data.contributions
                    .filter((c) => Number(c.goal_id) === Number(g.id))
                    .map(
                      (c) =>
                        `<div class="list-row">${avatar(member(c.person_id))}<div class="main"><strong>${esc(personName(c.person_id))}</strong><small>${dateLabel(c.date)} · ${t("Registrado por")} ${esc(personName(c.created_by))}</small></div><span class="amount">${money(c.amount_cents)}</span></div>`,
                    )
                    .join("") || empty("Nenhuma contribuição ainda")
                }</details></section>`,
            )
            .join("") ||
          `<section class="panel onboarding">${empty("Comece com uma meta possível", "Escolha um valor que faça sentido para a sua família.")}</section>`
        }</div><div class="hint">${icon("info")}<span>${t("Guardar aqui significa separar parte do saldo já existente. O app não movimenta dinheiro no banco.")}</span></div>`
      : `<div class="toolbar"><h2>${t("Planejamento do mês")}</h2>${button(icon("plus") + t("Definir limite"), "add-budget", "primary")}</div><section class="panel">${
          S.data.budgets
            .filter((b) => b.month === S.month)
            .map((b) => {
              const spent = Number(
                S.summary.categories.find(
                  (c) => Number(c.category_id) === Number(b.category_id),
                )?.amount ?? 0,
              );
              return `<div class="bar-row"><div class="row between"><strong>${esc(category(b.category_id))}</strong><span class="small">${money(spent)} / ${money(b.amount_cents)}</span></div><div class="progress ${spent > b.amount_cents ? "coral" : ""}"><span style="width:${Math.min(100, (spent / b.amount_cents) * 100)}%"></span></div><p class="small muted" style="margin-top:5px">${spent > b.amount_cents ? t("Limite ultrapassado") : t("Disponível no limite") + ": " + money(b.amount_cents - spent)}</p></div>`;
            })
            .join("") ||
          empty(
            "Dê um destino ao seu dinheiro",
            "Defina limites para mercado, lazer e outras categorias.",
          )
        }</section>`
  }`;
}
function renderFamily() {
  return `${head("Seu espaço em família", "Cada pessoa com seu acesso. Os planos, compartilhados.", button(icon("plus") + t("Adicionar esposo(a)"), "add-member", "primary", S.user.role !== "owner" ? "disabled" : ""))}<div class="grid-two">${S.data.members.map((p) => `<section class="panel"><div class="family-card">${avatar(p)}<div><h2>${esc(p.name)}</h2><p class="small muted">@${esc(p.username)} · ${t("role." + p.role)}</p><span class="badge ${p.status === "active" ? "" : "neutral"}">${t("status." + p.status)}</span></div></div>${S.user.role === "owner" && p.role !== "owner" && p.status === "active" ? `<div class="member-actions">${button(t("Permissões"), "member-role", "", `data-id="${p.id}"`)}${button(t("Transferir responsabilidade"), "transfer-owner", "", `data-id="${p.id}"`)}${button(t("Remover acesso"), "remove-member", "danger", `data-id="${p.id}"`)}</div>` : ""}</section>`).join("")}</div><div class="toolbar"><p class="small muted">${t("Limite de membros")}: ${S.data.family.member_limit}</p>${S.user.role === "owner" ? button(icon("plus") + t("Convidar por e-mail"), "invite-member") : ""}</div><div class="hint">${icon("shield")}<span>${t("Todos os membros veem as finanças compartilhadas. Remover alguém encerra o acesso, mas preserva os registros anteriores.")}</span></div><section class="panel section-gap"><div class="panel-title"><h2>${t("Histórico da família")}</h2>${icon("clock")}</div>${S.data.audit.map((a) => `<div class="audit-row">${esc(t("audit." + a.action))}<small>${esc(personName(a.actor_id))} · ${esc(a.created_at)} UTC</small></div>`).join("") || empty("O histórico começa com vocês")}</section>`;
}
function renderAdmin() {
  const a = S.admin,
    section = S.adminSection ?? "families",
    stats = a.stats;
  const sections = [
    ["families", "Famílias"],
    ["users", "Usuários"],
    ["applications", "Solicitações"],
    ["invites", "Convites e eventos"],
    ["audit", "Histórico"],
  ];
  const row = (title, detail, actions) =>
    `<div class="list-row admin-row"><div class="main"><strong>${esc(title)}</strong><small>${esc(detail)}</small></div><div class="actions">${actions}</div></div>`;
  let content = "";
  if (section === "families")
    content = a.families
      .map((f) =>
        row(
          f.name,
          `${f.members}/${f.member_limit} ${t("membros")} · ${t("status." + f.status)}`,
          button(t("Gerenciar"), "admin-family", "", `data-id="${f.id}"`),
        ),
      )
      .join("");
  if (section === "users")
    content = a.users
      .map((u) =>
        row(
          u.name,
          `@${u.username} · ${u.email ?? ""} · ${u.family_name ?? ""} · ${t("role." + u.role)} · ${t("status." + u.status)}`,
          (u.status === "active"
            ? button(
                t("Recuperar acesso"),
                "admin-reset",
                "",
                `data-id="${u.id}"`,
              )
            : "") +
            (u.status !== "removed"
              ? button(
                  t(u.status === "active" ? "Suspender" : "Reativar"),
                  "admin-user",
                  "",
                  `data-id="${u.id}" data-status="${u.status === "active" ? "suspended" : "active"}"`,
                )
              : ""),
        ),
      )
      .join("");
  if (section === "applications")
    content = a.applications
      .map((x) =>
        row(
          x.name,
          `${x.email} · ${x.label ?? ""} · ${t("application." + x.status)}`,
          x.status === "pending"
            ? button(t("Aprovar"), "approve", "soft", `data-id="${x.id}"`) +
                button(t("Recusar"), "reject", "", `data-id="${x.id}"`)
            : x.status === "unverified"
              ? button(
                  t("Reenviar confirmação"),
                  "resend-confirmation",
                  "soft",
                  `data-id="${x.id}"`,
                )
              : "",
        ),
      )
      .join("");
  if (section === "invites")
    content = a.invites
      .map((i) => {
        const state = !Number(i.active)
          ? t("Revogado")
          : i.expires_at <
              new Date().toISOString().slice(0, 19).replace("T", " ")
            ? t("Expirado")
            : Number(i.uses) >= Number(i.max_uses)
              ? t("Limite atingido")
              : t("Ativo");
        return row(
          i.label,
          `${i.uses}/${i.max_uses} ${t("solicitações")} · ${t("Até")} ${i.expires_at.slice(0, 10)} · ${state}`,
          Number(i.active)
            ? button(t("Revogar"), "admin-revoke", "", `data-id="${i.id}"`)
            : "",
        );
      })
      .join("");
  if (section === "audit")
    content = a.audit
      .map((x) =>
        row(
          t("audit." + x.action),
          `${x.actor_name} · ${x.created_at} UTC · ${t("Registro")} #${x.entity_id ?? "—"}`,
          "",
        ),
      )
      .join("");
  const statuses =
    section === "applications"
      ? [
          ["pending", "Aguardando aprovação"],
          ["unverified", "E-mail não confirmado"],
          ["approved", "Aprovada"],
          ["rejected", "Recusada"],
        ]
      : section === "invites"
        ? [
            ["active", "Ativos"],
            ["expired", "Expirados ou esgotados"],
            ["revoked", "Revogados"],
          ]
        : section === "audit"
          ? []
          : [
              ["active", "Ativos"],
              ["suspended", "Suspensos"],
              ...(section === "users" ? [["removed", "Removidos"]] : []),
            ];
  const health = a.health ?? {};
  return `${head("Administração", "Gerencie os acessos e acompanhe sua comunidade.", button(icon("plus") + t("Criar convite de evento"), "admin-invite", "primary"))}<div class="metrics admin-metrics">${[
    ["Famílias", stats.families],
    ["Usuários ativos", stats.users],
    ["Aguardando aprovação", stats.pending],
    ["Famílias suspensas", stats.suspended],
  ]
    .map(
      ([label, n]) =>
        `<section class="metric"><p class="small muted">${t(label)}</p><div class="metric-value">${n}</div></section>`,
    )
    .join(
      "",
    )}</div><section class="panel system-health section-gap"><div class="panel-title"><h2>${t("Saúde do sistema")}</h2><span class="badge ${health.maintenance_status === "ok" ? "success" : "neutral"}">${health.maintenance_status === "ok" ? t("Funcionando") : t("Verificar")}</span></div><div class="health-grid"><div><span>${t("Último backup")}</span><strong>${health.backup_date ? dateLabel(health.backup_date) : t("Não informado")}</strong></div><div><span>${t("Última manutenção")}</span><strong>${health.maintenance_at ? esc(health.maintenance_at) + " UTC" : t("Aguardando execução")}</strong></div><div><span>${t("Versão publicada")}</span><strong>${esc(health.version ?? "—")}</strong></div><div><span>${t("Registros no banco")}</span><strong>${Number(health.database_rows ?? 0).toLocaleString("pt-BR")}</strong></div></div><p class="small muted">${Number(health.accounts ?? 0)} contas · ${Number(health.movements ?? 0)} movimentos · ${Number(health.bills ?? 0)} contas do mês</p></section><section class="panel section-gap"><div class="row between wrap"><div><h2>${t(a.registration ? "Cadastros por convite" : "Novos cadastros pausados")}</h2><p class="small muted">${t("Novas famílias precisam confirmar o e-mail e receber sua aprovação.")}</p></div>${button(t(a.registration ? "Pausar cadastros" : "Retomar cadastros"), "admin-registration", "soft")}</div></section><nav class="tabs" aria-label="${t("Seções administrativas")}">${sections.map(([key, label]) => button(t(label), "admin-section", `tab ${section === key ? "active" : ""}`, `data-section="${key}" aria-pressed="${section === key}"`)).join("")}</nav><section class="panel"><h2>${t(sections.find((x) => x[0] === section)[1])}</h2><form id="admin-search" class="admin-search section-gap"><label>${t("Buscar")}<input name="q" value="${esc(S.adminQuery ?? "")}" maxlength="100" placeholder="${t("Nome, e-mail ou evento")}"></label>${statuses.length ? select("Situação", "status", [["", t("Todas")], ...statuses.map(([k, v]) => [k, t(v)])], S.adminStatus ?? "") : ""}<button class="btn primary" type="submit">${t("Filtrar")}</button>${button(t("Limpar"), "admin-clear")}</form>${content || empty("Nenhum resultado encontrado")}<div class="row between wrap section-gap"><span class="small muted">${quantityLabel(a.pagination.total, "registro", "registros")} · ${t("Página")} ${a.pagination.page} ${t("de")} ${a.pagination.pages}</span><div class="actions">${button(t("Anterior"), "admin-prev", "", a.pagination.page <= 1 ? "disabled" : "")}${button(t("Próxima"), "admin-next", "", a.pagination.page >= a.pagination.pages ? "disabled" : "")}</div></div></section><div class="hint">${icon("lock")}<span>${t("O painel administra acessos. Os valores financeiros continuam no espaço de cada família.")}</span></div>`;
}
function input(label, name, type = "text", value = "", attrs = "") {
  return `<label>${t(label)}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
}
function select(label, name, options, value = "") {
  return `<label>${t(label)}<select name="${name}">${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
}
const cancel = () => button(t("Cancelar"), "close");
function modal(title, body, onSubmit = null) {
  dialog.innerHTML = `<div class="modal-head"><h2>${t(title)}</h2><button class="icon-button" data-action="close" aria-label="${t("Fechar")}">${icon("x")}</button></div><div class="modal-body">${body}</div>`;
  dialog.scrollTop = 0;
  if (!dialog.open) dialog.showModal();
  const form = dialog.querySelector("form");
  if (form && onSubmit)
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const submit = form.querySelector("[type=submit]");
      if (submit?.disabled) return;
      if (submit) submit.disabled = true;
      const err = form.querySelector(".error");
      if (err) err.textContent = "";
      try {
        await onSubmit(Object.fromEntries(new FormData(form)), form);
      } catch (ex) {
        if (err) err.textContent = ex.message;
        else toast(ex.message);
      } finally {
        if (submit) submit.disabled = false;
      }
    });
}
const saveButtons = (label = "Salvar") =>
  `${errorBox()}<div class="form-actions">${cancel()}<button class="btn primary" type="submit">${t(label)}</button></div>`;
const dollarsToCents = (s) => {
  const value = String(s).trim().replace(",", ".");
  if (!/^-?\d+(\.\d{1,2})?$/.test(value))
    throw new Error(t("errors.invalid_amount"));
  const neg = value.startsWith("-");
  const [whole, frac = ""] = value.replace("-", "").split(".");
  return (Number(whole) * 100 + Number(frac.padEnd(2, "0"))) * (neg ? -1 : 1);
};
const peopleOptions = () => [
  [S.user.id, S.user.name],
  ["", t("Casal")],
  ...S.data.members
    .filter((p) => p.status === "active" && p.id !== S.user.id)
    .map((p) => [p.id, p.name]),
];
async function saved() {
  dialog.close();
  await load();
  toast("Salvo. Seu resumo foi atualizado.");
}
function billModal(kind = "expense", bill = null) {
  if (S.user.role === "viewer") {
    toast("errors.forbidden");
    return;
  }
  const requestKey = crypto.randomUUID(),
    categories = S.data.categories
      .filter((c) => c.kind === kind)
      .map((c) => [c.id, t(c.locale_key ?? c.name)]),
    accounts = usableAccounts()
      .filter((a) => a.type !== "credit")
      .map((a) => [a.id, a.name]);
  modal(
    bill
      ? "Editar conta"
      : kind === "income"
        ? "Adicionar valor a receber"
        : "Adicionar conta do mês",
    `<form><p class="field-help">${kind === "income" ? "Cadastre somente valores que você espera receber." : "Use para compromissos como luz, água, telefone, aluguel, financiamento e cartão. Compras do dia a dia ficam em Movimentos."}</p><div class="form-grid">${input(kind === "income" ? "Descrição do recebimento" : "Nome da conta", "description", "text", bill?.description ?? "", 'required maxlength="160"')}${input("Valor em dólares", "amount", "text", bill ? (Number(bill.amount_cents) / 100).toFixed(2) : "", 'required inputmode="decimal"')}${input(kind === "income" ? "Data prevista" : "Vencimento", "due_date", "date", bill?.due_date ?? today(), "required")}${select("Categoria", "category_id", categories, bill?.category_id ?? categories[0]?.[0])}${select(kind === "income" ? "Conta que receberá" : "Conta usada para pagar", "account_id", accounts, bill?.account_id ?? accounts[0]?.[0])}${select(kind === "income" ? "Quem vai receber" : "Responsável", "person_id", peopleOptions(), bill?.person_id ?? S.user.id)}</div>${
      !bill
        ? `<details><summary>Repetir esta conta</summary>${select(
            "Frequência",
            "frequency",
            [
              ["", "Não repetir"],
              ["weekly", "Semanal"],
              ["biweekly", "A cada 14 dias"],
              ["monthly", "Mensal"],
              ["yearly", "Anual"],
            ],
          )}${input("Encerrar repetição em (opcional)", "end_date", "date")}</details>`
        : ""
    }${saveButtons(bill ? "Salvar alteração" : "Adicionar conta")}${bill && Number(bill.paid_cents) === 0 ? `<div class="section-gap">${button(icon("trash") + "Excluir conta", "bill-delete", "danger", `data-id="${bill.id}"`)}</div>` : ""}</form>`,
    async (d) => {
      const payload = {
        ...d,
        kind,
        amount_cents: dollarsToCents(d.amount),
        request_key: requestKey,
      };
      if (bill) {
        payload.id = bill.id;
        payload.version = bill.version;
        await api("bill.update", payload);
      } else if (d.frequency) await api("bill.series.create", payload);
      else await api("bill.create", payload);
      await saved();
    },
  );
}
function billPaymentModal(b, partial = false) {
  const remaining = Number(
      b.remaining_cents ??
        Number(b.amount_cents) -
          Number(b.paid_cents ?? 0) -
          Number(b.carried_cents ?? 0),
    ),
    income = b.kind === "income";
  modal(
    income
      ? "Confirmar recebimento"
      : partial
        ? "Pagamento parcial"
        : "Confirmar pagamento",
    `<form><p><strong>${esc(b.description)}</strong> · saldo ${money(remaining)}</p>${input(income ? "Valor recebido" : "Valor pago", "amount", "text", (remaining / 100).toFixed(2), `required inputmode="decimal" ${!partial ? "readonly" : ""}`)}${select(
      income ? "Conta que recebeu" : "Conta de onde saiu",
      "account_id",
      usableAccounts()
        .filter((a) => a.type !== "credit")
        .map((a) => [a.id, a.name]),
      b.account_id,
    )}${select(income ? "Quem recebeu" : "Quem registrou o pagamento", "person_id", peopleOptions(), S.user.id)}${input(income ? "Data do recebimento" : "Data do pagamento", "date", "date", today(), "required")}${partial ? `<p class="field-help">O saldo que faltar será levado para o próximo mês e poderá ser editado junto com o novo valor devido.</p>` : ""}${saveButtons(income ? "Marcar como recebido" : partial ? "Registrar parcial" : "Marcar como pago")}</form>`,
    async (d) => {
      const cents = dollarsToCents(d.amount);
      if (cents <= 0 || cents > remaining)
        throw new Error(t("errors.invalid_amount"));
      await api("bill.pay", {
        ...d,
        id: b.id,
        version: b.version,
        amount_cents: cents,
        request_key: crypto.randomUUID(),
      });
      await saved();
    },
  );
}
function entryModal(
  kind = "expense",
  entry = null,
  planned = false,
  target = null,
) {
  if (S.user.role === "viewer") {
    toast("errors.forbidden");
    return;
  }
  const isTransfer = ["transfer", "card_payment"].includes(kind),
    title = entry
      ? "Editar movimento"
      : kind === "income"
        ? "Recebi dinheiro"
        : kind === "expense"
          ? "Gastei dinheiro"
          : kind === "card_payment"
            ? "Pagar cartão"
            : "Transferir entre contas";
  const requestKey = crypto.randomUUID(),
    acOptions = usableAccounts()
      .filter((a) => kind !== "card_payment" || a.type !== "credit")
      .map((a) => [a.id, a.name]),
    catOptions = [
      ["", t("Escolha uma categoria")],
      ...S.data.categories
        .filter((c) => c.kind === kind)
        .map((c) => [c.id, t(c.locale_key ?? c.name)]),
    ];
  const accountFields =
    select(
      isTransfer ? "Conta de origem" : "Conta ou cartão",
      "account_id",
      acOptions,
      entry?.account_id ?? acOptions[0]?.[0],
    ) +
    (isTransfer
      ? select(
          "Conta de destino",
          "target_account_id",
          usableAccounts()
            .filter((a) => kind !== "card_payment" || a.type === "credit")
            .map((a) => [a.id, a.name]),
          target ?? entry?.target_account_id,
        )
      : "");
  modal(
    title,
    `<form><div class="form-grid">${input("Valor em dólares", "amount", "text", entry ? (entry.amount_cents / 100).toFixed(2) : "", 'required inputmode="decimal" placeholder="0,00"')}${input("Data", "date", "date", entry?.date ?? today(), "required")}${input("Descrição", "description", "text", entry?.description ?? (isTransfer ? t(title) : ""), 'required maxlength="160"')}${isTransfer ? accountFields : select("Categoria", "category_id", catOptions, entry?.category_id ?? "")}</div><details ${planned || entry ? "open" : ""}><summary>${t("Mais opções: pessoa, conta e repetição")}</summary><div class="form-grid">${!isTransfer ? accountFields : ""}${select(
      "Situação",
      "status",
      [
        ["confirmed", t("Confirmado")],
        ["planned", t("Previsto")],
      ],
      entry?.status ?? (planned ? "planned" : "confirmed"),
    )}${select(kind === "income" ? "Quem recebeu" : "Quem gastou ou movimentou", "person_id", peopleOptions(), entry ? entry.person_id : S.user.id)}${!entry ? select("Repetir", "frequency", [["", t("Não repetir")], ...["daily", "weekly", "biweekly", "semimonthly", "monthly", "yearly"].map((f) => [f, t("freq." + f)])]) : ""}${!entry ? input("Encerrar repetição em (opcional)", "end_date", "date") : ""}</div><p class="field-help">${t("A cada 14 dias é diferente de duas vezes por mês. Nesta versão, duas vezes por mês usa os dias 1 e 15.")}</p></details>${entry ? `<p class="field-help">${t("Registrado por")} ${esc(personName(entry.created_by))}. ${t("Editar altera somente este lançamento.")}</p>` : `<p class="field-help">${t("Por padrão: confirmado, na conta principal e em seu nome.")}</p>`}${saveButtons()}${entry ? `<div class="section-gap">${button(icon("trash") + t("Excluir lançamento"), "void-entry", "danger", `data-id="${entry.id}"`)}</div>` : ""}</form>`,
    async (d) => {
      d.amount_cents = dollarsToCents(d.amount);
      d.kind = kind;
      d.request_key = requestKey;
      if (d.frequency) {
        d.status = "planned";
        await api("series.create", d);
      } else if (entry) {
        d.id = entry.id;
        d.version = entry.version;
        await api("entry.update", d);
      } else await api("entry.create", d);
      await saved();
    },
  );
}
function accountModal(account = null) {
  modal(
    account ? "Editar conta" : "Adicionar conta ou cartão",
    `<form>${input("Nome da conta", "name", "text", account?.name ?? "", 'required maxlength="100"')}${select(
      "Tipo",
      "type",
      account
        ? [
            ["checking", t("Conta corrente")],
            ["cash", t("Dinheiro em espécie")],
            ["savings", t("Poupança")],
          ]
        : [
        ["checking", t("Conta corrente")],
        ["cash", t("Dinheiro em espécie")],
        ["savings", t("Poupança")],
        ["credit", t("Cartão de crédito")],
      ],
      account?.type,
    )}${input("Saldo inicial em dólares", "opening", "text", account ? (Number(account.opening_cents) / 100).toFixed(2) : "0", 'required inputmode="decimal"')}${input("Saldo conferido em", "balance_date", "date", account?.balance_date ?? (!account ? today() : ""), account ? "" : "required")}<p class="field-help">${account ? "O saldo inicial e sua data ficam protegidos depois que a conta recebe movimentos. A data impede importar novamente movimentos que já fazem parte desse saldo." : "Informe o saldo disponível e a data em que ele foi conferido. Na importação, use somente movimentos posteriores a essa data."}</p>${account ? "" : `<div class="form-grid">${input("Dia de vencimento (cartão)", "due_day", "number", "10", 'min="1" max="31"')}${input("Pagamento mínimo (cartão)", "minimum", "text", "0", 'inputmode="decimal"')}</div>`}${saveButtons(account ? "Salvar alteração" : undefined)}</form>`,
    async (d) => {
      d.opening_cents = dollarsToCents(d.opening);
      if (!account) d.minimum_cents = dollarsToCents(d.minimum);
      if (account) {
        d.id = account.id;
        await api("account.update", d);
      } else await api("account.create", d);
      await saved();
    },
  );
}
function accountDelete(id) {
  const account = usableAccounts().find((a) => Number(a.id) === id);
  if (!account || account.type === "credit") return;
  modal(
    "Excluir conta",
    `<form><p>Excluir <strong>${esc(account.name)}</strong> remove este cadastro. Contas que possuem movimentos, contas do mês, recorrências ou dinheiro separado em metas não podem ser excluídas até esses vínculos serem resolvidos.</p>${input("Digite EXCLUIR para confirmar", "confirmation", "text", "", 'required pattern="EXCLUIR" autocomplete="off"')}${saveButtons("Excluir conta")}</form>`,
    async (d) => {
      await api("account.delete", { id, confirmation: d.confirmation });
      await saved();
    },
  );
}
function goalModal() {
  modal(
    "Uma nova meta para vocês",
    `<form>${input("Nome da meta", "name", "text", "", 'required maxlength="100" placeholder="' + t("Ex.: Reserva de emergência") + '"')}${input("Quanto queremos guardar (USD)", "target", "text", "", 'required inputmode="decimal"')}${input("Data desejada (opcional)", "target_date", "date")}${saveButtons("Criar meta")}</form>`,
    async (d) => {
      d.target_cents = dollarsToCents(d.target);
      await api("goal.create", d);
      await saved();
    },
  );
}
function contributeModal(id, withdraw = false) {
  const g = S.data.goals.find((g) => Number(g.id) === id);
  const key = crypto.randomUUID();
  modal(
    withdraw ? "Retirar da meta" : "Guardar para nossa meta",
    `<form><p>${esc(g.name)} · ${t("Separado")}: ${money(g.saved_cents)}</p>${input("Valor em dólares", "amount", "text", "", 'required inputmode="decimal"')}${select(
      "Onde esse dinheiro está",
      "account_id",
      usableAccounts()
        .filter((a) => a.type !== "credit")
        .map((a) => [a.id, a.name]),
    )}${select("Quem contribuiu ou retirou", "person_id", peopleOptions(), S.user.id)}${input("Data", "date", "date", today(), "required")}<p>${t("Apenas organiza o saldo já existente. Não cria receita nem movimenta o banco.")}</p>${saveButtons(withdraw ? "Registrar retirada" : "Separar dinheiro")}</form>`,
    async (d) => {
      d.amount_cents = dollarsToCents(d.amount);
      if (d.amount_cents <= 0) throw new Error(t("errors.invalid_amount"));
      if (withdraw) d.amount_cents = -d.amount_cents;
      d.goal_id = id;
      d.request_key = key;
      await api("goal.contribute", d);
      await saved();
    },
  );
}
function memberModal() {
  modal(
    "Adicionar esposo(a)",
    `<form><p>${t("Um acesso individual, conectado à mesma família. A senha temporária será trocada no primeiro acesso.")}</p>${input("Nome", "name", "text", "", 'required maxlength="100"')}${input("Nome de usuário", "username", "text", "", 'required minlength="3" maxlength="40" autocomplete="off"')}${input("E-mail para recuperação (opcional)", "email", "email")}${input("Senha temporária", "password", "password", "", 'required minlength="6" maxlength="72" autocomplete="new-password"')}<p class="field-help">${t("Use pelo menos 6 caracteres. Compartilhe a senha diretamente com seu cônjuge.")}</p><div class="form-grid">${select("Cor", "color", colors, "purple")}${select("Ícone", "icon", icons, "flower")}${select(
      "Permissão",
      "role",
      [
        ["member", t("Pode registrar e editar")],
        ["viewer", t("Somente leitura")],
      ],
    )}</div>${saveButtons("Criar acesso")}</form>`,
    async (d) => {
      await api("member.create", d);
      await saved();
    },
  );
}
const colors = ["blue", "purple", "green", "orange", "rose"].map((c) => [
  c,
  t("color." + c),
]);
const icons = ["star", "flower", "heart", "sun", "leaf"].map((i) => [
  i,
  t("icon." + i),
]);
function passwordModal(required = false) {
  modal(
    required ? "Escolha sua própria senha" : "Alterar senha",
    `<form><p>${t("Sua senha é pessoal. Ao alterar, outros acessos abertos serão encerrados.")}</p>${input("Senha atual ou temporária", "current", "password", "", 'required autocomplete="current-password"')}${input("Nova senha", "password", "password", "", 'required minlength="6" maxlength="72" autocomplete="new-password"')}${saveButtons("Salvar nova senha")}</form>`,
    async (d) => {
      const r = await api("password", d);
      S.user = r.user;
      S.csrf = r.csrf;
      dialog.close();
      await load();
    },
  );
  if (required) {
    dialog
      .querySelectorAll("[data-action=close]")
      .forEach((b) => (b.hidden = true));
    dialog.addEventListener(
      "cancel",
      (e) => {
        if (Number(S.user?.must_change)) e.preventDefault();
      },
      { once: true },
    );
  }
}
function profileModal() {
  modal(
    "Meu perfil",
    `<form>${input("Nome", "name", "text", S.user.name, 'required maxlength="100"')}<div class="form-grid">${select("Cor", "color", colors, S.user.color)}${select("Ícone", "icon", icons, S.user.icon)}</div>${select("Idioma", "locale", [["pt-BR", "Português (Brasil)"]], "pt-BR")}<p>${t("Inglês e espanhol serão adicionados no futuro.")}</p>${saveButtons()}</form><div class="actions section-gap">${button(t("Ajuda — Como usar"), "help")}${button(icon("lock") + t("Alterar senha"), "password")}${S.user.role !== "admin" ? button(icon("download") + t("Exportar meus dados"), "export") : ""}</div>${S.user.role === "owner" ? `<div class="section-gap">${button(t("Excluir minha família e os dados"), "delete-family", "danger")}</div>` : ""}`,
    async (d) => {
      const r = await api("profile", d);
      S.user = r.user;
      await saved();
    },
  );

}
function confirmModal(title, description, fn) {
  modal(
    title,
    `<form><p>${t(description)}</p>${saveButtons("Confirmar")}</form>`,
    async () => {
      await fn();
      dialog.close();
      if (S.user) await load();
      toast("Concluído.");
    },
  );
}
function inviteModal(family = false) {
  modal(
    family ? "Convidar membro" : "Criar convite de evento",
    `<form>${input("Nome do convite", "label", "text", "", 'required maxlength="100"')}${family ? input("E-mail da pessoa convidada", "email", "email", "", "required") : input("Máximo de solicitações", "max_uses", "number", "20", 'required min="1" max="500"')}${input("Validade em dias", "days", "number", "7", 'required min="1" max="90"')}${saveButtons("Gerar convite")}</form>`,
    async (d) => {
      const r = await api(family ? "member.invite" : "admin.invite", d);
      modal(
        "Convite pronto",
        `<p>${t("Copie e compartilhe este link com as pessoas autorizadas. Ele só é mostrado agora.")}</p><label>${t("Link do convite")}<input readonly value="${esc(r.url)}" id="invite-url"></label>${button(icon("copy") + t("Copiar link"), "copy-invite", "primary")}<div id="invite-qr" class="section-gap"></div><p class="field-help">${t("O QR code dá acesso ao convite; a aprovação continua sendo necessária para novas famílias.")}</p>`,
      );
      try {
        const { default: QRCode } = await import("./qrcode.js");
        const canvas = document.createElement("canvas");
        await QRCode.toCanvas(canvas, r.url, {
          width: 220,
          margin: 1,
          color: { dark: "#183e2d", light: "#ffffff" },
        });
        dialog.querySelector("#invite-qr")?.append(canvas);
      } catch {}
      await load();
    },
  );
}
function budgetModal() {
  modal(
    "Limite para uma categoria",
    `<form>${select(
      "Categoria",
      "category_id",
      S.data.categories
        .filter((c) => c.kind === "expense")
        .map((c) => [c.id, t(c.locale_key ?? c.name)]),
    )}${input("Limite em dólares", "amount", "text", "", 'required inputmode="decimal"')}${input("Mês", "month", "month", S.month, "required")}${saveButtons()}</form>`,
    async (d) => {
      d.amount_cents = dollarsToCents(d.amount);
      await api("budget.save", d);
      await saved();
    },
  );
}
function authFrame(title, sub, form) {
  app.innerHTML = `<div class="auth"><section class="auth-story"><div class="brand">vida<span>em dia</span></div><h1>${t("Mais clareza hoje. Mais tranquilidade amanhã.")}</h1><p>${t("Um espaço simples para organizar o dinheiro e construir os planos da sua família.")}</p><div class="preview-card"><div class="row"><span class="bubble">${icon("users")}</span><h3>${t("Juntos em cada passo")}</h3></div><p class="small muted" style="margin-top:16px">${t("Contas em dia, metas compartilhadas e uma visão clara do que entra e sai.")}</p><div class="progress"><span style="width:65%"></span></div></div><p class="small muted" style="margin-top:35px">${icon("lock")} ${t("Privado. Acessível. No ritmo de vocês.")}</p></section><section class="auth-form"><div class="brand">vida<span>em dia</span></div><h2>${t(title)}</h2><p class="muted small">${t(sub)}</p>${form}<p class="auth-foot">${t("Acesso gratuito para a comunidade.")}<br>${t("Cadastros somente com convite autorizado.")}</p></section></div>`;
}
function bindAuth(fn) {
  const f = app.querySelector("form");
  f?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = f.querySelector("[type=submit]");
    if (b.disabled) return;
    b.disabled = true;
    f.querySelector(".error").textContent = "";
    try {
      await fn(Object.fromEntries(new FormData(f)));
    } catch (ex) {
      f.querySelector(".error").textContent = ex.message;
    } finally {
      b.disabled = false;
    }
  });
}
function renderAuth(mode = "login") {
  const params = new URLSearchParams(location.search);
  if (params.has("invite")) {
    authFrame(
      "Seu espaço começa aqui",
      "Preencha seus dados para solicitar acesso à comunidade.",
      `<form>${input("Nome", "name", "text", "", 'required maxlength="100"')}${input("E-mail", "email", "email", "", "required")}${input("Nome de usuário", "username", "text", "", 'required minlength="3" maxlength="40"')}${input("Senha", "password", "password", "", 'required minlength="6" maxlength="72" autocomplete="new-password"')}<p class="field-help">${t("Use pelo menos 6 caracteres.")}</p><label class="check"><input type="checkbox" required><span>${t("Entendo que os membros da minha família poderão ver os dados compartilhados.")}</span></label>${errorBox()}<button class="btn primary wide" type="submit">${t("Solicitar acesso")}</button></form>`,
    );
    bindAuth(async (d) => {
      d.token = params.get("invite");
      await api("register", d);
      authFrame(
        "Confira seu e-mail",
        "Enviamos um link de confirmação. Depois, aguarde a aprovação do responsável.",
        button(t("Voltar ao acesso"), "auth-login", "primary"),
      );
    });
    return;
  }
  if (params.has("reset")) {
    authFrame(
      "Uma nova senha",
      "Escolha uma senha pessoal com pelo menos 6 caracteres.",
      `<form>${input("Nova senha", "password", "password", "", 'required minlength="6" maxlength="72" autocomplete="new-password"')}${errorBox()}<button class="btn primary wide" type="submit">${t("Salvar nova senha")}</button></form>`,
    );
    bindAuth(async (d) => {
      d.token = params.get("reset");
      await api("reset", d);
      history.replaceState({}, "", location.pathname);
      renderAuth();
      toast("Senha alterada. Entre novamente.");
    });
    return;
  }
  if (params.has("verify")) {
    authFrame(
      "Confirmar seu e-mail",
      "Confirme para continuar seu cadastro.",
      `<form>${errorBox()}<button class="btn primary wide" type="submit">${t("Confirmar e-mail")}</button></form>`,
    );
    bindAuth(async () => {
      const r = await api("verify", { token: params.get("verify") });
      history.replaceState({}, "", location.pathname);
      authFrame(
        r.status === "approved"
          ? "Seu acesso está pronto"
          : "E-mail confirmado",
        r.status === "approved"
          ? "Entre com seu usuário e senha."
          : "Agora sua solicitação aguarda aprovação.",
        button(t("Entrar"), "auth-login", "primary"),
      );
    });
    return;
  }
  if (mode === "forgot") {
    authFrame(
      "Vamos recuperar seu acesso",
      "Informe o e-mail cadastrado. Se houver uma conta, enviaremos as instruções.",
      `<form>${input("E-mail", "email", "email", "", "required")}${errorBox()}<button class="btn primary wide" type="submit">${t("Enviar instruções")}</button></form>${button(t("Voltar"), "auth-login", "link")}`,
    );
    bindAuth(async (d) => {
      await api("forgot", d);
      authFrame(
        "Confira seu e-mail",
        "Se o e-mail estiver cadastrado, você receberá um link para criar outra senha.",
        button(t("Voltar ao acesso"), "auth-login", "primary"),
      );
    });
    return;
  }
  authFrame(
    "Que bom ter você aqui.",
    "Entre para cuidar dos seus próximos passos.",
    `<form>${input("Usuário ou e-mail", "login", "text", "", 'required autocomplete="username"')}${input("Senha", "password", "password", "", 'required autocomplete="current-password"')}${errorBox()}<button class="btn primary wide" type="submit">${t("Entrar no meu espaço")} ${icon("chevron")}</button></form>${button(t("Esqueci minha senha"), "forgot", "link")}${S.local ? `<div class="section-gap">${button(icon("leaf") + t("Explorar demonstração"), "demo", "soft wide")}<div style="text-align:center;margin-top:6px">${button(t("Painel administrativo de teste"), "demo-admin", "link")}</div><p class="auth-foot">${t("Demonstração local com dados fictícios.")}</p></div>` : ""}`,
  );
  bindAuth(async (d) => {
    const r = await api("login", d);
    S.user = r.user;
    S.csrf = r.csrf;
    await load();
  });
}
async function handle(action, el) {
  const id = Number(el?.dataset.id);
  switch (action) {
    case "toggle-upcoming":
      S.upcomingExpanded = !S.upcomingExpanded;
      render();
      break;
    case "admin-section":
      S.adminSection = el.dataset.section;
      S.adminPage = 1;
      S.adminQuery = "";
      S.adminStatus = "";
      await load();
      break;
    case "admin-prev":
    case "admin-next":
      S.adminPage = (S.adminPage ?? 1) + (action === "admin-next" ? 1 : -1);
      await load();
      break;
    case "admin-clear":
      S.adminQuery = "";
      S.adminStatus = "";
      S.adminPage = 1;
      await load();
      break;
    case "help":
      modal(
        "Ajuda — Como usar",
        `<p>${t("Consulte um assunto para ver as orientações.")}</p>${(S.user.role === "admin" ? adminHelp : familyHelp).map(([title, body]) => `<details><summary>${esc(t(title))}</summary><p>${esc(t(body))}</p></details>`).join("")}`,
      );
      break;
    case "close":
      dialog.close();
      break;
    case "auth-login":
      history.replaceState({}, "", location.pathname);
      renderAuth();
      break;
    case "forgot":
      renderAuth("forgot");
      break;
    case "demo":
    case "demo-admin": {
      const r = await api("demo", { admin: action === "demo-admin" });
      S.user = r.user;
      S.csrf = r.csrf;
      S.page = "home";
      S.person = "";
      await load();
      break;
    }
    case "logout": {
      const r = await api("logout", {});
      S.csrf = r.csrf;
      S.user = null;
      S.data = null;
      dialog.close();
      renderAuth();
      break;
    }
    case "privacy":
      S.hide = !S.hide;
      render();
      break;
    case "settings":
      profileModal();
      break;
    case "password":
      passwordModal();
      break;
    case "prev-month":
    case "next-month": {
      const d = new Date(S.month + "-01T12:00:00");
      d.setMonth(d.getMonth() + (action === "next-month" ? 1 : -1));
      S.month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      S.p = 1;
      S.day = null;
      await load();
      break;
    }
    case "day-prev":
    case "day-next":
      S.dayPage = (S.dayPage ?? 1) + (action === "day-next" ? 1 : -1);
      await load();
      break;
    case "prev-page":
    case "next-page":
      S.p += action === "next-page" ? 1 : -1;
      await load();
      break;
    case "add-income":
      entryModal("income");
      break;
    case "add-expense":
      entryModal("expense");
      break;
    case "add-transfer":
      entryModal("transfer");
      break;
    case "schedule":
      billModal("expense");
      break;
    case "schedule-income":
      billModal("income");
      break;
    case "bill-edit": {
      const bill = (S.upcoming ?? []).find((x) => Number(x.id) === id);
      if (bill) billModal(bill.kind, bill);
      break;
    }
    case "bill-pay":
    case "bill-partial": {
      const bill = (S.upcoming ?? []).find((x) => Number(x.id) === id);
      if (bill) billPaymentModal(bill, action === "bill-partial");
      break;
    }
    case "bill-delete": {
      const bill = (S.upcoming ?? []).find((x) => Number(x.id) === id);
      if (bill)
        confirmModal(
          "Excluir esta conta?",
          "A conta sairá da agenda. Movimentos e pagamentos anteriores serão preservados.",
          () => api("bill.void", { id, version: bill.version }),
        );
      break;
    }
    case "import-pdf": {
      if (S.user.role === "viewer") {
        toast("errors.forbidden");
        break;
      }
      const { openStatementImport } = await import("./import-ui.js?v=sys2");
      openStatementImport({
        S,
        dialog,
        modal,
        input,
        select,
        saveButtons,
        api,
        esc,
        money,
        toast,
        load,
        dollarsToCents,
        t,
      });
      break;
    }
    case "new-card":
      creditSetup();
      break;
    case "card-delete":
      creditDelete(id);
      break;
    case "card-setup":
      creditSetup(id);
      break;
    case "card-detail":
      await creditDetail(id);
      break;
    case "card-prev":
    case "card-next":
      await creditDetail(
        S.credit.account.id,
        (S.creditPage ?? 1) + (action === "card-next" ? 1 : -1),
      );
      break;
    case "card-plan":
      await creditPlan(id);
      break;
    case "card-plan-stop":
      confirmModal(
        "Encerrar plano?",
        "As previsões restantes deste plano serão removidas. Pagamentos já registrados serão preservados.",
        () => api("credit.plan.stop", { id, revision: S.credit.plan_revision }),
      );
      break;
    case "card-fee":
      creditFee(id);
      break;
    case "pay-card":
      await creditPay(id);
      break;
    case "edit-entry": {
      const e = [
        ...S.entries,
        ...(S.calendar?.items ?? []),
        ...(S.upcoming ?? []),
        ...(S.creditEntries ?? []),
      ].find((e) => Number(e.id) === id);
      entryModal(e.kind, e);
      break;
    }
    case "void-entry": {
      const e = [
        ...S.entries,
        ...(S.calendar?.items ?? []),
        ...(S.upcoming ?? []),
        ...(S.creditEntries ?? []),
      ].find((e) => Number(e.id) === id);
      confirmModal(
        "Excluir este lançamento?",
        "O valor sairá dos totais. O histórico de autoria será preservado.",
        () => api("entry.void", { id, version: e.version }),
      );
      break;
    }
    case "categories":
      modal(
        "Nova categoria",
        `<form>${input("Nome da categoria", "name", "text", "", 'required maxlength="100"')}${select(
          "Tipo",
          "kind",
          [
            ["expense", t("Despesa")],
            ["income", t("Receita")],
          ],
        )}${saveButtons("Criar categoria")}</form>`,
        async (d) => {
          await api("category.create", d);
          await saved();
        },
      );
      break;
    case "add-account":
      accountModal();
      break;
    case "account-edit":
      accountModal(
        usableAccounts().find((a) => Number(a.id) === id),
      );
      break;
    case "account-delete":
      accountDelete(id);
      break;
    case "add-goal":
      goalModal();
      break;
    case "contribute":
      contributeModal(id);
      break;
    case "withdraw":
      contributeModal(id, true);
      break;
    case "add-member":
      memberModal();
      break;
    case "invite-member":
      inviteModal(true);
      break;
    case "admin-invite":
      inviteModal();
      break;
    case "add-budget":
      budgetModal();
      break;
    case "go-agenda":
      S.page = "agenda";
      S.p = 1;
      await load();
      break;
    case "go-movements":
      S.page = "movements";
      S.p = 1;
      await load();
      break;
    case "go-plans":
      S.page = "plans";
      await load();
      break;
    case "stop-series":
      confirmModal(
        "Encerrar repetição?",
        "Os lançamentos confirmados e o histórico serão mantidos.",
        () => api("series.stop", { id }),
      );
      break;
    case "stop-bill-series":
      confirmModal(
        "Encerrar conta recorrente?",
        "Os pagamentos e os meses anteriores serão preservados.",
        () => api("bill.series.stop", { id }),
      );
      break;
    case "remove-member":
      confirmModal(
        "Remover acesso?",
        "A pessoa deixará de acessar a família. Seus lançamentos anteriores serão preservados.",
        () => api("member.remove", { id }),
      );
      break;
    case "member-role":
      modal(
        "Permissão do membro",
        `<form>${select(
          "Permissão",
          "role",
          [
            ["member", t("Pode registrar e editar")],
            ["viewer", t("Somente leitura")],
          ],
          member(id).role,
        )}${saveButtons()}</form>`,
        async (d) => {
          await api("member.role", { id, ...d });
          await saved();
        },
      );
      break;
    case "transfer-owner":
      confirmModal(
        "Transferir responsabilidade?",
        "O outro membro passará a gerenciar os acessos. Você continuará colaborando. Entre novamente após a transferência.",
        async () => {
          await api("family.transfer", { id });
          S.user = null;
          renderAuth();
        },
      );
      break;
    case "export": {
      const data = await api("export");
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "vida-em-dia-" + today() + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      break;
    }
    case "copy-invite":
      await navigator.clipboard.writeText(
        dialog.querySelector("#invite-url").value,
      );
      toast("Link copiado.");
      break;
    case "admin-registration":
      await api("admin.registration", { enabled: !S.admin.registration });
      await load();
      break;
    case "resend-confirmation":
      await api("admin.resend", { id });
      toast("Confirmação reenviada. Confira também o spam.");
      break;
    case "approve":
    case "reject":
      confirmModal(
        action === "approve" ? "Aprovar nova família?" : "Recusar solicitação?",
        action === "approve"
          ? "A pessoa poderá entrar e criar seu espaço financeiro."
          : "A solicitação será recusada.",
        () =>
          api("admin.application", {
            id,
            decision: action === "approve" ? "approved" : "rejected",
          }),
      );
      break;
    case "admin-revoke":
      confirmModal(
        "Revogar convite?",
        "Novas solicitações com esse link serão bloqueadas.",
        () => api("admin.revoke", { id }),
      );
      break;
    case "admin-family": {
      const f = S.admin.families.find((x) => Number(x.id) === id);
      modal(
        "Gerenciar família",
        `<form><p>${esc(f.name)}</p>${select(
          "Situação",
          "status",
          [
            ["active", t("Ativa")],
            ["suspended", t("Suspensa")],
          ],
          f.status,
        )}${input("Limite de membros", "member_limit", "number", f.member_limit, 'required min="2" max="10"')}${saveButtons()}</form>`,
        async (d) => {
          await api("admin.family", { id, ...d });
          await saved();
        },
      );
      break;
    }
    case "admin-reset": {
      const r = await api("admin.resetlink", { id });
      modal(
        "Recuperar acesso",
        `<p>${t("Entregue este link somente ao titular. Válido por 30 minutos.")}</p><input id="invite-url" readonly value="${esc(r.url)}">${button(t("Copiar link"), "copy-invite", "primary")}`,
      );
      break;
    }
    case "admin-user":
      confirmModal(
        "Alterar acesso?",
        "As sessões existentes da pessoa serão encerradas.",
        () => api("admin.user", { id, status: el.dataset.status }),
      );
      break;
    case "delete-family":
      modal(
        "Excluir os dados da família",
        `<form><p>${t("Esta ação remove permanentemente as finanças e os acessos da família. Exporte seus dados antes de continuar.")}</p>${input("Sua senha", "password", "password", "", "required")}${input("Digite EXCLUIR para confirmar", "confirmation", "text", "", 'required pattern="EXCLUIR"')}${saveButtons("Excluir permanentemente")}</form>`,
        async (d) => {
          const r = await api("family.delete", d);
          S.csrf = r.csrf;
          S.user = null;
          dialog.close();
          renderAuth();
          toast("Dados da família excluídos.");
        },
      );
      break;
  }
}
document.addEventListener("click", async (e) => {
  const page = e.target.closest("[data-page]"),
    person = e.target.closest("[data-person]"),
    tab = e.target.closest("[data-tab]"),
    day = e.target.closest("[data-day]"),
    act = e.target.closest("[data-action]");
  try {
    if (page) {
      S.page = page.dataset.page;
      S.p = 1;
      await load();
      window.scrollTo({ top: 0, behavior: "instant" });
    } else if (person) {
      S.person = person.dataset.person;
      S.p = 1;
      await load();
    } else if (tab) {
      S.tab = tab.dataset.tab;
      render();
    } else if (day) {
      S.day = day.dataset.day;
      S.dayPage = 1;
      await load();
    } else if (act) {
      await handle(act.dataset.action, act);
    }
  } catch (ex) {
    toast(ex.message);
  }
});
window.addEventListener("offline", () =>
  toast("Sem conexão. Aguarde para salvar os dados."),
);
window.addEventListener("online", () => toast("Conexão restabelecida."));
async function start() {
  renderAuth();
  try {
    sessionReady = api("session").then((r) => {
      S.csrf = r.csrf;
      S.user = r.user;
      S.local = r.local;
      return r;
    });
    const r = await sessionReady;
    if (new URLSearchParams(location.search).size) {
      S.user = null;
      renderAuth();
    } else if (S.user) await load();
    else if (S.local) renderAuth();
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  } catch (e) {
    app.innerHTML = `<div class="initial"><div class="brand">vida<span>em dia</span></div><p>${t("Não foi possível conectar agora.")}</p><p class="small muted">${esc(e.message)}</p><a href="/">${t("Tentar novamente")}</a></div>`;
  }
}
start();

document.addEventListener("submit", async (e) => {
  if (e.target.id !== "admin-search") return;
  e.preventDefault();
  const data = new FormData(e.target);
  S.adminQuery = data.get("q") ?? "";
  S.adminStatus = data.get("status") ?? "";
  S.adminPage = 1;
  try {
    await load();
  } catch (ex) {
    toast(ex.message);
  }
});

function verseCard() {
  const v = S.verse;
  return `<section class="verse-card" aria-label="${t("Versículo do dia")}"><div class="eyebrow">${t("Versículo do dia")}</div>${v ? `<blockquote>“${esc(v.excerpt)}”</blockquote><div class="verse-meta"><strong>${esc(v.reference)}</strong><span>${fullDateLabel(v.source_date)}</span></div>` : `<p>${t("Uma pausa para alimentar a fé e inspirar o seu dia.")}</p>`}<a href="https://www.bible.com/pt/verse-of-the-day" target="_blank" rel="noopener noreferrer">${t("Ler no Bible.com")} ↗</a><small>${t("Fonte: YouVersion · Bible.com")}${v ? " · " + t("Trecho; leia o versículo completo na fonte.") : ""}</small></section>`;
}
fetch("/verse.json", { cache: "no-cache" })
  .then((r) => (r.ok ? r.json() : null))
  .then((v) => {
    if (v && typeof v.excerpt === "string" && typeof v.reference === "string") {
      S.verse = v;
      if (S.user && S.page === "home" && S.data) render();
    }
  })
  .catch(() => {});

function creditSetup(id = 0) {
  const a = S.data.accounts.find((a) => Number(a.id) === Number(id)),
    p = S.data.credit_profiles.find((p) => Number(p.account_id) === Number(id));
  modal(
    a ? "Configurar cartão" : "Novo cartão",
    `<form><p class="small muted">Informe o saldo que já existia antes dos lançamentos registrados no app.</p>${input("Nome do cartão", "name", "text", a?.name ?? "", 'required maxlength="100"')}<div class="form-grid">${input("Dívida inicial (USD, valor positivo)", "debt", "text", a ? (-Number(a.opening_cents) / 100).toFixed(2) : "0", 'required inputmode="decimal"')}${input("Data do saldo inicial", "opening_date", "date", p?.opening_date ?? (a ? "2000-01-01" : today()), "required")}${input("Limite do cartão (USD)", "limit", "text", ((p?.limit_cents ?? 0) / 100).toFixed(2), 'required inputmode="decimal"')}${input("Pagamento mínimo (USD)", "minimum", "text", ((a?.minimum_cents ?? 0) / 100).toFixed(2), 'required inputmode="decimal"')}${input("Dia do fechamento", "closing_day", "number", p?.closing_day ?? 25, 'required min="1" max="31"')}${input("Dia do vencimento", "due_day", "number", a?.due_day ?? 10, 'required min="1" max="31"')}</div><p class="field-help">O mês da fatura é o mês do vencimento. Compras no dia do fechamento entram nesse ciclo. Confira as datas com o banco. Com movimentos já registrados, o saldo inicial fica protegido contra alterações.</p>${saveButtons()}</form>`,
    async (d) => {
      await api("credit.save", {
        ...d,
        id,
        debt_cents: dollarsToCents(d.debt),
        limit_cents: dollarsToCents(d.limit),
        minimum_cents: dollarsToCents(d.minimum),
      });
      await saved();
    },
  );
}
async function creditDetail(id, page = 1) {
  if (
    !S.data.credit_profiles.some((p) => Number(p.account_id) === Number(id))
  ) {
    creditSetup(id);
    return;
  }
  const b = await api("credit", {
    $get: true,
    id,
    month: S.page === "home" ? today().slice(0, 7) : S.month,
    page,
  });
  S.credit = b;
  S.creditPage = page;
  S.creditEntries = b.entries;
  modal(
    "Fatura · " + b.account.name,
    `<p class="small muted">${dateLabel(b.start)} a ${dateLabel(b.closing_date)} · Vencimento ${dateLabel(b.due_date)}</p><span class="badge">${b.closed ? "Fechada" : "Em formação — estimativa"}</span><div class="metrics credit-metrics section-gap">${metric("Saldo devedor atual", b.debt_cents, "card", "expense")}${metric("Restante desta fatura", b.remaining_cents, "calendar", "amber")}${metric("Pagamentos após fechamento", b.closed ? b.paid_after_closing_cents : 0, "down")}${metric("Limite disponível", b.available_cents, "wallet")}</div>${b.over_limit_cents ? `<p class="error">Limite ultrapassado em ${money(b.over_limit_cents)}.</p>` : ""}${b.credit_cents ? `<p>Crédito a favor: ${money(b.credit_cents)}</p>` : ""}<p class="field-help">${b.closed ? "O restante considera o saldo no fechamento e os pagamentos posteriores, aplicados à dívida mais antiga." : "A fatura ainda pode mudar com novas compras e encargos."} Juros são informados manualmente. Compare com a fatura oficial do banco.</p><div class="actions wrap section-gap">${button("Registrar pagamento", "pay-card", "primary", `data-id="${id}"`)}${button("Plano de pagamento", "card-plan", "", `data-id="${id}"`)}${button("Juros ou encargos", "card-fee", "", `data-id="${id}"`)}${button("Configurar", "card-setup", "", `data-id="${id}"`)}${S.user.role !== "viewer" ? button("Excluir cartão e dívida", "card-delete", "", `data-id="${id}"`) : ""}</div>${b.payoff_plan?.length ? `<section class="section-gap"><h3>Plano de pagamento ativo</h3><p>${b.payoff_plan.length} pagamentos previstos · ${money(b.payoff_plan.reduce((n, x) => n + Number(x.amount_cents), 0))} restantes</p><p class="field-help">Registre cada pagamento e selecione a previsão correspondente para abatê-la. Após pagamentos extras ou novos encargos, simule novamente para atualizar o plano.</p><details><summary>Ver pagamentos previstos</summary>${b.payoff_plan.map((x) => `<p>${dateLabel(x.date)} · ${money(x.amount_cents)}</p>`).join("")}</details>${button("Encerrar plano", "card-plan-stop", "", `data-id="${id}"`)}</section>` : ""}<h3 class="section-gap">Movimentos do ciclo</h3>${b.entries.map((e) => entryRow(e)).join("") || empty("Nenhum movimento neste ciclo")}<div class="actions section-gap">${button("Anterior", "card-prev", "", page <= 1 ? "disabled" : "")}${button("Próximos", "card-next", "", page * 30 >= b.total ? "disabled" : "")}</div>`,
  );
}
async function creditPay(id) {
  const a = S.data.accounts.find((a) => Number(a.id) === Number(id));
  if (!a) return;
  const key = crypto.randomUUID();
  const b = S.data.credit_profiles.some(
    (p) => Number(p.account_id) === Number(id),
  )
    ? await api("credit", {
        $get: true,
        id,
        month: S.page === "home" ? today().slice(0, 7) : S.month,
      })
    : null;
  const plans = b?.planned_payments ?? [];
  const amount = b ? b.remaining_cents : Math.max(0, -Number(a.balance_cents));
  modal(
    "Registrar pagamento · " + a.name,
    `<form><p>Registre o valor pago ao banco. Pode ser total, parcial ou extra.</p>${input("Valor pago (USD)", "amount", "text", (amount / 100).toFixed(2), 'required inputmode="decimal"')}${select(
      "De qual conta saiu",
      "account_id",
      S.data.accounts
        .filter((x) => x.type !== "credit")
        .map((x) => [x.id, x.name]),
    )}${input("Data do pagamento", "date", "date", today(), "required")}${plans.length ? select("Abater também uma previsão existente", "planned_id", [["", "Não vincular a uma previsão"], ...plans.map((p) => [p.id, `${p.description} · ${dateLabel(p.date)} · ${money(p.amount_cents)}`])]) : ""}${select("Quem registrou o pagamento", "person_id", peopleOptions(), S.user.id)}<p class="field-help">O pagamento reduz a dívida e o saldo da conta. Não cria outra despesa. Para corrigir, edite ou exclua o lançamento em Movimentos.</p>${saveButtons("Registrar pagamento")}</form>`,
    async (d) => {
      await api("credit.pay", {
        ...d,
        planned_version: plans.find(
          (p) => Number(p.id) === Number(d.planned_id),
        )?.version,
        amount_cents: dollarsToCents(d.amount),
        kind: "card_payment",
        target_account_id: id,
        status: "confirmed",
        description: "Pagamento · " + a.name,
        request_key: key,
      });
      S.credit = null;
      await saved();
    },
  );
}
function creditFee(id) {
  const key = crypto.randomUUID();
  modal(
    "Juros e encargos do cartão",
    `<form>${input("Descrição", "description", "text", "Juros do cartão", 'required maxlength="160"')}${input("Valor em dólares", "amount", "text", "", 'required inputmode="decimal"')}${input("Data", "date", "date", today(), "required")}${saveButtons()}</form>`,
    async (d) => {
      await api("credit.fee", {
        ...d,
        id,
        amount_cents: dollarsToCents(d.amount),
        request_key: key,
      });
      await saved();
    },
  );
}

async function creditPlan(id, values = {}) {
  const b = await api("credit", { $get: true, id, month: today().slice(0, 7) });
  S.credit = b;
  if (!b.debt_cents) {
    toast("Este cartão não tem saldo devedor para planejar.");
    return;
  }
  const accounts = usableAccounts().filter((a) => a.type !== "credit");
  modal(
    "Plano de pagamento · " + b.account.name,
    `<form><p>Saldo devedor atual: <strong>${money(b.debt_cents)}</strong></p><div class="form-grid">${select(
      "Frequência",
      "frequency",
      [
        ["weekly", "Semanal"],
        ["monthly", "Mensal"],
      ],
      values.frequency ?? "monthly",
    )}${select(
      "Como quer planejar?",
      "mode",
      [
        ["amount", "Informar quanto posso pagar"],
        ["term", "Escolher um prazo"],
      ],
      values.mode ?? "amount",
    )}${input("Taxa anual do cartão (APR %)", "apr", "number", values.apr ?? "", 'required min="0" max="100" step="0.01" inputmode="decimal"')}${input("Primeiro pagamento", "first_date", "date", values.first_date ?? (b.due_date < today() ? today() : b.due_date), `required min="${today()}"`)}<div id="plan-amount">${input("Valor por pagamento (USD)", "payment", "text", values.payment ?? "", 'inputmode="decimal"')}</div><div id="plan-term">${input("Prazo em meses", "periods", "number", values.periods ?? 12, 'min="1" max="120"')}</div></div>${select(
      "Conta de onde sairão os pagamentos",
      "account_id",
      accounts.map((a) => [a.id, a.name]),
      values.account_id ?? accounts[0]?.id,
    )}<p class="field-help">Use a APR indicada na fatura; informe 0 para um cenário sem juros. Estimativa sem novas compras, tarifas ou mudanças de taxa: APR ÷ 52 por semana ou ÷ 12 por mês, com um período completo antes do primeiro pagamento. Os valores reais do banco podem variar.</p>${saveButtons("Simular plano")}</form>`,
    async (d) => {
      const payload = {
        ...d,
        id,
        payment_cents: d.mode === "amount" ? dollarsToCents(d.payment) : 0,
      };
      const p = await api("credit.plan.preview", payload);
      const key = crypto.randomUUID();
      modal(
        "Seu plano de pagamento",
        `<form><div class="metrics credit-metrics">${metric("Por " + (d.frequency === "weekly" ? "semana" : "mês"), p.payment_cents, "calendar")}${metric("Juros estimados", p.interest_cents, "card")}${metric("Total estimado", p.total_cents, "wallet")}</div><p><strong>${p.count} pagamentos ${d.frequency === "weekly" ? "semanais" : "mensais"}</strong> · Quitação estimada em ${dateLabel(p.end_date)} ${p.end_date.slice(0, 4)}.</p><p class="field-help">A última parcela pode ser menor. Confira o mínimo e o vencimento da fatura: pagamentos semanais precisam somar o valor exigido pelo banco até essa data.${b.account.minimum_cents ? " Mínimo informado: " + money(b.account.minimum_cents) + "." : ""}</p><details><summary>Ver evolução da dívida</summary><div class="payoff-schedule">${p.rows.map((r, i) => `<article class="payoff-line"><strong>${i + 1}. ${dateLabel(r.date)} ${r.date.slice(0, 4)} · ${money(r.payment_cents)}</strong><span>Juros ${money(r.interest_cents)} · Saldo após pagar ${money(r.balance_cents)}</span></article>`).join("")}</div></details><p>${b.payoff_plan.length ? "Salvar substitui as previsões restantes do plano anterior." : "Salvar adiciona as previsões à agenda."} O saldo só muda quando você registra um pagamento. Os juros desta simulação não são lançados automaticamente.</p><div class="actions wrap">${button("Alterar simulação", "plan-back")}</div>${saveButtons(S.user.role === "viewer" ? "Somente leitura" : "Salvar plano na agenda")}</form>`,
        async () => {
          await api("credit.plan.save", {
            ...payload,
            request_key: key,
            expected_debt: p.debt_cents,
            revision: p.revision,
          });
          await saved();
        },
      );
      dialog
        .querySelector('[data-action="plan-back"]')
        .addEventListener("click", () => creditPlan(id, d));
      if (S.user.role === "viewer")
        dialog.querySelector('[type="submit"]').disabled = true;
    },
  );
  const form = dialog.querySelector("form");
  const update = () => {
    const weekly = form.elements.frequency.value === "weekly",
      term = form.elements.mode.value === "term";
    dialog.querySelector("#plan-amount").hidden = term;
    dialog.querySelector("#plan-term").hidden = !term;
    form.elements.payment.required = !term;
    form.elements.periods.required = term;
    form.elements.periods.disabled = !term;
    form.elements.payment.disabled = term;
    form.elements.periods.max = weekly ? 520 : 120;
    dialog.querySelector("#plan-term label").firstChild.textContent = weekly
      ? "Prazo em semanas"
      : "Prazo em meses";
  };
  form.elements.frequency.addEventListener("change", update);
  form.elements.mode.addEventListener("change", update);
  update();
}

function creditDelete(id) {
  const a = S.data.accounts.find((a) => Number(a.id) === id);
  if (!a) return;
  modal(
    "Excluir cartão e dívida",
    `<form><p>Excluir <strong>${esc(a.name)}</strong> remove o cadastro, a dívida inicial e as previsões de pagamento deste cartão. Esta exclusão não pode ser desfeita.</p><p>Cartões com compras ou pagamentos confirmados não podem ser excluídos por esta opção. Isso preserva o histórico e os saldos das suas contas. A exclusão não cancela uma dívida com o banco.</p>${input("Digite EXCLUIR para confirmar", "confirmation", "text", "", 'required pattern="EXCLUIR" autocomplete="off"')}${saveButtons("Excluir cartão e dívida")}</form>`,
    async (d) => {
      await api("credit.delete", {
        ...d,
        id,
        opening_cents: Number(a.opening_cents),
      });
      S.credit = null;
      await saved();
    },
  );
}

function categoryChart(categories) {
  const rows = categories.filter((c) => Number(c.amount) > 0);
  const total = rows.reduce((n, c) => n + Number(c.amount), 0);
  if (!total)
    return empty(
      "Ainda não há despesas",
      "As categorias aparecerão depois do primeiro registro.",
    );
  if (S.hide)
    return `<div class="category-private">${icon("wallet")}<p>Valores e distribuição ocultos</p></div>`;
  const palette = [
    "#0067D9",
    "#FF7A00",
    "#7C3AED",
    "#E11D48",
    "#00A6A6",
    "#F2B705",
    "#DB2777",
    "#4F46E5",
    "#65A30D",
    "#C2410C",
    "#475569",
  ];
  let offset = 0;
  const slices = rows.map((c, i) => {
    const percent = (Number(c.amount) / total) * 100;
    const color = palette[i % palette.length];
    const from = offset;
    offset += percent;
    return { ...c, percent, color, stop: `${color} ${from}% ${offset}%` };
  });
  return `<div class="category-chart"><div class="category-donut" role="img" aria-label="Gastos por categoria; valores e percentuais na lista abaixo" style="background:conic-gradient(${slices.map((c) => c.stop).join(",")})"><div class="category-donut-center"><span>Total de gastos</span><strong>${money(total)}</strong><small>${new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(S.month + "-01T12:00:00"))}</small></div></div><ul class="category-legend" aria-label="Gastos por categoria">${slices.map((c) => `<li><span class="category-dot" style="background:${c.color}" aria-hidden="true"></span><span class="category-name">${esc(category(c.category_id))}<small>${c.percent < 0.1 ? "Menos de 0,1" : c.percent.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% dos gastos</small></span><strong>${money(c.amount)}</strong></li>`).join("")}</ul></div>`;
}
