import { brandLook, type Look } from "./brand";
import { LOOK_LIST } from "./looks.gen";

type Shell = (typeof LOOK_LIST)[number]["shell"];
const SHELLS = Object.fromEntries(LOOK_LIST.map((l) => [l.id, l.shell])) as Record<Look, Shell>;

/** How the current look arranges the app shell (look.json "shell"). */
export function lookShell(): Shell {
  return SHELLS[brandLook()];
}

/** Runs before React to pick light or dark without a flash. */
export function themeBootScript(): string {
  const dark = lookShell().defaultDark;
  return `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':${dark};document.documentElement.classList.toggle('dark',d);}catch(e){document.documentElement.classList.toggle('dark',${dark});}})();`;
}
