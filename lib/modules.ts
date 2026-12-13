export type Role = "producao" | "financeiro" | "membro";
export type Field = {
  key: string;
  label: string;
  type?: string;
  options?: string[];
  ref?: string;
  required?: boolean;
};
export type Module = {
  title: string;
  table: string;
  roles: Role[];
  write?: Role[];
  fields?: Field[];
  columns: string[];
};
const P: Role[] = ["producao"],
  F: Role[] = ["financeiro"],
  PF: Role[] = ["producao", "financeiro"],
  ALL: Role[] = ["producao", "financeiro", "membro"];
const f = (
  key: string,
  label: string,
  type = "text",
  required = false,
): Field => ({ key, label, type, required });
const ref = (
  key: string,
  label: string,
  table: string,
  required = false,
): Field => ({ key, label, ref: table, required });
const opt = (key: string, label: string, options: string[]): Field => ({
  key,
  label,
  options,
});
export const modules: Record<string, Module> = {
  ciclos: {
    title: "Ciclos",
    table: "cycles",
    roles: P,
    write: P,
    columns: ["name", "start_date", "end_date", "carnival_date", "status"],
    fields: [
      f("name", "Nome", "text", true),
      f("start_date", "Início", "date", true),
      f("end_date", "Fim", "date", true),
      f("carnival_date", "Cortejo", "date"),
      opt("status", "Status", ["planejado", "ativo", "encerrado"]),
    ],
  },
  frentes: {
    title: "Frentes",
    table: "projects",
    roles: P,
    write: P,
    columns: ["name", "description", "status"],
    fields: [
      ref("cycle_id", "Ciclo", "cycles", true),
      f("name", "Nome", "text", true),
      f("description", "Descrição", "textarea"),
      opt("status", "Status", ["planejado", "ativo", "concluido", "cancelado"]),
    ],
  },
  categorias: {
    title: "Categorias",
    table: "categories",
    roles: P,
    write: P,
    columns: ["module", "name", "description"],
    fields: [
      opt("module", "Módulo", [
        "orcamentos",
        "cronograma",
        "fornecedores",
        "produtos",
        "financeiro",
      ]),
      f("name", "Nome", "text", true),
      f("description", "Descrição", "textarea"),
    ],
  },
  tarefas: {
    title: "Tarefas",
    table: "tasks",
    roles: PF,
    write: P,
    columns: ["title", "status", "priority", "due_date", "pending_issue"],
    fields: [
      ref("cycle_id", "Ciclo", "cycles", true),
      ref("project_id", "Frente", "projects"),
      f("title", "Título", "textarea", true),
      opt("status", "Status", ["pendente", "em_andamento", "concluido"]),
      opt("priority", "Prioridade", ["media", "baixa", "alta", "critica"]),
      f("description", "Descrição", "textarea"),
      f("due_date", "Prazo", "date"),
      ref("responsible_id", "Responsável", "profiles"),
      f("pending_issue", "Pendência"),
    ],
  },
  checklists: {
    title: "Checklists",
    table: "checklists",
    roles: P,
    write: P,
    columns: ["title", "description"],
    fields: [
      ref("cycle_id", "Ciclo", "cycles", true),
      ref("project_id", "Frente", "projects"),
      ref("event_id", "Evento", "events"),
      f("title", "Título", "text", true),
      f("description", "Descrição"),
    ],
  },
  orcamentos: {
    title: "Orçamentos",
    table: "budgets",
    roles: PF,
    write: PF,
    columns: ["name", "status", "estimated_amount"],
    fields: [
      ref("cycle_id", "Ciclo", "cycles", true),
      ref("project_id", "Frente", "projects"),
      ref("category_id", "Categoria", "categories:orcamentos", true),
      f("name", "Nome", "text", true),
      f("estimated_amount", "Valor estimado", "number"),
      opt("status", "Status", [
        "rascunho",
        "em_cotacao",
        "em_analise",
        "aprovado",
        "em_compra",
        "concluido",
        "cancelado",
      ]),
    ],
  },
  fornecedores: {
    title: "Fornecedores",
    table: "suppliers",
    roles: PF,
    write: PF,
    columns: ["name", "contact_name", "phone", "services"],
    fields: [
      f("name", "Nome", "text", true),
      ref("category_id", "Categoria", "categories:fornecedores"),
      f("contact_name", "Contato"),
      f("phone", "Telefone"),
      f("email", "E-mail", "email"),
      f("services", "Serviços"),
    ],
  },
  cronograma: {
    title: "Cronograma",
    table: "events",
    roles: ALL,
    write: P,
    columns: ["name", "event_type", "start_at", "location", "status"],
    fields: [
      ref("cycle_id", "Ciclo", "cycles", true),
      ref("project_id", "Frente", "projects"),
      ref("category_id", "Categoria", "categories:cronograma", true),
      f("name", "Nome", "text", true),
      f("location", "Local", "text", true),
      f("start_at", "Início", "datetime-local", true),
      f("end_at", "Fim", "datetime-local"),
      opt("event_type", "Tipo", ["ensaio", "evento", "reuniao", "atividade"]),
      opt("status", "Status", [
        "planejado",
        "confirmado",
        "realizado",
        "cancelado",
      ]),
    ],
  },
  membros: {
    title: "Membros",
    table: "members",
    roles: ALL,
    write: P,
    columns: ["full_name", "email", "phone"],
    fields: [
      f("full_name", "Nome", "text", true),
      f("email", "E-mail", "email"),
      f("phone", "Telefone"),
    ],
  },
  frequencia: {
    title: "Frequência",
    table: "v_attendance_list",
    roles: ["producao", "membro"],
    columns: [
      "full_name",
      "event_name",
      "start_at",
      "status",
      "justification_status",
    ],
  },
  estoque: {
    title: "Produtos / Estoque",
    table: "products",
    roles: PF,
    write: P,
    columns: ["name", "cost_price", "sale_price"],
    fields: [
      f("name", "Nome", "text", true),
      ref("category_id", "Categoria", "categories:produtos"),
      f("description", "Descrição"),
      f("cost_price", "Custo", "number"),
      f("sale_price", "Venda", "number"),
    ],
  },
  saldos: {
    title: "Saldos de estoque",
    table: "v_stock_balance",
    roles: PF,
    columns: ["product_name", "sku", "size", "stock_balance", "stock_status"],
  },
  materiais: {
    title: "Materiais de apoio",
    table: "materials",
    roles: ALL,
    write: P,
    columns: ["title", "type", "description", "external_url", "published"],
    fields: [
      ref("cycle_id", "Ciclo", "cycles", true),
      ref("section_id", "Naipe", "sections"),
      f("title", "Título", "text", true),
      opt("type", "Tipo", [
        "cifra",
        "exercicio",
        "video",
        "repertorio",
        "audio",
        "documento",
        "link",
        "outro",
      ]),
      f("description", "Descrição", "textarea"),
      f("external_url", "Link HTTPS", "url"),
    ],
  },
  editais: {
    title: "Editais",
    table: "grants",
    roles: PF,
    write: P,
    columns: ["title", "institution", "deadline", "status"],
    fields: [
      ref("cycle_id", "Ciclo", "cycles", true),
      f("title", "Título", "text", true),
      f("institution", "Instituição", "text", true),
      f("url", "Link", "url"),
      f("deadline", "Prazo", "date"),
      opt("status", "Status", [
        "identificado",
        "em_analise",
        "em_preparacao",
        "inscrito",
        "aguardando_resultado",
        "aprovado",
        "reprovado",
        "encerrado",
      ]),
    ],
  },
  mensalidades: {
    title: "Mensalidades",
    table: "v_monthly_fee_balances",
    roles: ALL,
    columns: [
      "full_name",
      "reference_month",
      "net_amount",
      "outstanding_amount",
      "status",
    ],
  },
  financeiro: {
    title: "Financeiro",
    table: "financial_transactions",
    roles: PF,
    write: F,
    columns: ["description", "type", "amount", "transaction_date", "status"],
    fields: [
      ref("cycle_id", "Ciclo", "cycles", true),
      ref("project_id", "Frente", "projects"),
      ref("category_id", "Categoria", "categories:financeiro"),
      f("description", "Descrição", "text", true),
      opt("type", "Tipo", ["receita", "despesa"]),
      f("amount", "Valor", "number", true),
      f("transaction_date", "Data", "date", true),
      opt("status", "Status", ["previsto", "realizado", "cancelado"]),
    ],
  },
  notificacoes: {
    title: "Notificações",
    table: "v_my_notifications",
    roles: ALL,
    columns: ["title", "message", "created_at", "read_at"],
  },
  auditoria: {
    title: "Histórico",
    table: "v_audit_history",
    roles: P,
    columns: ["table_name", "action", "user_name", "created_at"],
  },
};

Object.assign(modules, {
  relatorios: {
    title: "Relatórios por frente",
    table: "v_financial_by_project",
    roles: PF,
    columns: ["project_name", "total_income", "total_expenses", "balance"],
  },
  arrecadacao: {
    title: "Arrecadação mensal",
    table: "v_monthly_collection",
    roles: PF,
    columns: [
      "reference_month",
      "total_fees",
      "paid_fees",
      "overdue_fees",
      "collected_revenue",
      "outstanding_revenue",
    ],
  },
  pagamentos: {
    title: "Conferir pagamentos",
    table: "v_pending_payments",
    roles: F,
    columns: [
      "full_name",
      "reference_month",
      "payment_date",
      "amount",
      "payment_method",
    ],
  },
  conciliacao: {
    title: "Conciliação",
    table: "v_payment_reconciliation",
    roles: F,
    columns: [
      "payment_amount",
      "transaction_amount",
      "difference",
      "reconciliation_status",
    ],
  },
  variacoes: {
    title: "Variações de estoque",
    table: "product_variants",
    roles: PF,
    write: P,
    columns: ["sku", "size", "color", "current_stock", "minimum_stock"],
    fields: [
      ref("product_id", "Produto", "products", true),
      f("sku", "SKU", "text", true),
      opt("size", "Tamanho", [
        "P",
        "M",
        "G",
        "GG",
        "EX",
        "EXG",
        "G1",
        "G2",
        "G3",
        "UNICO",
      ]),
      f("color", "Cor"),
      f("minimum_stock", "Estoque mínimo", "number"),
    ],
  },
  movimentos: {
    title: "Movimentações",
    table: "stock_movements",
    roles: PF,
    write: P,
    columns: [
      "movement_date",
      "movement_type",
      "quantity",
      "reason",
      "balance_after",
    ],
    fields: [
      ref("cycle_id", "Ciclo", "cycles", true),
      ref("variant_id", "Variação", "product_variants", true),
      opt("movement_type", "Movimento", [
        "entrada",
        "saida",
        "venda",
        "perda",
        "devolucao",
        "ajuste_positivo",
        "ajuste_negativo",
      ]),
      f("quantity", "Quantidade", "number", true),
      f("reason", "Motivo", "text", true),
    ],
  },
  acessos: {
    title: "Acessos",
    table: "profiles",
    roles: P,
    columns: ["full_name", "role", "active"],
  },
  documentos: {
    title: "Documentos",
    table: "v_materials_library",
    roles: ALL,
    columns: ["title", "type", "section_name", "file_name", "published"],
  },
});
modules.auditoria.columns = ["table_name", "action", "user_id", "created_at"];
modules.saldos.columns.splice(3, 0, "color", "minimum_stock");
modules.mensalidades.columns.push("paid_amount", "due_date");
modules.editais.fields?.push(
  f("application_protocol", "Protocolo"),
  f("notes", "Documentos e observações", "textarea"),
  f("estimated_amount", "Estimativa", "number"),
  f("result_date", "Resultado", "date"),
);
modules.fornecedores.fields?.push(
  f("notes", "Observações e avaliação", "textarea"),
);
modules.membros.fields?.push(
  f("shirt_size", "Tamanho da camiseta"),
  f("shorts_size", "Tamanho do shorts"),
);
modules.materiais.fields?.push(f("folder", "Pasta"));
modules.materiais.columns.splice(1, 0, "folder");
modules.tarefas.columns.push("responsible_name");
modules.editais.fields?.push(
  ref("responsible_id", "Responsável", "profiles"),
  f("approved_amount", "Valor aprovado", "number"),
  f("opening_date", "Abertura", "date"),
);
