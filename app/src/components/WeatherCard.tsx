"use client";

import { useCallback, useEffect, useState } from "react";
import { WeatherSummary } from "@/lib/weather";

function formatHourLabel(isoHour: string): string {
  const timePart = isoHour.split("T")[1];
  return timePart ? `${timePart} UTC` : isoHour;
}

function isWeatherSummary(value: unknown): value is WeatherSummary {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.currentTime === "string" &&
    typeof obj.currentTempC === "number" &&
    typeof obj.unit === "string" &&
    typeof obj.todayMinC === "number" &&
    typeof obj.todayMaxC === "number" &&
    Array.isArray(obj.upcoming) &&
    typeof obj.outdoorTip === "string"
  );
}

/** Compact Today-tab card displaying server-fetched hourly temperatures for outdoor chores & trash night. */
export default function WeatherCard() {
  const [weather, setWeather] = useState<WeatherSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadWeather = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/weather", { cache: "no-store" });
      let body: unknown;
      try {
        body = await res.json();
      } catch {
        setErrorMsg("Weather service returned unexpected data. Please try again later.");
        setWeather(null);
        return;
      }

      if (!res.ok) {
        const msg =
          typeof body === "object" &&
          body !== null &&
          typeof (body as Record<string, unknown>).error === "string"
            ? ((body as Record<string, unknown>).error as string)
            : "Weather service is currently unavailable. Please try again later.";
        setErrorMsg(msg);
        setWeather(null);
        return;
      }

      if (!isWeatherSummary(body)) {
        setErrorMsg("Weather service returned unexpected data. Please try again later.");
        setWeather(null);
        return;
      }

      setWeather(body);
    } catch {
      setErrorMsg("Weather service is currently unavailable. Please try again later.");
      setWeather(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWeather();
  }, [loadWeather]);

  return (
    <div
      aria-label="Outdoor weather"
      className="rounded-2xl border border-gray-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[13px] font-bold">Outdoor &amp; Trash Weather</h2>
        <button
          type="button"
          onClick={() => void loadWeather()}
          disabled={loading}
          className="rounded-lg border border-gray-200 bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-700 hover:bg-gray-200 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200"
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {loading && !weather && !errorMsg && (
        <p className="mt-2 text-xs text-gray-500 dark:text-slate-400">
          Checking outdoor forecast...
        </p>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void loadWeather()}
            className="shrink-0 font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {weather && (
        <div className="mt-2 space-y-1.5">
          <div className="flex items-baseline justify-between">
            <span className="text-lg font-bold text-teal-800 dark:text-teal-300">
              {weather.currentTempC}
              {weather.unit}
            </span>
            <span className="text-[11px] text-gray-500 dark:text-slate-400">
              Today: {weather.todayMinC}
              {weather.unit} – {weather.todayMaxC}
              {weather.unit}
            </span>
          </div>

          <p className="text-[11px] text-gray-600 dark:text-slate-300">
            {weather.outdoorTip}
          </p>

          {weather.upcoming.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {weather.upcoming.map((pt) => (
                <span
                  key={pt.time}
                  className="rounded-lg bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-700 dark:bg-slate-700 dark:text-slate-200"
                >
                  {formatHourLabel(pt.time)}: {pt.temperatureC}
                  {weather.unit}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
