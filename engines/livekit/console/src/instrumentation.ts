// Loads the brand on the server before any page module runs.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("@/rb/brand.server");
}
