
"use client";

import { useEffect, useState } from "react";

const LOCATIONS = [
  { name: "Улаанбаатар", lat: 47.9184, lon: 106.9177 },
  { name: "Архангай", lat: 47.4769, lon: 101.4502 },
  { name: "Баян-Өлгий", lat: 48.9683, lon: 89.9625 },
  { name: "Баянхонгор", lat: 46.1944, lon: 100.7181 },
  { name: "Булган", lat: 48.8125, lon: 103.5347 },
  { name: "Говь-Алтай", lat: 46.3722, lon: 96.2583 },
  { name: "Говьсүмбэр", lat: 46.3606, lon: 108.3611 },
  { name: "Дархан-Уул", lat: 49.4647, lon: 105.9744 },
  { name: "Дорноговь", lat: 44.8824, lon: 110.1163 },
  { name: "Дорнод", lat: 48.0667, lon: 114.506 },
  { name: "Дундговь", lat: 45.7625, lon: 106.2708 },
  { name: "Завхан", lat: 47.7, lon: 96.85 },
  { name: "Орхон", lat: 49.0275, lon: 104.0447 },
  { name: "Өвөрхангай", lat: 46.2639, lon: 102.775 },
  { name: "Өмнөговь", lat: 43.5708, lon: 104.425 },
  { name: "Сүхбаатар", lat: 46.6806, lon: 113.2792 },
  { name: "Сэлэнгэ", lat: 49.4333, lon: 106.2 },
  { name: "Төв", lat: 47.3167, lon: 106.25 },
  { name: "Увс", lat: 49.9811, lon: 92.0667 },
  { name: "Ховд", lat: 48.0056, lon: 91.6419 },
  { name: "Хөвсгөл", lat: 50.1, lon: 100.1667 },
  { name: "Хэнтий", lat: 47.3167, lon: 110.65 },
];

const weatherInfo = (code: number) => {
  if (code === 0) return { icon: "☀️", label: "Цэлмэг" };
  if ([1, 2].includes(code)) return { icon: "🌤️", label: "Багавтар үүлтэй" };
  if (code === 3) return { icon: "☁️", label: "Үүлэрхэг" };
  if ([45, 48].includes(code)) return { icon: "🌫️", label: "Манантай" };
  if ([51, 53, 55, 56, 57].includes(code)) return { icon: "🌦️", label: "Шиврээ бороо" };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { icon: "🌧️", label: "Бороотой" };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { icon: "❄️", label: "Цастай" };
  if ([95, 96, 99].includes(code)) return { icon: "⛈️", label: "Аянгатай" };

  return { icon: "🌡️", label: "Тодорхойгүй" };
};

type WeatherData = {
  current: {
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
  };
};

export default function WeatherWidget() {
  const [selected, setSelected] = useState(0);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const place = LOCATIONS[selected];
    const url = new URL("https://api.open-meteo.com/v1/forecast");

    url.search = new URLSearchParams({
      latitude: String(place.lat),
      longitude: String(place.lon),
      current:
        "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m",
      timezone: "Asia/Ulaanbaatar",
    }).toString();

    let active = true;

    setLoading(true);
    setError("");

    fetch(url.toString())
      .then((res) => {
        if (!res.ok) throw new Error("Weather request failed");
        return res.json();
      })
      .then((data: WeatherData) => {
        if (active) setWeather(data);
      })
      .catch(() => {
        if (active) setError("Мэдээлэл татаж чадсангүй.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selected]);

  const place = LOCATIONS[selected];
  const info = weather ? weatherInfo(weather.current.weather_code) : null;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        flexWrap: "wrap",
        width: "fit-content",
        maxWidth: "100%",
        padding: "5px 0",
        fontSize: 12,
      }}
    >
      <span
        style={{
          fontWeight: 700,
          color: "#344054",
          whiteSpace: "nowrap",
        }}
      >
        🌤️ Цаг агаар
      </span>

      <select
        value={selected}
        onChange={(e) => setSelected(Number(e.target.value))}
        style={{
          padding: "5px 8px",
          border: "1px solid #d8dee8",
          borderRadius: 6,
          background: "#fff",
          color: "#344054",
          fontSize: 12,
          cursor: "pointer",
          outline: "none",
        }}
      >
        {LOCATIONS.map((location, index) => (
          <option key={location.name} value={index}>
            {location.name}
          </option>
        ))}
      </select>

      {loading && (
        <span style={{ color: "#778196" }}>
          Ачаалж байна...
        </span>
      )}

      {error && (
        <span style={{ color: "#dc2626" }}>
          {error}
        </span>
      )}

      {weather && !loading && info && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 9,
            flexWrap: "wrap",
          }}
        >
          <strong
            style={{
              fontSize: 17,
              color: "#172b3a",
            }}
          >
            {Math.round(weather.current.temperature_2m)}°
          </strong>

          <span style={{ fontSize: 16 }}>
            {info.icon}
          </span>

          <span style={{ color: "#667085" }}>
            {info.label}
          </span>

          <span style={{ color: "#98a2b3" }}>|</span>

          <span style={{ color: "#667085" }}>
            Мэдрэгдэх{" "}
            <strong style={{ color: "#344054" }}>
              {Math.round(weather.current.apparent_temperature)}°
            </strong>
          </span>

          <span style={{ color: "#667085" }}>
            Чийгшил{" "}
            <strong style={{ color: "#344054" }}>
              {weather.current.relative_humidity_2m}%
            </strong>
          </span>

          <span style={{ color: "#667085" }}>
            Салхи{" "}
            <strong style={{ color: "#344054" }}>
              {weather.current.wind_speed_10m} км/ц
            </strong>
          </span>
        </div>
      )}
    </div>
  );
}
