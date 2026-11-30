"use client";

import { SpecimenCard } from "@/components/feed/specimen-card";
import { useUiTest } from "@/components/feed/use-ui-test";
import { FIXTURE_SPECIMENS } from "@/lib/catalog/fixtures/specimens";

/** Every hand-written fixture in a real feed card with "Test UI" (no heartbeat, no generator). */
export function TestUiProbe() {
  const tester = useUiTest();
  const testingId = tester.state.running ? tester.state.blockId : null;
  return (
    <div className="flex flex-col gap-6">
      {FIXTURE_SPECIMENS.map((f, i) => (
        <SpecimenCard
          key={f.style}
          id={i + 1}
          component={f.component}
          styleLabel={f.styleLabel}
          spec={f.spec}
          prompt={f.prompt}
          agentHidden={(testingId ?? -1) !== i + 1}
          test={{
            state: tester.state.blockId === i + 1 ? tester.state : null,
            busy: testingId !== null,
            onStart: () => void tester.start(i + 1),
            onStop: tester.stop,
            onDismiss: tester.dismiss,
          }}
        />
      ))}
    </div>
  );
}
