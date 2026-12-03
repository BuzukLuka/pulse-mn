"use client";

import {
  api,
  Cover,
  Empty,
  fmtDate,
  qs,
  type Category,
  type Content,
  type ExternalArticle,
  type Option,
  type Paginated,
} from "@pulse/shared";
import { useEffect, useState } from "react";

interface CurrencyRatesPayload {
  base: string;
  date?: string | null;
  source?: string;
  rates: Record<string, number>;
}

const CURRENCY_CODES = ["USD", "EUR", "CNY", "JPY", "GBP", "KRW"];

const imageOf = (c: Content) => c.media.find((m) => m.kind === "image")?.url;

const summaryOf = (c: Content, n = 160) =>
  c.ai_summary || (c.body.length > n ? c.body.slice(0, n) + "…" : c.body);

function CurrencyStrip({ base = "MNT" }: { base?: string }) {
  const [ratesData, setRatesData] = useState<CurrencyRatesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    api<CurrencyRatesPayload>(
      `/currency/?base=${encodeURIComponent(base)}`,
      { auth: false }
    )
      .then((res) => {
        if (active) {
          setRatesData(res);
          setError("");
        }
      })
      .catch(() => {
        if (active) {
          setError("Валютын ханш татаж чадсангүй.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [base]);

  const metaLabel = ratesData?.date
    ? `Огноо: ${ratesData.date}${ratesData.source ? ` · ${ratesData.source}` : ""}`
    : ratesData?.source || "theratesapi.com";

  return (
    <section
      className="card"
      style={{
        marginTop: 16,
        marginBottom: 16,
        padding: "12px 16px",
      }}
    >
      <div
        className="row spread"
        style={{ marginBottom: 8, gap: 8, flexWrap: "wrap" }}
      >
        <b>Валютын ханш ({ratesData?.base || base})</b>
        <small className="muted">{metaLabel}</small>
      </div>

      {loading && <small className="muted">Ханш уншиж байна…</small>}
      {!loading && error && <small className="muted">{error}</small>}

      {!loading && !error && ratesData?.rates && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
            gap: 8,
          }}
        >
          {CURRENCY_CODES.map((code) => {
            const val = ratesData.rates[code];
            if (typeof val !== "number") return null;
            return (
              <div
                key={code}
                style={{
                  padding: "8px 10px",
                  borderRadius: 8,
                  border: "1px solid var(--border, #e5e7eb)",
                }}
              >
                <div style={{ fontWeight: 600, fontSize: 13 }}>{code}</div>
                <div style={{ fontSize: 14 }}>
                  {val.toLocaleString(undefined, { maximumFractionDigits: 6 })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function NewsCard({ c, lead }: { c: Content; lead?: boolean }) {
  return (
    <a
      href={`/news/${c.id}`}
      className={`card news-card ${lead ? "lead-card" : ""}`}
    >
      <Cover
        image={imageOf(c)}
        seed={c.category_slug}
        label={c.category_name}
        chip={c.category_name}
        trust={c.trust?.editor_verified ? c.trust.score : null}
      />

      <div className="body">
        <h3>{c.title}</h3>
        <p className="muted">{summaryOf(c, lead ? 260 : 160)}</p>

        <div className="meta">
          <span>{c.province_name ?? "—"}</span>
          <span>{fmtDate(c.published_at ?? c.event_date)}</span>
        </div>
      </div>
    </a>
  );
}

export default function Home() {
  const [q, setQ] = useState("");
  const [province, setProvince] = useState("");
  const [category, setCategory] = useState("");
  const [fresh, setFresh] = useState("");

  useEffect(() => {
    const u = new URLSearchParams(window.location.search);
    setCategory(u.get("c") ?? "");
    setFresh(u.get("fresh") ?? "");
  }, []);

  const [page, setPage] = useState(1);

  const [provinces, setProvinces] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [data, setData] = useState<Paginated<Content> | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api<Option[]>("/catalog/provinces/", { auth: false })
      .then(setProvinces)
      .catch(() => {});

    api<Category[]>("/catalog/categories/", { auth: false })
      .then(setCategories)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      api<Paginated<Content>>(
        `/news/${qs({ q, province, c: category, fresh, page })}`,
        { auth: false }
      )
        .then((d) => {
          setData(d);
          setErr("");
        })
        .catch(() =>
          setErr(
            "Мэдээ ачаалж чадсангүй. Backend ажиллаж байгаа эсэхийг шалгана уу."
          )
        );
    }, 250);

    return () => clearTimeout(t);
  }, [q, province, category, fresh, page]);

  const results = data?.results ?? [];
  const showFeatured = page === 1 && !q && !fresh && results.length >= 3;

  const [, ...rest] = results;

  const grid = showFeatured ? rest.slice(3) : results;
  const filtered = !!(q || province || category || fresh);

  return (
    <>
      <Front fallback={showFeatured ? results : []} />

      <CurrencyStrip base="MNT" />

      <div className="front-tools">
        <label className="search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
          </svg>
          <input aria-label="Хайх" placeholder="Түлхүүр үг, аймаг, сэдвээр хайх…" value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          {q && <button className="btn sm secondary" onClick={() => setQ("")}>Цэвэрлэх</button>}
        </label>
        <small className="muted">{data?.count ?? "—"} баталгаажсан мэдээ · {provinces.length || 21} аймаг, нийслэл</small>
      </div>

      {fresh && (
        <div
          className="alert error"
          style={{ display: "flex", justifyContent: "space-between" }}
        >
          <b>● Шуурхай — сүүлийн {fresh} цагт</b>
          <a href="/">Бүх мэдээ →</a>
        </div>
      )}

      <div className="filters">
        <div className="pill-row" role="tablist" aria-label="Ангилал">
          <button
            className={`pill ${category === "" ? "on" : ""}`}
            onClick={() => {
              setCategory("");
              setPage(1);
            }}
          >
            Бүгд
          </button>

          {categories.map((c) => (
            <button
              key={c.id}
              className={`pill ${c.slug === category ? "on" : ""}`}
              onClick={() => {
                setCategory(c.slug);
                setPage(1);
              }}
            >
              {c.name}
            </button>
          ))}
        </div>

        <select
          aria-label="Аймаг"
          value={province}
          onChange={(e) => {
            setProvince(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Бүх аймаг</option>
          {provinces.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {err && <div className="alert error">{err}</div>}

      {!data && !err && (
        <div className="grid">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="skeleton"
              style={{ height: 320 }}
            />
          ))}
        </div>
      )}

      {data && results.length === 0 && (
        filtered ? (
          <Empty
            title="Илэрц олдсонгүй"
            action={
              <button
                className="btn secondary"
                onClick={() => {
                  setQ("");
                  setProvince("");
                  setCategory("");
                  setFresh("");
                }}
              >
                Шүүлтүүр цэвэрлэх
              </button>
            }
          >
            Өөр түлхүүр үг, ангилал эсвэл аймгаар хайгаад үзээрэй.
          </Empty>
        ) : (
          <Empty
            title="Удахгүй анхны мэдээ гарна"
            action={
              <div className="row" style={{ justifyContent: "center" }}>
                <a className="btn" href="/stats">
                  Мэдээллийн самбар
                </a>
                <a className="btn secondary" href="/pledges">
                  Амлалтын хяналт
                </a>
              </div>
            }
          >
            Редактор шалгаж баталгаажуулсан мэдээ энд гарна. Тэр хооронд
            аймгуудын статистик, албан тушаалтны амлалтын биелэлтийг үзээрэй.
          </Empty>
        )
      )}

      {grid.length > 0 && (
        <>
          {showFeatured && (
            <div className="news-section-heading">
              <h2>Сүүлийн мэдээ</h2>
            </div>
          )}

          <div className="grid">
            {grid.map((c) => (
              <NewsCard key={c.id} c={c} />
            ))}
          </div>
        </>
      )}

      <WorldStrip />

      {data && (data.next || data.previous) && (
        <div className="pager">
          <button
            className="btn secondary sm"
            disabled={!data.previous}
            onClick={() => setPage(page - 1)}
          >
            ← Өмнөх
          </button>

          <span className="muted">Хуудас {page}</span>

          <button
            className="btn secondary sm"
            disabled={!data.next}
            onClick={() => setPage(page + 1)}
          >
            Дараах →
          </button>
        </div>
      )}
    </>
  );
}

/** Дэлхийд Монголын тухай мэдээ */
function WorldStrip() {
  const [items, setItems] = useState<ExternalArticle[]>([]);

  useEffect(() => {
    api<Paginated<ExternalArticle>>("/world-news/", { auth: false })
      .then((d) => setItems(d.results.slice(0, 4)))
      .catch(() => {});
  }, []);

  if (!items.length) return null;

  return (
    <section style={{ marginTop: 36 }}>
      <div className="row spread">
        <h2 style={{ margin: 0 }}>Дэлхийд Монголын тухай</h2>
        <a href="/world">Бүгдийг харах →</a>
      </div>

      <div className="grid">
        {items.map((a) => (
          <a
            key={a.id}
            href={a.url}
            target="_blank"
            rel="noopener noreferrer"
            className="card world-card"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {a.image_url && (
              <img
                className="nyt-img"
                src={a.image_url}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                style={{ aspectRatio: "3 / 2", borderRadius: 6 }}
              />
            )}

            <div className="src">
              <b>{a.source_name}</b>
              {a.category_name && (
                <span className="badge gray">{a.category_name}</span>
              )}
            </div>

            <h3 style={{ margin: 0, fontSize: 15.5 }}>
              {a.title_mn || a.title}
            </h3>

            <small className="muted">
              {fmtDate(a.published_at)} · эх сурвалж ↗
            </small>
          </a>
        ))}
      </div>
    </section>
  );
}

/** Сонины нүүр: зүүнд гол мэдээний гарчиг, голд зураг, баруунд онцлох мэдээ.
-  Топ мэдээ (хугацаатай) байвал түүнийг, үгүй бол хамгийн сүүлийн мэдээг гол болгоно. */
function Front({ fallback }: { fallback: Content[] }) {
  const [top, setTop] = useState<Content[]>([]);
  useEffect(() => {
    api<Paginated<Content>>("/news/?featured=1", { auth: false }).then((d) => setTop(d.results)).catch(() => {});
  }, []);
  const seen = new Set<number>();
  const items = [...top, ...fallback].filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
  if (!items.length) return null;
  const [lead, ...side] = items;
  return (
    <section className="front">
      <a href={`/news/${lead.id}`} className="front-lead">
        {lead.is_featured && <div className="kicker">Топ мэдээ</div>}
        <h1>{lead.title}</h1>
        <p>{summaryOf(lead, 240)}</p>
        <div className="byline">{lead.author_name}{lead.province_name ? ` · ${lead.province_name}` : ""} · {fmtDate(lead.published_at ?? lead.event_date)}</div>
      </a>
      <a href={`/news/${lead.id}`} className="front-img">
        <Cover image={imageOf(lead)} seed={lead.category_slug} label={lead.category_name} chip={lead.category_name}
          trust={lead.trust?.editor_verified ? lead.trust.score : null} />
      </a>
      <aside className="front-side">
        <div className="kicker">Онцлох ›</div>
        {side.slice(0, 4).map((c) => (
          <a key={c.id} href={`/news/${c.id}`}>
            <small className="muted">{c.category_name}{c.province_name ? ` · ${c.province_name}` : ""}</small>
            <h3>{c.title}</h3>
            <small className="muted">{fmtDate(c.published_at ?? c.event_date)}</small>
          </a>
        ))}
      </aside>
    </section>
  );
}