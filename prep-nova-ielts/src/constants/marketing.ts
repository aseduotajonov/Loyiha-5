import { SPEAKING_ENABLED } from "@/constants/speaking";

export const disclaimerText =
  "This platform is an independent IELTS preparation tool and is not affiliated with IELTS, British Council, IDP, or Cambridge.";

export const faqs = [
  {
    question: "Is PrepNova IELTS an official IELTS product?",
    answer: disclaimerText,
  },
  {
    question: "Can I start without paying?",
    answer:
      "Yes. The Free plan includes limited practice and feedback usage. Current limits are listed on the Pricing page and in your Billing area.",
  },
  {
    question: "Does the platform cover all IELTS skills?",
    answer:
      SPEAKING_ENABLED
        ? "PrepNova includes practice for Listening, Reading, Writing, and Speaking. Availability varies by plan and published test content."
        : "Listening, Reading, and Writing practice is available now, and Speaking practice is coming soon. Availability varies by plan and published test content.",
  },
  {
    question: "What is the difference between Academic and General Training?",
    answer:
      "Both formats assess Listening, Reading, Writing, and Speaking, but Reading and Writing content differs. PrepNova identifies the format on activities where the published content supports it.",
  },
  {
    question: "Are PrepNova band scores official?",
    answer:
      `No. Listening and Reading practice can be converted from answer keys into approximate bands. ${SPEAKING_ENABLED ? "Writing and Speaking feedback" : "Writing feedback"} may include an AI estimate. Certified results come only from an authorized test provider.`,
  },
  {
    question: "How does AI feedback work?",
    answer:
      `AI feedback is designed to help you review ${SPEAKING_ENABLED ? "writing and speaking responses" : "writing responses"} against IELTS-style criteria. It should support study, not replace teacher judgment.`,
  },
  {
    question: "Can teachers use PrepNova IELTS?",
    answer:
      "PrepNova is currently presented as a self-study product. Administrative tools support content management, but no public teacher workflow is promised.",
  },
  {
    question: "Is human evaluation included?",
    answer:
      "Human review is not promised unless it is explicitly listed in the selected plan or submission status. The current product primarily provides objective scoring and AI-assisted practice feedback.",
  },
  {
    question: "Which devices are supported?",
    answer:
      `The learning workspace is responsive across desktop, tablet, and mobile. A keyboard is recommended for Writing${SPEAKING_ENABLED ? ", headphones for Listening, and a working microphone for Speaking" : " and headphones for Listening"}. Complete multi-skill practice is easiest on desktop.`,
  },
  ...(SPEAKING_ENABLED
    ? [
        {
          question: "Why does Speaking ask for microphone permission?",
          answer:
            "Permission is used only when you choose to record a speaking response. PrepNova provides a device check and visible recording and upload states before a response is evaluated.",
        },
      ]
    : []),
  {
    question: "How do cancellation and refunds work?",
    answer:
      "Recurring plans can be managed through the Billing area. Cancellation timing and refund eligibility are explained in the Terms and Refund Policy and confirmed before payment.",
  },
  {
    question: "How is my practice data handled?",
    answer:
      "PrepNova stores the account, attempt, draft, recording, and evaluation data required to provide the service. The Privacy page explains categories, purpose, retention, and user choices.",
  },
] as const;
