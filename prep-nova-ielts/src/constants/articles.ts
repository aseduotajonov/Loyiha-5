export const articleCategories = [
  "Exam strategy",
  "Listening tips",
  "Reading tips",
  "Writing tips",
  "Speaking tips",
  "Vocabulary",
  "Reading practice",
  "Study habits",
  "News & updates",
] as const;

export const articleSkillOptions = [
  { value: "LISTENING", label: "Listening" },
  { value: "READING", label: "Reading" },
  { value: "WRITING", label: "Writing" },
  { value: "SPEAKING", label: "Speaking" },
] as const;

export type ArticleSkillValue = (typeof articleSkillOptions)[number]["value"];

export const articleLicenseOptions = [
  "Original (PrepNova)",
  "CC BY 4.0",
  "CC BY-ND 4.0",
  "CC BY-SA 4.0",
  "Public domain",
  "Used with permission",
] as const;
