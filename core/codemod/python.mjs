// The Python used by the backend codemod and the guard: $RB_PYTHON, or the newest
// python3 on PATH that is at least 3.10.
import { execFileSync } from "node:child_process";

export function findPython() {
  const found =
    process.env.RB_PYTHON ||
    ["python3.13", "python3.12", "python3.11", "python3.10", "python3"].find((p) => {
      try {
        execFileSync(p, ["-c", "import sys; assert sys.version_info >= (3, 10)"], { stdio: "ignore" });
        return true;
      } catch {
        return false;
      }
    });
  if (!found) throw new Error("Python 3.10 or newer is required (set RB_PYTHON to choose one).");
  return found;
}
