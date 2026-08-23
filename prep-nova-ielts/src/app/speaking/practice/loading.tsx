import { LoadingState } from "@/components/ui/loading-state";

export default function SpeakingPracticeLoading() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-6xl items-center justify-center px-4 py-12">
      <LoadingState
        title="Loading speaking practice"
        description="Preparing published questions and your usage limits."
      />
    </main>
  );
}
