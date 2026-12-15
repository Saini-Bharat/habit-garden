import { cookies } from "next/headers";

export async function getTimeZone(): Promise<string> {
  const tz = (await cookies()).get("tz")?.value;
  return tz || "UTC";
}
