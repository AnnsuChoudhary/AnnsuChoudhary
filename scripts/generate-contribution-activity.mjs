import { mkdir, writeFile } from "node:fs/promises";

const username = "AnnsuChoudhary";
const response = await fetch(
  `https://github-contributions-api.jogruber.de/v4/${username}?y=last`,
  { signal: AbortSignal.timeout(30_000) },
);

if (!response.ok) {
  throw new Error(`Contribution API returned HTTP ${response.status}`);
}

const data = await response.json();
if (!Array.isArray(data.contributions) || data.contributions.length === 0) {
  throw new Error("Contribution API returned no contribution data");
}

const contributions = data.contributions.map(({ date, count, level }) => {
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isInteger(count) ||
    count < 0 ||
    !Number.isInteger(level) ||
    level < 0 ||
    level > 4
  ) {
    throw new Error("Contribution API returned an invalid contribution entry");
  }
  return { date, count, level };
});

contributions.sort((a, b) => a.date.localeCompare(b.date));

const cell = 10;
const gap = 3;
const step = cell + gap;
const left = 48;
const top = 40;
const firstDate = new Date(`${contributions[0].date}T00:00:00Z`);
const firstDay = firstDate.getUTCDay();
const days =
  (Date.parse(`${contributions.at(-1).date}T00:00:00Z`) -
    firstDate.getTime()) /
    86_400_000 +
  1;
const weeks = Math.ceil((firstDay + days) / 7);
const width = left + weeks * step + 54;
const height = top + 7 * step + 28;
const colors = ["#ebd9c2", "#e6c29a", "#c88a55", "#8b5e3c", "#4a2c1a"];
const monthNames = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const cells = [];
const months = [];
for (const contribution of contributions) {
  const date = new Date(`${contribution.date}T00:00:00Z`);
  const dayOffset = (date.getTime() - firstDate.getTime()) / 86_400_000;
  const week = Math.floor((firstDay + dayOffset) / 7);
  const weekday = date.getUTCDay();
  const x = left + week * step;
  const y = top + weekday * step;

  if (date.getUTCDate() === 1) {
    months.push(
      `<text x="${x}" y="25" class="label">${monthNames[date.getUTCMonth()]}</text>`,
    );
  }

  cells.push(
    `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${colors[contribution.level]}"><title>${contribution.count} contributions on ${contribution.date}</title></rect>`,
  );
}

const total =
  Number.isInteger(data.total?.lastYear) && data.total.lastYear >= 0
    ? data.total.lastYear
    : contributions.reduce((sum, contribution) => sum + contribution.count, 0);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title description">
  <rect x="0" y="0" width="${width}" height="${height}" rx="8" fill="#fff8ed"/>
  <title id="title">GitHub contribution activity for ${username}</title>
  <desc id="description">${total} contributions over the last year, shown as a daily calendar heatmap.</desc>
  <style>
    text { font-family: sans-serif; fill: #4a2c1a; font-size: 11px; }
    .label { fill: #795a3a; }
    .heading { fill: #3b2417; font-size: 14px; font-weight: 600; }
  </style>
  <text x="${left}" y="14" class="heading">${total} contributions in the last year</text>
  <text x="0" y="${top + step + 8}" class="label">Mon</text>
  <text x="0" y="${top + 3 * step + 8}" class="label">Wed</text>
  <text x="0" y="${top + 5 * step + 8}" class="label">Fri</text>
  ${months.join("")}
  ${cells.join("")}
  <text x="${left}" y="${height - 5}" class="label">Less</text>
  ${colors
    .map(
      (color, index) =>
        `<rect x="${left + 34 + index * step}" y="${height - 16}" width="${cell}" height="${cell}" rx="2" fill="${color}"/>`,
    )
    .join("")}
  <text x="${left + 34 + colors.length * step}" y="${height - 5}" class="label">More</text>
</svg>`;

await mkdir("dist", { recursive: true });
await writeFile("dist/github-contribution-activity.svg", svg);
