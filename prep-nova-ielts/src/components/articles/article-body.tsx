import type { ReactNode } from "react";
import { parseArticleBody, type ArticleInline } from "@/lib/article-format";

/** Renders an article body from the safe Markdown subset. No raw HTML is ever injected. */
export function ArticleBody({
  body,
  className = "",
}: {
  body: string;
  className?: string;
}) {
  const blocks = parseArticleBody(body);

  return (
    <div
      className={`grid gap-5 text-[15px] leading-7 text-foreground/90 sm:text-base sm:leading-8 ${className}`}
    >
      {blocks.map((block, index) => {
        switch (block.type) {
          case "heading":
            return block.level === 2 ? (
              <h2
                key={index}
                className="mt-4 text-2xl font-bold tracking-tight text-foreground"
              >
                <Inline parts={block.content} />
              </h2>
            ) : (
              <h3
                key={index}
                className="mt-2 text-xl font-bold text-foreground"
              >
                <Inline parts={block.content} />
              </h3>
            );
          case "quote":
            return (
              <blockquote
                key={index}
                className="rounded-r-xl border-l-4 border-primary bg-primary-subtle/60 px-5 py-3 font-medium text-foreground"
              >
                <Inline parts={block.content} />
              </blockquote>
            );
          case "list": {
            const ListTag = block.ordered ? "ol" : "ul";
            return (
              <ListTag
                key={index}
                className={`grid gap-2 pl-6 ${block.ordered ? "list-decimal" : "list-disc"} marker:text-primary`}
              >
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex} className="pl-1">
                    <Inline parts={item} />
                  </li>
                ))}
              </ListTag>
            );
          }
          case "image":
            return (
              <figure key={index} className="grid gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={block.src}
                  alt={block.alt}
                  loading="lazy"
                  className="w-full rounded-2xl border border-border object-contain"
                />
                {block.alt ? (
                  <figcaption className="text-center text-xs text-muted-foreground">
                    {block.alt}
                  </figcaption>
                ) : null}
              </figure>
            );
          default:
            return (
              <p key={index}>
                <Inline parts={block.content} />
              </p>
            );
        }
      })}
    </div>
  );
}

function Inline({ parts }: { parts: ArticleInline[] }): ReactNode {
  return parts.map((part, index) => {
    switch (part.type) {
      case "strong":
        return (
          <strong key={index} className="font-bold text-foreground">
            {part.text}
          </strong>
        );
      case "em":
        return <em key={index}>{part.text}</em>;
      case "link": {
        const external = /^https?:\/\//i.test(part.href);
        return (
          <a
            key={index}
            href={part.href}
            className="font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
            {...(external
              ? { target: "_blank", rel: "noopener noreferrer nofollow" }
              : {})}
          >
            {part.text}
          </a>
        );
      }
      default:
        return <span key={index}>{part.text}</span>;
    }
  });
}
