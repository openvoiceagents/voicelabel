'use client';

import { useCreateBlankWorkflow } from '@/components/workflow/useCreateBlankWorkflow';

// Replaces upstream's gate. The natural-language agent builder runs only on the
// upstream vendor's hosted models, which this white-label build does not use,
// so the builder is replaced by a pointer to the canvas editor. Same props as upstream.
type BuilderDograhGateProps = {
    reason: 'missing' | 'invalid';
    onConnected: () => Promise<void> | void;
    offerBlankCanvas: boolean;
};

export function BuilderDograhGate({ offerBlankCanvas }: BuilderDograhGateProps) {
    const { createBlankWorkflow, pendingLabel, ready } = useCreateBlankWorkflow();

    return <div role="region" aria-label="Agent builder" className="space-y-4 rounded-xl border bg-background p-5 text-left">
        <div>
            <h2 className="text-base font-medium">Build your agent on the canvas</h2>
            <p className="mt-1 text-sm text-muted-foreground">
                Design the conversation step by step in the visual editor: add nodes, write their prompts and connect them.
            </p>
        </div>
        {offerBlankCanvas && <button type="button" className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50" disabled={Boolean(pendingLabel) || !ready} onClick={() => void createBlankWorkflow()}>
            {pendingLabel ?? 'Start from a blank canvas'}
        </button>}
    </div>;
}
