"use client";
// One service an agent uses (language model, speech to text or text to speech): the
// provider, then the model, stored together as "provider/model". Models are suggestions;
// any model the provider offers can be typed.
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { KIND_LABELS, type Kind, PROVIDERS } from "@/lib/providers";

export function ServicePicker({ kind, value, onChange, keysSet }: { kind: Kind; value: string; onChange: (v: string) => void; keysSet: string[] | null }) {
  const i = value.indexOf("/");
  const providerId = i > 0 ? value.slice(0, i) : "";
  const model = i > 0 ? value.slice(i + 1) : "";
  const provider = PROVIDERS[kind].find((p) => p.id === providerId);
  const missingKey = provider && keysSet && !keysSet.includes(provider.key);

  return (
    <div className="grid gap-2">
      <Label>{KIND_LABELS[kind]}</Label>
      <div className="flex flex-wrap gap-2">
        <Select value={providerId} onValueChange={(p) => onChange(`${p}/${PROVIDERS[kind].find((x) => x.id === p)?.models[0] ?? ""}`)}>
          <SelectTrigger className="w-64" aria-label={`${KIND_LABELS[kind]} service`}>
            <SelectValue placeholder="Choose a service" />
          </SelectTrigger>
          <SelectContent>
            {PROVIDERS[kind].map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          className="w-64"
          aria-label={`${KIND_LABELS[kind]} model`}
          placeholder="Model"
          list={`models-${kind}`}
          value={model}
          disabled={!provider}
          onChange={(e) => onChange(`${providerId}/${e.target.value}`)}
        />
        <datalist id={`models-${kind}`}>
          {provider?.models.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </div>
      {missingKey && (
        <p className="text-sm text-amber-600 dark:text-amber-400">
          No {provider.label} key yet. An admin adds it in <a className="underline" href="/settings/providers">Settings &gt; Providers</a>; calls fail until then.
        </p>
      )}
    </div>
  );
}
