import { TestManager } from "@/components/ielts/test-manager";
import type { LegacyTest } from "@/lib/ielts/legacy";
export function AdminReadingManager({
  initialTests,
  ownerId,
}: {
  initialTests: LegacyTest[];
  ownerId: string;
}) {
  return (
    <TestManager tests={initialTests} module="academic" ownerId={ownerId} />
  );
}
