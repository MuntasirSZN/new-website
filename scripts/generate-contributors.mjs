#!/usr/bin/env node

import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const ORG = "OpenBangla";
const ROOT = resolve(dirname(SCRIPT_PATH), "..");
const CACHE_DIR = join(ROOT, ".cache/contributors");
const MAILMAP = join(ROOT, ".mailmap");
const OUTPUT = join(ROOT, "src/data/contributors.json");
const run = promisify(execFile);

const numbers = new Intl.NumberFormat("en-US");
const color = (code, text) =>
  process.stdout.isTTY && !process.env.NO_COLOR ? `\x1b[${code}m${text}\x1b[0m` : text;
const heading = (text) => console.log(`\n${color(1, text)}`);
const tableHeader = (text) => console.log(color("1;36", text));
const progress = (text = "") => {
  if (process.stdout.isTTY && !process.env.NO_COLOR) process.stdout.write(`\r\x1b[2K${text}`);
};
const warn = color(33, "[warn]");
const skip = color(31, "[skip]");
const nameWidth = (items) => items.reduce((width, { name }) => Math.max(width, name.length), 0);
const describeError = (error) => error?.stderr?.trim() || error?.message || String(error);

function githubClient() {
  for (const file of [".env.local", ".env"]) {
    if (process.env.GITHUB_TOKEN !== undefined) break;
    const path = join(ROOT, file);
    if (existsSync(path)) process.loadEnvFile?.(path);
  }

  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    throw new Error("GITHUB_TOKEN is required. Set it in your environment, .env.local, or .env.");
  }
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "generate-contributors",
  };
  return (url) => fetch(url, { headers });
}

class GitHubAccessError extends Error {}

async function* githubItems(path, request) {
  for (let page = 1; ; page++) {
    const url = `https://api.github.com/${path}&per_page=100&page=${page}`;
    const response = await request(url);
    const { status, headers } = response;
    if (!response.ok) {
      if (status === 401) {
        throw new GitHubAccessError(
          "GitHub rejected GITHUB_TOKEN (401). Replace it with a valid token.",
        );
      }
      if (status === 429 || (status === 403 && headers?.get?.("x-ratelimit-remaining") === "0")) {
        throw new GitHubAccessError("GitHub API rate limit reached. Wait for the limit to reset.");
      }
      const reason = `${status} ${response.statusText}`.trim();
      const body = await response.text?.();
      const error = new Error(`GitHub API request failed (${reason}) for ${url}\n${body}`);
      error.status = reason;
      throw error;
    }
    const batch = await response.json();
    if (batch.length === 0) return;
    yield* batch;
    const link = headers?.get?.("link");
    if (link !== undefined && !link?.includes('rel="next"')) return;
  }
}

async function listRepos(request) {
  const repos = [];
  const items = githubItems(`orgs/${ORG}/repos?type=public`, request);
  for await (const { name, clone_url, default_branch, fork } of items) {
    if (!fork) repos.push({ name, cloneUrl: clone_url, defaultBranch: default_branch });
  }
  return repos;
}

export async function collectProfiles(repos, request, report) {
  const profiles = new Map();
  for (const { name, defaultBranch } of repos) {
    const path = `repos/${ORG}/${name}/commits?sha=${encodeURIComponent(defaultBranch)}`;
    let linked = 0;
    try {
      for await (const { sha, author, parents } of githubItems(path, request)) {
        if (!author || parents.length > 1) continue;
        profiles.set(sha, { login: author.login, avatar: author.avatar_url, type: author.type });
        linked++;
      }
    } catch (error) {
      if (error instanceof GitHubAccessError) throw error;
      const reason = error?.status || describeError(error).split("\n")[0];
      console.log(`  ${warn} ${name}   could not resolve profiles (${reason})`);
      linked = null;
    }
    report?.(name, linked);
  }
  return profiles;
}

async function git(...args) {
  // Full histories can exceed execFile's default 1 MiB buffer.
  const { stdout } = await run("git", ["-c", `mailmap.file=${MAILMAP}`, ...args], {
    maxBuffer: Infinity,
  });
  return stdout;
}

async function readRepo({ name, cloneUrl, defaultBranch }) {
  const path = join(CACHE_DIR, `${name}.git`);
  const cached = existsSync(path);
  if (cached) {
    await git("-C", path, "fetch", "--quiet", "--prune", "origin", "+refs/heads/*:refs/heads/*");
  } else {
    await git("clone", "--bare", "--quiet", "--filter=blob:none", cloneUrl, path);
  }

  // %aN and %aE resolve names and emails through .mailmap.
  const ref = `refs/heads/${defaultBranch}`;
  const log = await git("-C", path, "log", ref, "--no-merges", "--format=%H%x09%aN%x09%aE");
  return { log, action: cached ? "updated" : "cloned" };
}

async function collectCommits(repos) {
  const commits = new Map();
  const stats = new Map();
  const skipped = [];
  for (const [i, repo] of repos.entries()) {
    progress(`  Reading repositories ${i + 1}/${repos.length}`);
    try {
      const { log, action } = await readRepo(repo);
      let count = 0;
      for (const line of log.split("\n")) {
        if (!line) continue;
        const [sha, name, email] = line.split("\t");
        commits.set(sha, { sha, name, email: email.toLowerCase() });
        count++;
      }
      stats.set(repo.name, { action, count });
    } catch (error) {
      skipped.push(repo.name);
      progress();
      console.log(`  ${skip} ${repo.name}   ${describeError(error).split("\n")[0]}`);
    }
  }
  progress();
  return { commits, skipped, stats };
}

function repositoryTable(repos, stats) {
  const width = Math.max(4, nameWidth(repos));
  const row = (name, action, count, linked) =>
    `  ${name.padEnd(width)}  ${action}  ${count.padStart(7)}  ${linked.padStart(6)}`;
  tableHeader(row("NAME", "CACHE".padEnd(7), "COMMITS", "LINKED"));
  return (name, linked) => {
    const stat = stats.get(name);
    const action = stat ? color(32, stat.action.padEnd(7)) : color(31, "skipped");
    const count = stat ? numbers.format(stat.count) : "-";
    console.log(row(name, action, count, linked === null ? "-" : numbers.format(linked)));
  };
}

function isBot({ name, email }, profile) {
  // Older ImgBot commits use a regular account without the [bot] suffix.
  return (
    profile?.type === "Bot" ||
    /\[bot\]$/i.test(profile?.login) ||
    /\[bot\]$/i.test(name) ||
    email.endsWith("[bot]@users.noreply.github.com") ||
    profile?.login?.toLowerCase() === "imgbotapp" ||
    email === "imgbothelp@gmail.com"
  );
}

// Choose the most frequent name or login for each email, breaking ties alphabetically.
function tallyByEmail(commits, field, select = (commit) => commit) {
  const groups = new Map();
  for (const commit of commits) {
    const item = select(commit);
    if (!item) continue;
    const { email } = commit;
    if (!groups.has(email)) groups.set(email, { choices: new Map(), total: 0 });
    const group = groups.get(email);
    const key = item[field];
    const count = (group.choices.get(key)?.count ?? 0) + 1;
    group.choices.set(key, { item, count });
    group.total++;
  }

  // Visit each spelling in insertion order so equivalent spellings keep the first one.
  for (const group of groups.values()) {
    let max = 0;
    for (const [key, { item, count }] of group.choices) {
      if (count > max || (count === max && key.localeCompare(group.best[field]) < 0)) {
        group.best = item;
        max = count;
      }
    }
  }
  return groups;
}

function countPeople(commits) {
  const names = tallyByEmail(commits, "name");
  return Array.from(names, ([email, { best, total }]) => ({
    email,
    name: best.name,
    commits: total,
  })).sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name));
}

export function normalizeAvatarUrl(url) {
  const avatar = new URL(url);
  avatar.searchParams.set("s", "48");
  return avatar.toString();
}

export function attachProfiles(people, commits, profiles) {
  const accounts = tallyByEmail(commits, "login", ({ sha }) => profiles.get(sha));
  // Emails are for the console only. Explicitly select the public fields.
  return people.map(({ name, email, commits }) => {
    const profile = accounts.get(email)?.best;
    if (!profile) return { name, commits };
    return { name, commits, login: profile.login, avatar: normalizeAvatarUrl(profile.avatar) };
  });
}

function printPeople(people) {
  heading("Contributors");
  const ranks = Math.max(3, String(people.length).length);
  const counts = Math.max(7, numbers.format(people[0]?.commits ?? 0).length);
  const names = Math.max(4, nameWidth(people));
  const row = (rank, count, name, email) =>
    `  ${rank.padStart(ranks)}  ${count.padStart(counts)}  ${name.padEnd(names)}  ${email}`;
  tableHeader(row("#", "COMMITS", "NAME", "EMAIL"));

  const byName = new Map();
  for (const [i, person] of people.entries()) {
    const { name, commits, email } = person;
    console.log(row(String(i + 1), numbers.format(commits), name, color(2, email)));
    const key = name.toLowerCase();
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(person);
  }

  const duplicates = [...byName.values()].filter((group) => group.length > 1);
  if (duplicates.length) heading("Possible duplicates (same name, different emails)");
  for (const [main, ...others] of duplicates) {
    console.log(`  "${main.name}" is used with ${others.length + 1} emails. Add to .mailmap:`);
    for (const other of others) {
      console.log(`    ${main.name} <${main.email}> ${other.name} <${other.email}>`);
    }
  }
}

async function main() {
  if (process.argv.length > 2) throw new Error("Usage: node scripts/generate-contributors.mjs");
  const request = githubClient();
  const title = `${ORG} contributors`;
  console.log(color(1, title));
  console.log("=".repeat(title.length));
  if (!existsSync(MAILMAP)) {
    console.log(`${warn} No mailmap found at .mailmap: names and emails will not be merged.`);
  }

  const repos = await listRepos(request);
  heading("Repositories");
  const { commits, skipped, stats } = await collectCommits(repos);
  const profiles = await collectProfiles(repos, request, repositoryTable(repos, stats));
  for (const [sha, commit] of commits) {
    if (isBot(commit, profiles.get(sha))) commits.delete(sha);
  }
  const people = countPeople(commits.values());
  const contributors = attachProfiles(people, commits.values(), profiles);

  const repositories = repos.length - skipped.length;
  const updatedAt = new Date().toISOString().slice(0, 10);
  await mkdir(dirname(OUTPUT), { recursive: true });
  const output = { updatedAt, repositories, contributors };
  await writeFile(OUTPUT, JSON.stringify(output, null, 2) + "\n");

  printPeople(people);
  heading("Done");
  const avatars = contributors.filter((person) => person.avatar).length;
  console.log(
    `  ${contributors.length} contributors, ${numbers.format(commits.size)} commits, ` +
      `${repositories} repos, ${avatars} with avatars`,
  );
  console.log(`  Saved to ${relative(ROOT, OUTPUT)}`);
  if (skipped.length) {
    const noun = skipped.length === 1 ? "repo" : "repos";
    console.log(`  ${warn} ${skipped.length} ${noun} skipped: ${skipped.join(", ")}`);
  }
}

if (import.meta.main ?? process.argv[1] === SCRIPT_PATH) {
  main().catch((error) => {
    console.error(describeError(error));
    process.exitCode = 1;
  });
}
