"use client";
import { api, PLEDGE_LABEL, Progress, type Pledge, type PledgeStats, type PledgeStatus, type Politician } from "@pulse/shared";
import { useEffect, useMemo, useState } from "react";
import Hemicycle, { attendanceTone } from "@/components/Hemicycle";

const PARTY_LIST = "PROPORTIONAL";

/** Гишүүний амлалтын товч төлөв: амлалтгүй бол «Мэдээлэл байхгүй». */
function MemberRow({ p, progress }: { p: Politician; progress: number | null }) {
  const s = p.stats;
  return (
    <a href={`/pledges/${p.id}`} className="member" style={{ padding: "12px 0", borderTop: "1px solid var(--line)", color: "inherit", textDecoration: "none" }}>
      {p.photo_url ? <img src={p.photo_url} alt={p.name} loading="lazy" /> : <span className="avatar">{p.name.slice(0, 2)}</span>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="row spread" style={{ gap: 8 }}>
          <b>{p.name}</b>
          <span className="row" style={{ gap: 6 }}>
            {p.activity?.attendance?.percentage != null && <span className="badge" style={{ color: attendanceTone(p.activity.attendance.percentage), background: "var(--gray-bg)" }}>Ирц {p.activity.attendance.percentage}%</span>}
            {s.total ? <span className="badge green">{s.total} амлалт</span> : <span className="badge gray">Амлалт: мэдээлэл байхгүй</span>}
          </span>
        </div>
        <div className="muted" style={{ fontSize: 13 }}>{p.position} · {p.party || "—"}{p.votes ? ` · ${p.votes.toLocaleString()} санал` : ""}</div>
        {s.total ? (
          <div style={{ marginTop: 6 }}>
            <div className="row" style={{ gap: 8 }}><div style={{ flex: 1 }}><Progress value={progress ?? 0} /></div><small><b>{progress ?? 0}%</b> явц</small></div>
            <small className="muted">
              {(["fulfilled", "in_progress", "not_fulfilled"] as PledgeStatus[]).map((k) => `${PLEDGE_LABEL[k]} ${s.counts[k] ?? 0}`).join(" · ")}
              {s.counts.insufficient ? ` · ${PLEDGE_LABEL.insufficient} ${s.counts.insufficient}` : ""}
            </small>
          </div>
        ) : <small className="muted">Энэ гишүүний мөрийн хөтөлбөр, амлалт Pulse.mn-д хараахан бүртгэгдээгүй.</small>}
      </div>
    </a>
  );
}

export default function PledgesPage() {
  const [pols, setPols] = useState<Politician[]>([]); const [pledges, setPledges] = useState<Pledge[]>([]);
  const [sum, setSum] = useState<{ overall: PledgeStats } | null>(null); const [loaded, setLoaded] = useState(false);
  const [con, setCon] = useState(""); const [q, setQ] = useState(""); const [only, setOnly] = useState("");
  useEffect(() => {
    Promise.all([
      api<Politician[]>("/pledges/politicians/?parliament=1", { auth: false }).then(setPols),
      api<Pledge[]>("/pledges/?parliament=1", { auth: false }).then(setPledges),
      api<{ overall: PledgeStats }>("/pledges/summary/?parliament=1", { auth: false }).then(setSum),
    ]).catch(() => {}).finally(() => setLoaded(true));
  }, []);

  // Гишүүн бүрийн дундаж явц (амлалтуудын явцын дундаж)
  const progress = useMemo(() => {
    const m: Record<number, number[]> = {};
    pledges.forEach((x) => (m[x.politician] = [...(m[x.politician] ?? []), x.progress]));
    return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, Math.round(v.reduce((a, b) => a + b, 0) / v.length)]));
  }, [pledges]);

  const shown = pols.filter((p) => (!q || `${p.name} ${p.party} ${p.constituency_name}`.toLowerCase().includes(q.toLowerCase()))
    && (!only || (only === "with" ? p.stats.total > 0 : p.stats.total === 0)));

  // Тойрог бүрээр бүлэглэх; намын жагсаалтаар сонгогдсон гишүүд тусдаа
  const groups = useMemo(() => {
    const g = new Map<string, { title: string; sub: string; items: Politician[] }>();
    for (const p of shown) {
      const key = p.election_system === PARTY_LIST || !p.constituency_number ? "party" : String(p.constituency_number);
      if (con && key !== con) continue;
      if (!g.has(key)) g.set(key, key === "party"
        ? { title: "Намын жагсаалтаар сонгогдсон гишүүд", sub: "Тойроггүй, улсын хэмжээнд", items: [] }
        : { title: `${p.constituency_number}-р тойрог`, sub: p.constituency_name || "", items: [] });
      g.get(key)!.items.push(p);
    }
    return [...g.entries()].sort((a, b) => (a[0] === "party" ? 1 : b[0] === "party" ? -1 : +a[0] - +b[0]));
  }, [shown, con]);

  const constituencies = useMemo(() => {
    const m = new Map<number, string>();
    pols.forEach((p) => p.constituency_number && p.election_system !== PARTY_LIST && m.set(p.constituency_number, p.constituency_name ?? ""));
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [pols]);
  const withPledges = pols.filter((p) => p.stats.total > 0).length;

  return (
    <>
      <h1>Амлалтын хяналт</h1>
      <p className="muted">Улсын Их Хурлын гишүүд тойрог бүрээр. Мэдээллийн эх сурвалж: <a href="https://parliament.mn" target="_blank" rel="noreferrer">parliament.mn</a>.
        Амлалт бүрийн биелэлтийг нотлох баримт, иргэдийн баталгаажсан зургаар хянана.</p>

      <Hemicycle members={pols} />

      <div className="kpis">
        <div className="card kpi-card"><div className="muted">УИХ-ын гишүүн</div><div className="stat">{pols.length}</div></div>
        <div className="card kpi-card"><div className="muted">Амлалт бүртгэгдсэн</div><div className="stat">{withPledges}</div></div>
        <div className="card kpi-card"><div className="muted">Мэдээлэл байхгүй</div><div className="stat">{pols.length - withPledges}</div></div>
        <div className="card kpi-card"><div className="muted">Нийт амлалт</div><div className="stat">{pledges.length}</div></div>
      </div>
      {sum && pledges.length > 0 && (
        <div className="card"><b>Биелэлт:</b>{" "}
          {(["fulfilled", "in_progress", "not_fulfilled"] as PledgeStatus[]).map((k) => `${PLEDGE_LABEL[k]} ${sum.overall.percent[k] ?? 0}%`).join(" · ")}
          <div><small className="muted">{sum.overall.method}</small></div></div>
      )}

      <div className="card row" style={{ flexWrap: "wrap" }}>
        <select value={con} onChange={(e) => setCon(e.target.value)} aria-label="Тойрог">
          <option value="">Бүх тойрог</option>
          {constituencies.map(([n, name]) => <option key={n} value={n}>{n}-р тойрог · {name}</option>)}
          <option value="party">Намын жагсаалтаар</option>
        </select>
        <select value={only} onChange={(e) => setOnly(e.target.value)} aria-label="Амлалт">
          <option value="">Бүх гишүүн</option><option value="with">Амлалт бүртгэгдсэн</option><option value="without">Мэдээлэл байхгүй</option>
        </select>
        <input placeholder="Гишүүн, нам, тойрог хайх…" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
      </div>

      {!loaded && <p className="muted">Ачаалж байна…</p>}
      {loaded && groups.length === 0 && <p className="muted">Илэрц олдсонгүй.</p>}
      <div className="grid g-2">
        {groups.map(([key, g]) => (
          <section key={key} className="card" style={{ margin: 0 }}>
            <div className="row spread"><h3 style={{ margin: 0 }}>{g.title}</h3><small className="muted">{g.items.length} гишүүн</small></div>
            <div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>{g.sub}</div>
            {g.items.map((p) => <MemberRow key={p.id} p={p} progress={progress[p.id] ?? null} />)}
          </section>
        ))}
      </div>
    </>
  );
}
