"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { ReadingTestRunner } from "@/components/reading/reading-test-runner";
import { ListeningTestRunner } from "@/components/listening/listening-test-runner";
import type { AuthorDocument } from "@/lib/ielts/model";
import { previewTest } from "@/lib/ielts/student";
import { Button } from "@/components/ui/button";
export function StudentPreview({ document }: { document: AuthorDocument }) {
  const [mobile, setMobile] = useState(false);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const test = previewTest(document);
  const props = {
    preview: true,
    mode: "practice" as const,
    test,
    initialAttemptId: null,
    initialCurrentQuestionIndex: 0,
    initialTimeRemainingSec: null,
    initialAnswers: {},
  };
  return (
    <div>
      <p className="mb-3 text-sm text-muted-foreground">
        Student preview. Answers stay in memory; no attempt is created.
      </p>
      <Button variant="outline" size="sm" onClick={() => setMobile(!mobile)}>
        {mobile ? "Desktop width" : "Mobile width"}
      </Button>
      <div className="max-w-full overflow-auto">
        <iframe
          title="Student preview viewport"
          className="mt-3 h-[850px] max-w-full rounded border bg-surface"
          style={{ width: mobile ? 390 : "100%" }}
          srcDoc={
            '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="preview-root"></div></body></html>'
          }
          onLoad={(event) => {
            const frame = event.currentTarget.contentDocument;
            if (!frame) return;
            window.document
              .querySelectorAll('link[rel="stylesheet"],style')
              .forEach((node) => frame.head.appendChild(node.cloneNode(true)));
            frame.body.className = window.document.body.className;
            setContainer(frame.getElementById("preview-root"));
          }}
        />
        {container &&
          createPortal(
            <div>
              {document.module === "listening" ? (
                <ListeningTestRunner {...props} />
              ) : (
                <ReadingTestRunner {...props} />
              )}
            </div>,
            container,
          )}
      </div>
    </div>
  );
}
