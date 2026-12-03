"use client";
import { fmtDate, fmtDateTime, type Politician } from "@pulse/shared";
import { attendanceTone } from "@/components/Hemicycle";

const ATT: [string, string, string][] = [
  ["on_time", "Цагтаа ирсэн", "#2f7d5b"], ["late", "Хоцорсон", "#c98a00"], ["leave", "Чөлөөтэй", "#255f9e"],
  ["medical_leave", "Өвчтэй", "#5b4bb7"], ["local_trip", "Дотоод томилолт", "#0f8a8a"], ["foreign_trip", "Гадаад томилолт", "#7a8a99"],
  ["absent", "Тасалсан", "#c0281b"],
];

/** parliament.mn-ээс татсан УИХ дахь үйл ажиллагаа: ирц, санал хураалт, үг, өргөн барьсан хуулийн төсөл. */
export default function ParliamentActivity({ p }: { p: Politician }) {
  const a = p.activity ?? {};
  const att = a.attendance; const v = a.votes;
  if (!att && !v && a.speeches == null && !a.bills) return null;
  const total = att?.total ?? 0;
  return (
    <section className="card">
      <div className="row spread"><h2 style={{ margin: 0 }}>УИХ дахь үйл ажиллагаа</h2>
        <small className="muted">Эх сурвалж: <a href={p.profile_url || "https://parliament.mn"} target="_blank" rel="noreferrer">parliament.mn</a>
          {p.activity_synced_at ? ` · шинэчилсэн ${fmtDateTime(p.activity_synced_at)}` : ""}</small></div>
      {!!p.extra_positions?.length && <p className="muted" style={{ margin: "6px 0 0" }}>{p.extra_positions.join(" · ")}</p>}
      <div className="kpis" style={{ marginTop: 14 }}>
        <div className="card kpi-card"><div className="muted">Нэгдсэн хуралдааны ирц</div>
          <div className="stat" style={{ color: attendanceTone(att?.percentage) }}>{att?.percentage != null ? `${att.percentage}%` : "—"}</div>
          <small className="muted">{att ? `${att.present ?? 0} / ${att.total ?? 0} хуралдаан` : "Мэдээлэл байхгүй"}</small></div>
        <div className="card kpi-card"><div className="muted">Санал хураалт</div><div className="stat">{v?.tracked?.toLocaleString() ?? "—"}</div>
          <small className="muted">{v ? `Дэмжсэн ${v.for ?? 0} · Татгалзсан ${v.against ?? 0} · Оролцоогүй ${v.not_participated ?? 0}` : "Мэдээлэл байхгүй"}</small></div>
        <div className="card kpi-card"><div className="muted">Хуралдаанд үг хэлсэн</div><div className="stat">{a.speeches?.toLocaleString() ?? "—"}</div>
          <small className="muted">удаа</small></div>
        <div className="card kpi-card"><div className="muted">Хуулийн төсөл</div><div className="stat">{a.bills?.count ?? "—"}</div>
          <small className="muted">өргөн барьсан / оролцсон</small></div>
      </div>
      {att && total > 0 && (
        <>
          <h3 style={{ marginTop: 6 }}>Ирцийн задаргаа</h3>
          <div className="att-bar">{ATT.map(([k, , c]) => {
            const n = (att as Record<string, number | null | undefined>)[k] ?? 0;
            return n ? <i key={k} style={{ width: `${(n / total) * 100}%`, background: c }} title={`${n}`} /> : null;
          })}</div>
          <div className="row muted" style={{ gap: 12, marginTop: 6, fontSize: 12.5, flexWrap: "wrap" }}>
            {ATT.map(([k, label, c]) => <span key={k}><i className="hemi-dot" style={{ background: c }} />{label} {(att as Record<string, number | null | undefined>)[k] ?? 0}</span>)}
          </div>
        </>
      )}
      {!!a.bills?.items?.length && (
        <>
          <h3 style={{ marginTop: 14 }}>Сүүлийн хуулийн төслүүд</h3>
          {a.bills.items.map((b) => (
            <div key={b.link || b.title} className="list-row">
              <div><a href={b.link} target="_blank" rel="noreferrer">{b.title.charAt(0) + b.title.slice(1).toLowerCase()}</a>
                <div className="muted" style={{ fontSize: 12.5 }}>{fmtDate(b.date)} · {b.role}</div></div>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
