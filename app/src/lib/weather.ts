export const WEATHER_TIMEOUT_MS = 5000;

export const OPEN_METEO_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&hourly=temperature_2m";

export type WeatherFailureCode = "api_down" | "timeout" | "unexpected_response";

export interface WeatherForecastPoint {
  time: string;
  temperatureC: number;
}

export interface WeatherSummary {
  currentTime: string;
  currentTempC: number;
  unit: string;
  todayMinC: number;
  todayMaxC: number;
  upcoming: WeatherForecastPoint[];
  outdoorTip: string;
}

export type WeatherResult =
  | { ok: true; status: 200; data: WeatherSummary }
  | { ok: false; status: 502 | 503 | 504; code: WeatherFailureCode; error: string };

function buildOutdoorTip(currentTempC: number, todayMinC: number): string {
  if (todayMinC <= 0 || currentTempC <= 0) {
    return "Freezing temps in the forecast — watch for icy steps when rolling trash bins out.";
  }
  if (currentTempC <= 10) {
    return "Chilly outside — grab a jacket before heading out for trash or porch chores.";
  }
  return "Mild outdoor temps — good conditions for taking bins out or porch chores.";
}

function getCurrentUtcHourPrefix(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 13); // "YYYY-MM-DDTHH"
}

/** Validates Open-Meteo hourly JSON and returns only the fields HouseFlow needs. */
export function parseOpenMeteoPayload(
  raw: unknown,
  nowMs: number = Date.now()
): WeatherSummary | null {
  if (typeof raw !== "object" || raw === null) return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.hourly !== "object" || record.hourly === null) return null;

  const hourly = record.hourly as Record<string, unknown>;
  const times = hourly.time;
  const temps = hourly.temperature_2m;

  if (
    !Array.isArray(times) ||
    !Array.isArray(temps) ||
    times.length === 0 ||
    times.length !== temps.length
  ) {
    return null;
  }

  for (let i = 0; i < times.length; i += 1) {
    if (typeof times[i] !== "string" || times[i].trim().length === 0) {
      return null;
    }
    if (typeof temps[i] !== "number" || !Number.isFinite(temps[i])) {
      return null;
    }
  }

  const typedTimes = times as string[];
  const typedTemps = temps as number[];

  let unit = "°C";
  if (typeof record.hourly_units === "object" && record.hourly_units !== null) {
    const unitsObj = record.hourly_units as Record<string, unknown>;
    if (typeof unitsObj.temperature_2m === "string" && unitsObj.temperature_2m.trim()) {
      unit = unitsObj.temperature_2m.trim();
    }
  }

  const currentHourPrefix = getCurrentUtcHourPrefix(nowMs);
  const foundIndex = typedTimes.findIndex((t) => t.startsWith(currentHourPrefix));
  const currentIndex = foundIndex >= 0 ? foundIndex : 0;

  const dayPrefix = typedTimes[currentIndex].slice(0, 10);
  const dayTemps = typedTemps.filter((_, idx) =>
    typedTimes[idx].startsWith(dayPrefix)
  );
  const minTemp = Math.min(...(dayTemps.length > 0 ? dayTemps : typedTemps));
  const maxTemp = Math.max(...(dayTemps.length > 0 ? dayTemps : typedTemps));

  const upcoming: WeatherForecastPoint[] = [];
  for (
    let idx = currentIndex + 1;
    idx < Math.min(typedTimes.length, currentIndex + 4);
    idx += 1
  ) {
    upcoming.push({
      time: typedTimes[idx],
      temperatureC: Math.round(typedTemps[idx] * 10) / 10,
    });
  }

  const currentTempC = Math.round(typedTemps[currentIndex] * 10) / 10;
  const todayMinC = Math.round(minTemp * 10) / 10;
  const todayMaxC = Math.round(maxTemp * 10) / 10;

  return {
    currentTime: typedTimes[currentIndex],
    currentTempC,
    unit,
    todayMinC,
    todayMaxC,
    upcoming,
    outdoorTip: buildOutdoorTip(currentTempC, todayMinC),
  };
}

/**
 * Fetches hourly temperature from Open-Meteo on the server with a 5-second timeout
 * and structured error messages for API downtime, timeouts, and unexpected payloads.
 */
export async function fetchOutdoorWeather(
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = WEATHER_TIMEOUT_MS,
  nowMs: number = Date.now()
): Promise<WeatherResult> {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchImpl(OPEN_METEO_URL, {
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        status: 503,
        code: "api_down",
        error: "Weather service is currently unavailable. Please try again later.",
      };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return {
        ok: false,
        status: 502,
        code: "unexpected_response",
        error: "Weather service returned unexpected data. Please try again later.",
      };
    }

    const parsed = parseOpenMeteoPayload(payload, nowMs);
    if (!parsed) {
      return {
        ok: false,
        status: 502,
        code: "unexpected_response",
        error: "Weather service returned unexpected data. Please try again later.",
      };
    }

    return { ok: true, status: 200, data: parsed };
  } catch (err) {
    const isAbort =
      timedOut ||
      controller.signal.aborted ||
      (err instanceof Error && err.name === "AbortError");

    if (isAbort) {
      return {
        ok: false,
        status: 504,
        code: "timeout",
        error: "Weather service timed out after 5 seconds. Please try again.",
      };
    }

    return {
      ok: false,
      status: 503,
      code: "api_down",
      error: "Weather service is currently unavailable. Please try again later.",
    };
  } finally {
    clearTimeout(timer);
  }
}
