// Times from the database (UTC, "YYYY-MM-DD HH:MM:SS") as people read them.
const parse = (t: string) => new Date(`${t.replace(" ", "T")}Z`);

export const when = (t: string) => parse(t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function duration(start: string, end: string | null): string {
  if (!end) return "—";
  const s = Math.max(0, Math.round((parse(end).getTime() - parse(start).getTime()) / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
}
