import { NextResponse } from "next/server";
import { fetchOutdoorWeather } from "@/lib/weather";

export const dynamic = "force-dynamic";

/** Server-side weather proxy calling Open-Meteo and returning only HouseFlow's needed fields. */
export async function GET() {
  const result = await fetchOutdoorWeather();
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, code: result.code },
      { status: result.status }
    );
  }
  return NextResponse.json(result.data, { status: 200 });
}
