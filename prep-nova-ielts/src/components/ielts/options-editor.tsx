"use client";
import { useState } from "react";
export function OptionsEditor({
  value,
  onChange,
  label,
}: {
  value: { label: string; text: string }[];
  onChange: (options: { label: string; text: string }[]) => void;
  label: string;
}) {
  const [text, setText] = useState<string | null>(null);
  return (
    <label className="block">
      {label}
      <textarea
        className="w-full rounded-md border border-input bg-surface px-3 py-2 text-sm"
        value={text ?? value.map((o) => `${o.label} | ${o.text}`).join("\n")}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text !== null) {
            onChange(
              text
                .split("\n")
                .filter((line) => line.trim())
                .map((line, i) => {
                  const [label, ...rest] = line.split("|");
                  return {
                    label: rest.length
                      ? label.trim()
                      : String.fromCharCode(65 + i),
                    text: rest.length ? rest.join("|").trim() : label.trim(),
                  };
                }),
            );
            setText(null);
          }
        }}
      />
    </label>
  );
}
