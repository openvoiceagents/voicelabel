"use client";
// Talk to an agent from the browser, before any phone number is set up. Shows what the
// agent and you said, as the agent program transcribes it.
import { Room, RoomEvent, Track } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useCan } from "@/components/rb/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";

type Line = { id: string; who: "agent" | "you"; text: string };

export function TestCall({ agentId }: { agentId: number }) {
  const [state, setState] = useState<"idle" | "connecting" | "waiting" | "live">("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLDivElement>(null);

  const hangUp = () => {
    void room.current?.disconnect();
    room.current = null;
    setState("idle");
  };
  useEffect(() => hangUp, []);
  const can = useCan();

  const start = async () => {
    setState("connecting");
    setLines([]);
    const res = await api<{ url: string; token: string }>(`/api/agents/${agentId}/test`, { method: "POST" });
    if (!res.ok) return void (toast.error(res.error), setState("idle"));
    const r = new Room();
    room.current = r;
    r.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === Track.Kind.Audio) audio.current?.appendChild(track.attach());
    });
    r.on(RoomEvent.ParticipantConnected, () => setState("live"));
    r.on(RoomEvent.Disconnected, () => setState("idle"));
    // Each transcription segment arrives as a text stream; later chunks of one segment replace earlier ones.
    r.registerTextStreamHandler("lk.transcription", async (reader, from) => {
      const id = reader.info.attributes?.["lk.segment_id"] ?? reader.info.id;
      const who = from.identity === r.localParticipant.identity ? "you" : "agent";
      let text = "";
      for await (const chunk of reader) {
        text += chunk;
        setLines((ls) => [...ls.filter((l) => l.id !== id), { id, who, text }]);
      }
    });
    try {
      await r.connect(res.data.url, res.data.token);
      await r.localParticipant.setMicrophoneEnabled(true);
      setState(r.remoteParticipants.size ? "live" : "waiting");
    } catch {
      toast.error("Could not start the call. Allow the microphone, and check that the platform's media server is running.");
      hangUp();
    }
  };

  if (!can("calls.create")) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Test call</CardTitle>
        <CardDescription>Talk to this agent from your browser, using its saved settings. Save changes first.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {state === "idle" ? (
          <Button type="button" onClick={() => void start()}>Start test call</Button>
        ) : (
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" onClick={hangUp}>Hang up</Button>
            <span className="text-sm text-muted-foreground">{state === "live" ? "Connected. Speak now." : state === "waiting" ? "Waiting for the agent to join..." : "Connecting..."}</span>
          </div>
        )}
        {lines.length > 0 && (
          <div className="space-y-2" aria-live="polite">
            {lines.map((l) => (
              <p key={l.id} className={l.who === "agent" ? "" : "text-right text-muted-foreground"}>
                <span className="mr-2 text-xs uppercase tracking-wide text-muted-foreground">{l.who === "agent" ? "Agent" : "You"}</span>
                {l.text}
              </p>
            ))}
          </div>
        )}
        <div ref={audio} hidden />
      </CardContent>
    </Card>
  );
}
