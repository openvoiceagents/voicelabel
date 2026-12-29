"""Terminal drawing for the guided setup: colors, boxes, arrow-key menus, a live checklist.

Everything degrades by itself: no color when NO_COLOR is set, the output is not a
terminal or TERM is dumb; ASCII instead of box characters when the terminal cannot
show UTF-8; numbered menus when arrow keys cannot be read (no termios, or not a tty).
"""

from __future__ import annotations

import os
import re
import shutil
import sys
import textwrap
import threading
import time
from typing import Callable, List, Optional, Sequence, Tuple, Union

Line = Union[str, Tuple[str, Callable[[str], str]]]

out = sys.stdout


def _color_ok() -> bool:
    if os.environ.get("NO_COLOR") or os.environ.get("TERM") == "dumb":
        return False
    return hasattr(out, "isatty") and out.isatty()


def _utf8_ok() -> bool:
    return "utf" in (getattr(out, "encoding", "") or "").lower()


COLOR = _color_ok()
UTF8 = _utf8_ok()
INTERACTIVE = sys.stdin.isatty() and hasattr(out, "isatty") and out.isatty()

ANSI = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]")


def _style(code: str) -> Callable[[str], str]:
    return lambda s: f"\x1b[{code}m{s}\x1b[0m" if COLOR else s


bold, dim = _style("1"), _style("2")
accent = _style("1;38;5;43")  # teal
good, bad, warn = _style("32"), _style("31"), _style("33")
inverse = _style("1;38;5;16;48;5;43")

TICK, CROSS, DOT, ARROW = ("✓", "✗", "•", "›") if UTF8 else ("+", "x", "*", ">")
SPIN = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏" if UTF8 else "|/-\\"
BOX = "╭╮╰╯─│" if UTF8 else "++++-|"


def width() -> int:
    return max(40, min(shutil.get_terminal_size((80, 24)).columns, 88))


def visible(s: str) -> int:
    return len(ANSI.sub("", s))


def write(s: str = "") -> None:
    out.write(s + "\n")
    out.flush()


def box(lines: Sequence[Line], title: str = "", tone: Callable[[str], str] = accent) -> None:
    """A rounded box sized to the terminal. A line is text, or (text, style) when a long
    styled line must wrap: the style is applied to each wrapped piece."""
    w = width() - 2
    inner = w - 6
    rows: List[str] = []
    for line in lines:
        body, style = (line, None) if isinstance(line, str) else line
        pieces = textwrap.wrap(ANSI.sub("", body), inner) if visible(body) > inner else [body]
        rows += [style(p) if style else p for p in pieces]
    tl, tr, bl, br, h, v = BOX
    head = f" {title} " if title else ""
    write(tone(tl + h + head + h * (w - 3 - visible(head)) + tr))
    for r in rows:
        write(f"{tone(v)}  {r}{' ' * max(0, inner + 2 - visible(r))}{tone(v)}")
    write(tone(bl + h * (w - 2) + br))


def header(version: str) -> None:
    write()
    box([f"{bold('Voicelabel')} {dim(version)}", "Make open-source voice AI your own product."], tone=accent)
    write()


def note(text: str) -> None:
    for line in textwrap.wrap(text, width() - 4):
        write(f"  {dim(line)}")


def error(title: str, hint: str = "", details: Sequence[str] = ()) -> None:
    write()
    lines: List[Line] = [(f"{CROSS} {title}", bad)]
    if hint:
        lines += ["", hint]
    box(lines, tone=bad)
    if details:
        write(dim("  What the cloud said:"))
        for d in details[-8:]:
            write(dim(f"    {d[: width() - 6]}"))


# ---- input ----------------------------------------------------------------------------


def _read_key() -> str:
    """One key press, with arrow keys as 'up'/'down'. Needs a POSIX terminal."""
    import termios
    import tty

    fd = sys.stdin.fileno()
    old = termios.tcgetattr(fd)
    try:
        tty.setraw(fd)
        ch = os.read(fd, 1).decode(errors="ignore")
        if ch == "\x1b":
            rest = os.read(fd, 2).decode(errors="ignore")
            return {"[A": "up", "[B": "down", "OA": "up", "OB": "down"}.get(rest, "esc")
        return {"\r": "enter", "\n": "enter", "\x03": "ctrl-c", "\x04": "ctrl-c", "k": "up", "j": "down"}.get(ch, ch)
    finally:
        termios.tcsetattr(fd, termios.TCSADRAIN, old)


def _can_arrow() -> bool:
    if not INTERACTIVE:
        return False
    try:
        import termios  # noqa: F401

        return True
    except ImportError:
        return False


def menu(question: str, options: Sequence[Tuple[str, str, str]], default: str, ask: Optional[Callable[[str], str]] = None) -> str:
    """Pick one of (key, label, hint). Arrow keys and Enter, or the number keys."""
    keys = [o[0] for o in options]
    pos = keys.index(default) if default in keys else 0
    write(bold(question))
    if ask is None and _can_arrow():
        key = _arrow_menu(options, pos)
        # Fold the question and its menu into one answered line.
        out.write(f"\x1b[{len(options) + 2}A\x1b[J")
        label = next(lbl for k, lbl, _ in options if k == key)
        write(f"  {good(TICK)} {question.strip()}  {accent(label)}")
        return key
    for i, (_, label, hint) in enumerate(options, 1):
        write(f"  {accent(str(i))}  {label}" + (f"  {dim(hint)}" if hint else ""))
    read = ask or input
    while True:
        answer = read(f"  Choose 1-{len(keys)} {dim(f'[{pos + 1}]')}: ").strip()
        if not answer:
            return keys[pos]
        if answer.isdigit() and 1 <= int(answer) <= len(keys):
            return keys[int(answer) - 1]
        write(warn(f"  Type a number from 1 to {len(keys)}, or press Enter for {pos + 1}."))


def _arrow_menu(options: Sequence[Tuple[str, str, str]], pos: int) -> str:
    n = len(options)

    def draw(first: bool) -> None:
        if not first:
            out.write(f"\x1b[{n}A")
        for i, (_, label, hint) in enumerate(options):
            line = f"  {accent(ARROW)} {bold(label)}" if i == pos else f"    {label}"
            out.write("\x1b[2K" + line + (f"  {dim(hint)}" if hint else "") + "\n")
        out.flush()

    out.write("\x1b[?25l")
    try:
        write(dim("  ↑ ↓ to move, Enter to choose" if UTF8 else "  up/down to move, Enter to choose"))
        draw(True)
        while True:
            key = _read_key()
            if key == "ctrl-c":
                raise KeyboardInterrupt
            if key in ("up", "down"):
                pos = (pos + (1 if key == "down" else -1)) % n
            elif key.isdigit() and 1 <= int(key) <= n:
                pos = int(key) - 1
                draw(False)
                return options[pos][0]
            elif key == "enter":
                return options[pos][0]
            draw(False)
    finally:
        out.write("\x1b[?25h")
        out.flush()


def text(question: str, default: str = "", check: Optional[Callable[[str], str]] = None, ask: Callable[[str], str] = input) -> str:
    """A typed answer; check returns an error message, or '' when the answer is fine."""
    while True:
        hint = f" {dim(f'[{default}]')}" if default else ""
        answer = ask(f"{bold(question)}{hint}: ").strip() or default
        problem = check(answer) if check else ""
        if not problem:
            return answer
        write(warn(f"  {problem}"))


def confirm(question: str, default: bool = True, ask: Optional[Callable[[str], str]] = None) -> bool:
    return menu(question, [("yes", "Yes", ""), ("no", "No", "")], "yes" if default else "no", ask) == "yes"


# ---- live checklist -------------------------------------------------------------------


class Steps:
    """A checklist: the current step spins with a timer; finished ones get a tick."""

    def __init__(self) -> None:
        self.current: Optional[str] = None
        self.started = 0.0
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self.live = COLOR and INTERACTIVE

    def _line(self, mark: str, label: str, secs: Optional[float] = None) -> str:
        t = f"  {dim(_clock(secs))}" if secs is not None else ""
        return f"  {mark} {label}{t}"

    def _spin(self) -> None:
        i = 0
        while not self._stop.wait(0.1):
            with self._lock:
                if self.current:
                    out.write("\r\x1b[2K" + self._line(accent(SPIN[i % len(SPIN)]), self.current, time.time() - self.started))
                    out.flush()
            i += 1

    def start(self, label: str) -> None:
        self.done()
        with self._lock:
            self.current, self.started = label, time.time()
        if self.live:
            if not self._thread:
                out.write("\x1b[?25l")
                self._thread = threading.Thread(target=self._spin, daemon=True)
                self._thread.start()
        else:
            write(self._line(DOT, label))

    def done(self, ok: bool = True, label: Optional[str] = None) -> None:
        with self._lock:
            if not self.current:
                return
            mark = good(TICK) if ok else bad(CROSS)
            line = self._line(mark, label or self.current, time.time() - self.started)
            self.current = None
        if self.live:
            out.write("\r\x1b[2K" + line + "\n")
            out.flush()
        elif not ok or label:
            write(line)

    def close(self, ok: bool = True) -> None:
        self.done(ok)
        self._stop.set()
        if self._thread:
            self._thread.join()
            out.write("\x1b[?25h")
            out.flush()


def _clock(secs: Optional[float]) -> str:
    s = int(secs or 0)
    return f"{s // 60}:{s % 60:02d}"
