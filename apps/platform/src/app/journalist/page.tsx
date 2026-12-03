"use client";
import {
  Alert, api, ApiError, fmtDate, fmtMoney, MEMBERSHIP_TONE, PURCHASE_TONE, RequireRole, STATUS_LABEL, StatusBadge, useAuth,
  type Content, type ContentStatus, type Membership, type Paginated, type PersonCard, type Purchase,
} from "@pulse/shared";
import { useCallback, useEffect, useState } from "react";

/** Баталгаажуулалт: зөвхөн баталгаажсан сэтгүүлч мэдээ шалгалтад илгээнэ. */
function VerificationBanner() {
  const { user } = useAuth();
  const [requested, setRequested] = useState(user?.verification_requested_at ?? null); const [err, setErr] = useState("");
  if (!user || user.is_verified) return null;
  async function request() {
    try { setRequested((await api<{ verification_requested_at: string }>("/auth/request-verification/", { method: "POST" })).verification_requested_at); }
    catch (x) { setErr(x instanceof ApiError ? x.message : "Илгээж чадсангүй."); }
  }
  return (
    <div className="alert info banner">
      <div><b>Бүртгэл баталгаажаагүй.</b> Илгээхийн өмнө баталгаажуулна уу.{err && <div className="error">{err}</div>}</div>
      {requested ? <span className="badge amber">Хүсэлт илгээсэн · {fmtDate(requested)}</span>
        : <button className="btn sm" onClick={request}>Баталгаажуулалт хүсэх</button>}
    </div>
  );
}

/** Редакцад нэгдэх: хүсэлт → редакц батална → мэдээгээ редакцаар дамжуулж илгээнэ. */
function NewsroomCard() {
  const [mine, setMine] = useState<Membership[]>([]); const [all, setAll] = useState<PersonCard[]>([]);
  const [pick, setPick] = useState(""); const [message, setMessage] = useState(""); const [err, setErr] = useState("");
  const load = useCallback(() => api<Membership[]>("/memberships/").then(setMine).catch(() => {}), []);
  useEffect(() => { load(); api<PersonCard[]>("/newsrooms/", { auth: false }).then(setAll).catch(() => {}); }, [load]);
  const taken = new Set(mine.filter((m) => m.status === "active" || m.status === "pending").map((m) => m.newsroom.id));
  async function join() {
    setErr("");
    try { await api("/memberships/", { method: "POST", body: { newsroom: Number(pick), message } }); setPick(""); setMessage(""); load(); }
    catch (x) { setErr(x instanceof ApiError ? x.message : "Илгээж чадсангүй."); }
  }
  async function leave(id: number) { if (window.confirm("Редакцаас гарах уу?")) { await api(`/memberships/${id}/end/`, { method: "POST" }); load(); } }
  return (
    <div className="card">
      <h3>🏢 Миний редакц</h3>
      {mine.filter((m) => m.status !== "left").map((m) => (
        <div key={m.id} className="row spread review">
          <div><a href={`/newsrooms/${m.newsroom.id}`}><b>{m.newsroom.name}</b></a> <span className={`badge ${MEMBERSHIP_TONE[m.status]}`}>{m.status_label}</span></div>
          {(m.status === "active" || m.status === "pending") && <button className="btn ghost sm" onClick={() => leave(m.id)}>{m.status === "active" ? "Гарах" : "Цуцлах"}</button>}
        </div>
      ))}
      <div className="row" style={{ marginTop: 10 }}>
        <select value={pick} onChange={(e) => setPick(e.target.value)} style={{ flex: 1, minWidth: 160 }}>
          <option value="">Редакц сонгох…</option>
          {all.filter((n) => !taken.has(n.id)).map((n) => <option key={n.id} value={n.id}>{n.name}{n.is_verified ? " ✓" : ""}</option>)}
        </select>
        <input placeholder="Товч танилцуулга (заавал биш)" value={message} onChange={(e) => setMessage(e.target.value)} style={{ flex: 2, minWidth: 160 }} />
        <button className="btn sm" disabled={!pick} onClick={join}>Нэгдэх хүсэлт</button>
      </div>
      {err && <Alert>{err}</Alert>}
    </div>
  );
}

function Sales() {
  const [items, setItems] = useState<Purchase[]>([]);
  useEffect(() => { api<Purchase[]>("/purchases/").then(setItems).catch(() => {}); }, []);
  if (!items.length) return null;
  const paid = items.filter((p) => p.status === "paid").reduce((s, p) => s + p.author_net, 0);
  return (
    <div className="card"><div className="row spread"><h3>💳 Борлуулалт (ДЕМО)</h3><b>{fmtMoney(paid)}</b></div>
      {items.map((p) => <div key={p.id} className="row spread review"><div><a href={`/news/${p.content.id}`}>{p.content.title}</a>
        <div className="muted">{p.buyer.name} · {fmtDate(p.created_at)}</div></div>
        <span className={`badge ${PURCHASE_TONE[p.status]}`}>{p.status_label} · танд {fmtMoney(p.author_net)}</span></div>)}
      <small className="muted">НӨАТ, шимтгэл хассан дүн.</small></div>
  );
}

export default function MyContent() {
  const [items, setItems] = useState<Content[]>([]); const [loaded, setLoaded] = useState(false);
  const [sum, setSum] = useState<Record<string, number> | null>(null); const [filter, setFilter] = useState("");
  const [sel, setSel] = useState<number[]>([]); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const loadSum = () => api<Record<string, number>>("/content/summary/").then(setSum).catch(() => {});
  const loadItems = useCallback(() => api<Paginated<Content>>(`/content/${filter ? `?status=${filter}` : ""}`).then((d) => setItems(d.results)).finally(() => setLoaded(true)), [filter]);
  useEffect(() => { loadSum(); }, []);
  useEffect(() => { setSel([]); loadItems(); }, [loadItems]);
  const all = items.length > 0 && sel.length === items.length;
  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const picked = items.filter((c) => sel.includes(c.id));
  const sendable = picked.filter((c) => c.status === "draft" || c.status === "changes_requested");
  const deletable = picked.filter((c) => c.status === "draft");
  /** Сонгосон контент дээр нэг үйлдлийг дараалан хийнэ; амжилтгүйг тоолж мэдэгдэнэ. */
  async function bulk(list: Content[], run: (c: Content) => Promise<unknown>, label: string) {
    setBusy(true); setMsg(""); let ok = 0; const bad: string[] = [];
    for (const c of list) { try { await run(c); ok++; } catch (x) { bad.push(`«${c.title || c.id}»: ${x instanceof ApiError ? x.message : "алдаа"}`); } }
    setMsg(`${label}: ${ok} амжилттай${bad.length ? ` · ${bad.length} амжилтгүй — ${bad.join("; ")}` : ""}`);
    setSel([]); setBusy(false); loadItems(); loadSum();
  }
  return (
    <RequireRole roles={["journalist"]}><div className="dash">
      <div className="page-head"><h1>Миний мэдээ</h1><a className="btn" href="/journalist/new">+ Мэдээ байршуулах</a></div>
      <VerificationBanner />
      {sum && (
        <div className="kpis">
          <div className="card kpi-card"><div className="muted">Нийт</div><div className="stat">{sum.total}</div></div>
          <div className="card kpi-card"><div className="muted">Шалгалтад</div><div className="stat">{sum.under_review ?? 0}</div></div>
          <div className="card kpi-card"><div className="muted">Засвар хэрэгтэй</div><div className="stat">{sum.changes_requested ?? 0}</div></div>
          <div className="card kpi-card"><div className="muted">Нийтлэгдсэн</div><div className="stat">{sum.published ?? 0}</div></div>
          <div className="card kpi-card"><div className="muted">Нийт хандалт</div><div className="stat">{(sum.views ?? 0).toLocaleString()}</div></div>
        </div>
      )}
      <div className="g-2"><NewsroomCard /><Sales /></div>
      {sum && (
        <div className="pill-row" style={{ margin: "12px 0" }}>
          <button className={`pill ${filter === "" ? "on" : ""}`} onClick={() => setFilter("")}>Бүгд {sum.total}</button>
          {(Object.keys(STATUS_LABEL) as ContentStatus[]).map((k) => <button key={k} className={`pill ${filter === k ? "on" : ""}`} onClick={() => setFilter(k)}>{STATUS_LABEL[k]} {sum[k] ?? 0}</button>)}
        </div>
      )}
      {items.length > 0 && (
        <div className="card row spread">
          <label className="check-row" style={{ margin: 0 }}>
            <input type="checkbox" checked={all} ref={(el) => { if (el) el.indeterminate = sel.length > 0 && !all; }}
              onChange={() => setSel(all ? [] : items.map((c) => c.id))} /> Бүгдийг сонгох {sel.length > 0 && <span className="muted">({sel.length})</span>}
          </label>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn sm" disabled={busy || !sendable.length}
              onClick={() => bulk(sendable, (c) => api(`/content/${c.id}/submit/`, { method: "POST" }), "Шалгалтад илгээсэн")}>Шалгалтад илгээх ({sendable.length})</button>
            <button className="btn ghost sm" disabled={busy || !deletable.length}
              onClick={() => window.confirm(`${deletable.length} ноорог устгах уу?`) && bulk(deletable, (c) => api(`/content/${c.id}/`, { method: "DELETE" }), "Устгасан")}>Ноорог устгах ({deletable.length})</button>
          </div>
        </div>
      )}
      {msg && <Alert tone="ok">{msg}</Alert>}
      {loaded && items.length === 0 && <p className="muted">Мэдээ алга. Эхний мэдээгээ байршуулаарай.</p>}
      {items.map((c) => (
        <div key={c.id} className="card row spread" style={{ alignItems: "flex-start" }}>
          <input type="checkbox" checked={sel.includes(c.id)} onChange={() => toggle(c.id)} style={{ marginTop: 4 }} aria-label="Сонгох" />
          <a href={`/journalist/${c.id}`} style={{ color: "inherit", flex: 1, textDecoration: "none" }}>
            <b>{c.title || "(гарчиггүй)"}</b><div className="muted">{c.province_name} · {fmtDate(c.created_at)}{c.newsroom_name ? ` · 🏢 ${c.newsroom_name}` : ""}{c.price ? ` · ${fmtMoney(c.price)}` : ""}</div>
            {c.status === "changes_requested" && <div className="error">Редакторын тайлбар: {c.review_reason}</div>}</a>
          <div style={{ textAlign: "right" }}><StatusBadge status={c.status} />
            {c.status === "published" && <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>👁 {(c.views ?? 0).toLocaleString()} хандалт</div>}</div>
        </div>
      ))}
    </div></RequireRole>
  );
}
