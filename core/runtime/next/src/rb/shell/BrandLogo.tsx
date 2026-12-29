// The brand's logo, mark or dark-background logo, from /rb-assets (uploaded in
// Settings > Branding, or generated from the brand name and color).
import { cn } from "@/lib/utils";
import { brandAsset, brandName } from "@/rb/brand";

export function BrandLogo({ className, inverse = false, mark = false }: { className?: string; inverse?: boolean; mark?: boolean }) {
  const alt = brandName();
  if (mark || inverse) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={brandAsset(mark ? "mark" : "logo-dark")} alt={alt} className={cn("w-auto select-none", className)} />;
  }
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={brandAsset("logo")} alt={alt} className={cn("block w-auto select-none dark:hidden", className)} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={brandAsset("logo-dark")} alt={alt} className={cn("hidden w-auto select-none dark:block", className)} />
    </>
  );
}
