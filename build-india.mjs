// Renders INDIA.md from india-freshers.json and drops the jobs that have closed. Run daily by .github/workflows/update.yml. No dependencies.
// A job that closes sends its RemJobs page (`page`) to the company's page, so a page that no longer carries the job's id is a closed job.
import { readFileSync, writeFileSync } from "node:fs";

const FILE = "india-freshers.json";
const MAX_AGE_DAYS = 45;
const GROUPS = ["Tech", "Support and operations", "Marketing, sales and content", "HR and finance", "Other office jobs", "Internships"];

const cell = (s) => String(s ?? "").replace(/\|/g, "/").replace(/\s+/g, " ").trim();

/** true: open. false: closed. null: could not tell (the site did not answer), so the job stays. */
async function isOpen(job) {
  try {
    const response = await fetch(job.page, { headers: { "User-Agent": "remjobs-github-list" }, signal: AbortSignal.timeout(20_000) });
    if (response.status === 404 || response.status === 410) return false;
    if (!response.ok) return null;
    return response.url.includes(job.id);
  } catch {
    return null;
  }
}

const jobs = JSON.parse(readFileSync(FILE, "utf8"));
const young = jobs.filter((job) => Date.now() - Date.parse(job.posted) < MAX_AGE_DAYS * 86_400_000);
const answers = new Map();
let next = 0;
const worker = async () => {
  while (next < young.length) {
    const job = young[next++];
    answers.set(job.id, await isOpen(job));
  }
};
await Promise.all(Array.from({ length: 4 }, worker));
const open = young.filter((job) => answers.get(job.id) !== false);
const unknown = young.filter((job) => answers.get(job.id) === null).length;
// Half the list closing in one day is a fault of the check, not of the jobs.
if (young.length >= 20 && open.length < young.length / 2) throw new Error(`only ${open.length} of ${young.length} jobs look open: not written`);

const today = new Date().toISOString().slice(0, 10);
const byDate = (a, b) => b.posted.localeCompare(a.posted) || a.company.localeCompare(b.company);
const table = (rows) =>
  ["| Job (apply on the company's page) | Company | Place | Experience | Posted |", "| --- | --- | --- | --- | --- |", ...rows.sort(byDate).map((j) => `| [${cell(j.title)}](${j.apply}) | [${cell(j.company)}](https://www.remjobs.works/company/${j.company_slug}) | ${cell(j.place)} | ${cell(j.experience)} | ${j.posted} |`), ""].join("\n");
const sections = GROUPS.map((name) => [name, open.filter((j) => j.group === name)]).filter(([, rows]) => rows.length);
const interns = open.filter((j) => j.group === "Internships").length;

const page = [
  "# Fresher jobs and internships in India",
  "",
  `${open.length} open right now: ${open.length - interns} jobs and ${interns} internships that take freshers, students or people with up to 2 years of experience. Every link opens the company's own page. Free, no sign-up.`,
  "",
  `Checked ${today}. Closed jobs are removed every day.`,
  "",
  sections.map(([name, rows]) => `[${name}](#${name.toLowerCase().replace(/[^a-z ]/g, "").replace(/ /g, "-")}) (${rows.length})`).join(" · "),
  "",
  ...sections.flatMap(([name, rows]) => [`## ${name}`, "", table(rows)]),
  "## Before you apply",
  "",
  "- Never pay for a job, an interview or training. If a company asks for money, stop.",
  "- Read the ad for the working hours, the stipend and any bond. Most of these ads don't show the pay.",
  "",
  "## How this list is made",
  "",
  "I run [RemJobs](https://www.remjobs.works), which reads jobs from company careers pages. The jobs here say in their own ad that they take freshers. Ads that are unpaid or ask for a fee were left out. Found a bad one? Open an issue and I'll remove it.",
  "",
].join("\n");

writeFileSync(FILE, `${JSON.stringify(open, null, 1)}\n`);
writeFileSync("INDIA.md", page);
console.log(`INDIA.md written: ${open.length} jobs, ${jobs.length - open.length} removed, ${unknown} not checked`);
