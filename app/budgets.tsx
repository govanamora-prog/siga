"use client";
import { useEffect, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
type Row = Record<string, any>;
const sizes = ["P", "M", "G", "GG", "EX", "EXG", "G1", "G2", "G3", "UNICO"];
export default function Budgets({
  db,
  canCreateCategory,
  cycleId,
  quick,
  initial,
}: {
  db: SupabaseClient;
  canCreateCategory: boolean;
  cycleId?: string;
  quick?: boolean;
  initial?: string;
}) {
  const stages = ["Em negociação", "Encomendado", "Pago", "Recebido"];
  const [table, Tbl] = useState(false),
    [photo, Photo] = useState<Row | null>(null),
    [count, Count] = useState<Record<string, number>>({});
  function show(id: string, edit?: Row) {
    Tbl(false);
    if (edit) {
      I(id);
      SM(edit);
      M("model");
    }
    requestAnimationFrame(() => {
      const d = document.getElementById("orc-" + id);
      d?.setAttribute("open", "");
      if (edit) d?.querySelector(".item-subsection")?.setAttribute("open", "");
      (d?.querySelector(".budget-inline-editor") || d)?.scrollIntoView({
        block: "center",
      });
    });
  }
  const [data, S] = useState<Record<string, Row[]>>({}),
    [cat, C] = useState(""),
    [item, I] = useState(""),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [mode, M] = useState(quick ? "pickCat" : ""),
    [model, SM] = useState<Row | null>(null),
    [quote, SQ] = useState<Row | null>(null),
    [chosen, SC] = useState<Record<string, string>>({});
  const [kitTypes, SK] = useState<
      {
        id: string;
        name: string;
        ids: string[];
        categoryId?: string;
        models?: Record<string, string>;
      }[]
    >([]),
    [editingKit, EK] = useState(""),
    [kitName, KN] = useState(""),
    [kitIds, KI] = useState<string[]>([]),
    [kitModels, KM] = useState<Record<string, string>>({});
  useEffect(() => {
    try {
      SK(JSON.parse(localStorage.getItem("siga-kit-types") || "[]"));
    } catch {}
  }, []);
  function saveTypes(
    v: {
      id: string;
      name: string;
      ids: string[];
      categoryId?: string;
      models?: Record<string, string>;
    }[],
  ) {
    localStorage.setItem("siga-kit-types", JSON.stringify(v));
    SK(v);
  }
  const [links, SL] = useState<Record<string, string>>({});
  async function upload(file: File) {
    if (file.size > 10485760) throw Error("Limite de 10 MB por arquivo.");
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) throw Error("Sessão expirada.");
    const path =
      user.id +
      "/" +
      crypto.randomUUID() +
      "/" +
      file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const r = await db.storage.from("budget-files").upload(path, file);
    if (r.error) throw r.error;
    return path;
  }
  async function load() {
    try {
      const tables = [
        "cycles",
        "categories",
        "budgets",
        "budget_items",
        "budget_item_models",
        "quotes",
        "suppliers",
      ];
      const results = await Promise.all(
        tables.map((t) => db.from(t).select("*").is("archived_at", null)),
      );
      const bad = results.find((r) => r.error);
      if (bad?.error) throw bad.error;
      const next: Record<string, Row[]> = Object.fromEntries(
        tables.map((t, i) => [t, results[i].data || []]),
      );
      S(next);
      void Promise.all([
        db.from("tasks").select("*").is("archived_at", null),
        db.from("profiles").select("id,full_name"),
        db.from("task_budget_items").select("*").is("archived_at", null),
        db.from("task_assignees").select("*").is("archived_at", null),
      ]).then(([a, b, c, d]) =>
        S((prev) =>
          prev.budget_items === next.budget_items
            ? {
                ...prev,
                tasks: (a.data || []).map((t) => ({
                  ...t,
                  items: c.data
                    ?.filter((x) => x.task_id === t.id)
                    .map((x) => x.budget_item_id),
                  owners:
                    d.data
                      ?.filter((x) => x.task_id === t.id)
                      .map((x) => x.profile_id) || [],
                })),
                profiles: b.data || [],
              }
            : prev,
        ),
      );
      SC(
        Object.fromEntries(
          next.budget_items
            .filter((i) => i.selected_quote_id)
            .map((i) => [i.id, i.selected_quote_id]),
        ),
      );
      const paths = Array.from(
        new Set<string>(
          [...next.budget_items, ...next.quotes, ...next.budget_item_models]
            .flatMap((x) => [x.photo_path, x.attachment_path])
            .filter((p): p is string => typeof p === "string" && p.length > 0),
        ),
      );
      if (paths.length) {
        const signed = await db.storage
          .from("budget-files")
          .createSignedUrls(paths, 3600);
        if (signed.error) throw signed.error;
        const urls: Record<string, string> = {};
        for (const x of signed.data || []) {
          if (x.path && x.signedUrl) urls[x.path] = x.signedUrl;
        }
        SL(urls);
      } else SL({});
      E("");
    } catch (e: any) {
      E(e.message);
    }
  }
  useEffect(() => {
    void load();
  }, [db]);
  const cycle = data.cycles
    ?.filter((c) => (cycleId ? c.id === cycleId : c.status === "ativo"))
    .sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
  const cats = (data.categories || []).filter(
      (c) => c.module === "orcamentos" && c.active,
    ),
    groups = (data.budgets || []).filter(
      (b) =>
        b.cycle_id === cycle?.id &&
        (!cat ||
          b.category_id === cat ||
          (!b.category_id && b.name === cats.find((c) => c.id === cat)?.name)),
    ),
    items = (data.budget_items || []).filter((i) =>
      groups.some((b) => b.id === i.budget_id),
    ),
    selected = items.find((i) => i.id === item),
    models = (data.budget_item_models || []).filter(
      (m) => m.budget_item_id === item,
    ),
    quotes = (data.quotes || []).filter((q) => q.budget_item_id === item);
  async function insert(t: string, p: Row) {
    const r = await db.from(t).insert(p).select().single();
    if (r.error) throw r.error;
    return r.data;
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    B(true);
    E("");
    const f = new FormData(e.currentTarget),
      v = (k: string) => String(f.get(k) || "").trim();
    try {
      const files: Row = {};
      if (["item", "edit-item", "quote"].includes(mode)) {
        const a = f.get("attachment");
        if (a instanceof File && a.size) {
          files.attachment_path = await upload(a);
          files.attachment_name = a.name;
        } else if (f.get("remove_attachment")) {
          files.attachment_path = null;
          files.attachment_name = null;
        }
      }
      if (["item", "edit-item", "model"].includes(mode)) {
        const p = f.get("photo");
        if (p instanceof File && p.size) {
          if (!p.type.startsWith("image/") && !/\.(heic|heif)$/i.test(p.name))
            throw Error("Selecione uma imagem.");
          files.photo_path = await upload(p);
          if (mode !== "model") files.photo_url = null;
        } else if (f.get("remove_photo")) {
          files.photo_path = null;
          if (mode !== "model") files.photo_url = null;
        }
      }
      if (mode === "category") {
        await insert("categories", { module: "orcamentos", name: v("name") });
      }
      if (mode === "item") {
        if (!cycle) throw Error("Cadastre um ciclo ativo.");
        let b = groups[0];
        if (!b)
          b = await insert("budgets", {
            cycle_id: cycle.id,
            category_id: cat,
            name: cats.find((c) => c.id === cat)?.name,
          });
        await insert("budget_items", {
          budget_id: b.id,
          name: v("name"),
          unit: v("unit"),
          quantity: v("quantity") ? Number(v("quantity")) : null,
          description: v("description") || null,
          ...files,
        });
      }
      if (mode === "model") {
        const grade = Object.fromEntries(
          sizes.filter((s) => v(s) !== "").map((s) => [s, Number(v(s))]),
        );
        if ("UNICO" in grade && Object.keys(grade).length > 1)
          throw Error("Tamanho único não pode coexistir com outros tamanhos.");
        const payload = {
          name: v("name"),
          specification: v("description") || null,
          sizes: grade,
          color: v("color") || null,
          unit_price: v("modelPrice") !== "" ? Number(v("modelPrice")) : null,
          ...files,
        };
        if (model?.id) {
          const r = await db
            .from("budget_item_models")
            .update(payload)
            .eq("id", model.id);
          if (r.error) throw r.error;
        } else
          await insert("budget_item_models", {
            budget_item_id: item,
            ...payload,
          });
      }
      if (mode === "quote") {
        const payload = {
          budget_item_id: item,
          supplier_id: v("supplier"),
          unit_price: Number(v("price") || v("price-" + models[0]?.id)),
          model_prices: Object.fromEntries(
            models.map((m) => [m.id, Number(v("price-" + m.id))]),
          ),
          shipping_cost: Number(v("shipping") || 0),
          description: v("description") || null,
          delivery_date: v("delivery") || null,
          valid_until: v("valid") || null,
          ...files,
        };
        if (quote) {
          const r = await db.from("quotes").update(payload).eq("id", quote.id);
          if (r.error) throw r.error;
        } else await insert("quotes", payload);
      }
      if (mode === "edit-item") {
        const r = await db
          .from("budget_items")
          .update({
            name: v("name"),
            description: v("description") || null,
            quantity: v("quantity") ? Number(v("quantity")) : null,
            ...files,
          })
          .eq("id", item);
        if (r.error) throw r.error;
      }
      if (mode === "quantity") {
        const r = await db
          .from("budget_items")
          .update({ quantity: Number(v("quantity")) })
          .eq("id", item);
        if (r.error) throw r.error;
      }
      M("");
      await load();
    } catch (e: any) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  async function choose(id: string, qid: string) {
    B(true);
    try {
      const r = await db
        .from("budget_items")
        .update({ selected_quote_id: qid })
        .eq("id", id)
        .select("id")
        .single();
      if (r.error) throw r.error;
      SC((v) => ({ ...v, [id]: qid }));
    } catch (e: any) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  async function archive(table: string, id: string) {
    const isItem = table === "budget_items";
    const name = items.find((i) => i.id === id)?.name;
    if (
      !window.confirm(
        isItem
          ? `Excluir “${name}” do orçamento? As cotações, inclusive a aprovada, os modelos e tamanhos serão arquivados junto com o item.`
          : "Excluir este registro?",
      )
    )
      return;
    B(true);
    try {
      const r = isItem
        ? await db.rpc("archive_budget_item_with_quotes", { p_item_id: id })
        : await db
            .from(table)
            .update({ archived_at: new Date().toISOString() })
            .eq("id", id);
      if (r.error) throw r.error;
      M("");
      await load();
    } catch (e: any) {
      E(e.message);
      if (isItem) window.alert(e.message);
    } finally {
      B(false);
    }
  }
  function editor() {
    return (
      <section className="editor budget-inline-editor">
        <h2>
          {
            (
              {
                category: "Nova categoria",
                item: "Novo item",
                "edit-item": "Editar item",
                model: "Modelo e tamanhos",
                quote: "Cotação",
                quantity: "Quantidade",
              } as Row
            )[mode]
          }
        </h2>
        <form
          key={mode + item + String(model?.id || "") + String(quote?.id || "")}
          onSubmit={save}
        >
          {["category", "item", "edit-item", "model"].includes(mode) && (
            <label>
              Nome
              <input
                name="name"
                required
                defaultValue={
                  mode === "model"
                    ? model?.name
                    : mode === "edit-item"
                      ? selected?.name
                      : ""
                }
              />
            </label>
          )}
          {mode === "item" && (
            <label>
              Unidade
              <input name="unit" defaultValue="unidade" required />
            </label>
          )}
          {["item", "edit-item", "quantity"].includes(mode) && (
            <label>
              Quantidade
              <input
                name="quantity"
                type="number"
                min="1"
                step="1"
                required={mode === "quantity"}
                defaultValue={mode === "item" ? "" : (selected?.quantity ?? "")}
              />
            </label>
          )}
          {["item", "edit-item", "model"].includes(mode) && (
            <>
              <label>
                {mode === "model" ? "Foto do modelo" : "Foto do produto"}
                <input
                  name="photo"
                  type="file"
                  accept="image/*,.heic,.heif"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    const img =
                      e.currentTarget.parentElement?.querySelector("img");
                    if (img) {
                      if (img.src.startsWith("blob:"))
                        URL.revokeObjectURL(img.src);
                      img.src = file ? URL.createObjectURL(file) : "";
                      img.hidden = !file;
                    }
                  }}
                />
                <img
                  hidden
                  alt="Prévia da foto"
                  style={{ maxWidth: "100%", maxHeight: 180 }}
                />
              </label>
              {((mode === "edit-item" &&
                (selected?.photo_path || selected?.photo_url)) ||
                (mode === "model" && model?.photo_path)) && (
                <label>
                  <input type="checkbox" name="remove_photo" />
                  Remover foto atual
                </label>
              )}
            </>
          )}
          {["item", "edit-item", "quote"].includes(mode) && (
            <>
              <label>
                Arquivo opcional (até 10 MB)
                <input
                  name="attachment"
                  type="file"
                  accept=".pdf,.xlsx,.xls,.csv,.doc,.docx,.txt,image/*"
                />
              </label>
              {(mode === "quote" ? quote : selected)?.attachment_path &&
                mode !== "item" && (
                  <label>
                    <input type="checkbox" name="remove_attachment" />
                    Remover anexo atual
                  </label>
                )}
            </>
          )}
          {mode === "model" && (
            <label>
              Cor
              <input
                name="color"
                placeholder="Ex.: Azul-marinho"
                defaultValue={model?.color || ""}
              />
            </label>
          )}
          {mode === "model" && (
            <label>
              Preço unitário estimado (R$)
              <input
                name="modelPrice"
                type="number"
                min="0"
                step="0.01"
                defaultValue={model?.unit_price ?? ""}
              />
            </label>
          )}{" "}
          {mode === "model" && (
            <div className="size-grid">
              {sizes.map((s) => (
                <label key={s}>
                  {s === "UNICO" ? "U" : s}
                  <input
                    name={s}
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={model?.sizes?.[s] ?? ""}
                  />
                </label>
              ))}
            </div>
          )}
          {mode === "quote" && (
            <>
              <label>
                Fornecedor
                <select
                  name="supplier"
                  required
                  defaultValue={quote?.supplier_id || ""}
                >
                  <option value="">Selecionar</option>
                  {data.suppliers?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              {models.length ? (
                models.map((m) => (
                  <label key={m.id}>
                    {m.name}
                    {m.color ? " · " + m.color : ""} · preço unitário (R$)
                    <input
                      name={"price-" + m.id}
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      defaultValue={
                        quote?.model_prices?.[m.id] ??
                        (Object.keys(quote?.model_prices || {}).length
                          ? null
                          : quote?.unit_price) ??
                        m.unit_price ??
                        ""
                      }
                    />
                  </label>
                ))
              ) : (
                <label>
                  Valor unitário
                  <input
                    name="price"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    defaultValue={quote?.unit_price ?? ""}
                  />
                </label>
              )}
              <label>
                Frete
                <input
                  name="shipping"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={quote?.shipping_cost ?? ""}
                />
              </label>
              <label>
                Entrega
                <input
                  name="delivery"
                  type="date"
                  defaultValue={quote?.delivery_date || ""}
                />
              </label>
              <label>
                Validade
                <input
                  name="valid"
                  type="date"
                  defaultValue={quote?.valid_until || ""}
                />
              </label>
            </>
          )}
          {["item", "edit-item", "model", "quote"].includes(mode) && (
            <label>
              Descrição
              <textarea
                name="description"
                defaultValue={
                  mode === "model"
                    ? model?.specification
                    : mode === "quote"
                      ? quote?.description
                      : mode === "edit-item"
                        ? selected?.description
                        : ""
                }
              />
            </label>
          )}
          <div className="toolbar">
            <button type="submit" disabled={busy}>
              Salvar
            </button>
            <button type="button" className="secondary" onClick={() => M("")}>
              Cancelar
            </button>
          </div>
        </form>
      </section>
    );
  }
  const [search, F] = useState(initial || ""),
    [supplier, U] = useState(""),
    [status, T] = useState(""),
    [owner, O] = useState("");
  useEffect(() => {
    if (mode)
      requestAnimationFrame(() =>
        document
          .querySelector(".orc .budget-inline-editor")
          ?.scrollIntoView({ block: "center" }),
      );
  }, [mode, item]);
  const vendor = (q: Row) =>
    data.suppliers?.find((s) => s.id === q.supplier_id)?.name || "—";
  const listModels = (i: Row) =>
    (data.budget_item_models || []).filter((m) => m.budget_item_id === i.id);
  const units = (m: Row) =>
    Object.values(m.sizes || {}).reduce<number>((n, x) => n + Number(x), 0);
  const rate = (m: Row, q?: Row | null): number | null =>
    q
      ? (q.model_prices?.[m.id] ??
        (Object.keys(q.model_prices || {}).length ? null : q.unit_price))
      : (m.unit_price ?? null);
  const qty = (i: Row) => {
    const ms = listModels(i);
    return ms.length
      ? ms.reduce((n, m) => n + units(m), 0) || null
      : i.quantity;
  };
  const amount = (i: Row, q?: Row | null) => {
    const ms = listModels(i);
    return (
      (ms.length
        ? ms.reduce((n, m) => n + units(m) * Number(rate(m, q)), 0)
        : Number(i.quantity) * Number(q?.unit_price)) +
      Number(q?.shipping_cost || 0)
    );
  };
  const subtotal = (m: Row, q?: Row | null) =>
    units(m) && rate(m, q) != null
      ? money(units(m) * Number(rate(m, q)))
      : "A definir";
  const modelLine = (m: Row, q?: Row | null) => (
    <span
      key={m.id}
      style={{ display: "block", margin: "5px 0", overflowWrap: "anywhere" }}
    >
      <b>
        {m.name}
        {m.color ? " · " + m.color : ""}
      </b>{" "}
      · {units(m) || "—"} un. ×{" "}
      {rate(m, q) == null ? "A cotar" : money(Number(rate(m, q)))} ·{" "}
      <b>{subtotal(m, q)}</b>
    </span>
  );

  const complete = (i: Row, q: Row) =>
    listModels(i).every((m) => rate(m, q) != null);
  const rows = items.map((i) => {
    const qs = (data.quotes || [])
      .filter((q) => q.budget_item_id === i.id && q.unit_price != null)
      .sort(
        (a, b) =>
          Number(complete(i, b)) - Number(complete(i, a)) ||
          amount(i, a) - amount(i, b),
      );
    const approved = qs.find((q) => q.id === chosen[i.id]),
      best = approved || qs[0];
    const category = groups.find((b) => b.id === i.budget_id)?.name;
    const tasks = (data.tasks || []).filter((t) => t.items?.includes(i.id));
    const owners = [i, ...tasks].flatMap((t) => t.owners || []).filter(Boolean);
    const state =
      i.production_stage ||
      (approved ? "Aprovado" : best ? "Em análise" : "Sem cotação");
    return {
      i,
      qs,
      approved,
      category,
      tasks,
      owners,
      state,
      value:
        qty(i) != null &&
        (best || listModels(i).some((m) => units(m) && m.unit_price != null))
          ? amount(i, best)
          : null,
    };
  });
  const visible = rows.filter(
    (r) =>
      (!status || r.state === status) &&
      (!owner || r.owners.includes(owner)) &&
      (!supplier || r.qs.some((q) => q.supplier_id === supplier)) &&
      [
        r.i.name,
        r.i.description,
        r.category,
        ...listModels(r.i).flatMap((m) => [m.name, m.color]),
        ...r.qs.map(vendor),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const ok = visible.filter((r) => r.approved),
    sum = (list: typeof rows) => list.reduce((n, r) => n + (r.value ?? 0), 0);
  const savings = ok.reduce(
    (n, r) =>
      n +
      (r.value == null || !r.approved || !complete(r.i, r.approved)
        ? 0
        : Math.max(
            r.value,
            ...r.qs.filter((q) => complete(r.i, q)).map((q) => amount(r.i, q)),
          ) - r.value),
    0,
  );
  function download() {
    const cells = [
      [
        "Categoria",
        "Produto",
        "Modelo",
        "Cor",
        "Grade",
        "Quantidade",
        "Status",
        "Fornecedor",
        "Unitário",
        "Subtotal",
        "Frete (uma vez)",
        "Total do item",
        "Entrega",
        "Aprovada",
      ],
      ...visible.flatMap(({ i, category, qs, state, approved }) =>
        (qs.length ? qs : [null]).flatMap((q) => {
          const ms = listModels(i);
          return (ms.length ? ms : [null]).map((m, index) => {
            const n = m ? units(m) : i.quantity,
              p = m ? rate(m, q) : q?.unit_price;
            return [
              category,
              i.name,
              m?.name,
              m?.color,
              m
                ? Object.entries(m.sizes || {})
                    .map(([k, v]) => k + " " + v)
                    .join(" / ")
                : "",
              n,
              state,
              q ? vendor(q) : "",
              p,
              n && p != null ? money(n * p) : "",
              index ? "" : q?.shipping_cost,
              index || !qty(i) || (!q && !ms.some((x) => x.unit_price != null))
                ? ""
                : money(amount(i, q)),
              q?.delivery_date,
              q && q === approved ? "Sim" : "Não",
            ];
          });
        }),
      ),
    ];

    const csv = cells
      .map((row) =>
        row
          .map(
            (x) =>
              '"' +
              String(x ?? "")
                .replace(/^[=+@\-\t\r]/, "'$&")
                .replace(/"/g, '""') +
              '"',
          )
          .join(";"),
      )
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "Orcamentos-SIGA.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function reset() {
    F("");
    U("");
    O("");
    T("");
  }
  return (
    <div className="orc">
      <div className="controls">
        <button
          aria-pressed={!table}
          className={table ? "secondary" : ""}
          onClick={() => Tbl(false)}
        >
          Cards
        </button>
        <button
          aria-pressed={table}
          className={table ? "" : "secondary"}
          onClick={() => Tbl(true)}
        >
          Tabela
        </button>
      </div>
      {photo && (
        <dialog
          className="gallery"
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          onCancel={() => Photo(null)}
        >
          <button onClick={() => Photo(null)}>Fechar</button>
          <img
            src={links[photo.list[photo.index].photo_path]}
            alt={photo.list[photo.index].name}
          />
          <p>
            {photo.list[photo.index].name} · {photo.list[photo.index].color} ·{" "}
            {photo.index + 1}/{photo.list.length}
          </p>
          {[-1, 1].map((n) => (
            <button
              key={n}
              onClick={() =>
                Photo({
                  ...photo,
                  index:
                    (photo.index + n + photo.list.length) % photo.list.length,
                })
              }
            >
              {n < 0 ? "Anterior" : "Próxima"}
            </button>
          ))}
        </dialog>
      )}
      <style>{`.orc{min-width:0;color:#2A1A14}.orc .controls,.orc .balance{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:14px 0}.orc .controls>*{width:auto;max-width:100%;min-width:0;margin:0}.orc .controls input{flex:1 1 180px}.orc .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:12px}.orc .stats div,.orc .product{border:1px solid #E6D3C3;background:#FFFDFA;border-radius:12px;min-width:0}.orc .stats div{padding:16px;font-weight:600}.orc .stats b{display:block;color:#004B99;font-size:22px;margin-top:8px;overflow-wrap:anywhere}.orc .stats div:first-child{background:#FFCC00}.orc .product{margin:12px 0;overflow:hidden}.orc .product>summary{cursor:pointer;display:flex;align-items:center;flex-wrap:wrap;background:#004B99;color:white;padding:16px;gap:14px}.orc .product>summary strong{font:24px 'Oferta do Dia',sans-serif;color:#FFCC00;display:block;overflow-wrap:anywhere}.orc .product>summary:after{content:'+';font-size:24px}.orc .product[open]>summary:after{content:'−'}.orc .inside{padding:16px;overflow-wrap:anywhere}.orc table{width:100%;border-collapse:collapse;white-space:nowrap}.orc th,.orc td{text-align:left;padding:10px;border-bottom:1px solid #E6D3C3}.orc th{background:#FFF9F3}.orc tr.active{background:#fff4bd}.orc .balance{position:sticky;bottom:0;z-index:3;justify-content:space-between;padding:16px;background:#FFCC00;border-radius:12px;color:#2A1A14;font-weight:bold}.orc summary{cursor:pointer}`}</style>
      <div className="controls">
        <button onClick={() => M(cat ? "item" : "pickCat")}>+ Novo item</button>
        <button
          disabled={!items.length}
          onClick={() => {
            Tbl(false);
            M("pick");
          }}
        >
          + Nova cotação
        </button>
        <button
          className="secondary"
          disabled={!visible.length}
          onClick={download}
        >
          Exportar CSV
        </button>
        <button className="secondary" onClick={() => void load()}>
          Atualizar
        </button>
        {canCreateCategory && (
          <button className="secondary" onClick={() => M("category")}>
            + Categoria
          </button>
        )}
      </div>
      {err && <p role="alert">{err}</p>}
      {mode === "pickCat" && (
        <div className="controls">
          Escolha a categoria do novo item
          {cats.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                C(c.id);
                M("item");
                reset();
              }}
            >
              {c.name}
            </button>
          ))}
          <button onClick={() => M("")}>Cancelar</button>
        </div>
      )}
      {mode === "pick" && (
        <div className="controls">
          <select
            aria-label="Produto da cotação"
            defaultValue=""
            onChange={(e) => {
              const id = e.target.value;
              reset();
              I(id);
              SQ(null);
              M("quote");
              requestAnimationFrame(() => {
                const d = document.getElementById("orc-" + id);
                d?.setAttribute("open", "");
                d?.querySelector(".quotes")?.setAttribute("open", "");
                d?.querySelector(".budget-inline-editor")?.scrollIntoView({
                  block: "center",
                });
              });
            }}
          >
            <option disabled value="">
              Escolha o produto
            </option>
            {rows.map((r) => (
              <option key={r.i.id} value={r.i.id}>
                {r.category} · {r.i.name}
              </option>
            ))}
          </select>
          <button onClick={() => M("")}>Cancelar</button>
        </div>
      )}
      {["category", "item"].includes(mode) && editor()}
      <div className="stats">
        <div>
          Total estimado<b>{money(sum(visible))}</b>
        </div>
        <div>
          Total aprovado<b>{money(sum(ok))}</b>
        </div>
        <div>
          Economia<b>{money(savings)}</b>
        </div>
        <div>
          Sem cotação<b>{visible.filter((r) => !r.qs.length).length}</b>
        </div>
      </div>
      <p>
        <small>
          Estimativa com frete pela cotação aprovada ou pela mais barata.
          Economia sobre a maior proposta de cada item aprovado.{" "}
          {visible.some(
            (r) =>
              r.value === null ||
              listModels(r.i).some(
                (m) => !units(m) || rate(m, r.approved || r.qs[0]) == null,
              ),
          ) && "Totais parciais. Faltam grades, preços ou cotações."}
        </small>
      </p>
      <div className="controls">
        {[{ id: "", name: "Todos" }, ...cats].map((c) => (
          <button
            key={c.id}
            aria-pressed={cat === c.id}
            className={cat === c.id ? "" : "secondary"}
            onClick={() => {
              C(c.id);
              I("");
              M("");
              EK("");
              KN("");
              KI([]);
              KM({});
              reset();
            }}
          >
            {c.name}
          </button>
        ))}
      </div>
      <div className="controls">
        <input
          type="search"
          placeholder="Buscar produto ou fornecedor"
          aria-label="Busca"
          value={search}
          onChange={(e) => F(e.target.value)}
        />
        <select
          aria-label="Fornecedor"
          value={supplier}
          onChange={(e) => U(e.target.value)}
        >
          <option value="">Fornecedores</option>
          {data.suppliers?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Status"
          value={status}
          onChange={(e) => T(e.target.value)}
        >
          <option value="">Status</option>
          {["Sem cotação", "Em análise", "Aprovado", ...stages].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Responsável"
          value={owner}
          onChange={(e) => O(e.target.value)}
        >
          <option value="">Responsáveis</option>
          {Array.from(new Set(rows.flatMap((r) => r.owners))).map((id) => (
            <option key={id} value={id}>
              {data.profiles?.find((p) => p.id === id)?.full_name || id}
            </option>
          ))}
        </select>
        <button className="secondary" onClick={reset}>
          Limpar
        </button>
      </div>
      {!visible.length && (
        <p>
          {data.budgets
            ? "Nenhum produto encontrado."
            : "Carregando orçamentos…"}
        </p>
      )}
      {table && (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                {[
                  "Produto",
                  "Modelo",
                  "Cor",
                  "Unidades",
                  "Unitário",
                  "Subtotal",
                  "Status",
                  "Ações",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.flatMap(({ i, qs, state, approved }) => {
                const ms = listModels(i),
                  q = approved || qs[0];
                return (ms.length ? ms : [null]).map((m) => (
                  <tr key={m?.id || i.id}>
                    <td>{i.name}</td>
                    <td>{m?.name || "—"}</td>
                    <td>{m?.color || "—"}</td>
                    <td>{m ? units(m) : qty(i)}</td>
                    <td>
                      {m
                        ? rate(m, q) == null
                          ? "—"
                          : money(Number(rate(m, q)))
                        : q
                          ? money(q.unit_price)
                          : "—"}
                    </td>
                    <td>
                      {m
                        ? subtotal(m, q)
                        : q && qty(i)
                          ? money(qty(i) * q.unit_price)
                          : "—"}
                    </td>
                    <td>{state}</td>
                    <td>
                      <button onClick={() => show(i.id)}>Abrir</button>
                    </td>
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </div>
      )}
      {!table &&
        visible.map(({ i, qs, value, category, state, tasks, approved }) => {
          const ms = (data.budget_item_models || []).filter(
            (m) => m.budget_item_id === i.id,
          );
          const src =
            links[i.photo_path] || i.photo_url || links[ms[0]?.photo_path];
          return (
            <details key={i.id} id={"orc-" + i.id} className="product">
              <summary>
                {!ms.length && src && (
                  <img
                    width="56"
                    height="56"
                    style={{
                      objectFit: "contain",
                      borderRadius: 8,
                      background: "white",
                    }}
                    src={src}
                    alt=""
                  />
                )}
                <span
                  style={{
                    flex: ms.length ? "1 1 100%" : "1 1 200px",
                    minWidth: 0,
                  }}
                >
                  <strong>{i.name}</strong>
                  {ms.length > 0 && (
                    <span
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fit,minmax(min(100%,155px),1fr))",
                        gap: 10,
                        margin: "10px 0",
                      }}
                    >
                      {ms.map((m) => (
                        <span
                          key={m.id}
                          style={{
                            padding: 9,
                            borderRadius: 10,
                            background: "#FFFDFA",
                            color: "#2A1A14",
                            fontSize: 14,
                            overflowWrap: "anywhere",
                            lineHeight: 1.45,
                          }}
                        >
                          {links[m.photo_path] ? (
                            <img
                              tabIndex={0}
                              role="button"
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  e.currentTarget.click();
                                }
                              }}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                const list = ms.filter(
                                  (x) => links[x.photo_path],
                                );
                                Photo({ list, index: list.indexOf(m) });
                              }}
                              src={links[m.photo_path]}
                              alt={[m.name, m.color]
                                .filter(Boolean)
                                .join(" · ")}
                              style={{
                                width: "100%",
                                height: 125,
                                display: "block",
                                objectFit: "contain",
                                borderRadius: 6,
                              }}
                            />
                          ) : (
                            <span
                              style={{
                                height: 125,
                                display: "grid",
                                placeItems: "center",
                                background: "#FFF9F3",
                                color: "#755647",
                              }}
                            >
                              Sem foto
                            </span>
                          )}
                          <b
                            style={{
                              display: "block",
                              fontSize: 16,
                              color: "#004B99",
                              marginTop: 6,
                            }}
                          >
                            {m.name}
                          </b>
                          <span style={{ display: "block" }}>
                            {m.color || "Cor a definir"}
                          </span>
                          <span style={{ display: "block" }}>
                            {Object.entries(m.sizes || {})
                              .map(
                                ([s, n]) =>
                                  (s === "UNICO" ? "U" : s) + ": " + n,
                              )
                              .join(" · ") || "Grade a definir"}
                          </span>
                          <span style={{ display: "block", marginTop: 5 }}>
                            {units(m) || "—"} un. ×{" "}
                            {rate(m, approved || qs[0]) == null
                              ? "A cotar"
                              : money(Number(rate(m, approved || qs[0])))}
                          </span>
                          <b>Total · {subtotal(m, approved || qs[0])}</b>
                          <span className="modeltools">
                            {["Editar", "Duplicar", "Excluir"].map((a, idx) => (
                              <button
                                type="button"
                                disabled={busy}
                                key={a}
                                className={idx === 2 ? "danger" : "secondary"}
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  if (idx === 2)
                                    void archive("budget_item_models", m.id);
                                  else
                                    show(
                                      i.id,
                                      idx
                                        ? {
                                            ...m,
                                            id: null,
                                            photo_path: null,
                                            color: "",
                                            unit_price: rate(
                                              m,
                                              approved || qs[0],
                                            ),
                                          }
                                        : m,
                                    );
                                }}
                              >
                                {a}
                              </button>
                            ))}
                          </span>
                        </span>
                      ))}
                    </span>
                  )}
                  {category} · {qty(i) ?? "—"} {i.unit || "un."} · {qs.length}{" "}
                  {qs.length === 1 ? "cotação" : "cotações"}
                </span>
                <span>
                  {state}
                  {approved && " · " + vendor(approved)}
                </span>
                <b>{value === null ? "A definir" : money(value)}</b>
              </summary>
              <div className="inside">
                <label>
                  Etapa de produção
                  <select
                    value={i.production_stage || ""}
                    onChange={async (e) => {
                      const r = await db
                        .from("budget_items")
                        .update({ production_stage: e.target.value || null })
                        .eq("id", i.id);
                      if (r.error) E(r.error.message);
                      else await load();
                    }}
                  >
                    <option value="">Automática pela cotação</option>
                    {stages.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                {canCreateCategory &&
                  i.production_stage === "Recebido" &&
                  cycle && (
                    <Receive
                      db={db}
                      item={i}
                      cycleId={cycle.id}
                      quantity={qty(i)}
                    />
                  )}
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => void archive("budget_items", i.id)}
                >
                  Excluir item
                </button>
                {tasks.length > 0 && (
                  <section>
                    <h3>Tarefas vinculadas</h3>
                    {tasks.map((t) => (
                      <p key={t.id}>
                        {t.title || t.name} · {t.status}
                      </p>
                    ))}
                  </section>
                )}
                <div className="budget-photo">
                  {links[i.photo_path] || i.photo_url ? (
                    <img
                      src={links[i.photo_path] || i.photo_url}
                      alt={i.name}
                    />
                  ) : (
                    "Foto do produto"
                  )}
                </div>
                <p>Quantidade: {qty(i) ?? "A definir"}</p>
                {ms.length > 0 &&
                  i.quantity != null &&
                  qty(i) !== i.quantity && (
                    <p>
                      Quantidade de referência: {i.quantity}. Confira as grades.
                    </p>
                  )}
                {ms.some(
                  (m) => !units(m) || rate(m, approved || qs[0]) == null,
                ) && (
                  <p>Total parcial. Complete as grades e preços dos modelos.</p>
                )}
                <strong>
                  Total do item: {value == null ? "A definir" : money(value)}
                </strong>

                <p>{i.description}</p>
                {links[i.attachment_path] && (
                  <p>
                    <a
                      href={links[i.attachment_path]}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {i.attachment_name || "Abrir anexo"}
                    </a>
                  </p>
                )}
                <button
                  className="secondary"
                  onClick={() => {
                    I(i.id);
                    M("edit-item");
                  }}
                >
                  Editar item / foto
                </button>
                <button
                  className="secondary"
                  onClick={() => {
                    I(i.id);
                    M("quantity");
                  }}
                >
                  {ms.length
                    ? "Editar quantidade de referência"
                    : "Editar quantidade"}
                </button>
                <details className="item-subsection" open>
                  <summary>Modelos e tamanhos</summary>
                  <button
                    onClick={() => {
                      I(i.id);
                      SM(null);
                      M("model");
                    }}
                  >
                    + Modelo
                  </button>
                  {ms.map((m) => (
                    <div className="budget-model" key={m.id}>
                      <strong>{m.name}</strong>
                      <form
                        className="gradeQuick"
                        key={JSON.stringify(m.sizes)}
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget),
                            grade = Object.fromEntries(
                              sizes
                                .filter((x) => Number(f.get(x)) > 0)
                                .map((x) => [x, Number(f.get(x))]),
                            );
                          if (grade.UNICO && Object.keys(grade).length > 1)
                            return alert("Use tamanho único ou grade.");
                          B(true);
                          const res = await db
                            .from("budget_item_models")
                            .update({ sizes: grade })
                            .eq("id", m.id)
                            .select("id")
                            .single();
                          if (res.error) alert(res.error.message);
                          else await load();
                          B(false);
                        }}
                      >
                        {sizes.map((x) => (
                          <label key={x}>
                            {x === "UNICO" ? "U" : x}
                            <input
                              name={x}
                              type="number"
                              min="0"
                              step="1"
                              defaultValue={m.sizes?.[x] ?? ""}
                            />
                          </label>
                        ))}
                        <button disabled={busy}>Salvar grade</button>
                      </form>
                      {links[m.photo_path] && (
                        <img
                          src={links[m.photo_path]}
                          alt={m.name}
                          style={{
                            display: "block",
                            maxWidth: "100%",
                            maxHeight: 180,
                            objectFit: "contain",
                          }}
                        />
                      )}
                      <p>{m.specification}</p>
                      <p>
                        {Object.entries(m.sizes || {})
                          .map(([s, n]) => `${s === "UNICO" ? "U" : s}: ${n}`)
                          .join(" · ") || "Sem grade"}
                      </p>
                      {modelLine(m, approved || qs[0])}{" "}
                      <button
                        className="secondary"
                        onClick={() => {
                          I(i.id);
                          SM(m);
                          M("model");
                        }}
                      >
                        Editar
                      </button>
                      <button
                        className="danger"
                        disabled={busy}
                        onClick={() => void archive("budget_item_models", m.id)}
                      >
                        Excluir
                      </button>
                    </div>
                  ))}
                  <p>
                    Total planejado:{" "}
                    {ms.reduce(
                      (a, m) =>
                        a +
                        Object.values(m.sizes || {}).reduce<number>(
                          (b, n) => b + Number(n),
                          0,
                        ),
                      0,
                    )}
                  </p>
                  {item === i.id && mode === "model" && editor()}
                </details>
                <details className="item-subsection quotes" open>
                  <summary>Cotações</summary>
                  {qs.length > 0 && (
                    <div style={{ overflowX: "auto" }}>
                      <table>
                        <thead>
                          <tr>
                            {[
                              "Fornecedor",
                              "Unitário",
                              "Frete",
                              "Total",
                              "Entrega",
                              "Ações",
                            ].map((h) => (
                              <th key={h}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {qs.map((q) => (
                            <tr
                              key={q.id}
                              className={approved === q ? "active" : ""}
                            >
                              <td>
                                {vendor(q)}
                                {qs.length > 1 &&
                                  qty(i) != null &&
                                  ms.every(
                                    (m) => units(m) && rate(m, q) != null,
                                  ) &&
                                  amount(i, q) ===
                                    Math.min(
                                      ...qs
                                        .filter((x) =>
                                          ms.every((m) => rate(m, x) != null),
                                        )
                                        .map((x) => amount(i, x)),
                                    ) && <b> · Menor total</b>}
                                {q.delivery_date &&
                                  qs.length > 1 &&
                                  q.delivery_date ===
                                    qs
                                      .map((x) => x.delivery_date)
                                      .filter(Boolean)
                                      .sort()[0] && <b> · Primeira entrega</b>}
                                {links[q.attachment_path] && (
                                  <a
                                    href={links[q.attachment_path]}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    {" "}
                                    · Anexo
                                  </a>
                                )}
                              </td>
                              <td>
                                {ms.length
                                  ? ms.map((m) => {
                                      const rates = qs
                                        .map((x) => rate(m, x))
                                        .filter((x) => x != null)
                                        .map(Number);
                                      return (
                                        <div key={m.id}>
                                          {modelLine(m, q)}
                                          {rates.length > 1 &&
                                            rate(m, q) != null &&
                                            Number(rate(m, q)) ===
                                              Math.min(...rates) && (
                                              <small>
                                                Menor preço · economia de{" "}
                                                {money(
                                                  (Math.max(...rates) -
                                                    Math.min(...rates)) *
                                                    units(m),
                                                )}
                                              </small>
                                            )}
                                        </div>
                                      );
                                    })
                                  : money(q.unit_price)}
                              </td>
                              <td>{money(q.shipping_cost || 0)}</td>
                              <td>
                                <b>
                                  {!complete(i, q)
                                    ? "Preço pendente"
                                    : qty(i) == null
                                      ? "—"
                                      : money(amount(i, q))}
                                </b>
                              </td>
                              <td>
                                {q.delivery_date
                                  ?.split("-")
                                  .reverse()
                                  .join("/") || "—"}
                              </td>
                              <td>
                                <button
                                  disabled={
                                    busy || approved === q || !complete(i, q)
                                  }
                                  onClick={() => void choose(i.id, q.id)}
                                >
                                  {approved === q ? "Aprovada" : "Aprovar"}
                                </button>
                                <button
                                  className="secondary"
                                  onClick={() => {
                                    I(i.id);
                                    SQ(q);
                                    M("quote");
                                  }}
                                >
                                  Editar
                                </button>
                                <button
                                  className="danger"
                                  disabled={busy}
                                  onClick={() => void archive("quotes", q.id)}
                                >
                                  Excluir
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <button
                    onClick={() => {
                      I(i.id);
                      SQ(null);
                      M("quote");
                    }}
                  >
                    + Cotação
                  </button>
                  {item === i.id && mode === "quote" && editor()}
                </details>
                {item === i.id &&
                  ["quantity", "edit-item"].includes(mode) &&
                  editor()}
              </div>
            </details>
          );
        })}
      {cat && (
        <details>
          <summary>Composição e tipos de kit</summary>
          {(() => {
            const required = items.filter((i) => !/opcional/i.test(i.name)),
              optional = items.filter((i) => /opcional/i.test(i.name));
            const price = (i: Row, id?: string) => {
              const ms = listModels(i),
                m = ms.find((x) => x.id === id);
              const qs = (data.quotes || []).filter(
                (q) => q.budget_item_id === i.id && q.unit_price != null,
              );
              const chosenQ = qs.find((q) => q.id === chosen[i.id]);
              const unit = (model?: Row) => {
                const prices = (chosenQ ? [chosenQ] : qs).map((q) =>
                  model ? rate(model, q) : Number(q.unit_price),
                );
                return prices.length
                  ? prices.some((x) => x != null)
                    ? Math.min(...prices.filter((x) => x != null).map(Number))
                    : null
                  : (model?.unit_price ?? null);
              };
              if (m || !ms.length) return unit(m);
              const values = ms.map((x) => unit(x));
              return values.every((x) => x === values[0]) ? values[0] : null;
            };
            const total = (rows: Row[], selection?: Record<string, string>) =>
              rows.reduce((n, i) => n + (price(i, selection?.[i.id]) ?? 0), 0);

            const missing = required.filter((i) => price(i) === null);
            return (
              <>
                <details
                  open
                  className="editor"
                  style={{
                    marginBottom: 16,
                    width: "100%",
                    maxWidth: "none",
                    boxSizing: "border-box",
                  }}
                >
                  <summary style={{ cursor: "pointer" }}>
                    <h2
                      style={{
                        background: "#071D60",
                        color: "#FFC801",
                        padding: 10,
                        textAlign: "center",
                        borderRadius: 6,
                      }}
                    >
                      {cats.find((c) => c.id === cat)?.name?.toLowerCase() ===
                      "kit"
                        ? "KIT GERAL"
                        : cats.find((c) => c.id === cat)?.name}
                    </h2>
                  </summary>
                  <strong style={{ fontSize: 28 }}>
                    {money(total(required))}
                  </strong>
                  <p>
                    {missing.length
                      ? "Subtotal parcial — faltam " +
                        missing.map((i) => i.name).join(", ")
                      : "Um exemplar de cada item obrigatório"}
                  </p>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit,minmax(100px,1fr))",
                      gap: 12,
                      margin: "12px 0",
                    }}
                  >
                    {items.map((i) => {
                      const src =
                        links[i.photo_path] ||
                        i.photo_url ||
                        (data.budget_item_models || [])
                          .filter((m) => m.budget_item_id === i.id)
                          .map((m) => links[m.photo_path])
                          .find(Boolean);
                      return (
                        <div
                          key={i.id}
                          style={{
                            minWidth: 0,
                            padding: 8,
                            border: "1px solid #E6D3C3",
                            borderRadius: 8,
                          }}
                        >
                          {src ? (
                            <img
                              src={src}
                              alt={i.name}
                              style={{
                                width: "100%",
                                height: 76,
                                objectFit: "contain",
                                borderRadius: 6,
                              }}
                            />
                          ) : (
                            <div
                              style={{
                                height: 76,
                                display: "grid",
                                placeItems: "center",
                                background: "#FFF9F3",
                                borderRadius: 6,
                                fontSize: 12,
                              }}
                            >
                              Sem foto
                            </div>
                          )}
                          <strong
                            style={{
                              display: "block",
                              overflowWrap: "anywhere",
                            }}
                          >
                            {i.name}
                          </strong>
                          <small>
                            {price(i) === null ? "A cotar" : money(price(i)!)}
                          </small>
                        </div>
                      );
                    })}
                  </div>
                  {optional.length > 0 && (
                    <p>
                      Com opcionais: <strong>{money(total(items))}</strong>
                      {items.some((i) => price(i) === null) ? " (parcial)" : ""}
                    </p>
                  )}
                  <small>
                    Cotação selecionada ou menor valor unitário disponível. Sem
                    frete.
                  </small>
                </details>
                <section
                  className="kit-types-layout"
                  style={{ width: "100%", marginBottom: 16 }}
                >
                  <details style={{ marginBottom: 12 }}>
                    <summary
                      style={{
                        display: "inline-block",
                        cursor: "pointer",
                        background: "#071D60",
                        color: "#FFC801",
                        padding: "10px 16px",
                        borderRadius: 6,
                        fontWeight: 700,
                      }}
                    >
                      + Criar tipo de kit
                    </summary>
                    <h2>Tipos de Kit</h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!kitName.trim() || !kitIds.length) return;
                        saveTypes([
                          ...kitTypes.filter((k) => k.id !== editingKit),
                          {
                            id: editingKit || crypto.randomUUID(),
                            categoryId: cat,
                            name: kitName.trim(),
                            ids: kitIds,
                            models: Object.fromEntries(
                              Object.entries(kitModels).filter(([id]) =>
                                kitIds.includes(id),
                              ),
                            ),
                          },
                        ]);
                        EK("");
                        KN("");
                        KI([]);
                        KM({});
                      }}
                    >
                      <label>
                        Nome do kit
                        <input
                          required
                          value={kitName}
                          onChange={(e) => KN(e.target.value)}
                        />
                      </label>
                      <div
                        style={{ display: "flex", flexWrap: "wrap", gap: 12 }}
                      >
                        {items.map((i) => (
                          <label key={i.id}>
                            <input
                              type="checkbox"
                              checked={kitIds.includes(i.id)}
                              onChange={(e) =>
                                KI((v) =>
                                  e.target.checked
                                    ? [...v, i.id]
                                    : v.filter((id) => id !== i.id),
                                )
                              }
                            />
                            {i.name}
                            {kitIds.includes(i.id) &&
                              (data.budget_item_models || []).some(
                                (m) => m.budget_item_id === i.id,
                              ) && (
                                <select
                                  aria-label={"Modelo de " + i.name}
                                  value={kitModels[i.id] || ""}
                                  onChange={(e) =>
                                    KM((v) => ({
                                      ...v,
                                      [i.id]: e.target.value,
                                    }))
                                  }
                                >
                                  <option value="">Qualquer modelo</option>
                                  {(data.budget_item_models || [])
                                    .filter((m) => m.budget_item_id === i.id)
                                    .map((m) => (
                                      <option key={m.id} value={m.id}>
                                        {m.name}
                                      </option>
                                    ))}
                                </select>
                              )}
                          </label>
                        ))}
                      </div>
                      <p>
                        Valor:{" "}
                        {money(
                          total(
                            items.filter((i) => kitIds.includes(i.id)),
                            kitModels,
                          ),
                        )}
                        {items.some(
                          (i) =>
                            kitIds.includes(i.id) &&
                            price(i, kitModels[i.id]) === null,
                        )
                          ? " (parcial)"
                          : ""}
                      </p>
                      <button disabled={!kitName.trim() || !kitIds.length}>
                        Salvar tipo de kit
                      </button>
                    </form>
                  </details>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit,minmax(min(100%,320px),1fr))",
                      gap: 16,
                    }}
                  >
                    {kitTypes
                      .filter(
                        (k) =>
                          k.categoryId === cat ||
                          (!k.categoryId &&
                            k.ids.some((id) => items.some((i) => i.id === id))),
                      )
                      .map((k) => {
                        const rows = items.filter((i) => k.ids.includes(i.id));
                        return (
                          <details
                            open
                            key={k.id}
                            className="editor"
                            style={{
                              marginTop: 0,
                              width: "100%",
                              maxWidth: "none",
                              boxSizing: "border-box",
                              padding: 16,
                              border: "1px solid #E6D3C3",
                              borderRadius: 12,
                            }}
                          >
                            <summary style={{ cursor: "pointer" }}>
                              <h2
                                style={{
                                  background: "#071D60",
                                  color: "#FFC801",
                                  padding: 10,
                                  textAlign: "center",
                                  borderRadius: 6,
                                }}
                              >
                                {k.name}
                              </h2>
                            </summary>
                            <strong style={{ fontSize: 28 }}>
                              {money(total(rows, k.models))} por kit
                            </strong>
                            <label>
                              Quantidade de kits
                              <input
                                type="number"
                                min="1"
                                step="1"
                                value={count[k.id] ?? 1}
                                onChange={(e) =>
                                  Count({
                                    ...count,
                                    [k.id]: Math.max(
                                      1,
                                      Math.floor(Number(e.target.value)),
                                    ),
                                  })
                                }
                              />
                            </label>
                            <p>
                              Produção ·{" "}
                              {money(
                                total(rows, k.models) * (count[k.id] ?? 1),
                              )}
                            </p>
                            {(rows.length !== k.ids.length ||
                              rows.some(
                                (i) => price(i, k.models?.[i.id]) === null,
                              )) && <small> · Valor parcial</small>}
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns:
                                  "repeat(auto-fit,minmax(100px,1fr))",
                                gap: 12,
                                margin: "12px 0",
                              }}
                            >
                              {rows.map((i) => {
                                const m = (data.budget_item_models || []).find(
                                  (m) =>
                                    m.id === k.models?.[i.id] &&
                                    m.budget_item_id === i.id,
                                );
                                const src =
                                  links[m?.photo_path] ||
                                  links[i.photo_path] ||
                                  i.photo_url;
                                return (
                                  <div
                                    key={i.id}
                                    style={{
                                      minWidth: 0,
                                      padding: 8,
                                      border: "1px solid #E6D3C3",
                                      borderRadius: 8,
                                    }}
                                  >
                                    {src ? (
                                      <img
                                        src={src}
                                        alt={m?.name || i.name}
                                        style={{
                                          width: "100%",
                                          height: 76,
                                          objectFit: "contain",
                                        }}
                                      />
                                    ) : (
                                      <div
                                        style={{
                                          height: 76,
                                          display: "grid",
                                          placeItems: "center",
                                        }}
                                      >
                                        Sem foto
                                      </div>
                                    )}
                                    <strong style={{ display: "block" }}>
                                      {i.name}
                                      {m
                                        ? " · " + m.name
                                        : k.models?.[i.id]
                                          ? " · Modelo indisponível"
                                          : ""}
                                    </strong>
                                    <small>
                                      {price(i, k.models?.[i.id]) === null
                                        ? "A cotar"
                                        : money(price(i, k.models?.[i.id])!)}
                                    </small>
                                  </div>
                                );
                              })}
                            </div>
                            <button
                              type="button"
                              className="secondary"
                              onClick={() => {
                                EK(k.id);
                                KN(k.name);
                                KI(k.ids);
                                KM(k.models || {});
                                document
                                  .querySelector<HTMLDetailsElement>(
                                    ".kit-types-layout details",
                                  )
                                  ?.setAttribute("open", "");
                              }}
                            >
                              Editar / adicionar itens
                            </button>
                            <button
                              type="button"
                              className="danger"
                              onClick={() => {
                                if (window.confirm("Excluir tipo de kit?"))
                                  saveTypes(
                                    kitTypes.filter((t) => t.id !== k.id),
                                  );
                              }}
                            >
                              Excluir
                            </button>
                          </details>
                        );
                      })}
                  </div>
                </section>
              </>
            );
          })()}
        </details>
      )}
      <div className="balance">
        <span>
          {ok.length} de {visible.length} itens aprovados
        </span>
        <span>Total aprovado · {money(sum(ok))}</span>
      </div>
    </div>
  );
}
function money(n: number) {
  return Number(n).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function Receive({
  db,
  item,
  cycleId,
  quantity,
}: {
  db: SupabaseClient;
  item: Row;
  cycleId: string;
  quantity: number | null;
}) {
  const [skus, S] = useState<Row[]>([]),
    [posted, P] = useState<number | null>(null),
    [busy, B] = useState(false),
    [error, E] = useState("");
  const reason = "Recebimento · " + item.id;
  async function load() {
    const [stock, history] = await Promise.all([
      db
        .from("v_stock_balance")
        .select("variant_id,sku,product_name,color,size"),
      db
        .from("stock_movements")
        .select("quantity")
        .eq("reason", reason)
        .eq("cycle_id", cycleId),
    ]);
    if (stock.error || history.error) {
      E(stock.error?.message || history.error?.message || "");
      return;
    }
    S(stock.data || []);
    P((history.data || []).reduce((a, x) => a + Number(x.quantity), 0));
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <details className="hubbox">
      <summary>
        Entrada no estoque · {posted ?? "—"} de {quantity ?? "—"} un.
      </summary>
      {error && <p role="alert">{error}</p>}
      {quantity && posted != null && posted < quantity ? (
        <form
          className="controls"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            if (
              !confirm(
                "Registrar " +
                  f.get("units") +
                  " unidades de " +
                  item.name +
                  " no estoque selecionado?",
              )
            )
              return;
            B(true);
            const x = await db
              .from("stock_movements")
              .insert({
                variant_id: f.get("variant"),
                cycle_id: cycleId,
                reason,
                movement_type: "entrada",
                quantity: Number(f.get("units")),
              });
            if (x.error) E(x.error.message);
            else await load();
            B(false);
          }}
        >
          <select name="variant" required>
            <option value="">Escolha a variação</option>
            {skus.map((v) => (
              <option key={v.variant_id} value={v.variant_id}>
                {[v.sku, v.product_name, v.color, v.size]
                  .filter(Boolean)
                  .join(" · ")}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="1"
            step="1"
            required
            name="units"
            aria-label="Unidades recebidas"
            max={quantity - posted}
          />
          <button disabled={busy}>Registrar entrada</button>
        </form>
      ) : (
        <p>
          {!quantity
            ? "Defina as quantidades do item."
            : posted === null
              ? "Carregando…"
              : "Entrada registrada."}
        </p>
      )}
    </details>
  );
}
