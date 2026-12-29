// The platform is a private workspace behind a sign-in, not a website: ask search
// engines to stay out. An owner who wants a public site puts it on another domain.
export function GET() {
  return new Response("User-agent: *\nDisallow: /\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" },
  });
}
