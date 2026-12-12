import { WritingTaskType } from "@prisma/client";

const TASK_1_INSTRUCTION =
  "Summarise the information by selecting and reporting the main features, and make comparisons where relevant.";
const TASK_2_INSTRUCTION =
  "Give reasons for your answer and include any relevant examples from your own knowledge or experience.";

/**
 * Three complete IELTS Academic Writing practice sets (Task 1 + Task 2).
 * The Task 1 visuals live in public/images/writing. Each model answer is a
 * band 9 sample, and the Task 1 answers report every figure on the chart, so
 * the AI marker can check data accuracy against them.
 */
export const writingSampleTasks = [
  {
    title: "Writing Task 1 - Leisure Activities",
    slug: "writing-task-1-leisure-activities",
    taskType: WritingTaskType.TASK_1,
    category: "Line graph",
    topic: "Lifestyle",
    difficulty: "MEDIUM",
    imageUrl: "/images/writing/leisure-hours-line-graph.svg",
    prompt: `The graph below shows the average number of hours per week that adults in one country spent on three leisure activities between 2000 and 2020.\n\n${TASK_1_INSTRUCTION}`,
    modelAnswer:
      "The line graph illustrates how many hours per week adults in one country devoted, on average, to watching television, using the internet and reading over the twenty years from 2000 to 2020.\n\nOverall, internet use rose dramatically and had become by far the most popular of the three pastimes by the end of the period, whereas the time spent watching TV and reading both declined. From 2010 onwards, reading was the least time-consuming activity.\n\nIn 2000, television was clearly the dominant leisure activity, occupying adults for 18 hours a week, three times as long as reading (6 hours). The internet, by contrast, accounted for a mere 2 hours. Over the following two decades, TV viewing fell steadily, slipping to 17 hours in 2005 and 15 hours in 2010, before dropping more sharply to 12 hours in 2015 and just 10 hours in 2020.\n\nInternet use followed the opposite pattern. It climbed to 5 hours in 2005, overtook reading shortly afterwards and reached 9 hours in 2010. It continued to grow at a similar pace, surpassing television at some point between 2010 and 2015 (14 hours in 2015), and finished the period at 19 hours, almost double the figure for TV. Meanwhile, the time spent reading decreased only slightly, falling by half an hour every five years from 6 hours to 4 hours.",
  },
  {
    title: "Writing Task 2 - Public Transport Investment",
    slug: "writing-task-2-public-transport-investment",
    taskType: WritingTaskType.TASK_2,
    category: "Opinion essay",
    topic: "Transport",
    difficulty: "MEDIUM",
    imageUrl: "",
    prompt: `Write about the following topic:\n\nSome people think that governments should spend more money on public transport than on building new roads.\n\nTo what extent do you agree or disagree?\n\n${TASK_2_INSTRUCTION}`,
    modelAnswer:
      "As cities grow and traffic congestion worsens, governments face a difficult choice about where to direct their transport budgets. I strongly agree that public transport deserves a greater share of investment than new roads, because it offers a more lasting solution to congestion and brings wider social and environmental benefits.\n\nThe most compelling argument for prioritising public transport is that building more roads rarely solves traffic problems for long. Transport planners have repeatedly observed a phenomenon known as induced demand: when a new motorway or an extra lane opens, journeys initially become faster, which encourages more people to drive, and within a few years the roads are as congested as before. By contrast, an efficient metro or bus network can move far more people using the same amount of space. A single train, for example, can carry over a thousand passengers who would otherwise occupy hundreds of cars.\n\nPublic transport also serves society more fairly. Not everyone can afford a car, and elderly people, students and those on low incomes depend on buses and trains to reach work, education and healthcare. Investing in these services therefore widens access to opportunity, whereas spending on new roads mainly benefits those who already own vehicles. In addition, shifting passengers from cars to public transport reduces air pollution and carbon emissions, which is an increasingly urgent concern for governments worldwide.\n\nAdmittedly, roads cannot be ignored entirely. Rural areas with scattered populations may never support frequent bus or rail services, and lorries, ambulances and buses themselves all rely on a well-maintained road network. However, this suggests that existing roads should be repaired and kept safe, not that large sums should be spent on building new ones.\n\nIn conclusion, while some road investment remains necessary, I believe governments should allocate most of their transport funding to public transport, as it tackles congestion more effectively, serves all members of society and protects the environment.",
  },
  {
    title: "Writing Task 1 - Household Recycling",
    slug: "writing-task-1-household-recycling",
    taskType: WritingTaskType.TASK_1,
    category: "Bar chart",
    topic: "Environment",
    difficulty: "MEDIUM",
    imageUrl: "/images/writing/recycling-bar-chart.svg",
    prompt: `The chart below shows the percentage of household waste that was recycled in four European countries in 2005 and 2015.\n\n${TASK_1_INSTRUCTION}`,
    modelAnswer:
      "The bar chart compares the proportion of household waste that was recycled in Germany, the United Kingdom, Spain and Greece in 2005 and 2015.\n\nOverall, recycling rates increased in all four countries over the decade. Germany recycled the highest percentage of its household waste in both years, while Greece consistently had the lowest rate.\n\nIn 2005, Germany was already recycling almost half of its household rubbish (48%), more than twice the rate in the UK (22%). Spain's figure was slightly lower than Britain's, at 18%, and Greece recycled only 8%.\n\nBy 2015, Germany's rate had risen by 18 percentage points to 66%, meaning that around two-thirds of its household waste was recycled. The most striking change, however, was seen in the UK, where the proportion doubled to 44%, widening the gap between Britain and Spain. Spain's rate also grew considerably, reaching 33%, roughly a third of all household waste. Greece more than doubled its figure to 17%, but it still lagged far behind the other three countries, recycling only about a quarter of the German proportion.",
  },
  {
    title: "Writing Task 2 - Free University Education",
    slug: "writing-task-2-free-university-education",
    taskType: WritingTaskType.TASK_2,
    category: "Discussion essay",
    topic: "Education",
    difficulty: "MEDIUM",
    imageUrl: "",
    prompt: `Write about the following topic:\n\nSome people believe that university education should be free for everyone, while others think that students should pay for their own studies.\n\nDiscuss both these views and give your own opinion.\n\n${TASK_2_INSTRUCTION}`,
    modelAnswer:
      "The question of who should pay for university education divides opinion in many countries. While some argue that higher education should be funded entirely by the state, others believe that students themselves should bear the cost. In my view, a system in which study is free at the point of entry but graduates later contribute according to their income is the fairest approach.\n\nThose who favour free university education emphasise equality of opportunity. When tuition fees are high, talented young people from poorer families may decide not to apply, fearing years of debt. Free education removes this barrier and allows admission to depend on ability rather than wealth. Supporters also point out that society as a whole benefits from a highly educated workforce: doctors, engineers and teachers trained at public expense go on to provide essential services and pay taxes for decades, so the initial investment is repaid many times over.\n\nOn the other hand, there are reasonable arguments for asking students to contribute. Graduates generally earn considerably more over their lifetimes than people without degrees, so it seems fair that they, rather than all taxpayers, should cover part of the cost of the qualification that brings them this advantage. Moreover, when education is completely free, some students may choose courses with little thought or take longer than necessary to finish, whereas paying fees can encourage them to take their studies more seriously. Finally, funding universities entirely from taxation places a heavy burden on public budgets that are already stretched by healthcare and pensions.\n\nHaving considered both sides, I believe the best solution combines their strengths. Governments should keep tuition free or very low while students are studying, so that no capable applicant is excluded, but graduates who later earn above a certain level could repay part of the cost through the tax system. This would protect access to education while ensuring that those who benefit most also contribute most.\n\nIn conclusion, although both views have merit, a balanced system of this kind offers the fairest way to fund higher education.",
  },
  {
    title: "Writing Task 1 - Electricity Sources",
    slug: "writing-task-1-electricity-sources",
    taskType: WritingTaskType.TASK_1,
    category: "Pie chart",
    topic: "Energy",
    difficulty: "MEDIUM",
    imageUrl: "/images/writing/electricity-pie-charts.svg",
    prompt: `The pie charts below show the sources of electricity generation in one country in 1990 and 2020.\n\n${TASK_1_INSTRUCTION}`,
    modelAnswer:
      "The pie charts show the proportion of electricity generated from five different sources in one country in 1990 and 2020.\n\nOverall, the country's electricity mix became considerably more diverse over the thirty-year period. Coal lost its dominant position, while natural gas became the main source and wind and solar power grew dramatically.\n\nIn 1990, coal accounted for more than half of all electricity generation (52%). Natural gas and nuclear power supplied similar shares, at 20% and 18% respectively, while hydroelectric power contributed 8%. Wind and solar energy were almost insignificant, producing just 2% of the total.\n\nBy 2020, the share of coal had fallen by more than half to 21%, and natural gas had become the largest source, at just over a third (34%). The most remarkable change was in wind and solar power, whose share rose tenfold to 20%, making it almost as important as coal. In contrast, the remaining sources changed only slightly: nuclear power declined marginally to 15%, whereas hydroelectricity edged up to 10%.",
  },
  {
    title: "Writing Task 2 - Children Spending Time Outdoors",
    slug: "writing-task-2-children-outdoors",
    taskType: WritingTaskType.TASK_2,
    category: "Problem/solution",
    topic: "Children and lifestyle",
    difficulty: "MEDIUM",
    imageUrl: "",
    prompt: `Write about the following topic:\n\nIn many countries, children and young people now spend much less time outdoors than previous generations did.\n\nWhy is this happening? What can be done to encourage them to spend more time outside?\n\n${TASK_2_INSTRUCTION}`,
    modelAnswer:
      "It is widely observed that children today spend far less time playing outside than their parents and grandparents did. This trend has several causes, chiefly the appeal of digital entertainment and growing concerns about safety, but there are practical measures that families, schools and local authorities can take to reverse it.\n\nThe most obvious reason is the rise of screen-based leisure. Smartphones, video games and streaming services offer constant, highly engaging entertainment that can be enjoyed without leaving the sofa, and many apps are deliberately designed to keep users watching for as long as possible. Compared with this, an afternoon in the park can seem dull to a child who is used to instant stimulation. A second factor is parental anxiety. Busy roads, fears about strangers and a general perception that the outside world is dangerous have led many parents to keep their children indoors or to allow them out only under supervision. In addition, as cities expand, green spaces and safe places to play have often been replaced by housing and car parks, while heavy academic workloads leave young people with less free time.\n\nSeveral steps could help to address this. Firstly, parents can set sensible limits on screen time and, more importantly, spend time outdoors with their children, since young people tend to copy adult habits. Secondly, schools could make outdoor activity a regular part of the timetable, for instance by holding some lessons outside or organising nature trips and sports clubs. Finally, local governments have a responsibility to provide attractive, safe public spaces: well-lit parks, playgrounds, cycle lanes and streets with lower speed limits would reassure parents and give children somewhere appealing to go.\n\nIn conclusion, the decline in outdoor play is mainly the result of digital distractions, safety fears and the loss of open space. If parents, schools and local authorities work together, it should be possible to bring children back outside.",
  },
];
