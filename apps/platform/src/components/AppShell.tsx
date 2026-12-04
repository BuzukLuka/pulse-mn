"use client";

import { api, initials, Shell, useAuth, type Content, type Paginated } from "@pulse/shared";
import { useEffect, useState, type ReactNode } from "react";
import WeatherWidget from "./WeatherWidget";

type Item = {
  href: string;
  label: string;
  children?: Item[];
};

const L = (href: string, label: string, children?: Item[]): Item => ({
  href,
  label,
  children,
});

// Мэдээний ангиллууд
const SECTIONS = L("/", "Мэдээ", [
  L("/?c=politics", "Улс төр"),
  L("/?c=economy", "Эдийн засаг, санхүү"),
  L("/?c=infrastructure", "Дэд бүтэц"),
  L("/?c=education", "Боловсрол"),
  L("/?c=health", "Эрүүл мэнд"),
  L("/?c=environment", "Байгаль орчин"),
  L("/?c=agriculture", "Хөдөө аж ахуй"),
  L("/?c=population", "Хүн ам, нийгэм"),
  L("/", "Бүх мэдээ"),
]);

const BREAKING = L("/?fresh=24", "Шуурхай");

const STATS = L("/stats", "Мэдээллийн самбар");
const PLEDGES = L("/pledges", "Амлалтын хяналт");
const WORLD = L("/world", "Дэлхийд Монгол");

/** Хэрэглэгчийн үүргээс хамаарсан цэс */
const NAV: Record<string, Item[]> = {
  guest: [
    SECTIONS,
    BREAKING,
    STATS,
    PLEDGES,
    WORLD,
    L("/journalists", "Сэтгүүлчид", [
      L("/journalists", "Сэтгүүлчид"),
      L("/newsrooms", "Редакцууд"),
    ]),
  ],

  citizen: [
    SECTIONS,
    BREAKING,
    STATS,
    PLEDGES,
    L("/me", "Миний хэсэг", [
      L("/me", "Самбар"),
      L("/complaints", "Гомдол, санал"),
      L("/notifications", "Мэдэгдэл"),
      L("/profile", "Профайл"),
    ]),
  ],

  journalist: [
    L("/journalist", "Миний мэдээ"),
    L("/journalist/new", "Мэдээ байршуулах"),
    L("/newsrooms", "Редакцууд"),
    L("/", "Нүүр"),
    L("/profile", "Профайл"),
  ],

  newsroom: [
    L("/newsroom", "Редакцын самбар"),
    L("/journalists", "Сэтгүүлчид"),
    L("/", "Нүүр"),
    WORLD,
    L("/profile", "Профайл"),
  ],

  editor: [
    L("/editor", "Шалгах жагсаалт"),
    PLEDGES,
    L("/", "Нүүр"),
    L("/profile", "Профайл"),
  ],

  admin: [
    L("/editor", "Шалгах жагсаалт"),
    L("/", "Нүүр"),
    L("/complaints", "Гомдол, санал"),
  ],
};

export default function AppShell({
  children,
}: {
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const [unread, setUnread] = useState(0);
  const [trending, setTrending] = useState<Content[]>([]);

  // «Онцлох»: сүүлд нийтлэгдсэн мэдээний гарчгууд (толгойн доорх мөр)
  useEffect(() => {
    api<Paginated<Content>>("/news/?page=1", { auth: false }).then((d) => setTrending(d.results.slice(0, 5))).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) {
      setUnread(0);
      return;
    }

    api<{ count: number }>("/notifications/unread_count/")
      .then((d) => setUnread(d.count))
      .catch(() => {});
  }, [user]);

  const nav = (NAV[user?.role ?? "guest"] ?? NAV.guest).map((n) =>
    n === BREAKING ? { ...n, label: "● Шуурхай" } : n
  );

  return (
   <Shell
  nav={nav}
  mastExtra={<WeatherWidget />}
  sub={trending.length ? (
        <>
          <b>Онцлох</b>
          {trending.map((c) => <a key={c.id} href={`/news/${c.id}`}>{c.title.length > 42 ? c.title.slice(0, 42) + "…" : c.title}</a>)}
        </>
      ) : undefined}
      right={
        user ? (
          <>
            <a
              href="/notifications"
              aria-label="Мэдэгдэл"
              className="btn ghost sm"
              style={{ position: "relative" }}
            >
              
              🔔

              {unread > 0 && (
                <span
                  className="badge red"
                  style={{
                    position: "absolute",
                    top: -4,
                    right: -6,
                    padding: "0 6px",
                  }}
                >
                  {unread}
                </span>
              )}
            </a>

            <a
              href="/profile"
              title={user.full_name || user.email}
              className="row"
              style={{ gap: 8 }}
            >
              <span className="avatar sm">
                {initials(user.full_name || user.email)}
              </span>
            </a>

            <button
              className="btn secondary sm"
              onClick={logout}
            >
              Гарах
            </button>
          </>
        ) : (
          <>
            <a href="/login" className="btn ghost sm">
              Нэвтрэх
            </a>

            <a className="btn sm" href="/register">
              Бүртгүүлэх
            </a>
          </>
        )
      }
    >
      {children}
    </Shell>
  );
}