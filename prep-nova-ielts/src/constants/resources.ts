import type { PrepNovaIconName } from "@/components/prepnova/prepnova-assets";

export type ResourceSkill =
  "listening" | "reading" | "writing" | "speaking" | "vocabulary";

export type ExternalResource = {
  title: string;
  publisher: string;
  href: string;
  kind: string;
  description: string;
};

export type ResourceSkillGroup = {
  skill: ResourceSkill;
  label: string;
  icon: PrepNovaIconName;
  /** Tailwind classes for the skill's icon tile. */
  tone: string;
  /** Tailwind classes for the skill's accent text and borders. */
  accent: string;
  summary: string;
  practice: { label: string; href: string };
  resources: ExternalResource[];
};

/** Free material published by the organisations that run the IELTS test. */
export const officialResources: ExternalResource[] = [
  {
    title: "IELTS.org",
    publisher: "IELTS partners",
    href: "https://ielts.org/",
    kind: "Test format",
    description:
      "Official test format, band score descriptors and how each skill is marked.",
  },
  {
    title: "Take IELTS",
    publisher: "British Council",
    href: "https://takeielts.britishcouncil.org/",
    kind: "Practice tests",
    description:
      "Free sample tests for every skill, preparation courses and test-day advice.",
  },
  {
    title: "IELTS by IDP",
    publisher: "IDP Education",
    href: "https://ielts.idp.com/",
    kind: "Preparation",
    description:
      "Free practice materials, webinars and guides from an official test provider.",
  },
];

/** Trusted free sources, grouped by the skill they help most. */
export const skillResourceGroups: ResourceSkillGroup[] = [
  {
    skill: "listening",
    label: "Listening",
    icon: "listening",
    tone: "bg-listening-subtle text-listening-strong",
    accent: "text-listening-strong",
    summary: "Train your ear on clear British and international accents.",
    practice: { label: "Listening tests", href: "/tests/listening" },
    resources: [
      {
        title: "6 Minute English",
        publisher: "BBC Learning English",
        href: "https://www.bbc.co.uk/learningenglish/english/features/6-minute-english",
        kind: "Podcast",
        description:
          "Short weekly discussions with transcripts and key vocabulary.",
      },
      {
        title: "TED Talks",
        publisher: "TED",
        href: "https://www.ted.com/talks",
        kind: "Video",
        description:
          "Academic-style talks with subtitles, close to Section 4 lectures.",
      },
    ],
  },
  {
    skill: "reading",
    label: "Reading",
    icon: "reading",
    tone: "bg-reading-subtle text-reading-strong",
    accent: "text-reading-strong",
    summary: "Read academic texts on the topics IELTS passages draw from.",
    practice: { label: "Reading tests", href: "/tests/reading" },
    resources: [
      {
        title: "The Conversation",
        publisher: "Academics & journalists",
        href: "https://theconversation.com/",
        kind: "Articles",
        description:
          "Research explained by university academics: science, society and environment.",
      },
      {
        title: "BBC Learning English",
        publisher: "BBC",
        href: "https://www.bbc.co.uk/learningenglish",
        kind: "Lessons",
        description:
          "News-based reading lessons graded by level, with vocabulary support.",
      },
    ],
  },
  {
    skill: "writing",
    label: "Writing",
    icon: "writing",
    tone: "bg-writing-subtle text-writing-strong",
    accent: "text-writing-strong",
    summary: "Practise describing real data and building clear arguments.",
    practice: { label: "Writing tasks", href: "/writing" },
    resources: [
      {
        title: "Our World in Data",
        publisher: "University of Oxford",
        href: "https://ourworldindata.org/",
        kind: "Charts",
        description:
          "Real charts and tables to practise Task 1 descriptions and comparisons.",
      },
      {
        title: "IELTS Writing band descriptors",
        publisher: "IELTS partners",
        href: "https://ielts.org/",
        kind: "Marking criteria",
        description:
          "See exactly what examiners look for at each band before you write.",
      },
    ],
  },
  {
    skill: "speaking",
    label: "Speaking",
    icon: "speaking",
    tone: "bg-speaking-subtle text-speaking-strong",
    accent: "text-speaking-strong",
    summary: "Hear natural spoken English and shadow it out loud.",
    practice: { label: "Speaking practice", href: "/speaking" },
    resources: [
      {
        title: "BBC Learning English",
        publisher: "BBC",
        href: "https://www.bbc.co.uk/learningenglish",
        kind: "Pronunciation",
        description:
          "Pronunciation videos and everyday expressions to copy and repeat.",
      },
    ],
  },
  {
    skill: "vocabulary",
    label: "Vocabulary",
    icon: "vocabulary",
    tone: "bg-primary-subtle text-primary",
    accent: "text-primary",
    summary: "Check meaning, collocations and pronunciation of every new word.",
    practice: { label: "Vocabulary notebook", href: "/vocabulary" },
    resources: [
      {
        title: "Cambridge Dictionary",
        publisher: "Cambridge University Press",
        href: "https://dictionary.cambridge.org/",
        kind: "Dictionary",
        description:
          "Learner definitions, example sentences and British/US audio.",
      },
      {
        title: "Oxford Learner's Dictionaries",
        publisher: "Oxford University Press",
        href: "https://www.oxfordlearnersdictionaries.com/",
        kind: "Word lists",
        description:
          "Learner dictionary plus the Oxford 3000 and 5000 core word lists.",
      },
    ],
  },
];
