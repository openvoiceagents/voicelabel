// Page header that follows the owner's look. Used on the agent list.
import type { ReactNode } from "react";

import { brandLook } from "@/rb/brand";

export function RbPageHeader({ title, description, children }: {
  title: string;
  description?: string;
  /** Kept for callers from earlier versions; unused. */
  crumb?: string;
  children?: ReactNode;
}) {
  const look = brandLook();
  const actions = children && <div className="flex flex-wrap gap-2">{children}</div>;
  if (look === "swiss") {
    return (
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-foreground pb-6">
        <div>
          <h1 className="text-[3.5rem] font-bold leading-none tracking-[-0.045em]">{title}</h1>
          {description && <p className="mt-3 text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
    );
  }
  if (look === "material") {
    return (
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2.25rem] font-normal leading-[2.75rem]">{title}</h1>
          {description && <p className="mt-1 text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
    );
  }
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[2.125rem] font-bold leading-tight tracking-[-0.025em]">{title}</h1>
        {description && <p className="mt-1 text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
