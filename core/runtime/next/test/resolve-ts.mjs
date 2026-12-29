// Lets `node --test` load the runtime's TypeScript, whose imports leave out ".ts"
// the way Next.js does. Node strips the types itself.
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (e) {
    if (!specifier.startsWith(".") || /\\.[cm]?[jt]sx?$/.test(specifier)) throw e;
    return next(specifier + ".ts", context);
  }
}`));
