import { TestManager } from "@/components/ielts/test-manager";
import type { LegacyTest } from "@/lib/ielts/legacy";
export function AdminListeningManager({
  tests,
  ownerId,
}: {
  tests: LegacyTest[];
  ownerId: string;
}) {
  return <TestManager tests={tests} module="listening" ownerId={ownerId} />;
}
