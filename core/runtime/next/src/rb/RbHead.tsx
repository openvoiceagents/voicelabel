import { brandAsset } from "./brand";
import { loadBrand } from "./brand.server";
import { brandCss } from "./theme";

/** Brand color and theme overrides, then the owner's custom stylesheet: last wins. */
export function RbHead() {
  const b = loadBrand();
  return (
    <>
      <style id="rb-theme" dangerouslySetInnerHTML={{ __html: brandCss(b.primary_color, b.theme) }} />
      {b.has_custom_css && <link id="rb-custom-css" rel="stylesheet" href={brandAsset("custom.css")} />}
    </>
  );
}
