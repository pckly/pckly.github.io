// PCKLY live tournament site. Reads data/live.json, which PcklyTour publishes, and redraws every 15 seconds.
"use strict";

const REFRESH_MS = 15000;
const COLORS = {
  blue: "#3b7bea", gold: "#d8ab2e", green: "#45b15e", silver: "#c3c7ce", orange: "#f08a24",
  pink: "#ec5fa2", red: "#e0413f", turquoise: "#2fc0b8", purple: "#a66bdc", yellow: "#f2d14b",
  black: "#555", white: "#eee", brown: "#a0714f", maroon: "#9b2d3a", violet: "#8f6ad8", teal: "#1f9e95"
};
const TONES = { playoff: "var(--playoff)", bronze: "var(--bronze)", gold: "var(--gold)" };

const state = { data: null, tab: "finder", query: "", stage: "all", open: new Set(), failed: false };

// Builds elements with text only, so names from the data can never become HTML.
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;
    if (key === "class") el.className = value;
    else if (key === "style") el.style.cssText = value;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

const time = (iso) => iso ? new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "Time TBD";
const day = (iso) => new Date(iso).toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" });
const norm = (text) => (text || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

function teamColor(name) {
  const team = state.data?.teams.find((t) => t.name === name);
  return COLORS[norm(team?.color).trim()] || "#777";
}
function toneColor(tone) {
  if (TONES[tone]) return TONES[tone];
  return tone === "group2" ? "var(--group2)" : "var(--group1)";
}
const isPlayoff = (m) => !m.stage.includes("Group");

// ---------- Match Finder ----------
function matchesQuery(m, q) {
  if (!q) return { hit: true, games: [] };
  const teamHit = norm(m.a).includes(q) || norm(m.b).includes(q);
  const games = m.matches.filter((g) => [...g.a, ...g.b].some((p) => norm(p).includes(q)));
  return { hit: teamHit || games.length > 0, games };
}

function matchupCard(m, hitGames = []) {
  const open = state.open.has(m.id) || hitGames.length > 0;
  const side = (key, name) => {
    const won = m.winner === key, lost = m.winner && !won;
    const count = m.games ? m.games[key === "a" ? 0 : 1] : null;
    return h("div", { class: "side" + (lost ? " lost" : "") },
      h("span", { class: "dot", style: m.planned ? "" : `--c:${teamColor(name)}` }),
      h("span", { class: "name" }, name),
      won && h("span", { class: "win" }, "WINNER"),
      count != null && h("span", { class: "count" }, count));
  };
  const pill = m.planned ? "Planned" : m.status === "final" ? "Final" : m.status === "live" ? "Live" : time(m.start);
  return h("article", { class: "card" + (m.planned ? " planned" : ""), style: `--tone:${toneColor(m.tone)}` },
    h("div", { class: "head" },
      h("span", {}, [m.stage, m.start && time(m.start), m.courts.join(", ")].filter(Boolean).join(" · ")),
      h("span", { class: "pill " + m.status }, pill)),
    side("a", m.a), side("b", m.b),
    m.points && h("div", { class: "points" }, `Points ${m.points[0]}–${m.points[1]}`),
    m.matches.length > 0 && h("button", {
      class: "toggle", "aria-expanded": String(open),
      onclick: () => { state.open.has(m.id) ? state.open.delete(m.id) : state.open.add(m.id); render(); }
    }, open ? "Hide games" : `Show ${m.matches.length} games`),
    open && h("div", { class: "games" }, m.matches.map((g) => gameRow(g, hitGames.includes(g)))));
}

function gameRow(g, hit) {
  const players = (list) => list.length ? list.join(" / ") : "Players TBD";
  const live = g.live;
  const score = (i) => live ? live[i === 0 ? "a" : "b"] : g.score ? g.score[i] : "";
  const serving = (key) => live && live.serving === key && h("span", { class: "serve", title: "Serving" }, live.server === 2 ? "●●" : "●");
  return h("div", { class: "game" + (hit ? " hit" : "") },
    h("div", { class: "gh" },
      h("span", {}, [g.number && `#${g.number}`, g.type].filter(Boolean).join(" · ")),
      h("span", {}, [g.court, time(g.start)].filter(Boolean).join(" · "))),
    h("div", { class: "gl" },
      h("span", {}, players(g.a), serving("a")), h("span", { class: "score" + (live ? " live" : "") }, score(0)),
      h("span", {}, players(g.b), serving("b")), h("span", { class: "score" + (live ? " live" : "") }, score(1))));
}

function renderFinder() {
  const d = state.data, q = norm(state.query.trim());
  const games = d.matchups.filter((m) => !m.planned).reduce((n, m) => n + m.matches.length, 0);
  document.getElementById("stats").replaceChildren(
    h("div", { class: "stat" }, h("b", {}, games), h("span", {}, "Games")),
    h("div", { class: "stat" }, h("b", {}, d.matchups.filter((m) => !m.planned).length), h("span", {}, "Match-ups")),
    h("div", { class: "stat" }, h("b", {}, d.teams.length), h("span", {}, "Teams")));
  const list = d.matchups
    .filter((m) => state.stage === "all" || (state.stage === "playoff") === isPlayoff(m))
    .map((m) => ({ m, r: matchesQuery(m, q) }))
    .filter(({ r }) => r.hit)
    .map(({ m, r }) => matchupCard(m, r.games));
  document.getElementById("matchups").replaceChildren(
    ...(list.length ? list : [h("p", { class: "empty" }, q ? "No match-ups for that team or player." : "No match-ups yet.")]));
}

// ---------- Live ----------
function renderLive() {
  const rows = state.data.matchups.flatMap((m) => m.matches.map((g) => ({ m, g })));
  const now = rows.filter(({ g }) => g.status === "live").sort((x, y) => (x.g.court || "").localeCompare(y.g.court || "", undefined, { numeric: true }));
  const liveCard = ({ m, g }) => {
    const s = (i) => g.live ? g.live[i === 0 ? "a" : "b"] : "–";
    const side = (name, players, i) => h("div", { class: "big" },
      h("div", {}, h("div", { class: "n" }, name,
        g.live && g.live.serving === (i === 0 ? "a" : "b") && h("span", { class: "serve", title: "Serving" }, g.live.server === 2 ? "●●" : "●")),
        h("div", { class: "p" }, players.join(" / ") || "Players TBD")),
      h("div", { class: "s" }, s(i)));
    return h("article", { class: "card", style: `--tone:${toneColor(m.tone)}` },
      h("div", { class: "head" }, h("span", { class: "court" }, g.court || "Court"), h("span", { class: "pill live" }, "Live")),
      h("div", { class: "points" }, `${m.stage} · ${g.type}`),
      side(m.a, g.a, 0), side(m.b, g.b, 1));
  };
  document.getElementById("live-now").replaceChildren(
    ...(now.length ? now.map(liveCard) : [h("p", { class: "empty" }, "No games on court right now.")]));

  const busy = new Set(now.map(({ g }) => g.court));
  const next = new Map();
  for (const row of rows) {
    if (row.g.status !== "upcoming" || !row.g.court || !row.g.start) continue;
    const best = next.get(row.g.court);
    if (!best || row.g.start < best.g.start) next.set(row.g.court, row);
  }
  const upNext = [...next.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })).map(([court, { m, g }]) =>
    h("article", { class: "card" + (m.planned ? " planned" : ""), style: `--tone:${toneColor(m.tone)}` },
      h("div", { class: "head" }, h("span", { class: "court" }, court), h("span", { class: "pill" }, busy.has(court) ? "After this" : time(g.start))),
      h("div", { class: "points" }, `${g.number ? "#" + g.number + " · " : ""}${m.stage} · ${g.type}`),
      h("div", { class: "side" }, h("span", { class: "name" }, `${m.a} vs ${m.b}`))));
  document.getElementById("up-next").replaceChildren(
    ...(upNext.length ? upNext : [h("p", { class: "empty" }, "Nothing else is scheduled.")]));
}

// ---------- Standings ----------
function table(t) {
  return h("table", {},
    h("caption", {}, t.title),
    h("thead", {}, h("tr", {}, ["#", "Team", "MU", "M", "PF", "PA", "PD"].map((c) => h("th", { scope: "col" }, c)))),
    h("tbody", {}, t.rows.map((r) => h("tr", {},
      h("td", {}, r.rank),
      h("td", {}, h("span", { class: "team-cell" }, h("span", { class: "dot", style: `--c:${teamColor(r.team)}` }), r.team)),
      h("td", {}, `${r.mu[0]}–${r.mu[1]}`), h("td", {}, `${r.m[0]}–${r.m[1]}`),
      h("td", {}, r.pf), h("td", {}, r.pa), h("td", {}, r.pd > 0 ? `+${r.pd}` : r.pd)))));
}

// Final places from the playoff results: Gold and Silver from the Battle for Gold, Bronze and 4th from the
// Battle for Bronze, then everyone knocked out earlier, later rounds first, tied within a round.
function playoffPlaces(d) {
  const playoff = d.matchups.filter(isPlayoff);
  if (!playoff.length) return [];
  const rows = [];
  const placed = new Set();
  const loserKey = (m) => (m.winner === "a" ? "b" : "a");
  const the = (stage) => (stage.startsWith("Battle") ? `the ${stage}` : stage);
  const add = (place, label, m, won, why, medal) => {
    const team = m.winner ? m[won ? m.winner : loserKey(m)] : null;
    if (team) placed.add(team);
    rows.push({ place, label, team, medal,
      why: team ? why : `${won ? "Winner" : "Loser"} of ${the(m.stage)}${m.planned ? "" : m.status === "live" ? " · playing now" : ""}` });
  };
  const gold = playoff.find((m) => m.tone === "gold");
  const bronze = playoff.find((m) => m.tone === "bronze");
  if (gold) {
    add(1, "Gold", gold, true, "Won the Battle for Gold", "var(--gold)");
    add(2, "Silver", gold, false, "Lost the Battle for Gold", "#c3c7ce");
  }
  if (bronze) {
    add(3, "Bronze", bronze, true, "Won the Battle for Bronze", "var(--bronze)");
    add(4, "4th", bronze, false, "Lost the Battle for Bronze");
  }
  // Earlier rounds, latest first. With a bronze match, semifinal losers are already placed there.
  const rounds = new Map();
  for (const m of playoff.filter((m) => m.tone === "playoff")) {
    const round = m.stage.replace(/\s*\d+$/, "");
    const list = rounds.get(round) || [];
    rounds.set(round, [...list, m]);
  }
  const latest = (list) => Math.max(...list.map((m) => (m.start ? Date.parse(m.start) : 0)));
  for (const [round, list] of [...rounds].sort((x, y) => latest(y[1]) - latest(x[1]))) {
    if (bronze && round.startsWith("Semifinal")) continue;
    const place = rows.length + 1;
    const ordinal = place === 3 ? "3rd" : `${place}th`;
    for (const m of list.sort((x, y) => x.stage.localeCompare(y.stage))) {
      add(place, list.length > 1 ? `T-${ordinal}` : ordinal, m, false, `Lost ${the(m.stage)}`);
    }
  }
  return rows;
}

function placeRow(r) {
  return h("li", { class: "place" + (r.team ? "" : " pending"), style: r.medal ? `--medal:${r.medal}` : "" },
    h("span", { class: "rank" }, r.label),
    h("span", { class: "dot", style: r.team ? `--c:${teamColor(r.team)}` : "--c:#444" }),
    h("span", { class: "who" }, h("div", { class: "n" }, r.team || "To be decided"), h("div", { class: "why" }, r.why)));
}

function renderStandings() {
  const d = state.data;
  const places = playoffPlaces(d);
  document.getElementById("places-title").hidden = places.length === 0;
  const list = document.getElementById("places");
  list.hidden = places.length === 0;
  list.replaceChildren(...places.map(placeRow));
  const tables = [...(d.seeds ? [d.seeds] : []), ...d.standings].map(table);
  document.getElementById("tables").replaceChildren(
    ...(tables.length ? tables : [h("p", { class: "empty" }, "Standings appear once the groups start.")]));
  const playoff = d.matchups.filter(isPlayoff);
  document.getElementById("playoff-title").hidden = playoff.length === 0;
  document.getElementById("playoff").replaceChildren(...playoff.map((m) => matchupCard(m)));
}

// ---------- Teams ----------
function renderTeams() {
  document.getElementById("team-cards").replaceChildren(...state.data.teams.map((t) =>
    h("article", { class: "team", style: `--c:${teamColor(t.name)}` },
      h("h3", {}, t.name),
      h("div", { class: "sub" }, [t.color, t.group].filter(Boolean).join(" · ")),
      h("ul", {}, t.players.map((p) => h("li", {}, p))),
      h("button", { onclick: () => { state.query = t.name; state.stage = "all"; document.getElementById("search").value = t.name; select("finder"); } },
        "See their matches →"))));
}

// ---------- Shell ----------
function render() {
  const d = state.data;
  if (!d) return;
  document.title = `${d.event.name} · Live`;
  document.getElementById("event-name").textContent = d.event.name;
  document.getElementById("event-meta").textContent = [day(d.event.start), d.event.venue].filter(Boolean).join(" · ");
  const sync = document.getElementById("sync");
  sync.className = "sync" + (state.failed ? " stale" : "");
  sync.replaceChildren(h("span", { class: "dot" }),
    state.failed ? `Can't reach the latest update · showing ${time(d.event.updated)}` : `Live · updated ${time(d.event.updated)}`);
  document.querySelectorAll("#stage-filter button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.stage === state.stage)));
  ({ finder: renderFinder, live: renderLive, standings: renderStandings, teams: renderTeams })[state.tab]();
}

function select(tab) {
  state.tab = tab;
  document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
  document.querySelectorAll("main section").forEach((s) => { s.hidden = s.id !== tab; });
  history.replaceState(null, "", `#${tab}`);
  render();
}

async function load() {
  try {
    const response = await fetch(`data/live.json?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(response.status);
    state.data = await response.json();
    state.failed = false;
  } catch {
    state.failed = true;
    if (!state.data) {
      document.getElementById("event-name").textContent = "Waiting for the first update";
      document.getElementById("sync").textContent = "The tournament desk hasn't published yet. This page checks again every 15 seconds.";
      return;
    }
  }
  render();
}

document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => select(b.dataset.tab)));
document.querySelectorAll("#stage-filter button").forEach((b) => b.addEventListener("click", () => { state.stage = b.dataset.stage; render(); }));
document.getElementById("search").addEventListener("input", (e) => { state.query = e.target.value; render(); });
const start = location.hash.slice(1);
if (["finder", "live", "standings", "teams"].includes(start)) select(start);
load();
setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
