"use client";

// The look picker on the Branding page: one card per look folder (core/runtime/next/looks/).
import { LOOK_LIST } from "@/rb/looks.gen";

export function LookPicker({ value, onChange, disabled }: { value: string; onChange: (look: string) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Look" className="grid gap-3 sm:grid-cols-3">
      {LOOK_LIST.map((l) => {
        const on = value === l.id;
        return (
          <button key={l.id} type="button" role="radio" aria-checked={on} disabled={disabled}
            onClick={() => onChange(l.id)}
            className={`flex flex-col gap-2 rounded-lg border p-3 text-left transition-colors disabled:opacity-60 ${on ? "border-primary ring-2 ring-primary/30" : "hover:bg-accent"}`}>
            <LookThumb nav={l.shell.nav} />
            <span className="text-sm font-medium">{l.name}</span>
            <span className="text-xs text-muted-foreground">{l.summary}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Small drawing of a look's layout (sidebar, rail or top bar), in the brand color. */
function LookThumb({ nav }: { nav: string }) {
  const p = "var(--primary)";
  if (nav === "top") {
    return <svg viewBox="0 0 120 72" className="w-full" aria-hidden>
      <rect width="120" height="72" fill="#fff" />
      <rect x="6" y="5" width="10" height="4" fill="#111" />
      <rect x="40" y="6" width="12" height="2" fill="#999" /><rect x="56" y="6" width="12" height="2" fill={p} /><rect x="72" y="6" width="12" height="2" fill="#999" />
      <rect x="0" y="13" width="120" height="0.8" fill="#111" />
      <rect x="6" y="19" width="52" height="9" fill="#111" />
      <rect x="0" y="33" width="120" height="0.8" fill="#111" />
      {[0, 1, 2].map((i) => <g key={i}><rect x={6 + i * 38} y="38" width="5" height="2" fill="#999" /><rect x={6 + i * 38} y="43" width="22" height="7" fill="#111" /></g>)}
      <line x1="42" y1="35" x2="42" y2="54" stroke="#ddd" strokeWidth=".6" /><line x1="80" y1="35" x2="80" y2="54" stroke="#ddd" strokeWidth=".6" />
      {[0, 1].map((i) => <rect key={i} x="6" y={60 + i * 5} width="108" height="0.6" fill="#ddd" />)}
    </svg>;
  }
  if (nav === "rail") {
    const tone = (n: number) => `color-mix(in oklab, ${p} ${n}%, white)`;
    return <svg viewBox="0 0 120 72" className="w-full rounded-xl" aria-hidden>
      <rect width="120" height="72" fill={tone(4)} />
      <rect width="18" height="72" fill={tone(8)} />
      {[14, 26, 38, 50].map((y, i) => <rect key={y} x="3" y={y} width="12" height="7" rx="3.5" fill={i === 0 ? tone(30) : "transparent"} />)}
      {[14, 26, 38, 50].map((y) => <circle key={y} cx="9" cy={y + 3.5} r="2" fill={p} opacity=".8" />)}
      <rect x="26" y="8" width="40" height="6" rx="1" fill="#333" opacity=".75" />
      <rect x="92" y="6" width="22" height="10" rx="4" fill={tone(30)} />
      {[0, 1, 2].map((i) => <rect key={i} x={26 + i * 31} y="22" width="27" height="18" rx="5" fill={tone(14)} />)}
      <rect x="26" y="46" width="88" height="20" rx="5" fill={tone(9)} />
      <circle cx="33" cy="56" r="4" fill={tone(30)} />
    </svg>;
  }
  return <svg viewBox="0 0 120 72" className="w-full rounded-xl" aria-hidden>
    <defs>
      <radialGradient id="rb-glass-bg" cx="0" cy="0" r="1.2"><stop offset="0" stopColor={p} stopOpacity=".28" /><stop offset="1" stopColor={p} stopOpacity="0" /></radialGradient>
    </defs>
    <rect width="120" height="72" fill="#f6f6f8" />
    <rect width="120" height="72" fill="url(#rb-glass-bg)" />
    <rect x="4" y="4" width="30" height="64" rx="6" fill="#fff" opacity=".7" />
    <rect x="8" y="9" width="7" height="7" rx="2" fill={p} />
    {[22, 30, 38, 46].map((y, i) => <rect key={y} x="8" y={y} width="22" height="5" rx="2" fill={i === 0 ? p : "#d9d9de"} />)}
    <rect x="42" y="8" width="28" height="7" rx="2" fill="#1c1c1e" />
    {[0, 1, 2].map((i) => <rect key={i} x={42 + i * 25} y="22" width="22" height="16" rx="5" fill="#fff" opacity=".8" />)}
    <rect x="42" y="44" width="72" height="22" rx="5" fill="#fff" opacity=".8" />
    {[0, 1].map((i) => <rect key={i} x="46" y={51 + i * 7} width="64" height="0.6" fill="#e3e3e8" />)}
  </svg>;
}
