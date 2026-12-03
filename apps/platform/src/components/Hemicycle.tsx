"use client";
import type { Politician } from "@pulse/shared";
import { useMemo, useState } from "react";

/** Намын товч нэр, өнгө (parliament.mn-ийн дараалал) */
export const PARTIES: [string, string, string][] = [
  ["Монгол Ардын нам", "МАН", "#b3261e"], ["Ардчилсан нам", "АН", "#1f4e9c"], ["Хүн нам", "ХҮН", "#0f8a8a"],
  ["Үндэсний эвсэл", "ҮЭ", "#7a3fb0"], ["Иргэний зориг ногоон нам", "ИЗНН", "#3b8f2a"],
];
const partyOf = (name: string) => PARTIES.find((p) => p[0].toLowerCase() === (name || "").toLowerCase());

/** Ирцийн өнгө: ≥90% ногоон, 75–90% шар, <75% улаан, мэдээлэлгүй саарал */
export const attendanceTone = (pct?: number | null) =>
  pct == null ? "#9aa5b1" : pct >= 90 ? "#2f7d5b" : pct >= 75 ? "#c98a00" : "#c0281b";

/** Хагас дугуй суудлын байрлал: мөр бүрт радиустай пропорциональ тоогоор, өнцгөөр эрэмбэлнэ (намын блок шаантаг хэлбэртэй). */
function seats(n: number, rows = 7) {
  const radii = Array.from({ length: rows }, (_, i) => 0.36 + (i * 0.6) / (rows - 1));
  const sum = radii.reduce((a, b) => a + b, 0);
  const counts = radii.map((r) => Math.floor((n * r) / sum));
  for (let i = rows - 1; counts.reduce((a, b) => a + b, 0) < n; i = (i - 1 + rows) % rows) counts[i]++;
  const out: { x: number; y: number; a: number }[] = [];
  radii.forEach((r, i) => {
    for (let k = 0; k < counts[i]; k++) {
      const a = Math.PI - (Math.PI * k) / Math.max(1, counts[i] - 1);
      out.push({ x: 50 + 48 * r * Math.cos(a), y: 98 - 92 * r * Math.sin(a), a });
    }
  });
  return out.sort((p, q) => q.a - p.a);
}

/** УИХ-ын гишүүдийн суудлын схем: зураг, ирцээр хүрээ; дээр нь дарахад гишүүний хуудас руу. */
export default function Hemicycle({ members }: { members: Politician[] }) {
  const [party, setParty] = useState(""); const [mode, setMode] = useState<"att" | "party">("att");
  const ordered = useMemo(() => [...members].sort((a, b) => {
    const pa = PARTIES.findIndex((p) => p[0].toLowerCase() === (a.party || "").toLowerCase());
    const pb = PARTIES.findIndex((p) => p[0].toLowerCase() === (b.party || "").toLowerCase());
    return (pa < 0 ? 99 : pa) - (pb < 0 ? 99 : pb) || (b.activity?.attendance?.percentage ?? 0) - (a.activity?.attendance?.percentage ?? 0);
  }), [members]);
  const pos = useMemo(() => seats(ordered.length), [ordered.length]);
  const low = useMemo(() => [...members].filter((m) => m.activity?.attendance?.percentage != null)
    .sort((a, b) => (a.activity!.attendance!.percentage ?? 0) - (b.activity!.attendance!.percentage ?? 0)).slice(0, 5), [members]);
  const counts = PARTIES.map(([n]) => members.filter((m) => (m.party || "").toLowerCase() === n.toLowerCase()).length);
  const avg = (() => {
    const v = members.map((m) => m.activity?.attendance?.percentage).filter((x): x is number => x != null);
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
  })();
  if (!members.length) return null;
  return (
    <section className="hemi-wrap">
      <div className="hemi-head">
        <div className="pill-row">
          <button className={`pill ${party === "" ? "on" : ""}`} onClick={() => setParty("")}>Бүгд ({members.length})</button>
          {PARTIES.map(([n, s, c], i) => counts[i] ? (
            <button key={n} className={`pill ${party === n ? "on" : ""}`} onClick={() => setParty(party === n ? "" : n)}>
              <i className="hemi-dot" style={{ background: c }} />{s} ({counts[i]})</button>) : null)}
        </div>
        <div className="pill-row">
          <button className={`pill ${mode === "att" ? "on" : ""}`} onClick={() => setMode("att")}>Ирцээр</button>
          <button className={`pill ${mode === "party" ? "on" : ""}`} onClick={() => setMode("party")}>Намаар</button>
        </div>
      </div>
      <div className="hemi-body">
        <div className="hemi" role="img" aria-label="УИХ-ын гишүүдийн суудлын схем">
          {ordered.map((m, i) => {
            const p = pos[i]; if (!p) return null;
            const pct = m.activity?.attendance?.percentage;
            const ring = mode === "att" ? attendanceTone(pct) : partyOf(m.party)?.[2] ?? "#9aa5b1";
            const dim = party && (m.party || "").toLowerCase() !== party.toLowerCase();
            return (
              <a key={m.id} href={`/pledges/${m.id}`} className={`seat ${dim ? "dim" : ""} ${mode === "att" && pct != null && pct < 75 ? "low" : ""}`}
                style={{ left: `${p.x}%`, top: `${p.y}%`, borderColor: ring }}
                title={`${m.name} · ${partyOf(m.party)?.[1] ?? m.party}${pct != null ? ` · ирц ${pct}%` : ""}`}>
                {m.photo_url ? <img src={m.photo_url} alt="" referrerPolicy="no-referrer" decoding="async" /> : <span>{m.name.slice(0, 2)}</span>}
              </a>
            );
          })}
          <div className="hemi-center">
            <b>{avg != null ? `${avg}%` : "—"}</b><small>дундаж ирц</small>
          </div>
        </div>
        <aside className="hemi-side">
          <div className="hemi-legend">
            <span><i style={{ background: "#2f7d5b" }} />≥ 90%</span><span><i style={{ background: "#c98a00" }} />75–90%</span>
            <span><i style={{ background: "#c0281b" }} />&lt; 75%</span>
          </div>
          <b style={{ fontSize: 13 }}>Ирц хамгийн муу</b>
          {low.map((m) => (
            <a key={m.id} href={`/pledges/${m.id}`} className="hemi-low">
              {m.photo_url && <img src={m.photo_url} alt="" referrerPolicy="no-referrer" />}
              <span>{m.name}<small className="muted"> · {partyOf(m.party)?.[1] ?? m.party}</small></span>
              <b style={{ color: attendanceTone(m.activity?.attendance?.percentage) }}>{m.activity?.attendance?.percentage}%</b>
            </a>
          ))}
          <small className="muted">Эх сурвалж: parliament.mn — нэгдсэн хуралдааны ирц. Гишүүн дээр дарж дэлгэрэнгүйг харна.</small>
        </aside>
      </div>
    </section>
  );
}
