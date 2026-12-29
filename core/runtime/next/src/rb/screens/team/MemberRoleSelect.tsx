"use client";
// Role picker for the Team page. Lists only the roles the signed-in member may give out.
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { type RoleOption, roleLabel } from "./roles";

export function MemberRoleSelect({ value, roles, onChange, disabled, ariaLabel }: { value: string; roles: RoleOption[]; onChange: (value: string) => void; disabled?: boolean; ariaLabel?: string }) {
  const options = roles.filter((r) => r.assignable || r.role === value);
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger aria-label={ariaLabel} className="w-36">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((r) => (
          <SelectItem key={r.role} value={r.role} disabled={!r.assignable}>
            {roleLabel(r.role)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
