"use strict";
const $ = (id) => document.getElementById(id);
const files = {};
const ORDER = ["waiting", "branding", "admin", "finishing"];

function initialOf(name) { return (name.trim()[0] || "?").toUpperCase(); }

function generatedMark(name, color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${color}"/><text x="32" y="43" text-anchor="middle" font-family="system-ui,sans-serif" font-size="34" font-weight="700" fill="#fff">${initialOf(name).replace(/[<&>"]/g, "")}</text></svg>`;
  return "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svg)));
}

function refreshPreview() {
  const name = $("name").value || "Acme Voice";
  const color = $("color").value;
  document.documentElement.style.setProperty("--brand", color);
  $("pv-name").textContent = name;
  $("pv-tagline").textContent = $("tagline").value || "Voice agents";
  $("pv-logo").src = files.favicon || files.logo || generatedMark(name, color);
}

for (const btn of document.querySelectorAll("[data-pick]")) {
  btn.addEventListener("click", () => $(btn.dataset.pick).click());
}
for (const key of ["logo", "logo_dark", "favicon"]) {
  $(key).addEventListener("change", () => {
    const f = $(key).files[0];
    if (!f) return;
    if (f.size > 1024 * 1024) { showError(`${f.name} is larger than 1 MB.`); return; }
    const reader = new FileReader();
    reader.onload = () => { files[key] = reader.result; $(`${key}-name`).textContent = f.name; refreshPreview(); };
    reader.readAsDataURL(f);
  });
}
$("color").addEventListener("input", () => { $("color-hex").value = $("color").value; refreshPreview(); });
$("color-hex").addEventListener("input", () => {
  const v = $("color-hex").value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(v)) { $("color").value = v; refreshPreview(); }
});
$("name").addEventListener("input", refreshPreview);
$("tagline").addEventListener("input", refreshPreview);
$("current-host").textContent = location.host;

function showError(msg) { const e = $("error"); e.textContent = msg; e.hidden = !msg; if (msg) e.scrollIntoView({ block: "center" }); }

$("form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  showError("");
  const body = {
    name: $("name").value, tagline: $("tagline").value, primary_color: $("color").value,
    look: document.querySelector("input[name=look]:checked").value,
    email: $("email").value, password: $("password").value, support_email: $("support").value,
    domain: $("domain").value, ...files,
  };
  $("submit").disabled = true;
  try {
    const res = await fetch("/setup/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { showError(data.detail || "Could not start setup."); $("submit").disabled = false; return; }
    $("form").hidden = true;
    document.querySelector("aside").hidden = true;
    $("progress").hidden = false;
  } catch {
    showError("Could not reach the server."); $("submit").disabled = false;
  }
});

function renderPlatform(p) {
  const el = $("platform");
  el.className = "status";
  if (p.phase === "ready") { el.textContent = "The platform is downloaded and running."; el.classList.add("ready"); }
  else if (p.phase === "failed") { el.textContent = p.message || "The platform failed to start."; el.classList.add("bad"); }
  else el.textContent = (p.message || "Downloading the platform in the background.") + " You can fill in the form meanwhile.";
}

function renderJob(job, finished) {
  const idx = finished.url ? ORDER.length : ORDER.indexOf(job.phase);
  for (const li of document.querySelectorAll("#steps li")) {
    const i = ORDER.indexOf(li.dataset.step);
    li.className = i < idx ? "done" : i === idx ? "now" : "";
  }
  $("progress-msg").textContent = job.message || "";
  if (job.phase === "error") {
    $("progress").hidden = true; $("form").hidden = false; document.querySelector("aside").hidden = false;
    $("submit").disabled = false; showError(job.error || "Setup failed.");
  }
}

let finishedUrl = "";
function goToPlatform() {
  const base = (finishedUrl || location.origin).replace(/\/$/, "");
  location.href = base + "/auth/login";
}
async function poll() {
  try {
    const res = await fetch("/setup/status", { cache: "no-store" });
    const type = res.headers.get("content-type") || "";
    if (!type.includes("application/json")) {
      // The proxy now serves the platform instead of this wizard: setup is over.
      goToPlatform(); return;
    }
    const s = await res.json();
    renderPlatform(s.platform || {});
    renderJob(s.job || {}, s.finished || {});
    if (s.finished && s.finished.url) {
      // Wait for the proxy switch (the response above stops being JSON) before leaving,
      // so the sign-in page is really there when the browser arrives.
      finishedUrl = s.finished.url;
      $("progress-title").textContent = "Your platform is ready";
      $("progress-msg").textContent = s.finished.note
        ? s.finished.note + " Opening your sign-in page…"
        : "Opening your sign-in page…";
    }
  } catch {
    // Moving to the owner's domain: once the proxy switches, this address stops answering.
    if (finishedUrl && new URL(finishedUrl).host !== location.host) { goToPlatform(); return; }
    /* otherwise the proxy is reloading; keep polling */
  }
  setTimeout(poll, 2000);
}
refreshPreview();
poll();
