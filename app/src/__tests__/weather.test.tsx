import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/weather/route";
import WeatherCard from "@/components/WeatherCard";
import {
  OPEN_METEO_URL,
  WEATHER_TIMEOUT_MS,
  fetchOutdoorWeather,
} from "@/lib/weather";

const SAMPLE_OPEN_METEO_RESPONSE = {
  latitude: 52.512604,
  longitude: 13.419517,
  generationtime_ms: 0.25,
  utc_offset_seconds: 0,
  timezone: "GMT",
  timezone_abbreviation: "GMT",
  elevation: 38.0,
  hourly_units: { time: "iso8601", temperature_2m: "°C" },
  hourly: {
    time: [
      "2026-12-03T10:00",
      "2026-12-03T11:00",
      "2026-12-03T12:00",
      "2026-12-03T13:00",
      "2026-12-03T14:00",
    ],
    temperature_2m: [4.2, 5.5, 6.8, 7.1, 6.4],
  },
};

describe("Open-Meteo server API route and WeatherCard", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("calls the configured Open-Meteo URL and returns only the needed fields", async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe(OPEN_METEO_URL);
      return new Response(JSON.stringify(SAMPLE_OPEN_METEO_RESPONSE), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as unknown as typeof fetch;

    const nowMs = Date.parse("2026-12-03T10:15:00Z");
    const result = await fetchOutdoorWeather(mockFetch, WEATHER_TIMEOUT_MS, nowMs);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data).toEqual({
      currentTime: "2026-12-03T10:00",
      currentTempC: 4.2,
      unit: "°C",
      todayMinC: 4.2,
      todayMaxC: 7.1,
      upcoming: [
        { time: "2026-12-03T11:00", temperatureC: 5.5 },
        { time: "2026-12-03T12:00", temperatureC: 6.8 },
        { time: "2026-12-03T13:00", temperatureC: 7.1 },
      ],
      outdoorTip:
        "Chilly outside — grab a jacket before heading out for trash or porch chores.",
    });
    expect("latitude" in result.data).toBe(false);
    expect("elevation" in result.data).toBe(false);
  });

  it("returns a clear error from GET /api/weather when the API is down", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
      new TypeError("connect ECONNREFUSED")
    );

    const res = await GET();
    const json = (await res.json()) as { error: string; code: string };

    expect(res.status).toBe(503);
    expect(json.code).toBe("api_down");
    expect(json.error).toBe(
      "Weather service is currently unavailable. Please try again later."
    );
  });

  it("times out after 5 seconds when Open-Meteo is slow", async () => {
    expect(WEATHER_TIMEOUT_MS).toBe(5000);
    vi.useFakeTimers();

    const slowFetch = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const abortErr = new Error("The operation was aborted");
            abortErr.name = "AbortError";
            reject(abortErr);
          });
        })
    ) as unknown as typeof fetch;

    const promise = fetchOutdoorWeather(slowFetch, WEATHER_TIMEOUT_MS);
    await vi.advanceTimersByTimeAsync(WEATHER_TIMEOUT_MS);
    const result = await promise;

    expect(result).toEqual({
      ok: false,
      status: 504,
      code: "timeout",
      error: "Weather service timed out after 5 seconds. Please try again.",
    });
  });

  it("returns a clear error when Open-Meteo returns unexpected data", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ unexpected: true, hourly: { time: ["bad"] } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const res = await GET();
    const json = (await res.json()) as { error: string; code: string };

    expect(res.status).toBe(502);
    expect(json.code).toBe("unexpected_response");
    expect(json.error).toBe(
      "Weather service returned unexpected data. Please try again later."
    );
  });

  it("renders weather data in WeatherCard and shows clear error messages with Retry on failures", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: "Weather service timed out after 5 seconds. Please try again.",
            code: "timeout",
          }),
          { status: 504, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            currentTime: "2026-12-03T10:00",
            currentTempC: 4.2,
            unit: "°C",
            todayMinC: 4.2,
            todayMaxC: 7.1,
            upcoming: [{ time: "2026-12-03T11:00", temperatureC: 5.5 }],
            outdoorTip:
              "Chilly outside — grab a jacket before heading out for trash or porch chores.",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<WeatherCard />);

    expect(
      await screen.findByText(
        "Weather service timed out after 5 seconds. Please try again."
      )
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("4.2°C")).toBeInTheDocument();
    expect(screen.getByText(/Today: 4.2°C – 7.1°C/)).toBeInTheDocument();
    expect(screen.getByText("11:00 UTC: 5.5°C")).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
