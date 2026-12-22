// Renders README.md from RemJobs' public lists. Run daily by .github/workflows/update.yml. No dependencies.
import { writeFileSync } from "node:fs";

const BASE = process.env.LISTS_BASE ?? "https://www.remjobs.works/api/lists";
const LISTS = [
  { slug: "summer-2027-internships", heading: "Summer 2027 internships" },
  { slug: "new-grad-2027", heading: "New grad and graduate roles for 2027" },
];
const SHOWN = 150;

const cell = (s) => String(s ?? "").replace(/\|/g, "/").replace(/\s+/g, " ").trim();

async function load(slug) {
  const response = await fetch(`${BASE}/${slug}`, { headers: { "User-Agent": "remjobs-github-list" } });
  if (!response.ok) throw new Error(`${slug}: HTTP ${response.status}`);
  return response.json();
}

const sections = [];
let total = 0;
for (const list of LISTS) {
  const data = await load(list.slug);
  total += data.total;
  const rows = data.jobs.slice(0, SHOWN).map((job) => `| [${cell(job.company)}](${job.company_page}) | [${cell(job.title)}](${job.url}) | ${cell(job.place)}${job.remote ? " (remote)" : ""} | ${job.posted} |`);
  sections.push(
    [
      `## ${list.heading}`,
      "",
      `${data.total.toLocaleString("en-US")} open at startups. The ${rows.length} newest are below; every one is on [${list.heading.toLowerCase()} at startups](${data.page}).`,
      "",
      "| Company | Role | Location | Posted |",
      "| --- | --- | --- | --- |",
      ...rows,
      "",
    ].join("\n"),
  );
}

const today = new Date().toISOString().slice(0, 10);
const readme = [
  "# Startup internships and new grad jobs, 2027",
  "",
  `Open summer 2027 internships and 2027 new grad roles at startups worldwide, updated every day from each company's own careers page by [RemJobs](https://www.remjobs.works). ${total.toLocaleString("en-US")} roles today.`,
  "",
  `Updated ${today}. Spring, winter and fall internships, and more by role and country: [startup internships](https://www.remjobs.works/jobs/internships).`,
  "",
  "**In India?** [Fresher jobs and internships in India](INDIA.md), with links straight to each company's own page.",
  "",
  ...sections,
  "## How this list is made",
  "",
  "A GitHub Action reads RemJobs' public lists once a day and rewrites this file. A role is listed when its title names the season (\"Summer 2027\") or, for new grad, \"grad\" and the year, at an entry or unstated level. Closed roles drop off at the next update.",
  "",
].join("\n");
writeFileSync("README.md", readme);
console.log(`README.md written: ${total} roles`);
