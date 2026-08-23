import {
  BookOpen,
  Bot,
  FileText,
  FolderOpen,
  Headphones,
  HelpCircle,
  LibraryBig,
  MessageCircle,
  Mic,
  PenLine,
  Sparkles,
  Target,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function LibraryConstellation({ className }: { className?: string }) {
  return (
    <div className={cn("library-constellation", className)} aria-hidden="true">
      <span className="library-constellation__orbit" />
      <ArtworkTile icon={Headphones} tone="listening" className="left-[3%] top-[34%]" />
      <ArtworkTile icon={BookOpen} tone="reading" className="left-[28%] top-[5%]" />
      <ArtworkTile icon={Target} tone="mock" className="left-[38%] top-[36%] scale-110" />
      <ArtworkTile icon={PenLine} tone="writing" className="right-[7%] top-[8%]" />
      <ArtworkTile icon={Mic} tone="speaking" className="bottom-[2%] right-[19%]" />
    </div>
  );
}

type StateArtworkVariant = "resources" | "articles" | "messages" | "community" | "ai" | "help";

const stateArtwork: Record<
  StateArtworkVariant,
  { main: LucideIcon; support: LucideIcon; detail: LucideIcon; tone: ArtworkTone }
> = {
  resources: { main: LibraryBig, support: FolderOpen, detail: BookOpen, tone: "reading" },
  articles: { main: FileText, support: BookOpen, detail: PenLine, tone: "writing" },
  messages: { main: MessageCircle, support: Sparkles, detail: BookOpen, tone: "listening" },
  community: { main: UsersRound, support: MessageCircle, detail: Sparkles, tone: "speaking" },
  ai: { main: Bot, support: Sparkles, detail: MessageCircle, tone: "mock" },
  help: { main: HelpCircle, support: BookOpen, detail: MessageCircle, tone: "listening" },
};

export function StateArtwork({
  variant,
  className,
}: {
  variant: StateArtworkVariant;
  className?: string;
}) {
  const visual = stateArtwork[variant];
  return (
    <div className={cn("state-artwork", className)} aria-hidden="true">
      <span className="state-artwork__halo" />
      <ArtworkTile
        icon={visual.main}
        tone={visual.tone}
        className="left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 scale-[1.35]"
      />
      <ArtworkTile icon={visual.support} tone="reading" className="left-[8%] top-[12%] scale-75" />
      <ArtworkTile
        icon={visual.detail}
        tone="writing"
        className="bottom-[9%] right-[5%] scale-75"
      />
    </div>
  );
}

type ArtworkTone = "listening" | "reading" | "writing" | "speaking" | "mock";

function ArtworkTile({
  icon: Icon,
  tone,
  className,
}: {
  icon: LucideIcon;
  tone: ArtworkTone;
  className?: string;
}) {
  return (
    <span className={cn("artwork-tile", `artwork-tile--${tone}`, className)}>
      <Icon className="h-6 w-6" strokeWidth={1.7} />
    </span>
  );
}

export type { StateArtworkVariant };
