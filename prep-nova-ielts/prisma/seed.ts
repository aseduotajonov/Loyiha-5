import {
  BillingInterval,
  DifficultyLevel,
  QuestionType,
  SkillType,
  TestType,
  UserRole,
  WritingTaskType,
} from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { prisma } from "../src/lib/prisma";
import { planCatalog, type PlanSlug } from "../src/constants/billing";
import { writingSampleTasks } from "./writing-samples";

async function main() {
  const databaseUrl =
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@localhost:5432/prepnova_ielts?schema=public";
  const isLocalDatabase = /(?:localhost|127\.0\.0\.1)/i.test(databaseUrl);
  const adminEmail = (
    process.env.SEED_ADMIN_EMAIL || "admin@prepnova.test"
  ).toLowerCase();
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD || (isLocalDatabase ? "AdminPass123!" : "");
  const adminName = process.env.SEED_ADMIN_NAME || "PrepNova Admin";
  if (adminPassword.length < 12) {
    throw new Error(
      "Set SEED_ADMIN_PASSWORD to at least 12 characters before seeding a remote database.",
    );
  }
  const adminPasswordHash = await hashPassword(adminPassword);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: adminName,
      role: UserRole.ADMIN,
      status: "ACTIVE",
      passwordHash: adminPasswordHash,
      emailVerified: new Date(),
    },
    create: {
      name: adminName,
      email: adminEmail,
      role: UserRole.ADMIN,
      status: "ACTIVE",
      passwordHash: adminPasswordHash,
      emailVerified: new Date(),
      profile: {
        create: {
          currentIeltsLevel: 8,
          targetBand: 9,
          weakestSkill: SkillType.WRITING,
          studyTimePerDay: 60,
          preferredLanguage: "English",
          goal: "Admin account for managing PrepNova IELTS.",
          onboardingCompleted: true,
        },
      },
    },
  });

  const seedDemoStudent =
    isLocalDatabase || process.env.SEED_DEMO_STUDENT === "true";
  if (seedDemoStudent) {
    const studentPasswordHash = await hashPassword(
      process.env.SEED_STUDENT_PASSWORD || "StudentPass123!",
    );
    await prisma.user.upsert({
      where: { email: "student@prepnova.test" },
      update: {
        name: "Demo Student",
        role: UserRole.STUDENT,
        status: "ACTIVE",
        passwordHash: studentPasswordHash,
      emailVerified: new Date(),
      },
      create: {
        name: "Demo Student",
        email: "student@prepnova.test",
        role: UserRole.STUDENT,
        status: "ACTIVE",
        passwordHash: studentPasswordHash,
      emailVerified: new Date(),
        profile: {
          create: {
            currentIeltsLevel: 5.5,
            targetBand: 7,
            examDate: new Date("2026-12-15T00:00:00.000Z"),
            weakestSkill: SkillType.SPEAKING,
            studyTimePerDay: 90,
            preferredLanguage: "English",
            goal: "Improve IELTS band score for university admission.",
            onboardingCompleted: true,
          },
        },
      },
    });
  }

  for (const slug of Object.keys(planCatalog) as PlanSlug[]) {
    const plan = planCatalog[slug];
    const stripePriceId = getStripePlanValue(slug, "PRICE");
    const stripeProductId = getStripePlanValue(slug, "PRODUCT");
    // Optional so'm price for Payme/Click, e.g. PLAN_BASIC_PRICE_UZS=99000.
    const priceUzsValue = Number(process.env[`PLAN_${slug.toUpperCase()}_PRICE_UZS`]);
    const priceUzs =
      Number.isInteger(priceUzsValue) && priceUzsValue > 0 ? priceUzsValue : undefined;

    await prisma.plan.upsert({
      where: { slug },
      update: {
        name: plan.name,
        description: plan.description,
        priceCents: plan.priceCents,
        currency: plan.currency,
        interval: BillingInterval.MONTHLY,
        features: plan.features,
        entitlements: plan.entitlements,
        sortOrder: plan.sortOrder,
        isPopular: plan.isPopular,
        isActive: true,
        ...(stripePriceId ? { stripePriceId } : {}),
        ...(stripeProductId ? { stripeProductId } : {}),
        ...(priceUzs ? { priceUzs } : {}),
      },
      create: {
        priceUzs,
        name: plan.name,
        slug,
        description: plan.description,
        priceCents: plan.priceCents,
        currency: plan.currency,
        interval: BillingInterval.MONTHLY,
        features: plan.features,
        entitlements: plan.entitlements,
        stripePriceId,
        stripeProductId,
        sortOrder: plan.sortOrder,
        isPopular: plan.isPopular,
      },
    });
  }

  const promotionCodeId = process.env.STRIPE_WELCOME_PROMOTION_CODE_ID || null;
  await prisma.coupon.upsert({
    where: { code: "WELCOME10" },
    update: {
      name: "Welcome 10%",
      description:
        "Optional Stripe promotion-code foundation for new learners.",
      discountType: "PERCENT",
      percentOff: 10,
      stripePromotionCodeId: promotionCodeId,
      isActive: Boolean(promotionCodeId),
    },
    create: {
      code: "WELCOME10",
      name: "Welcome 10%",
      description:
        "Optional Stripe promotion-code foundation for new learners.",
      discountType: "PERCENT",
      percentOff: 10,
      stripePromotionCodeId: promotionCodeId,
      isActive: Boolean(promotionCodeId),
    },
  });

  const listeningSlug = "listening-practice-test-1";
  const existingListeningTest = await prisma.test.findUnique({
    where: { slug: listeningSlug },
    select: { id: true },
  });

  if (existingListeningTest) {
    await prisma.test.delete({ where: { id: existingListeningTest.id } });
  }

  await prisma.test.create({
    data: {
      title: "IELTS Listening Mock Test 1",
      slug: listeningSlug,
      description:
        "A complete four-part IELTS-style Listening mock with original audio, 40 questions, autosave, and estimated band scoring.",
      type: TestType.SECTION,
      status: "PUBLISHED",
      durationMinutes: 30,
      tags: ["listening", "Mock test", "academic"],
      createdById: admin.id,
      sections: {
        create: createListeningSeedParts().map((part) => ({
          title: part.title,
          instructions: part.instructions,
          skill: SkillType.LISTENING,
          order: part.order,
          durationMinutes: 7,
          listeningAudio: {
            create: {
              title: `${part.title} audio`,
              audioUrl: `/audio/listening-demo-part-${part.order}.wav`,
              durationSec: part.durationSec,
              transcript: part.transcript,
            },
          },
          questions: {
            create: part.questions.map((question) => ({
              prompt: question.prompt,
              questionType: question.questionType as QuestionType,
              difficulty: question.difficulty as DifficultyLevel,
              order: question.order,
              correctAnswer: question.correctAnswer,
              explanation: question.explanation,
              options: {
                create: question.options.map((option, index) => ({
                  text: option.text,
                  isCorrect: option.isCorrect,
                  order: index + 1,
                })),
              },
            })),
          },
        })),
      },
    },
  });

  const readingSlug = "reading-practice-test-1";
  const existingReadingTest = await prisma.test.findUnique({
    where: { slug: readingSlug },
    select: { id: true },
  });

  if (existingReadingTest) {
    await prisma.test.delete({ where: { id: existingReadingTest.id } });
  }

  await prisma.test.create({
    data: {
      title: "IELTS Academic Reading Mock Test 1",
      slug: readingSlug,
      description:
        "A complete three-passage Academic Reading mock with 40 original questions, autosave, and estimated band scoring.",
      type: TestType.SECTION,
      status: "PUBLISHED",
      durationMinutes: 60,
      tags: ["reading", "Mock test", "academic"],
      createdById: admin.id,
      sections: {
        create: createReadingSeedPassages().map((passage) => ({
          title: `Passage ${passage.order}: ${passage.title}`,
          instructions: passage.instructions,
          skill: SkillType.READING,
          order: passage.order,
          durationMinutes: 20,
          readingPassages: {
            create: {
              title: passage.title,
              content: passage.content,
              order: 1,
            },
          },
          questions: {
            create: passage.questions.map((question) => ({
              prompt: question.prompt,
              questionType: question.questionType as QuestionType,
              difficulty: question.difficulty as DifficultyLevel,
              order: question.order,
              correctAnswer: question.correctAnswer,
              explanation: question.explanation,
              options: {
                create: question.options.map((option, index) => ({
                  text: option.text,
                  isCorrect: option.isCorrect,
                  order: index + 1,
                })),
              },
            })),
          },
        })),
      },
    },
  });

  for (const task of createWritingSeedTasks()) {
    const existingWritingTest = await prisma.test.findUnique({
      where: { slug: task.slug },
      select: { id: true },
    });

    if (existingWritingTest) {
      await prisma.test.delete({ where: { id: existingWritingTest.id } });
    }

    await prisma.test.create({
      data: {
        title: task.title,
        slug: task.slug,
        description: task.topic,
        type: TestType.SECTION,
        status: "PUBLISHED",
        durationMinutes: task.taskType === WritingTaskType.TASK_1 ? 20 : 40,
        tags: ["writing", task.category, task.topic],
        createdById: admin.id,
        sections: {
          create: {
            title: task.title,
            instructions: task.prompt,
            skill: SkillType.WRITING,
            order: 1,
            durationMinutes: task.taskType === WritingTaskType.TASK_1 ? 20 : 40,
            writingTasks: {
              create: {
                taskType: task.taskType,
                title: task.title,
                prompt: task.prompt,
                category: task.category,
                topic: task.topic,
                difficulty: task.difficulty as DifficultyLevel,
                imageUrl: task.imageUrl,
                modelAnswer: task.modelAnswer,
                status: "PUBLISHED",
                order: 1,
                wordMin: task.taskType === WritingTaskType.TASK_1 ? 150 : 250,
              },
            },
          },
        },
      },
    });
  }

  for (const question of createSpeakingSeedQuestions()) {
    const existingSpeakingTest = await prisma.test.findUnique({
      where: { slug: question.slug },
      select: { id: true },
    });

    if (existingSpeakingTest) {
      await prisma.test.delete({ where: { id: existingSpeakingTest.id } });
    }

    await prisma.test.create({
      data: {
        title: question.title,
        slug: question.slug,
        description: question.topic,
        type: TestType.PRACTICE,
        status: "PUBLISHED",
        durationMinutes: Math.max(
          1,
          Math.ceil(
            (question.preparationSeconds + question.answerSeconds) / 60,
          ),
        ),
        tags: ["speaking", `part-${question.part}`, question.topic],
        createdById: admin.id,
        sections: {
          create: {
            title: question.title,
            instructions: question.prompt,
            skill: SkillType.SPEAKING,
            order: 1,
            durationMinutes: Math.max(
              1,
              Math.ceil(question.answerSeconds / 60),
            ),
            speakingQuestions: {
              create: {
                title: question.title,
                prompt: question.prompt,
                cuePoints: question.cuePoints,
                topic: question.topic,
                part: question.part,
                order: 1,
                difficulty: question.difficulty as DifficultyLevel,
                sampleAnswer: question.sampleAnswer,
                status: "PUBLISHED",
                preparationSeconds: question.preparationSeconds,
                answerSeconds: question.answerSeconds,
              },
            },
          },
        },
      },
    });
  }

  await seedMockAndDiagnosticTests(admin.id);

  console.log("Seed completed.");
  console.log(`Admin: ${adminEmail}`);
  if (seedDemoStudent) console.log("Demo student: student@prepnova.test");
}

async function seedMockAndDiagnosticTests(adminId: string) {
  for (const mock of createMockTestSeeds()) {
    const existing = await prisma.test.findUnique({
      where: { slug: mock.slug },
      select: { id: true },
    });

    if (existing) {
      await prisma.test.delete({ where: { id: existing.id } });
    }

    await prisma.test.create({
      data: {
        title: mock.title,
        slug: mock.slug,
        description: mock.description,
        type: mock.type,
        status: "PUBLISHED",
        durationMinutes: mock.durationMinutes,
        isPremium: mock.isPremium,
        tags: mock.tags,
        createdById: adminId,
        sections: {
          create: mock.sections.map((section) => ({
            title: section.title,
            instructions: section.instructions,
            skill: section.skill,
            order: section.order,
            durationMinutes: section.durationMinutes,
            listeningAudio: section.audio
              ? {
                  create: {
                    title: section.audio.title,
                    audioUrl: section.audio.audioUrl,
                    durationSec: section.audio.durationSec,
                    transcript: section.audio.transcript,
                  },
                }
              : undefined,
            readingPassages: section.passage
              ? {
                  create: {
                    title: section.passage.title,
                    content: section.passage.content,
                    order: 1,
                  },
                }
              : undefined,
            writingTasks: section.writing
              ? {
                  create: {
                    taskType: section.writing.taskType,
                    title: section.writing.title,
                    prompt: section.writing.prompt,
                    category: section.writing.category,
                    topic: section.writing.topic,
                    difficulty: section.writing.difficulty as DifficultyLevel,
                    imageUrl: section.writing.imageUrl,
                    modelAnswer: section.writing.modelAnswer,
                    status: "PUBLISHED",
                    order: 1,
                    wordMin: section.writing.wordMin,
                  },
                }
              : undefined,
            speakingQuestions: section.speaking
              ? {
                  create: {
                    title: section.speaking.title,
                    prompt: section.speaking.prompt,
                    cuePoints: section.speaking.cuePoints,
                    topic: section.speaking.topic,
                    part: section.speaking.part,
                    order: 1,
                    difficulty: section.speaking.difficulty as DifficultyLevel,
                    sampleAnswer: section.speaking.sampleAnswer,
                    status: "PUBLISHED",
                    preparationSeconds: section.speaking.preparationSeconds,
                    answerSeconds: section.speaking.answerSeconds,
                  },
                }
              : undefined,
            questions: section.questions.length
              ? {
                  create: section.questions.map((question) => ({
                    prompt: question.prompt,
                    questionType: question.questionType as QuestionType,
                    difficulty: question.difficulty as DifficultyLevel,
                    order: question.order,
                    correctAnswer: question.correctAnswer,
                    explanation: question.explanation,
                    options: {
                      create: question.options.map((option, index) => ({
                        text: option.text,
                        isCorrect: option.isCorrect,
                        order: index + 1,
                      })),
                    },
                  })),
                }
              : undefined,
          })),
        },
      },
    });
  }
}

function createMockTestSeeds() {
  return [
    {
      title: "PrepNova Full Skills Practice 1",
      slug: "prepnova-full-mock-test-1",
      description:
        "A premium four-skill IELTS mock foundation with timed sections, saved responses, and estimated overall band scoring.",
      type: TestType.FULL,
      durationMinutes: 165,
      isPremium: true,
      tags: ["full-mock", "premium", "demo"],
      sections: [
        {
          title: "Listening",
          instructions:
            "Listen to the audio and answer the questions. Use no more than three words for short answers.",
          skill: SkillType.LISTENING,
          order: 1,
          durationMinutes: 30,
          audio: {
            title: "Community learning centre enquiry",
            audioUrl: "/audio/full-mock-listening.wav",
            durationSec: 15,
            transcript:
              "A caller asks about weekend workshops at a community learning centre. The receptionist explains that the photography class starts at 9:30, the fee is 18 pounds, and the room is on the second floor.",
          },
          passage: null,
          writing: null,
          speaking: null,
          questions: [
            {
              prompt: "What time does the photography class start?",
              questionType: "SHORT_ANSWER",
              difficulty: "EASY",
              order: 1,
              correctAnswer: "9:30|nine thirty|9.30",
              explanation:
                "The receptionist says the photography class starts at 9:30.",
              options: [],
            },
            {
              prompt: "How much is the weekend workshop fee?",
              questionType: "SHORT_ANSWER",
              difficulty: "EASY",
              order: 2,
              correctAnswer: "18 pounds|eighteen pounds|18",
              explanation:
                "The fee mentioned for the weekend workshop is 18 pounds.",
              options: [],
            },
            {
              prompt: "Where is the class held?",
              questionType: "MULTIPLE_CHOICE",
              difficulty: "MEDIUM",
              order: 3,
              correctAnswer: "Second floor",
              explanation:
                "The receptionist says the room is on the second floor.",
              options: [
                { text: "Ground floor", isCorrect: false },
                { text: "Second floor", isCorrect: true },
                { text: "Main hall", isCorrect: false },
              ],
            },
          ],
        },
        {
          title: "Reading",
          instructions: "Read the passage and answer the questions.",
          skill: SkillType.READING,
          order: 2,
          durationMinutes: 60,
          audio: null,
          passage: {
            title: "Urban libraries as learning hubs",
            content:
              "Modern city libraries are no longer only quiet rooms for borrowing books. Many have become learning hubs where residents attend language clubs, digital-skills classes, and public lectures. Librarians say the change has been driven by demand from adults who need flexible education outside formal institutions. In one district, evening workshops are now more popular than book loans among visitors under thirty. However, the most successful libraries still protect silent study areas, because students and remote workers depend on calm spaces. The best examples combine community activity with reliable access to focused reading rooms.",
          },
          writing: null,
          speaking: null,
          questions: [
            {
              prompt: "Modern city libraries only focus on lending books.",
              questionType: "TRUE_FALSE_NOT_GIVEN",
              difficulty: "EASY",
              order: 1,
              correctAnswer: "False",
              explanation:
                "The passage says libraries are no longer only quiet rooms for borrowing books.",
              options: [
                { text: "True", isCorrect: false },
                { text: "False", isCorrect: true },
                { text: "Not Given", isCorrect: false },
              ],
            },
            {
              prompt:
                "Which group made evening workshops especially popular in one district?",
              questionType: "SHORT_ANSWER",
              difficulty: "MEDIUM",
              order: 2,
              correctAnswer: "visitors under thirty|under thirty",
              explanation:
                "The passage states that evening workshops are more popular among visitors under thirty.",
              options: [],
            },
            {
              prompt: "What do students and remote workers need?",
              questionType: "SENTENCE_COMPLETION",
              difficulty: "MEDIUM",
              order: 3,
              correctAnswer:
                "calm spaces|silent study areas|focused reading rooms",
              explanation:
                "The passage links students and remote workers to calm, silent study spaces.",
              options: [],
            },
          ],
        },
        {
          title: "Writing",
          instructions:
            "Write a Task 2 response. Aim for at least 250 words in a timed practice session.",
          skill: SkillType.WRITING,
          order: 3,
          durationMinutes: 60,
          audio: null,
          passage: null,
          writing: {
            taskType: WritingTaskType.TASK_2,
            title: "Full Skills Practice Writing Task 2",
            prompt:
              "Some people believe that online learning will replace traditional classrooms. Others think classrooms will remain essential. Discuss both views and give your own opinion.",
            category: "Discussion essay",
            topic: "Education and technology",
            difficulty: "MEDIUM",
            imageUrl: null,
            modelAnswer:
              "A balanced answer should compare flexibility and access in online learning with interaction, structure, and social development in classrooms before presenting a clear view.",
            wordMin: 250,
          },
          speaking: null,
          questions: [],
        },
        {
          title: "Speaking",
          instructions:
            "Answer the examiner question and add a transcript for scoring.",
          skill: SkillType.SPEAKING,
          order: 4,
          durationMinutes: 14,
          audio: null,
          passage: null,
          writing: null,
          speaking: {
            title: "Speaking Part 2 - A useful skill",
            prompt:
              "Describe a useful skill you would like to improve in the next year.",
            cuePoints: [
              "what the skill is",
              "why you want to improve it",
              "how you plan to practise it",
              "and explain how it could help your future",
            ],
            topic: "Learning and goals",
            part: 2,
            difficulty: "MEDIUM",
            sampleAnswer:
              "A strong answer gives a specific skill, explains the reason clearly, and develops a realistic practice plan with examples.",
            preparationSeconds: 60,
            answerSeconds: 120,
          },
          questions: [],
        },
      ],
    },
    {
      title: "Free Mini Diagnostic Test",
      slug: "free-mini-diagnostic-test",
      description:
        "A short four-skill diagnostic that estimates your current band and updates your dashboard baseline.",
      type: TestType.DIAGNOSTIC,
      durationMinutes: 25,
      isPremium: false,
      tags: ["diagnostic", "free", "mini-mock"],
      sections: [
        {
          title: "Short Listening",
          instructions: "Answer the short listening questions.",
          skill: SkillType.LISTENING,
          order: 1,
          durationMinutes: 5,
          audio: {
            title: "Study group announcement",
            audioUrl: "/audio/diagnostic-listening.wav",
            durationSec: 8,
            transcript:
              "A tutor announces that the study group will meet on Thursday in Room 14 and students should bring a printed article.",
          },
          passage: null,
          writing: null,
          speaking: null,
          questions: [
            {
              prompt: "On which day will the study group meet?",
              questionType: "SHORT_ANSWER",
              difficulty: "EASY",
              order: 1,
              correctAnswer: "Thursday",
              explanation:
                "The announcement says the study group will meet on Thursday.",
              options: [],
            },
            {
              prompt: "What should students bring?",
              questionType: "SHORT_ANSWER",
              difficulty: "EASY",
              order: 2,
              correctAnswer: "a printed article|printed article|article",
              explanation: "Students are asked to bring a printed article.",
              options: [],
            },
          ],
        },
        {
          title: "Short Reading",
          instructions: "Read the short passage and answer the questions.",
          skill: SkillType.READING,
          order: 2,
          durationMinutes: 8,
          audio: null,
          passage: {
            title: "A city garden project",
            content:
              "A small city garden project began when residents wanted a cleaner shared space near their apartment blocks. At first, only six people joined the weekend planting sessions. Within three months, the group had grown to thirty volunteers, and local shops began donating tools and seeds. The project improved the appearance of the street, but residents say its main value is social. Neighbours who rarely spoke before now organise watering schedules and seasonal events together.",
          },
          writing: null,
          speaking: null,
          questions: [
            {
              prompt:
                "The project began because residents wanted a cleaner shared space.",
              questionType: "TRUE_FALSE_NOT_GIVEN",
              difficulty: "EASY",
              order: 1,
              correctAnswer: "True",
              explanation: "The first sentence states this reason directly.",
              options: [
                { text: "True", isCorrect: true },
                { text: "False", isCorrect: false },
                { text: "Not Given", isCorrect: false },
              ],
            },
            {
              prompt: "How many volunteers were involved after three months?",
              questionType: "SHORT_ANSWER",
              difficulty: "EASY",
              order: 2,
              correctAnswer: "thirty|30",
              explanation:
                "The passage says the group had grown to thirty volunteers.",
              options: [],
            },
          ],
        },
        {
          title: "Short Writing",
          instructions: "Write a short response for diagnostic feedback.",
          skill: SkillType.WRITING,
          order: 3,
          durationMinutes: 8,
          audio: null,
          passage: null,
          writing: {
            taskType: WritingTaskType.TASK_2,
            title: "Mini Diagnostic Writing",
            prompt:
              "In many cities, people spend less time speaking with their neighbours. What problems can this cause, and what solutions can you suggest?",
            category: "Problem/solution",
            topic: "Community",
            difficulty: "EASY",
            imageUrl: null,
            modelAnswer:
              "A clear response should identify social isolation and weaker community support, then suggest local events, shared spaces, and resident groups.",
            wordMin: 80,
          },
          speaking: null,
          questions: [],
        },
        {
          title: "Short Speaking",
          instructions: "Answer briefly and type your transcript for scoring.",
          skill: SkillType.SPEAKING,
          order: 4,
          durationMinutes: 4,
          audio: null,
          passage: null,
          writing: null,
          speaking: {
            title: "Mini Diagnostic Speaking",
            prompt: "What kind of place do you prefer for studying, and why?",
            cuePoints: [],
            topic: "Study habits",
            part: 1,
            difficulty: "EASY",
            sampleAnswer:
              "A strong answer gives a clear preference and supports it with one or two specific reasons.",
            preparationSeconds: 0,
            answerSeconds: 60,
          },
          questions: [],
        },
      ],
    },
  ];
}

function createSpeakingSeedQuestions() {
  return [
    {
      title: "Part 1 - Your neighbourhood",
      slug: "speaking-part-1-your-neighbourhood",
      topic: "Home and neighbourhood",
      part: 1,
      difficulty: "EASY",
      preparationSeconds: 0,
      answerSeconds: 60,
      prompt: "What do you like most about the neighbourhood where you live?",
      cuePoints: [] as string[],
      sampleAnswer:
        "What I like most is that my neighbourhood is convenient but still fairly quiet. There is a small park about five minutes from my home, so I often go there for a walk in the evening. We also have useful shops and a bus stop nearby. It is not a famous area, but it feels friendly and practical for everyday life.",
    },
    {
      title: "Part 1 - A useful daily habit",
      slug: "speaking-part-1-daily-habit",
      topic: "Daily routines",
      part: 1,
      difficulty: "MEDIUM",
      preparationSeconds: 0,
      answerSeconds: 60,
      prompt:
        "Is there a daily habit that helps you study or work more effectively?",
      cuePoints: [] as string[],
      sampleAnswer:
        "Yes. Before I start studying, I write down the three most important things I need to finish. This only takes a minute, but it stops me from moving between tasks without completing anything. I usually begin with the most difficult item while I still have plenty of energy. As a result, my study sessions are more focused and less stressful.",
    },
    {
      title: "Part 2 - A skill learned outside class",
      slug: "speaking-part-2-skill-outside-class",
      topic: "Learning and skills",
      part: 2,
      difficulty: "MEDIUM",
      preparationSeconds: 60,
      answerSeconds: 120,
      prompt:
        "Describe a useful skill that you learned outside a school or university class.",
      cuePoints: [
        "what the skill was",
        "when and why you learned it",
        "how you learned it",
        "and explain how it has been useful to you",
      ],
      sampleAnswer:
        "A useful skill I learned outside class was basic video editing. I started learning it two years ago because a local volunteer group needed short videos for social media, but nobody on the team knew how to make them. I watched a structured online course and then practised by editing small clips from our events. At first, even simple tasks such as balancing sound took a long time, so I kept a list of mistakes and shortcuts. After a few weeks, I could produce a clear one-minute video in an evening. The skill has been useful because I can now present projects more professionally, and it has also taught me to plan a story before using technical tools.",
    },
    {
      title: "Part 2 - A memorable public place",
      slug: "speaking-part-2-memorable-public-place",
      topic: "Places and communities",
      part: 2,
      difficulty: "MEDIUM",
      preparationSeconds: 60,
      answerSeconds: 120,
      prompt:
        "Describe a public place in your town or city that you enjoy visiting.",
      cuePoints: [
        "where it is",
        "what it looks like",
        "what people do there",
        "and explain why you enjoy visiting it",
      ],
      sampleAnswer:
        "One public place I enjoy is the central library, which is close to the main university area. It is a modern building with large windows, quiet reading rooms, and an open ground floor where exhibitions are held. People go there to study, borrow books, attend workshops, or simply work in a calm environment. I like visiting it because it gives me a clear break from distractions at home. I can concentrate for a few hours, and I often discover a book or event that I would not have searched for online.",
    },
    {
      title: "Part 3 - Learning practical skills",
      slug: "speaking-part-3-practical-skills",
      topic: "Education",
      part: 3,
      difficulty: "HARD",
      preparationSeconds: 0,
      answerSeconds: 120,
      prompt:
        "Should schools spend more time teaching practical skills as well as academic subjects?",
      cuePoints: [] as string[],
      sampleAnswer:
        "I think schools should include more practical skills, provided that these lessons support rather than replace strong academic teaching. Students benefit from learning how to manage money, communicate professionally, and solve everyday problems because these abilities make the transition to adult life easier. Practical projects can also show why mathematics, science, or writing matters beyond an exam. However, schools cannot cover every life skill, and families and communities still have a role. A balanced curriculum with a small number of well-designed practical courses would therefore be more realistic than adding many separate subjects.",
    },
    {
      title: "Part 3 - Public spaces in growing cities",
      slug: "speaking-part-3-public-spaces",
      topic: "Cities and communities",
      part: 3,
      difficulty: "HARD",
      preparationSeconds: 0,
      answerSeconds: 120,
      prompt:
        "Why are public spaces important when cities are growing quickly?",
      cuePoints: [] as string[],
      sampleAnswer:
        "Public spaces are important because rapid growth can make a city crowded and socially fragmented. Parks, libraries, and pedestrian areas give residents somewhere to meet without having to spend money, which supports a sense of community. Green spaces also reduce heat and provide room for exercise, while public buildings can offer services to people who lack space or technology at home. The difficulty is that land becomes more valuable as a city expands. Local authorities therefore need to protect suitable sites early, before every available area is used for housing or commercial development.",
    },
  ];
}

function createWritingSeedTasks() {
  return [
    ...writingSampleTasks,
    {
      title: "Writing Task 1 - City Transport Table",
      slug: "writing-task-1-city-transport-table",
      taskType: WritingTaskType.TASK_1,
      category: "Table",
      topic: "Urban transport",
      difficulty: "MEDIUM",
      imageUrl: "",
      prompt:
        "The table shows the percentage of commuters using four types of transport in three cities in 2010 and 2020.\n\nCity A: bus 38% to 31%, train 24% to 30%, car 30% to 27%, bicycle 8% to 12%.\nCity B: bus 29% to 25%, train 35% to 37%, car 28% to 24%, bicycle 8% to 14%.\nCity C: bus 41% to 36%, train 18% to 22%, car 34% to 31%, bicycle 7% to 11%.\n\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant.",
      modelAnswer:
        "The table compares commuter transport choices in three cities in 2010 and 2020. Overall, bus use fell in all three cities, while cycling became more common. Train use also increased, whereas car use declined moderately.\n\nCity C had the highest share of bus commuters in both years, although the figure decreased from 41% to 36%. City A showed a similar fall, from 38% to 31%, and City B dropped from 29% to 25%. By contrast, train travel rose in each city, most notably in City A, where it increased from 24% to 30%.\n\nCar use declined in all cases. City A fell from 30% to 27%, City B from 28% to 24%, and City C from 34% to 31%. Cycling remained the least common option, but it grew steadily, reaching 12% in City A, 14% in City B, and 11% in City C by 2020.",
    },
    {
      title: "Writing Task 2 - Online Learning",
      slug: "writing-task-2-online-learning",
      taskType: WritingTaskType.TASK_2,
      category: "Opinion essay",
      topic: "Education and technology",
      difficulty: "MEDIUM",
      imageUrl: "",
      prompt:
        "Some people believe that online learning can replace classroom education, while others think that traditional schools and universities remain essential.\n\nTo what extent do you agree or disagree?",
      modelAnswer:
        "Online learning has become an important part of modern education, but I do not believe it can fully replace classroom learning. It offers flexibility and wider access, yet traditional institutions still provide structure, social interaction, and direct support that many learners need.\n\nThe strongest argument for online education is convenience. Students can study at their own pace, review recorded lessons, and access courses from institutions in other countries. This is especially valuable for adults who work full time or live far from major cities. In addition, digital platforms can provide immediate quizzes and feedback, which helps learners monitor progress.\n\nHowever, classroom education offers benefits that are difficult to reproduce online. Teachers can notice confusion, adapt explanations, and encourage students who are losing motivation. Schools and universities also develop teamwork, communication, and discipline through regular contact with classmates and teachers. These skills are important in professional life and are not always gained through independent online study.\n\nIn my view, the best approach is a blended model. Online tools should support education by making resources more accessible, but physical classrooms should remain central for guidance, discussion, and personal development.",
    },
  ];
}

function createReadingSeedPassages() {
  return [
    {
      title: "The New Role of Campus Libraries",
      order: 1,
      instructions:
        "Questions 1-13. Read the passage and answer the questions. Use words from the passage where required.",
      content:
        "Campus libraries are changing because students now expect more than shelves and silent rooms. Many universities have redesigned their libraries as learning centres where printed collections, digital archives, group work rooms, and specialist advice are available in the same building.\n\nThe shift began when librarians noticed that students often needed help judging information rather than finding it. Search engines could produce thousands of results, but students still had to decide which sources were reliable. In response, libraries introduced short workshops on evidence, citation, and research planning.\n\nAnother change is the rise of flexible study space. A single library floor may include quiet desks, small rooms for discussion, media booths, and open tables near staff support points. This mixture allows students to choose a setting that matches their task. Surveys at one urban university showed that students used the library more often after the building offered both silent and collaborative areas.\n\nPrinted books have not disappeared. Instead, many libraries keep high-use texts close to teaching rooms and move older material to shared storage. This approach protects important collections while making room for current student needs. The modern campus library therefore remains a place for knowledge, but it is also a place for guidance, technology, and community.",
      questions: [
        rq(
          1,
          "Campus libraries now offer digital archives as well as printed collections.",
          "TRUE",
          "TRUE_FALSE_NOT_GIVEN",
        ),
        rq(
          2,
          "Students complained that search engines were too slow.",
          "NOT GIVEN",
          "TRUE_FALSE_NOT_GIVEN",
        ),
        rq(
          3,
          "Libraries introduced workshops to help students judge information quality.",
          "TRUE",
          "TRUE_FALSE_NOT_GIVEN",
        ),
        rq(
          4,
          "Older printed material is usually destroyed to create extra space.",
          "FALSE",
          "TRUE_FALSE_NOT_GIVEN",
        ),
        rq(
          5,
          "The first major change discussed in the passage was a need for better ____.",
          "information judgement|judging information",
          "SENTENCE_COMPLETION",
        ),
        rq(
          6,
          "One library floor may include quiet desks, media booths, and rooms for ____.",
          "discussion",
          "NOTE_COMPLETION",
        ),
        rq(
          7,
          "High-use books are often kept close to ____ rooms.",
          "teaching",
          "SHORT_ANSWER",
        ),
        rq(
          8,
          "Match paragraph A with the heading: changing expectations for libraries.",
          "A",
          "MATCHING_HEADINGS",
        ),
        rq(
          9,
          "Match paragraph B with the heading: learning to evaluate sources.",
          "B",
          "MATCHING_HEADINGS",
        ),
        rq(
          10,
          "Match paragraph C with the heading: flexible study environments.",
          "C",
          "MATCHING_HEADINGS",
        ),
        rq(
          11,
          "Table: traditional role - printed ____.",
          "collections",
          "TABLE_COMPLETION",
        ),
        rq(
          12,
          "Table: new role - research ____.",
          "planning",
          "TABLE_COMPLETION",
        ),
        rmc(
          13,
          "What is the writer's main point about modern campus libraries?",
          "They combine resources, advice, and study spaces.",
          [
            "They are replacing printed books completely.",
            "They combine resources, advice, and study spaces.",
            "They are mainly designed for social events.",
            "They are becoming smaller every year.",
          ],
        ),
      ],
    },
    {
      title: "Urban Trees and Cooler Streets",
      order: 2,
      instructions:
        "Questions 14-26. Read the passage and answer the questions. Use no more than two words and/or a number where required.",
      content:
        "Cities are often warmer than the countryside around them. Roads, walls, and roofs absorb heat during the day and release it slowly at night. This effect can make summer evenings uncomfortable and increase demand for air conditioning.\n\nUrban trees help reduce this problem in several ways. Their leaves provide shade, which lowers the temperature of pavements and building surfaces. Trees also release water vapour through a process known as transpiration, and this can cool the surrounding air. The combined effect is strongest when trees are planted in continuous lines rather than as isolated specimens.\n\nHowever, planting is not enough. Young trees need careful watering, protection from traffic, and enough soil for their roots. In some cities, trees fail because narrow pits leave roots with little room to grow. Good planning also considers species selection. A tree that grows well in a park may not tolerate reflected heat from glass buildings or salt used on winter roads.\n\nSeveral local councils now map street temperatures before choosing where to plant. The maps help identify routes used by pedestrians, schools, and public transport stops that would benefit most from shade. As climate risks increase, urban trees are becoming part of public health planning rather than a simple decoration.",
      questions: [
        rq(
          14,
          "The writer believes city temperatures can increase energy demand.",
          "YES",
          "YES_NO_NOT_GIVEN",
        ),
        rq(
          15,
          "The writer believes every tree species is suitable for street planting.",
          "NO",
          "YES_NO_NOT_GIVEN",
        ),
        rq(
          16,
          "The writer believes councils should stop building roads near schools.",
          "NOT GIVEN",
          "YES_NO_NOT_GIVEN",
        ),
        rq(
          17,
          "Roads and roofs absorb heat and release it slowly at ____.",
          "night",
          "SENTENCE_COMPLETION",
        ),
        rq(
          18,
          "Trees cool nearby air through a process called ____.",
          "transpiration",
          "SUMMARY_COMPLETION",
        ),
        rq(
          19,
          "The cooling effect is strongest when trees are planted in continuous ____.",
          "lines",
          "SUMMARY_COMPLETION",
        ),
        rq(
          20,
          "Young trees need protection from ____.",
          "traffic",
          "NOTE_COMPLETION",
        ),
        rq(
          21,
          "Roots may fail when tree pits are too ____.",
          "narrow",
          "NOTE_COMPLETION",
        ),
        rq(
          22,
          "Salt on winter roads can affect species ____.",
          "selection",
          "SENTENCE_COMPLETION",
        ),
        rq(
          23,
          "Temperature maps help identify public transport ____ that need shade.",
          "stops",
          "SENTENCE_COMPLETION",
        ),
        rq(
          24,
          "Matching information: paragraph B explains the cooling processes.",
          "B",
          "MATCHING_INFORMATION",
        ),
        rq(
          25,
          "Matching information: paragraph C explains why maintenance matters.",
          "C",
          "MATCHING_INFORMATION",
        ),
        rmc(
          26,
          "Why are urban trees becoming part of public health planning?",
          "They can reduce heat risk for people using city streets.",
          [
            "They replace all air conditioning systems.",
            "They can reduce heat risk for people using city streets.",
            "They remove the need for public transport.",
            "They make glass buildings cheaper to maintain.",
          ],
        ),
      ],
    },
    {
      title: "How Apprenticeships Support Skilled Work",
      order: 3,
      instructions:
        "Questions 27-40. Read the passage and answer the questions. Use the passage to complete each task.",
      content:
        "Apprenticeships have returned to policy discussions because many industries need workers who can combine technical knowledge with practical judgement. In a typical apprenticeship, a trainee is employed by an organisation while also completing structured study. This arrangement allows new workers to connect theory with real workplace decisions.\n\nSupporters argue that apprenticeships can widen access to skilled careers. Some school leavers prefer earning a wage while training, and some adults use apprenticeships to move into a different field. Employers also benefit when training is linked to their equipment, standards, and customers. The most successful schemes include mentors who can explain not only how a task is done but why it matters.\n\nThere are challenges. Poorly designed schemes may use trainees as cheap labour without giving them a clear learning pathway. Small firms may find the paperwork difficult, while colleges may struggle to update courses quickly enough for fast-changing sectors. For these reasons, quality assurance is important. Programmes need transparent assessment, protected study time, and regular feedback from both trainers and employers.\n\nEvidence from regional manufacturing networks suggests that apprenticeships work best when companies cooperate. Shared training centres can reduce costs, and joint standards make qualifications more portable. Apprenticeships are therefore not a simple alternative to university. They are a different route into skilled work, and their success depends on design, supervision, and trust between education and industry.",
      questions: [
        rq(
          27,
          "Apprenticeships combine employment with structured ____.",
          "study",
          "SENTENCE_COMPLETION",
        ),
        rq(
          28,
          "New workers can connect theory with workplace ____.",
          "decisions",
          "SENTENCE_COMPLETION",
        ),
        rq(
          29,
          "Some adults use apprenticeships to enter a different ____.",
          "field",
          "SUMMARY_COMPLETION",
        ),
        rq(
          30,
          "Mentors explain how a task is done and why it ____.",
          "matters",
          "SUMMARY_COMPLETION",
        ),
        rq(
          31,
          "Feature matching: mentors provide explanation and guidance.",
          "mentor",
          "MATCHING_FEATURES",
        ),
        rq(
          32,
          "Feature matching: colleges update courses for industry needs.",
          "college",
          "MATCHING_FEATURES",
        ),
        rq(
          33,
          "Sentence ending: Poor schemes may lack a clear ____.",
          "learning pathway",
          "MATCHING_SENTENCE_ENDINGS",
        ),
        rq(
          34,
          "Sentence ending: Good programmes need protected ____.",
          "study time",
          "MATCHING_SENTENCE_ENDINGS",
        ),
        rq(
          35,
          "Company cooperation can lead to shared training ____.",
          "centres",
          "SENTENCE_COMPLETION",
        ),
        rq(
          36,
          "Successful schemes require trust between education and ____.",
          "industry",
          "SENTENCE_COMPLETION",
        ),
        rq(
          37,
          "Small firms may find the ____ difficult.",
          "paperwork",
          "SHORT_ANSWER",
        ),
        rq(
          38,
          "Joint standards make qualifications more ____.",
          "portable",
          "SHORT_ANSWER",
        ),
        rq(
          39,
          "The writer says apprenticeships are simply a cheaper university degree.",
          "FALSE",
          "TRUE_FALSE_NOT_GIVEN",
        ),
        rmc(
          40,
          "What is the best title for the passage?",
          "Designing effective routes into skilled work",
          [
            "Why universities are no longer useful",
            "Designing effective routes into skilled work",
            "The decline of manufacturing training",
            "How to avoid workplace assessment",
          ],
        ),
      ],
    },
  ];
}

function rq(
  order: number,
  prompt: string,
  correctAnswer: string,
  questionType:
    | "TRUE_FALSE_NOT_GIVEN"
    | "YES_NO_NOT_GIVEN"
    | "MATCHING_HEADINGS"
    | "MATCHING_INFORMATION"
    | "MATCHING_FEATURES"
    | "MATCHING_SENTENCE_ENDINGS"
    | "SENTENCE_COMPLETION"
    | "SUMMARY_COMPLETION"
    | "NOTE_COMPLETION"
    | "TABLE_COMPLETION"
    | "FLOW_CHART_COMPLETION"
    | "DIAGRAM_LABELLING"
    | "SHORT_ANSWER",
) {
  return {
    order,
    prompt,
    correctAnswer,
    questionType,
    difficulty: order < 14 ? "EASY" : order < 27 ? "MEDIUM" : "HARD",
    explanation:
      "The answer can be verified from the relevant paragraph in the passage.",
    options: [],
  };
}

function rmc(
  order: number,
  prompt: string,
  correctAnswer: string,
  options: string[],
) {
  return {
    order,
    prompt,
    correctAnswer,
    questionType: "MULTIPLE_CHOICE",
    difficulty: order < 27 ? "MEDIUM" : "HARD",
    explanation: "Choose the option that best matches the writer's meaning.",
    options: options.map((text) => ({
      text,
      isCorrect: text === correctAnswer,
    })),
  };
}

function createListeningSeedParts() {
  return [
    {
      title: "Part 1",
      order: 1,
      durationSec: 77,
      instructions:
        "Questions 1-10. Complete the notes about a community course booking. Write no more than two words or a number for each answer.",
      transcript:
        "Receptionist: Good afternoon, Westbridge Community Centre. How can I help? Caller: I would like to join one of your evening courses. I saw something about photography. Receptionist: Yes, Introduction to Photography is open for bookings. It begins on September the fourteenth, and the class starts at six thirty p.m. Caller: That sounds ideal. How much does it cost? Receptionist: The total fee is eighty-five pounds. You do not need professional equipment, but every student should bring a digital camera. Caller: Fine. Who teaches the course? Receptionist: The tutor is Helen Morgan. That is M-O-R-G-A-N. The class meets in room two hundred and four. Caller: Is the centre easy to reach by bus? Receptionist: Yes. The nearest stop is on King Street, directly opposite the centre. I can reserve your place now. Your booking reference is P-C-one-seven. Caller: Thank you. When do I need to pay? Receptionist: Payment must be made by Friday to keep the booking.",
      questions: [
        q(
          1,
          "Name of course selected: Introduction to ____",
          "photography",
          "FORM_COMPLETION",
        ),
        q(2, "Course begins on: ____ 14", "September", "FORM_COMPLETION"),
        q(3, "Class time: ____ p.m.", "6:30|6.30", "FORM_COMPLETION"),
        q(4, "Total fee: GBP ____", "85", "FORM_COMPLETION"),
        q(
          5,
          "Students should bring a ____ camera.",
          "digital",
          "FORM_COMPLETION",
        ),
        q(6, "Tutor's surname: ____", "Morgan", "FORM_COMPLETION"),
        q(7, "Room number: ____", "204", "FORM_COMPLETION"),
        q(8, "Nearest bus stop: ____ Street", "King", "FORM_COMPLETION"),
        q(9, "Booking reference: ____", "PC17", "FORM_COMPLETION"),
        q(10, "Payment must be made by ____", "Friday", "FORM_COMPLETION"),
      ],
    },
    {
      title: "Part 2",
      order: 2,
      durationSec: 61,
      instructions:
        "Questions 11-20. Answer questions about a short talk on a new public library.",
      transcript:
        "Welcome to the new Riverside Library. The building reopened last week after eighteen months of renovation. On the ground floor, families will find the children's area beside the indoor garden. Study rooms can be reserved through our online system before you arrive. The local history collection is on the second floor, where staff can help with family research. Our media room is on the first floor. Please remember its main rule: headphones must be used for all audio and video. The cafe closes at five p.m., although the rest of the library stays open until eight. We run free workshops on Saturday mornings, and the quiet zone now contains thirty-two desks. If you need directions, the information desk is opposite the main entrance. After five p.m., visitors should leave through the east exit because the cafe entrance will be locked.",
      questions: [
        q(
          11,
          "The library reopened after ____ months of renovation.",
          "18",
          "NOTE_COMPLETION",
        ),
        q(
          12,
          "The children's area is beside the ____ garden.",
          "indoor",
          "NOTE_COMPLETION",
        ),
        q(
          13,
          "Visitors can reserve study rooms using the ____ system.",
          "online",
          "NOTE_COMPLETION",
        ),
        mc(
          14,
          "Which floor contains the local history collection?",
          "Second floor",
          ["Ground floor", "First floor", "Second floor"],
        ),
        mc(
          15,
          "What is the main rule in the media room?",
          "Headphones must be used",
          [
            "Phones must be switched off",
            "Headphones must be used",
            "Food is not allowed anywhere",
          ],
        ),
        q(16, "The cafe closes at ____ p.m.", "5", "NOTE_COMPLETION"),
        q(
          17,
          "Free workshops are held on ____ mornings.",
          "Saturday",
          "NOTE_COMPLETION",
        ),
        q(18, "The quiet zone has ____ desks.", "32", "TABLE_COMPLETION"),
        q(
          19,
          "The ____ desk is opposite the main entrance.",
          "information",
          "NOTE_COMPLETION",
        ),
        q(
          20,
          "After 5 p.m., visitors should use the ____ exit.",
          "east",
          "NOTE_COMPLETION",
        ),
      ],
    },
    {
      title: "Part 3",
      order: 3,
      durationSec: 78,
      instructions:
        "Questions 21-30. Listen to two students discussing a research project and complete the tasks.",
      transcript:
        "Maya: We should review our urban gardens project before meeting the tutor. Leo: Good idea. I think choosing urban gardens was sensible because the topic links several course themes, especially planning, health, and community life. Maya: Yes, but our first questionnaire was weak. Some questions were unclear, so the answers were difficult to compare. Leo: We can revise it after we interview the garden coordinator next week. Maya: For the results, shall we arrange the data in a comparison chart? Leo: That will be clearer. We should also divide the remaining work. I will prepare the literature review if you can edit the presentation slides. Maya: Agreed. The tutor also said we need more evidence about social benefits, not only environmental ones. Leo: Right. The final report should be two thousand five hundred words, so we have enough space. Maya: We should include the rainwater system in the case study, especially the water tank. Leo: I will photograph it tomorrow. Our next meeting is in the computer lab on Tuesday, isn't it? Maya: Yes, at eleven.",
      questions: [
        mc(
          21,
          "Why did the students choose urban gardens?",
          "They link several course themes",
          [
            "They are easy to photograph",
            "They link several course themes",
            "They have already collected data",
          ],
        ),
        mc(
          22,
          "What problem did their first questionnaire have?",
          "Some questions were unclear",
          [
            "Too few people answered",
            "Some questions were unclear",
            "The topic was too broad",
          ],
        ),
        q(
          23,
          "They will interview the garden ____ next week.",
          "coordinator",
          "SENTENCE_COMPLETION",
        ),
        q(
          24,
          "The data will be arranged in a ____ chart.",
          "comparison",
          "TABLE_COMPLETION",
        ),
        q(
          25,
          "Matching: Student A will prepare the ____ review.",
          "literature",
          "MATCHING",
        ),
        q(
          26,
          "Matching: Student B will edit the ____ slides.",
          "presentation",
          "MATCHING",
        ),
        q(
          27,
          "They need more evidence about ____ benefits.",
          "social",
          "NOTE_COMPLETION",
        ),
        q(
          28,
          "The final report should be ____ words.",
          "2500|2,500",
          "SHORT_ANSWER",
        ),
        q(
          29,
          "The case study includes a ____ tank.",
          "water",
          "NOTE_COMPLETION",
        ),
        q(
          30,
          "Their next meeting is in the ____ lab.",
          "computer",
          "NOTE_COMPLETION",
        ),
      ],
    },
    {
      title: "Part 4",
      order: 4,
      durationSec: 65,
      instructions:
        "Questions 31-40. Complete the lecture notes about sustainable building materials.",
      transcript:
        "Today's lecture focuses on building materials with low environmental impact. We will begin with bamboo. It grows quickly because it has a dense root system, which produces new stems without replanting. Recycled steel is another useful option because it reduces demand for raw ore. Straw panels can perform well, but moisture control is their main technical challenge. Cork is commonly used for flooring because it is soft, durable, and renewable. Sheep wool is used inside walls to improve insulation. In public buildings, designers sometimes include a green wall to support plants and reduce heat. Researchers then measure indoor air quality to check the effect of these choices. One case study we will discuss is a community building in Bristol. When you compare materials, do not consider only their purchase price. Check the full life cycle, from production and transport to reuse or disposal.",
      questions: [
        q(
          31,
          "The lecture focuses on materials with low ____ impact.",
          "environmental",
          "NOTE_COMPLETION",
        ),
        q(
          32,
          "Bamboo grows quickly because of its ____ root system.",
          "dense",
          "NOTE_COMPLETION",
        ),
        q(
          33,
          "Recycled steel reduces demand for raw ____.",
          "ore",
          "SENTENCE_COMPLETION",
        ),
        q(
          34,
          "The main issue with straw panels is ____ control.",
          "moisture",
          "NOTE_COMPLETION",
        ),
        q(
          35,
          "Table: cork is commonly used for ____.",
          "flooring",
          "TABLE_COMPLETION",
        ),
        q(
          36,
          "Table: sheep wool improves ____.",
          "insulation",
          "TABLE_COMPLETION",
        ),
        q(
          37,
          "Some public buildings include a ____ wall.",
          "green",
          "NOTE_COMPLETION",
        ),
        q(
          38,
          "Researchers measure indoor ____ quality.",
          "air",
          "SHORT_ANSWER",
        ),
        q(39, "The case study building is in ____.", "Bristol", "SHORT_ANSWER"),
        q(
          40,
          "The lecturer recommends checking the full ____ cycle.",
          "life",
          "SENTENCE_COMPLETION",
        ),
      ],
    },
  ];
}

function q(
  order: number,
  prompt: string,
  correctAnswer: string,
  questionType:
    | "FORM_COMPLETION"
    | "NOTE_COMPLETION"
    | "TABLE_COMPLETION"
    | "SENTENCE_COMPLETION"
    | "SHORT_ANSWER"
    | "MATCHING"
    | "MAP_LABELLING"
    | "DIAGRAM_LABELLING"
    | "PLAN_LABELLING",
) {
  return {
    order,
    prompt,
    correctAnswer,
    questionType,
    difficulty: order < 21 ? "EASY" : order < 31 ? "MEDIUM" : "HARD",
    explanation:
      "The answer is stated directly in the relevant part of the audio.",
    options: [],
  };
}

function mc(
  order: number,
  prompt: string,
  correctAnswer: string,
  options: string[],
) {
  return {
    order,
    prompt,
    correctAnswer,
    questionType: "MULTIPLE_CHOICE",
    difficulty: "MEDIUM",
    explanation: "Choose the option that matches the speaker's exact meaning.",
    options: options.map((text) => ({
      text,
      isCorrect: text === correctAnswer,
    })),
  };
}

function getStripePlanValue(slug: PlanSlug, kind: "PRICE" | "PRODUCT") {
  if (slug === "free") return null;
  return process.env[`STRIPE_${slug.toUpperCase()}_${kind}_ID`] || null;
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
