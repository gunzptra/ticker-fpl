import React, { useState, useMemo, useEffect } from "react";
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, Legend, Tooltip
} from "recharts";

/* ============================================================================
   TICKER — Fantasy Premier League intelligence
   Season 2026/27 · 20 clubs · 38 gameweeks

   DATA NOTE: club list is the confirmed 2026/27 Premier League (17 retained +
   Coventry, Ipswich, Hull). Squad rosters, prices and underlying per-90 numbers
   in SAMPLE_PLAYERS are an illustrative snapshot, not a live feed. Swap
   loadData() for the official FPL endpoint to run this on real numbers — see
   the adapter at the bottom of this file.
============================================================================ */

/* ---------------------------------------------------------------- teams --- */
// att  = goals-scored multiplier vs league average
// def  = goals-conceded multiplier (higher = leakier)
const TEAMS = [
  { id: 0,  name: "Arsenal",            short: "ARS", att: 1.38, def: 0.62, c: "#EF0107" },
  { id: 1,  name: "Aston Villa",        short: "AVL", att: 1.08, def: 0.88, c: "#95BFE5" },
  { id: 2,  name: "Bournemouth",        short: "BOU", att: 1.00, def: 1.02, c: "#DA291C" },
  { id: 3,  name: "Brentford",          short: "BRE", att: 0.98, def: 1.06, c: "#E30613" },
  { id: 4,  name: "Brighton",           short: "BHA", att: 1.04, def: 1.00, c: "#0057B8" },
  { id: 5,  name: "Chelsea",            short: "CHE", att: 1.20, def: 0.85, c: "#034694" },
  { id: 6,  name: "Coventry City",      short: "COV", att: 0.80, def: 1.16, c: "#78D0F3" },
  { id: 7,  name: "Crystal Palace",     short: "CRY", att: 0.98, def: 0.90, c: "#1B458F" },
  { id: 8,  name: "Everton",            short: "EVE", att: 0.86, def: 0.94, c: "#003399" },
  { id: 9,  name: "Fulham",             short: "FUL", att: 0.94, def: 1.00, c: "#CC0000" },
  { id: 10, name: "Hull City",          short: "HUL", att: 0.72, def: 1.24, c: "#F5A12D" },
  { id: 11, name: "Ipswich Town",       short: "IPS", att: 0.76, def: 1.20, c: "#3A64A3" },
  { id: 12, name: "Leeds United",       short: "LEE", att: 0.82, def: 1.14, c: "#FFCD00" },
  { id: 13, name: "Liverpool",          short: "LIV", att: 1.32, def: 0.74, c: "#C8102E" },
  { id: 14, name: "Manchester City",    short: "MCI", att: 1.36, def: 0.72, c: "#6CABDD" },
  { id: 15, name: "Manchester United",  short: "MUN", att: 1.06, def: 0.94, c: "#DA291C" },
  { id: 16, name: "Newcastle United",   short: "NEW", att: 1.12, def: 0.84, c: "#241F20" },
  { id: 17, name: "Nott'm Forest",      short: "NFO", att: 0.96, def: 0.96, c: "#DD0000" },
  { id: 18, name: "Sunderland",         short: "SUN", att: 0.84, def: 0.98, c: "#EB172B" },
  { id: 19, name: "Tottenham",          short: "TOT", att: 1.10, def: 0.98, c: "#132257" },
];

const POS = { 1: "GKP", 2: "DEF", 3: "MID", 4: "FWD" };
const GOAL_PTS = { 1: 10, 2: 6, 3: 5, 4: 4 };
const CS_PTS = { 1: 4, 2: 4, 3: 1, 4: 0 };
const SQUAD_QUOTA = { 1: 2, 2: 5, 3: 5, 4: 3 };
const BUDGET = 1000; // £100.0m in tenths

/* -------------------------------------------------------------- players --- */
// [name, team, pos, price(tenths), xMins, xG90, xA90, sel%, netTransfer%, pk]
const SAMPLE_PLAYERS = [
  ["David Raya",         0, 1, 56, 89, 0.00, 0.02,  22.4,   4.1, 0],
  ["Gabriel Magalhães",  0, 2, 63, 86, 0.16, 0.05,  31.7,  12.6, 0],
  ["Jurriën Timber",     0, 2, 58, 82, 0.09, 0.11,  18.9,   6.2, 0],
  ["Bukayo Saka",        0, 3, 101, 82, 0.42, 0.34, 34.8,  15.3, 0],
  ["Martin Ødegaard",    0, 3, 84, 79, 0.24, 0.31,  9.6,  -2.4, 0],
  ["Kai Havertz",        0, 4, 79, 76, 0.48, 0.16, 11.2,   3.8, 0],

  ["Emiliano Martínez",  1, 1, 51, 89, 0.00, 0.01,  6.3,  -1.1, 0],
  ["Ezri Konsa",         1, 2, 46, 84, 0.07, 0.04,  4.8,   2.0, 0],
  ["Lucas Digne",        1, 2, 45, 74, 0.03, 0.17,  3.1,   0.4, 0],
  ["Morgan Rogers",      1, 3, 71, 83, 0.28, 0.27, 16.4,   8.9, 0],
  ["John McGinn",        1, 3, 54, 72, 0.15, 0.14,  2.2,  -0.6, 0],
  ["Ollie Watkins",      1, 4, 88, 84, 0.55, 0.17, 19.7,   5.5, 0],

  ["Đorđe Petrović",     2, 1, 46, 88, 0.00, 0.01,  8.9,   3.2, 0],
  ["Marcos Senesi",      2, 2, 45, 85, 0.08, 0.03,  5.4,   1.7, 0],
  ["Adam Smith",         2, 2, 42, 66, 0.03, 0.08,  1.1,  -0.3, 0],
  ["Justin Kluivert",    2, 3, 62, 74, 0.33, 0.19,  7.8,   2.6, 1],
  ["Ryan Christie",      2, 3, 51, 77, 0.11, 0.16,  1.9,   0.2, 0],
  ["Evanilson",          2, 4, 66, 78, 0.47, 0.12,  6.1,   1.4, 0],

  ["Caoimhín Kelleher",  3, 1, 47, 89, 0.00, 0.01,  7.2,   2.8, 0],
  ["Nathan Collins",     3, 2, 49, 88, 0.11, 0.04,  6.6,   1.9, 0],
  ["Ethan Pinnock",      3, 2, 43, 79, 0.07, 0.03,  1.4,  -0.5, 0],
  ["Mikkel Damsgaard",   3, 3, 61, 80, 0.14, 0.30,  9.3,   4.4, 0],
  ["Kevin Schade",       3, 3, 63, 76, 0.36, 0.15,  8.1,   3.1, 0],
  ["Igor Thiago",        3, 4, 69, 80, 0.54, 0.10, 12.5,   7.7, 1],

  ["Bart Verbruggen",    4, 1, 47, 89, 0.00, 0.01,  5.1,   0.9, 0],
  ["Jan Paul van Hecke", 4, 2, 46, 85, 0.07, 0.05,  3.3,   0.7, 0],
  ["Ferdi Kadıoğlu",     4, 2, 45, 76, 0.05, 0.13,  2.0,   0.5, 0],
  ["Kaoru Mitoma",       4, 3, 66, 78, 0.30, 0.24, 10.4,   3.6, 0],
  ["Georginio Rutter",   4, 3, 62, 74, 0.28, 0.26,  4.7,   1.2, 0],
  ["Danny Welbeck",      4, 4, 63, 70, 0.44, 0.14,  5.9,  -1.8, 0],

  ["Robert Sánchez",     5, 1, 50, 88, 0.00, 0.01,  9.8,   3.4, 0],
  ["Levi Colwill",       5, 2, 52, 86, 0.08, 0.06, 11.3,   5.1, 0],
  ["Marc Cucurella",     5, 2, 57, 84, 0.09, 0.15, 14.6,   6.8, 0],
  ["Cole Palmer",        5, 3, 108, 83, 0.44, 0.33, 41.2,  18.4, 1],
  ["Enzo Fernández",     5, 3, 63, 81, 0.19, 0.20,  6.4,   1.6, 0],
  ["João Pedro",         5, 4, 76, 79, 0.46, 0.22, 15.8,   9.2, 0],

  ["Oliver Dovin",       6, 1, 41, 87, 0.00, 0.01,  1.8,   0.6, 0],
  ["Bobby Thomas",       6, 2, 40, 84, 0.09, 0.02,  0.9,   0.3, 0],
  ["Jake Bidwell",       6, 2, 40, 71, 0.02, 0.09,  0.4,   0.1, 0],
  ["Ephron Mason-Clark", 6, 3, 52, 77, 0.24, 0.19,  3.2,   2.4, 0],
  ["Josh Eccles",        6, 3, 45, 74, 0.09, 0.12,  0.7,   0.2, 0],
  ["Haji Wright",        6, 4, 58, 75, 0.41, 0.13,  4.1,   3.3, 1],

  ["Dean Henderson",     7, 1, 50, 89, 0.00, 0.01, 12.7,   5.9, 0],
  ["Marc Guéhi",         7, 2, 51, 87, 0.10, 0.04, 13.9,   6.4, 0],
  ["Tyrick Mitchell",    7, 2, 46, 82, 0.03, 0.14,  5.2,   2.1, 0],
  ["Ismaïla Sarr",       7, 3, 68, 79, 0.34, 0.20, 11.6,   4.8, 0],
  ["Daichi Kamada",      7, 3, 55, 76, 0.17, 0.18,  2.8,   0.8, 0],
  ["Jean-Philippe Mateta",7,4, 74, 82, 0.52, 0.13, 14.3,   5.2, 1],

  ["Jordan Pickford",    8, 1, 51, 89, 0.00, 0.02, 10.4,   2.2, 0],
  ["James Tarkowski",    8, 2, 48, 88, 0.11, 0.03,  6.7,   1.5, 0],
  ["Vitaliy Mykolenko",  8, 2, 44, 77, 0.03, 0.10,  2.3,   0.4, 0],
  ["Iliman Ndiaye",      8, 3, 64, 80, 0.30, 0.18,  9.1,   3.7, 1],
  ["Dwight McNeil",      8, 3, 57, 73, 0.16, 0.22,  3.4,   0.9, 0],
  ["Beto",               8, 4, 55, 66, 0.44, 0.08,  2.6,  -1.4, 0],

  ["Bernd Leno",         9, 1, 48, 89, 0.00, 0.01,  4.6,   1.0, 0],
  ["Antonee Robinson",   9, 2, 51, 85, 0.05, 0.22,  9.8,   4.2, 0],
  ["Calvin Bassey",      9, 2, 45, 86, 0.08, 0.03,  3.7,   1.1, 0],
  ["Andreas Pereira",    9, 3, 55, 78, 0.17, 0.21,  2.9,   0.6, 0],
  ["Alex Iwobi",         9, 3, 62, 82, 0.22, 0.24,  8.4,   2.9, 0],
  ["Raúl Jiménez",       9, 4, 61, 74, 0.42, 0.14,  4.4,   0.7, 1],

  ["Ivor Pandur",       10, 1, 40, 87, 0.00, 0.01,  1.2,   0.4, 0],
  ["Alfie Jones",       10, 2, 40, 85, 0.08, 0.02,  0.6,   0.2, 0],
  ["Ryan Giles",        10, 2, 41, 76, 0.02, 0.18,  1.4,   0.9, 0],
  ["Kasey Palmer",      10, 3, 48, 72, 0.15, 0.17,  0.8,   0.3, 0],
  ["Liam Millar",       10, 3, 45, 70, 0.14, 0.13,  0.5,   0.2, 0],
  ["Joe Gelhardt",      10, 4, 52, 71, 0.38, 0.11,  2.1,   1.6, 0],

  ["Arijanet Muric",    11, 1, 41, 88, 0.00, 0.01,  1.6,   0.5, 0],
  ["Leif Davis",        11, 2, 44, 86, 0.04, 0.21,  3.9,   2.3, 0],
  ["Dara O'Shea",       11, 2, 40, 84, 0.07, 0.02,  0.8,   0.2, 0],
  ["Jack Clarke",       11, 3, 56, 78, 0.26, 0.20,  4.6,   3.1, 0],
  ["Sam Morsy",         11, 3, 44, 80, 0.06, 0.09,  0.4,   0.1, 0],
  ["George Hirst",      11, 4, 51, 70, 0.37, 0.09,  1.7,   1.0, 0],

  ["Illan Meslier",     12, 1, 43, 88, 0.00, 0.01,  2.4,   0.7, 0],
  ["Pascal Struijk",    12, 2, 43, 83, 0.09, 0.03,  1.9,   0.5, 0],
  ["Jayden Bogle",      12, 2, 44, 80, 0.05, 0.16,  2.7,   1.3, 0],
  ["Brenden Aaronson",  12, 3, 54, 79, 0.21, 0.18,  3.1,   1.1, 0],
  ["Daniel James",      12, 3, 57, 76, 0.25, 0.19,  4.2,   1.8, 0],
  ["Joël Piroe",        12, 4, 60, 77, 0.45, 0.12,  6.8,   4.4, 1],

  ["Alisson",           13, 1, 55, 87, 0.00, 0.01, 13.2,   3.9, 0],
  ["Virgil van Dijk",   13, 2, 63, 89, 0.14, 0.05, 17.8,   6.1, 0],
  ["Andy Robertson",    13, 2, 55, 76, 0.04, 0.20,  6.4,  -2.2, 0],
  ["Mohamed Salah",     13, 3, 143, 85, 0.62, 0.38, 58.6,  21.7, 1],
  ["Dominik Szoboszlai",13, 3, 71, 79, 0.23, 0.26, 10.9,   5.3, 0],
  ["Hugo Ekitiké",      13, 4, 87, 78, 0.56, 0.19, 22.4,  11.8, 0],

  ["Ederson",           14, 1, 52, 88, 0.00, 0.02,  7.7,   1.3, 0],
  ["Rúben Dias",        14, 2, 57, 87, 0.09, 0.05, 12.1,   4.6, 0],
  ["Joško Gvardiol",    14, 2, 61, 84, 0.13, 0.13, 15.3,   7.2, 0],
  ["Phil Foden",        14, 3, 92, 80, 0.38, 0.29, 19.4,   8.1, 0],
  ["Bernardo Silva",    14, 3, 64, 77, 0.16, 0.25,  4.3,   0.9, 0],
  ["Erling Haaland",    14, 4, 152, 84, 0.94, 0.14, 66.3,  24.9, 1],

  ["André Onana",       15, 1, 49, 87, 0.00, 0.01,  4.1,  -1.6, 0],
  ["Luke Shaw",         15, 2, 48, 74, 0.04, 0.13,  3.6,   1.2, 0],
  ["Leny Yoro",         15, 2, 47, 85, 0.09, 0.04,  5.8,   3.4, 0],
  ["Bruno Fernandes",   15, 3, 92, 86, 0.31, 0.36, 27.9,   9.6, 1],
  ["Amad Diallo",       15, 3, 67, 76, 0.29, 0.28, 12.4,   6.7, 0],
  ["Bryan Mbeumo",      15, 4, 84, 84, 0.52, 0.23, 24.1,  10.4, 0],

  ["Nick Pope",         16, 1, 51, 88, 0.00, 0.01,  8.2,   2.7, 0],
  ["Sven Botman",       16, 2, 49, 83, 0.08, 0.03,  5.1,   2.0, 0],
  ["Dan Burn",          16, 2, 46, 85, 0.10, 0.05,  4.4,   1.5, 0],
  ["Bruno Guimarães",   16, 3, 67, 86, 0.18, 0.24,  7.3,   2.1, 0],
  ["Sandro Tonali",     16, 3, 58, 82, 0.15, 0.17,  3.8,   1.4, 0],
  ["Anthony Gordon",    16, 4, 76, 80, 0.44, 0.24, 13.7,   6.3, 1],

  ["Matz Sels",         17, 1, 50, 89, 0.00, 0.01,  9.4,   2.4, 0],
  ["Murillo",           17, 2, 53, 87, 0.10, 0.05, 11.8,   4.9, 0],
  ["Neco Williams",     17, 2, 46, 82, 0.05, 0.16,  4.9,   1.7, 0],
  ["Morgan Gibbs-White",17, 3, 74, 82, 0.28, 0.30, 14.6,   5.8, 0],
  ["Elliot Anderson",   17, 3, 56, 84, 0.12, 0.18,  4.1,   1.9, 0],
  ["Chris Wood",        17, 4, 73, 79, 0.58, 0.10, 17.2,   6.9, 1],

  ["Anthony Patterson", 18, 1, 44, 88, 0.00, 0.01,  3.2,   1.1, 0],
  ["Dan Ballard",       18, 2, 44, 83, 0.12, 0.03,  2.7,   0.9, 0],
  ["Trai Hume",         18, 2, 45, 86, 0.04, 0.15,  4.6,   2.6, 0],
  ["Chris Rigg",        18, 3, 53, 74, 0.19, 0.17,  3.4,   2.2, 0],
  ["Enzo Le Fée",       18, 3, 55, 78, 0.16, 0.22,  2.9,   1.0, 0],
  ["Wilson Isidor",     18, 4, 58, 76, 0.43, 0.11,  5.3,   3.0, 1],

  ["Guglielmo Vicario", 19, 1, 50, 89, 0.00, 0.01,  6.8,   1.8, 0],
  ["Micky van de Ven",  19, 2, 54, 84, 0.10, 0.07,  9.7,   4.3, 0],
  ["Destiny Udogie",    19, 2, 49, 78, 0.05, 0.17,  5.4,   2.0, 0],
  ["James Maddison",    19, 3, 74, 78, 0.26, 0.31, 12.8,   5.6, 1],
  ["Dejan Kulusevski",  19, 3, 68, 80, 0.24, 0.27,  8.9,   3.2, 0],
  ["Dominic Solanke",   19, 4, 76, 79, 0.51, 0.16, 13.1,   4.7, 0],
];

/* ------------------------------------------------------------- fixtures --- */
// Circle method: 19 rounds where every pair meets once, then mirrored with
// venues reversed. Guarantees a valid 38-round double round-robin.
function buildFixtures() {
  const n = 20;
  const ids = Array.from({ length: n }, (_, i) => i);
  let rot = ids.slice(1);
  const first = [];
  for (let r = 0; r < n - 1; r++) {
    const list = [ids[0], ...rot];
    const round = [];
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      round.push((r + i) % 2 === 0 ? [a, b] : [b, a]);
    }
    first.push(round);
    rot = [rot[rot.length - 1], ...rot.slice(0, rot.length - 1)];
  }
  const second = first.map((rd) => rd.map(([h, a]) => [a, h]));
  return [...first, ...second];
}
const ROUNDS = buildFixtures();

// teamFixtures[teamId][gwIndex] = { opp, home }
const TEAM_FIXTURES = TEAMS.map((t) =>
  ROUNDS.map((round) => {
    for (const [h, a] of round) {
      if (h === t.id) return { opp: a, home: true };
      if (a === t.id) return { opp: h, home: false };
    }
    return null;
  })
);

/* ---------------------------------------------------------------- model --- */
const BASE = 1.42, HOME = 1.10, AWAY = 0.92;

function factorial(k) { let f = 1; for (let i = 2; i <= k; i++) f *= i; return f; }
function poisson(k, lam) { return Math.exp(-lam) * Math.pow(lam, k) / factorial(k); }
function expFloorHalf(lam) { // E[ floor(goalsConceded / 2) ]
  let s = 0;
  for (let k = 0; k <= 10; k++) s += poisson(k, lam) * Math.floor(k / 2);
  return s;
}

function fixtureGoals(teamId, oppId, isHome) {
  const t = TEAMS[teamId], o = TEAMS[oppId];
  const gf = BASE * t.att * o.def * (isHome ? HOME : AWAY);
  const ga = BASE * o.att * t.def * (isHome ? AWAY : HOME);
  return { gf, ga, attackScale: o.def * (isHome ? HOME : AWAY) };
}

// 1 (easiest) → 5 (hardest), from the opponent's strength at that venue
function fdr(teamId, gw, mode = "overall") {
  const fx = TEAM_FIXTURES[teamId][gw];
  if (!fx) return null;
  const { gf, ga } = fixtureGoals(teamId, fx.opp, fx.home);
  // score: high = hard. Attacking view keys off how hard scoring is,
  // defensive view keys off how likely a clean sheet is.
  let score;
  if (mode === "attack") score = 2.6 - gf;
  else if (mode === "defence") score = ga - 0.75;
  else score = (2.6 - gf) * 0.5 + (ga - 0.75) * 0.5;
  const t = [-0.35, 0.05, 0.45, 0.85];
  let r = 5;
  for (let i = 0; i < t.length; i++) if (score < t[i]) { r = i + 1; break; }
  return r;
}

function playerXP(p, gw) {
  const fx = TEAM_FIXTURES[p.team][gw];
  if (!fx) return { total: 0, parts: {} };
  const { ga, attackScale } = fixtureGoals(p.team, fx.opp, fx.home);

  const p60 = Math.min(0.97, Math.max(0, p.xMins / 82));
  const pAny = Math.min(0.99, p60 + (1 - p60) * 0.45);
  const minsShare = p.xMins / 90;

  const appear = pAny + p60;
  const xg = p.xG90 * minsShare * attackScale;
  const xa = p.xA90 * minsShare * attackScale;
  const cs = poisson(0, ga);

  const goalPts = xg * GOAL_PTS[p.pos];
  const assistPts = xa * 3;
  const csPts = p60 * cs * CS_PTS[p.pos];
  const concedePts = p.pos <= 2 ? -expFloorHalf(ga) * p60 : 0;
  const savePts = p.pos === 1 ? (2.3 * ga / 3) * p60 : 0;
  const bonus = Math.min(1.5,
    1.05 * xg + 0.55 * xa + (p.pos <= 2 ? 0.70 : 0.15) * cs * p60);

  const total = appear + goalPts + assistPts + csPts + concedePts + savePts + bonus;
  return {
    total,
    parts: { appear, goalPts, assistPts, csPts, concedePts, savePts, bonus },
    cs, xg, xa, ga, opp: fx.opp, home: fx.home,
  };
}

/* --------------------------------------------------------------- squads --- */
function bestXI(squad) {
  const by = (a, b) => b._xp - a._xp;
  const g = squad.filter((p) => p.pos === 1).sort(by);
  const d = squad.filter((p) => p.pos === 2).sort(by);
  const m = squad.filter((p) => p.pos === 3).sort(by);
  const f = squad.filter((p) => p.pos === 4).sort(by);
  let best = null;
  for (let nd = 3; nd <= 5; nd++) {
    for (let nm = 2; nm <= 5; nm++) {
      const nf = 10 - nd - nm;
      if (nf < 1 || nf > 3) continue;
      if (g.length < 1 || d.length < nd || m.length < nm || f.length < nf) continue;
      const xi = [g[0], ...d.slice(0, nd), ...m.slice(0, nm), ...f.slice(0, nf)];
      const total = xi.reduce((s, p) => s + p._xp, 0);
      if (!best || total > best.total) {
        best = { xi, total, formation: `${nd}-${nm}-${nf}`,
                 bench: squad.filter((p) => !xi.includes(p)) };
      }
    }
  }
  return best;
}

function objective(squad) {
  const xi = bestXI(squad);
  if (!xi) return -Infinity;
  const benchXP = xi.bench.reduce((s, p) => s + p._xp, 0);
  return xi.total + 0.12 * benchXP;
}

function optimiseSquad(pool, budget = BUDGET) {
  const cheapest = {};
  [1, 2, 3, 4].forEach((pos) => {
    cheapest[pos] = Math.min(...pool.filter((p) => p.pos === pos).map((p) => p.price));
  });
  const squad = [];
  const clubCount = {};
  const need = { ...SQUAD_QUOTA };
  let spend = 0;

  const remainingFloor = () =>
    Object.entries(need).reduce((s, [pos, n]) => s + n * cheapest[pos], 0);

  // greedy pass on points-per-million, respecting budget floor and 3-per-club
  const ranked = [...pool].sort(
    (a, b) => b._xpH / b.price - a._xpH / a.price
  );
  for (const p of ranked) {
    if (need[p.pos] === 0) continue;
    if ((clubCount[p.team] || 0) >= 3) continue;
    need[p.pos] -= 1;
    const floorAfter = remainingFloor();
    if (spend + p.price + floorAfter > budget) { need[p.pos] += 1; continue; }
    squad.push(p); spend += p.price;
    clubCount[p.team] = (clubCount[p.team] || 0) + 1;
    if (squad.length === 15) break;
  }
  if (squad.length < 15) return null;

  // hill climb: single swaps that raise the objective
  let current = squad.slice();
  let currentSpend = spend;
  let currentClub = { ...clubCount };
  let score = objective(current);

  for (let pass = 0; pass < 40; pass++) {
    let bestMove = null;
    for (let i = 0; i < current.length; i++) {
      const out = current[i];
      for (const inP of pool) {
        if (inP.pos !== out.pos) continue;
        if (current.includes(inP)) continue;
        const newSpend = currentSpend - out.price + inP.price;
        if (newSpend > BUDGET) continue;
        const cc = { ...currentClub };
        cc[out.team] -= 1;
        if ((cc[inP.team] || 0) >= 3) continue;
        const cand = current.slice();
        cand[i] = inP;
        const s = objective(cand);
        if (s > score + 1e-6 && (!bestMove || s > bestMove.s)) {
          cc[inP.team] = (cc[inP.team] || 0) + 1;
          bestMove = { s, cand, spend: newSpend, cc };
        }
      }
    }
    if (!bestMove) break;
    current = bestMove.cand;
    currentSpend = bestMove.spend;
    currentClub = bestMove.cc;
    score = bestMove.s;
  }
  return { squad: current, spend: currentSpend };
}

/* --------------------------------------------------------------- styles --- */
const CSS = `
.tk{--ink:#0A0F1C;--panel:#111A2E;--panel2:#16203A;--line:#243352;--chalk:#E9EFFB;
--dim:#7E8DAA;--mint:#3DDC97;--amber:#FFB020;--rose:#FF5C7A;--violet:#8B7CFF;
color:var(--chalk);background:var(--ink);min-height:100vh;
font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
font-size:14px;line-height:1.5;-webkit-font-smoothing:antialiased}
.tk *,.tk *::before,.tk *::after{box-sizing:border-box}
.kicker{font-family:"Arial Narrow","Helvetica Neue Condensed",Impact,sans-serif;
font-weight:700;text-transform:uppercase;letter-spacing:.14em;font-size:11px;color:var(--dim)}
.shirt{font-family:"Arial Narrow","Helvetica Neue",Impact,sans-serif;font-weight:700;
text-transform:uppercase;letter-spacing:-.01em;line-height:.92}
.num{font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;font-variant-numeric:tabular-nums}
.tk-head{position:sticky;top:0;z-index:30;background:rgba(10,15,28,.93);
backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.wrap{max-width:1240px;margin:0 auto;padding:0 18px}
.brandrow{display:flex;align-items:center;gap:14px;padding:14px 0 10px;flex-wrap:wrap}
.mark{width:34px;height:34px;border-radius:9px;background:var(--mint);color:#04120B;
display:grid;place-items:center;font-weight:800;font-size:17px;flex:none}
.tabs{display:flex;gap:2px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none}
.tabs::-webkit-scrollbar{display:none}
.tab{background:none;border:0;border-bottom:2px solid transparent;color:var(--dim);
padding:9px 13px;cursor:pointer;white-space:nowrap;font:inherit;font-weight:600;font-size:13px}
.tab:hover{color:var(--chalk)}
.tab[data-on="1"]{color:var(--mint);border-bottom-color:var(--mint)}
.tab:focus-visible{outline:2px solid var(--amber);outline-offset:-2px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:14px}
.pad{padding:16px}
.grid{display:grid;gap:14px}
.muted{color:var(--dim)}
.chip{display:inline-flex;align-items:center;gap:5px;background:var(--panel2);
border:1px solid var(--line);border-radius:999px;padding:3px 10px;font-size:11px;font-weight:600}
input.tk-in,select.tk-in{background:var(--panel2);border:1px solid var(--line);color:var(--chalk);
border-radius:9px;padding:8px 10px;font:inherit;font-size:13px;width:100%}
input.tk-in:focus,select.tk-in:focus{outline:2px solid var(--mint);outline-offset:-1px;border-color:transparent}
.btn{background:var(--panel2);border:1px solid var(--line);color:var(--chalk);border-radius:9px;
padding:8px 13px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.btn:hover{border-color:var(--mint);color:var(--mint)}
.btn:focus-visible{outline:2px solid var(--amber);outline-offset:2px}
.btn[data-primary="1"]{background:var(--mint);color:#04120B;border-color:var(--mint)}
.btn[data-primary="1"]:hover{filter:brightness(1.08);color:#04120B}
.btn[disabled]{opacity:.4;cursor:not-allowed}
table.tk-t{width:100%;border-collapse:collapse;font-size:13px}
table.tk-t th{text-align:left;font-size:10px;letter-spacing:.1em;text-transform:uppercase;
color:var(--dim);font-weight:700;padding:9px 8px;border-bottom:1px solid var(--line);
position:sticky;top:0;background:var(--panel);cursor:pointer;white-space:nowrap}
table.tk-t th:hover{color:var(--chalk)}
table.tk-t td{padding:9px 8px;border-bottom:1px solid rgba(36,51,82,.55);white-space:nowrap}
table.tk-t tbody tr:hover{background:var(--panel2)}
.scroll{overflow:auto;max-height:64vh;border-radius:12px}
.fdr{display:inline-grid;place-items:center;width:26px;height:22px;border-radius:5px;
font-size:10px;font-weight:800;letter-spacing:.02em}
.f1{background:#0F7A4E;color:#CFFCE6}.f2{background:#2E9E63;color:#0A2417}
.f3{background:#3A4A66;color:#C6D3EA}.f4{background:#A33A50;color:#FFE3E9}
.f5{background:#7A1F33;color:#FFD6DE}
.strip{display:flex;gap:3px}
.pitch{background:
linear-gradient(180deg,rgba(61,220,151,.07),rgba(61,220,151,0)),var(--panel);
border:1px solid var(--line);border-radius:14px;padding:16px}
.row-line{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.pcard{width:96px;background:var(--panel2);border:1px solid var(--line);border-radius:10px;
padding:7px 5px;text-align:center;cursor:pointer}
.pcard:hover{border-color:var(--mint)}
.bar{height:6px;border-radius:99px;background:var(--panel2);overflow:hidden}
.bar>i{display:block;height:100%;border-radius:99px}
@media (prefers-reduced-motion:no-preference){
.fade{animation:fu .32s ease both}@keyframes fu{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}}
`;

/* ------------------------------------------------------------ utilities --- */
const money = (t) => `£${(t / 10).toFixed(1)}m`;
const T = (i) => TEAMS[i];

function FdrCell({ r }) {
  if (!r) return <span className="fdr f3">–</span>;
  return <span className={`fdr f${r}`}>{r}</span>;
}

function FixtureStrip({ teamId, from, count = 6, mode = "overall" }) {
  return (
    <span className="strip">
      {Array.from({ length: count }, (_, k) => {
        const gw = from + k;
        if (gw >= 38) return <span key={k} className="fdr f3">–</span>;
        const fx = TEAM_FIXTURES[teamId][gw];
        const r = fdr(teamId, gw, mode);
        return (
          <span key={k} className={`fdr f${r}`} title={`GW${gw + 1}`}>
            {T(fx.opp).short.slice(0, 3)}
            <span style={{ fontSize: 8, opacity: 0.75 }}>{fx.home ? "H" : "A"}</span>
          </span>
        );
      })}
    </span>
  );
}

/* ============================================================== the app === */
export default function Ticker() {
  const [tab, setTab] = useState("ticker");
  const [gw, setGw] = useState(0);          // 0-indexed gameweek
  const [horizon, setHorizon] = useState(6);
  const [squadIds, setSquadIds] = useState([]);
  const [showData, setShowData] = useState(false);

  useEffect(() => {
    const id = "tk-fonts";
    if (document.getElementById(id)) return;
    const l = document.createElement("link");
    l.id = id; l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&display=swap";
    document.head.appendChild(l);
  }, []);

  const players = useMemo(
    () =>
      SAMPLE_PLAYERS.map((r, i) => ({
        id: i, name: r[0], team: r[1], pos: r[2], price: r[3],
        xMins: r[4], xG90: r[5], xA90: r[6], sel: r[7], nt: r[8], pk: !!r[9],
      })),
    []
  );

  // xPts for the selected gameweek and over the horizon
  const enriched = useMemo(
    () =>
      players.map((p) => {
        const one = playerXP(p, gw);
        let h = 0;
        for (let k = 0; k < horizon && gw + k < 38; k++) h += playerXP(p, gw + k).total;
        return { ...p, _xp: one.total, _detail: one, _xpH: h };
      }),
    [players, gw, horizon]
  );

  const byId = useMemo(() => Object.fromEntries(enriched.map((p) => [p.id, p])), [enriched]);
  const squad = squadIds.map((id) => byId[id]).filter(Boolean);

  const nav = [
    ["ticker", "Ticker"],
    ["players", "Players"],
    ["fixtures", "Fixtures"],
    ["compare", "Compare"],
    ["squad", "Squad builder"],
    ["prices", "Prices"],
    ["method", "Method"],
  ];

  return (
    <div className="tk">
      <style>{CSS}</style>

      <header className="tk-head">
        <div className="wrap">
          <div className="brandrow">
            <div className="mark">T</div>
            <div style={{ flex: 1, minWidth: 170 }}>
              <div className="shirt" style={{ fontSize: 24, letterSpacing: ".02em" }}>
                Ticker
              </div>
              <div className="kicker">Fantasy Premier League · 2026/27</div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <label className="kicker" htmlFor="gw-sel">Gameweek</label>
              <select id="gw-sel" className="tk-in" style={{ width: 92 }}
                value={gw} onChange={(e) => setGw(+e.target.value)}>
                {Array.from({ length: 38 }, (_, i) => (
                  <option key={i} value={i}>GW{i + 1}</option>
                ))}
              </select>
              <label className="kicker" htmlFor="hz-sel">Horizon</label>
              <select id="hz-sel" className="tk-in" style={{ width: 86 }}
                value={horizon} onChange={(e) => setHorizon(+e.target.value)}>
                {[3, 4, 5, 6, 8, 10].map((n) => (
                  <option key={n} value={n}>{n} GWs</option>
                ))}
              </select>
              <button className="btn" onClick={() => setShowData(true)}>Data source</button>
            </div>
          </div>
          <nav className="tabs" aria-label="Sections">
            {nav.map(([k, label]) => (
              <button key={k} className="tab" data-on={tab === k ? "1" : "0"}
                onClick={() => setTab(k)}>{label}</button>
            ))}
          </nav>
        </div>
      </header>

      <main className="wrap" style={{ padding: "18px 18px 60px" }}>
        {tab === "ticker" && <Dashboard players={enriched} gw={gw} horizon={horizon} />}
        {tab === "players" && <PlayersTab players={enriched} gw={gw} horizon={horizon}
          squadIds={squadIds} setSquadIds={setSquadIds} />}
        {tab === "fixtures" && <FixturesTab gw={gw} horizon={horizon} />}
        {tab === "compare" && <CompareTab players={enriched} gw={gw} horizon={horizon} />}
        {tab === "squad" && <SquadTab players={enriched} squad={squad}
          setSquadIds={setSquadIds} horizon={horizon} gw={gw} />}
        {tab === "prices" && <PricesTab players={enriched} />}
        {tab === "method" && <MethodTab />}
      </main>

      {showData && <DataModal onClose={() => setShowData(false)} />}
    </div>
  );
}

/* ------------------------------------------------------------ dashboard --- */
function Dashboard({ players, gw, horizon }) {
  const captains = [...players].sort((a, b) => b._xp - a._xp).slice(0, 6);
  const form = [...players].sort((a, b) => b._xpH - a._xpH).slice(0, 8);
  const value = [...players].sort((a, b) => b._xpH / b.price - a._xpH / a.price).slice(0, 8);
  const diffs = [...players].filter((p) => p.sel < 8).sort((a, b) => b._xpH - a._xpH).slice(0, 8);

  const teamRank = TEAMS.map((t) => {
    let s = 0, n = 0;
    for (let k = 0; k < horizon && gw + k < 38; k++) { s += fdr(t.id, gw + k); n++; }
    return { t, avg: n ? s / n : 3 };
  }).sort((a, b) => a.avg - b.avg);

  const round = ROUNDS[gw];

  return (
    <div className="grid fade" style={{ gap: 16 }}>
      <section>
        <div className="kicker" style={{ marginBottom: 8 }}>Captain shortlist · GW{gw + 1}</div>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(178px,1fr))" }}>
          {captains.map((p, i) => {
            const d = p._detail;
            return (
              <div key={p.id} className="card pad">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span className="kicker" style={{ color: i === 0 ? "var(--amber)" : "var(--dim)" }}>
                    {i === 0 ? "Top pick" : `#${i + 1}`}
                  </span>
                  <span className="num shirt" style={{ fontSize: 27, color: "var(--mint)" }}>
                    {p._xp.toFixed(1)}
                  </span>
                </div>
                <div className="shirt" style={{ fontSize: 17, marginTop: 2 }}>{p.name}</div>
                <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
                  {T(p.team).short} · {POS[p.pos]} · {money(p.price)}
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <FdrCell r={fdr(p.team, gw)} />
                  <span className="muted" style={{ fontSize: 11 }}>
                    {d.home ? "vs" : "at"} {T(d.opp).short} · CS {(d.cs * 100).toFixed(0)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))" }}>
        <RankCard title={`Highest xPts · next ${horizon}`} rows={form}
          value={(p) => p._xpH.toFixed(1)} gw={gw} />
        <RankCard title="Best value per £m" rows={value}
          value={(p) => (p._xpH / (p.price / 10)).toFixed(2)} gw={gw} />
        <RankCard title="Differentials under 8% owned" rows={diffs}
          value={(p) => p._xpH.toFixed(1)} gw={gw} />
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))" }}>
        <div className="card pad">
          <div className="kicker" style={{ marginBottom: 10 }}>
            Kindest fixtures · GW{gw + 1}–{Math.min(38, gw + horizon)}
          </div>
          {teamRank.slice(0, 8).map(({ t, avg }) => (
            <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 7 }}>
              <span className="shirt" style={{ width: 42, fontSize: 15 }}>{t.short}</span>
              <div className="bar" style={{ flex: 1 }}>
                <i style={{
                  width: `${((5 - avg) / 4) * 100}%`,
                  background: "linear-gradient(90deg,#2E9E63,#3DDC97)"
                }} />
              </div>
              <span className="num" style={{ width: 34, textAlign: "right", fontSize: 12 }}>
                {avg.toFixed(2)}
              </span>
            </div>
          ))}
        </div>

        <div className="card pad">
          <div className="kicker" style={{ marginBottom: 10 }}>Match centre · GW{gw + 1}</div>
          {round.map(([h, a], i) => {
            const g = fixtureGoals(h, a, true);
            return (
              <div key={i} style={{
                display: "flex", alignItems: "center", gap: 8, padding: "5px 0",
                borderBottom: i < 9 ? "1px solid rgba(36,51,82,.5)" : "none", fontSize: 13
              }}>
                <span className="shirt" style={{ width: 42, fontSize: 14 }}>{T(h).short}</span>
                <span className="num" style={{ color: "var(--amber)", width: 62, textAlign: "center" }}>
                  {g.gf.toFixed(2)}–{g.ga.toFixed(2)}
                </span>
                <span className="shirt" style={{ width: 42, fontSize: 14 }}>{T(a).short}</span>
                <span className="muted" style={{ marginLeft: "auto", fontSize: 11 }}>
                  CS {(poisson(0, g.ga) * 100).toFixed(0)}% / {(poisson(0, g.gf) * 100).toFixed(0)}%
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function RankCard({ title, rows, value, gw }) {
  return (
    <div className="card pad">
      <div className="kicker" style={{ marginBottom: 10 }}>{title}</div>
      {rows.map((p, i) => (
        <div key={p.id} style={{
          display: "flex", alignItems: "center", gap: 9, padding: "6px 0",
          borderBottom: i < rows.length - 1 ? "1px solid rgba(36,51,82,.5)" : "none"
        }}>
          <span className="num muted" style={{ width: 16, fontSize: 11 }}>{i + 1}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
            <div className="muted" style={{ fontSize: 11 }}>
              {T(p.team).short} · {POS[p.pos]} · {money(p.price)} · {p.sel.toFixed(1)}% owned
            </div>
          </div>
          <span className="num shirt" style={{ fontSize: 17, color: "var(--mint)" }}>{value(p)}</span>
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------- players --- */
function PlayersTab({ players, gw, horizon, squadIds, setSquadIds }) {
  const [q, setQ] = useState("");
  const [pos, setPos] = useState("0");
  const [team, setTeam] = useState("-1");
  const [maxPrice, setMaxPrice] = useState(160);
  const [sort, setSort] = useState({ key: "_xpH", dir: -1 });

  const rows = useMemo(() => {
    let r = players.filter(
      (p) =>
        (pos === "0" || p.pos === +pos) &&
        (team === "-1" || p.team === +team) &&
        p.price <= maxPrice &&
        (q === "" || p.name.toLowerCase().includes(q.toLowerCase()))
    );
    r.sort((a, b) => {
      const av = a[sort.key], bv = b[sort.key];
      if (typeof av === "string") return sort.dir * av.localeCompare(bv);
      return sort.dir * (av - bv);
    });
    return r;
  }, [players, q, pos, team, maxPrice, sort]);

  const head = (key, label, hint) => (
    <th onClick={() => setSort((s) => ({ key, dir: s.key === key ? -s.dir : -1 }))} title={hint}>
      {label}{sort.key === key ? (sort.dir === -1 ? " ▾" : " ▴") : ""}
    </th>
  );

  const toggle = (id) =>
    setSquadIds((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < 15 ? [...s, id] : s));

  return (
    <div className="grid fade">
      <div className="card pad">
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))" }}>
          <div>
            <label className="kicker" htmlFor="f-q">Search</label>
            <input id="f-q" className="tk-in" placeholder="Player name"
              value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div>
            <label className="kicker" htmlFor="f-pos">Position</label>
            <select id="f-pos" className="tk-in" value={pos} onChange={(e) => setPos(e.target.value)}>
              <option value="0">All</option>
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{POS[n]}</option>)}
            </select>
          </div>
          <div>
            <label className="kicker" htmlFor="f-team">Club</label>
            <select id="f-team" className="tk-in" value={team} onChange={(e) => setTeam(e.target.value)}>
              <option value="-1">All</option>
              {TEAMS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label className="kicker" htmlFor="f-price">Max price {money(maxPrice)}</label>
            <input id="f-price" className="tk-in" type="range" min="38" max="160" step="1"
              value={maxPrice} onChange={(e) => setMaxPrice(+e.target.value)} />
          </div>
        </div>
        <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>
          {rows.length} players · tap a row to add to your squad ({squadIds.length}/15)
        </div>
      </div>

      <div className="card">
        <div className="scroll">
          <table className="tk-t">
            <thead>
              <tr>
                {head("name", "Player")}
                {head("pos", "Pos")}
                {head("price", "Price")}
                {head("_xp", `xPts GW${gw + 1}`, "Expected points this gameweek")}
                {head("_xpH", `xPts ${horizon}GW`, "Expected points over the horizon")}
                {head("xG90", "xG/90")}
                {head("xA90", "xA/90")}
                {head("xMins", "xMins")}
                {head("sel", "Owned %")}
                <th style={{ cursor: "default" }}>Next {Math.min(6, horizon)}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const on = squadIds.includes(p.id);
                return (
                  <tr key={p.id} onClick={() => toggle(p.id)} style={{ cursor: "pointer" }}>
                    <td>
                      <span style={{
                        display: "inline-block", width: 6, height: 6, borderRadius: 99,
                        background: on ? "var(--mint)" : "transparent", marginRight: 7
                      }} />
                      {p.name}
                      {p.pk ? <span className="chip" style={{ marginLeft: 6, padding: "1px 7px" }}>PK</span> : null}
                      <div className="muted" style={{ fontSize: 11 }}>{T(p.team).name}</div>
                    </td>
                    <td className="muted">{POS[p.pos]}</td>
                    <td className="num">{money(p.price)}</td>
                    <td className="num" style={{ color: "var(--mint)", fontWeight: 700 }}>{p._xp.toFixed(2)}</td>
                    <td className="num">{p._xpH.toFixed(1)}</td>
                    <td className="num">{p.xG90.toFixed(2)}</td>
                    <td className="num">{p.xA90.toFixed(2)}</td>
                    <td className="num">{p.xMins}</td>
                    <td className="num">{p.sel.toFixed(1)}</td>
                    <td><FixtureStrip teamId={p.team} from={gw} count={Math.min(6, horizon)} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- fixtures --- */
function FixturesTab({ gw, horizon }) {
  const [mode, setMode] = useState("overall");
  const span = Math.min(horizon, 38 - gw);

  const rows = TEAMS.map((t) => {
    let s = 0;
    for (let k = 0; k < span; k++) s += fdr(t.id, gw + k, mode);
    return { t, avg: s / span };
  }).sort((a, b) => a.avg - b.avg);

  return (
    <div className="grid fade">
      <div className="card pad" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <span className="kicker">Difficulty lens</span>
        {[["overall", "Overall"], ["attack", "Attacking returns"], ["defence", "Clean sheets"]].map(
          ([k, l]) => (
            <button key={k} className="btn" data-primary={mode === k ? "1" : "0"}
              onClick={() => setMode(k)}>{l}</button>
          )
        )}
        <span className="muted" style={{ fontSize: 12, marginLeft: "auto" }}>
          Ranked by mean difficulty, GW{gw + 1}–{gw + span}. 1 is kindest, 5 hardest.
        </span>
      </div>

      <div className="card">
        <div className="scroll">
          <table className="tk-t">
            <thead>
              <tr>
                <th style={{ cursor: "default" }}>Club</th>
                <th style={{ cursor: "default" }}>Mean</th>
                {Array.from({ length: span }, (_, k) => (
                  <th key={k} style={{ cursor: "default" }}>GW{gw + k + 1}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ t, avg }) => (
                <tr key={t.id}>
                  <td>
                    <span style={{
                      display: "inline-block", width: 3, height: 14, background: t.c,
                      marginRight: 8, verticalAlign: "middle", borderRadius: 2
                    }} />
                    <span className="shirt" style={{ fontSize: 15 }}>{t.short}</span>
                    <span className="muted" style={{ marginLeft: 8, fontSize: 12 }}>{t.name}</span>
                  </td>
                  <td className="num" style={{ color: avg < 2.6 ? "var(--mint)" : avg > 3.4 ? "var(--rose)" : "inherit", fontWeight: 700 }}>
                    {avg.toFixed(2)}
                  </td>
                  {Array.from({ length: span }, (_, k) => {
                    const fx = TEAM_FIXTURES[t.id][gw + k];
                    const r = fdr(t.id, gw + k, mode);
                    return (
                      <td key={k}>
                        <span className={`fdr f${r}`} style={{ width: 44, height: 24 }}>
                          {T(fx.opp).short}{fx.home ? "" : " "}
                          <span style={{ fontSize: 8, opacity: 0.8, marginLeft: 2 }}>
                            {fx.home ? "H" : "A"}
                          </span>
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- compare --- */
function CompareTab({ players, gw, horizon }) {
  const [ids, setIds] = useState(() => {
    const top = [...players].sort((a, b) => b._xpH - a._xpH);
    return [top[0]?.id, top[1]?.id].filter((x) => x !== undefined);
  });
  const picked = [...new Set(ids)]
    .map((id) => players.find((p) => p.id === id))
    .filter(Boolean);
  const colours = ["#3DDC97", "#FFB020", "#8B7CFF"];

  const maxes = {
    xG90: Math.max(...players.map((p) => p.xG90)) || 1,
    xA90: Math.max(...players.map((p) => p.xA90)) || 1,
    xMins: 90,
    xpH: Math.max(...players.map((p) => p._xpH)) || 1,
    val: Math.max(...players.map((p) => p._xpH / (p.price / 10))) || 1,
    fixture: 4,
  };

  const meanFdr = (teamId) => {
    let s = 0, n = 0;
    for (let k = 0; k < horizon && gw + k < 38; k++) { s += fdr(teamId, gw + k); n++; }
    return n ? s / n : 3;
  };

  const radarData = [
    { axis: "Goal threat", key: (p) => (p.xG90 / maxes.xG90) * 100 },
    { axis: "Creativity", key: (p) => (p.xA90 / maxes.xA90) * 100 },
    { axis: "Minutes", key: (p) => (p.xMins / maxes.xMins) * 100 },
    { axis: "Projection", key: (p) => (p._xpH / maxes.xpH) * 100 },
    { axis: "Value", key: (p) => ((p._xpH / (p.price / 10)) / maxes.val) * 100 },
    { axis: "Fixtures", key: (p) => ((5 - meanFdr(p.team)) / maxes.fixture) * 100 },
  ].map((d) => {
    const row = { axis: d.axis };
    picked.forEach((p) => { row[p.name] = +d.key(p).toFixed(1); });
    return row;
  });

  const setSlot = (i, v) =>
    setIds((s) => { const n = s.slice(); if (v === "") n.splice(i, 1); else n[i] = +v; return n; });

  return (
    <div className="grid fade">
      <div className="card pad">
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))" }}>
          {[0, 1, 2].map((i) => (
            <div key={i}>
              <label className="kicker" htmlFor={`cmp-${i}`}>
                Player {i + 1}{i === 2 ? " (optional)" : ""}
              </label>
              <select id={`cmp-${i}`} className="tk-in" value={ids[i] ?? ""}
                onChange={(e) => setSlot(i, e.target.value)}>
                <option value="">None</option>
                {[...players].sort((a, b) => a.name.localeCompare(b.name)).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {T(p.team).short} · {money(p.price)}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>

      {picked.length === 0 ? (
        <div className="card pad muted">Pick at least one player to compare.</div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))" }}>
          <div className="card pad">
            <div className="kicker" style={{ marginBottom: 6 }}>Profile · percentile of this dataset</div>
            <div style={{ height: 330 }}>
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius="72%">
                  <PolarGrid stroke="#243352" />
                  <PolarAngleAxis dataKey="axis" tick={{ fill: "#7E8DAA", fontSize: 11 }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  {picked.map((p, i) => (
                    <Radar key={p.id} name={p.name} dataKey={p.name}
                      stroke={colours[i]} fill={colours[i]} fillOpacity={0.16} strokeWidth={2} />
                  ))}
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Tooltip contentStyle={{
                    background: "#111A2E", border: "1px solid #243352",
                    borderRadius: 10, fontSize: 12, color: "#E9EFFB"
                  }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card pad">
            <div className="kicker" style={{ marginBottom: 10 }}>Head to head</div>
            <table className="tk-t">
              <tbody>
                {[
                  ["Club", (p) => T(p.team).name],
                  ["Position", (p) => POS[p.pos]],
                  ["Price", (p) => money(p.price)],
                  [`xPts GW${gw + 1}`, (p) => p._xp.toFixed(2)],
                  [`xPts next ${horizon}`, (p) => p._xpH.toFixed(1)],
                  ["xPts per £m", (p) => (p._xpH / (p.price / 10)).toFixed(2)],
                  ["xG/90", (p) => p.xG90.toFixed(2)],
                  ["xA/90", (p) => p.xA90.toFixed(2)],
                  ["Expected minutes", (p) => `${p.xMins}`],
                  ["Ownership", (p) => `${p.sel.toFixed(1)}%`],
                  ["Mean FDR", (p) => meanFdr(p.team).toFixed(2)],
                  ["Clean sheet odds", (p) => `${(p._detail.cs * 100).toFixed(0)}%`],
                  ["Penalties", (p) => (p.pk ? "On spot kicks" : "—")],
                ].map(([label, fn]) => (
                  <tr key={label}>
                    <td className="muted" style={{ fontSize: 12 }}>{label}</td>
                    {picked.map((p, i) => (
                      <td key={p.id} className="num" style={{ color: colours[i], fontWeight: 600 }}>
                        {fn(p)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 12 }}>
              <div className="kicker" style={{ marginBottom: 6 }}>Fixtures</div>
              {picked.map((p, i) => (
                <div key={p.id} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
                  <span style={{ width: 44, color: colours[i], fontWeight: 700, fontSize: 12 }}>
                    {T(p.team).short}
                  </span>
                  <FixtureStrip teamId={p.team} from={gw} count={Math.min(6, horizon)} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* --------------------------------------------------------- squad builder --- */
function SquadTab({ players, squad, setSquadIds, horizon, gw }) {
  const [busy, setBusy] = useState(false);

  const spend = squad.reduce((s, p) => s + p.price, 0);
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const clubs = {};
  squad.forEach((p) => { counts[p.pos]++; clubs[p.team] = (clubs[p.team] || 0) + 1; });

  const issues = [];
  if (squad.length !== 15) issues.push(`${squad.length} of 15 players selected`);
  [1, 2, 3, 4].forEach((k) => {
    if (counts[k] > SQUAD_QUOTA[k]) issues.push(`Too many ${POS[k]} (${counts[k]}/${SQUAD_QUOTA[k]})`);
  });
  if (spend > BUDGET) issues.push(`Over budget by ${money(spend - BUDGET)}`);
  Object.entries(clubs).forEach(([tid, n]) => {
    if (n > 3) issues.push(`${T(+tid).short} has ${n} players, limit is 3`);
  });

  const xi = squad.length === 15 && issues.length === 0 ? bestXI(squad) : null;
  const captain = xi ? xi.xi.reduce((a, b) => (a._xp > b._xp ? a : b)) : null;

  const runOptimiser = () => {
    setBusy(true);
    setTimeout(() => {
      const res = optimiseSquad(players);
      if (res) setSquadIds(res.squad.map((p) => p.id));
      setBusy(false);
    }, 30);
  };

  return (
    <div className="grid fade">
      <div className="card pad" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <div>
          <div className="kicker">Budget</div>
          <div className="shirt num" style={{ fontSize: 25, color: spend > BUDGET ? "var(--rose)" : "var(--mint)" }}>
            {money(BUDGET - spend)}
          </div>
          <div className="muted" style={{ fontSize: 11 }}>remaining of {money(BUDGET)}</div>
        </div>
        <div>
          <div className="kicker">Squad</div>
          <div className="shirt num" style={{ fontSize: 25 }}>{squad.length}/15</div>
          <div className="muted" style={{ fontSize: 11 }}>
            {counts[1]} GKP · {counts[2]} DEF · {counts[3]} MID · {counts[4]} FWD
          </div>
        </div>
        {xi && (
          <>
            <div>
              <div className="kicker">Projected GW{gw + 1}</div>
              <div className="shirt num" style={{ fontSize: 25, color: "var(--amber)" }}>
                {(xi.total + (captain ? captain._xp : 0)).toFixed(1)}
              </div>
              <div className="muted" style={{ fontSize: 11 }}>
                {xi.formation} · captain doubled
              </div>
            </div>
            <div>
              <div className="kicker">Captain</div>
              <div className="shirt" style={{ fontSize: 19 }}>{captain.name}</div>
              <div className="muted" style={{ fontSize: 11 }}>
                {captain._xp.toFixed(2)} xPts → {(captain._xp * 2).toFixed(2)} with armband
              </div>
            </div>
          </>
        )}
        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <button className="btn" data-primary="1" onClick={runOptimiser} disabled={busy}>
            {busy ? "Optimising…" : `Optimise for next ${horizon} GWs`}
          </button>
          <button className="btn" onClick={() => setSquadIds([])} disabled={!squad.length}>
            Clear
          </button>
        </div>
      </div>

      {issues.length > 0 && (
        <div className="card pad" style={{ borderColor: "var(--amber)" }}>
          <div className="kicker" style={{ color: "var(--amber)", marginBottom: 6 }}>
            Squad not yet valid
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
            {issues.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
          <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
            Add players from the Players tab, or run the optimiser to fill all 15 slots.
          </div>
        </div>
      )}

      {xi && (
        <div className="pitch">
          <div className="kicker" style={{ marginBottom: 12 }}>
            Starting XI · {xi.formation} · {xi.total.toFixed(1)} xPts before the armband
          </div>
          {[1, 2, 3, 4].map((pos) => (
            <div className="row-line" key={pos}>
              {xi.xi.filter((p) => p.pos === pos).map((p) => (
                <PlayerChip key={p.id} p={p} captain={captain && p.id === captain.id}
                  onClick={() => setSquadIds((s) => s.filter((x) => x !== p.id))} />
              ))}
            </div>
          ))}
          <div style={{ borderTop: "1px dashed var(--line)", paddingTop: 12, marginTop: 4 }}>
            <div className="kicker" style={{ marginBottom: 8 }}>Bench, in order</div>
            <div className="row-line">
              {xi.bench.sort((a, b) => b._xp - a._xp).map((p) => (
                <PlayerChip key={p.id} p={p}
                  onClick={() => setSquadIds((s) => s.filter((x) => x !== p.id))} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PlayerChip({ p, captain, onClick }) {
  return (
    <button className="pcard" onClick={onClick} title="Remove from squad">
      <div style={{
        height: 3, borderRadius: 99, background: T(p.team).c, marginBottom: 6
      }} />
      <div style={{ fontSize: 11, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis" }}>
        {p.name.split(" ").slice(-1)[0]}
      </div>
      <div className="muted" style={{ fontSize: 10 }}>{T(p.team).short} · {POS[p.pos]}</div>
      <div className="num shirt" style={{ fontSize: 16, color: captain ? "var(--amber)" : "var(--mint)" }}>
        {p._xp.toFixed(1)}{captain ? " (C)" : ""}
      </div>
      <div className="muted num" style={{ fontSize: 10 }}>{money(p.price)}</div>
    </button>
  );
}

/* --------------------------------------------------------------- prices --- */
function PricesTab({ players }) {
  // Progress toward a price change: net transfer momentum against an
  // ownership-scaled threshold. Bigger ownership bases move more slowly.
  const rows = players
    .map((p) => {
      const threshold = 7 + Math.sqrt(Math.max(p.sel, 0.3)) * 2.4;
      const progress = Math.max(-1.4, Math.min(1.4, p.nt / threshold));
      return { ...p, progress };
    })
    .sort((a, b) => b.progress - a.progress);

  const risers = rows.filter((p) => p.progress > 0.25).slice(0, 12);
  const fallers = rows.filter((p) => p.progress < -0.05).reverse().slice(0, 12);

  const Panel = ({ title, list, up }) => (
    <div className="card pad">
      <div className="kicker" style={{ marginBottom: 10, color: up ? "var(--mint)" : "var(--rose)" }}>
        {title}
      </div>
      {list.length === 0 && <div className="muted" style={{ fontSize: 13 }}>Nothing close right now.</div>}
      {list.map((p) => {
        const pct = Math.min(100, Math.abs(p.progress) * 100);
        return (
          <div key={p.id} style={{ padding: "7px 0", borderBottom: "1px solid rgba(36,51,82,.5)" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
              <span style={{ flex: 1 }}>{p.name}</span>
              <span className="muted" style={{ fontSize: 11 }}>{money(p.price)}</span>
              <span className="num" style={{
                color: up ? "var(--mint)" : "var(--rose)", fontWeight: 700, fontSize: 12, width: 44,
                textAlign: "right"
              }}>
                {pct.toFixed(0)}%
              </span>
            </div>
            <div className="bar" style={{ marginTop: 5 }}>
              <i style={{ width: `${pct}%`, background: up ? "var(--mint)" : "var(--rose)" }} />
            </div>
            <div className="muted" style={{ fontSize: 11, marginTop: 3 }}>
              {T(p.team).short} · {POS[p.pos]} · {p.sel.toFixed(1)}% owned · net transfers {p.nt > 0 ? "+" : ""}{p.nt.toFixed(1)}%
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="grid fade">
      <div className="card pad muted" style={{ fontSize: 13 }}>
        Progress toward the next price change, as a share of the transfer volume the model
        expects a change to need. Anything past 100% is due to move at the nightly update.
        Heavily owned players need far more net transfers to shift, which is why the bars
        for template picks climb slowly.
      </div>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))" }}>
        <Panel title="Rising" list={risers} up />
        <Panel title="Falling" list={fallers} up={false} />
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- method --- */
function MethodTab() {
  const Item = ({ h, children }) => (
    <div style={{ marginBottom: 18 }}>
      <div className="shirt" style={{ fontSize: 17, marginBottom: 5 }}>{h}</div>
      <div className="muted" style={{ fontSize: 13, lineHeight: 1.65 }}>{children}</div>
    </div>
  );
  return (
    <div className="grid fade" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))" }}>
      <div className="card pad">
        <div className="kicker" style={{ marginBottom: 14 }}>How the projection works</div>
        <Item h="Match goals">
          Each club carries an attack and a defence multiplier against a league baseline of
          1.42 goals per team per match. Expected goals for a fixture are baseline × attack ×
          opponent defence × venue factor, with 1.10 at home and 0.92 away.
        </Item>
        <Item h="Clean sheets and concessions">
          Goals conceded are treated as Poisson. Clean sheet probability is P(0). The
          concession penalty uses the full distribution — the expected value of
          floor(goals ÷ 2) — rather than rounding a mean, which would understate it.
        </Item>
        <Item h="Player points">
          A player's per-90 goal and assist rates are scaled by the fixture's attacking
          multiplier and by expected minutes, then converted at 10/6/5/4 points per goal and
          3 per assist. Appearance points come from the probability of playing and of
          reaching 60 minutes. Keepers add saves at one point per three.
        </Item>
        <Item h="Bonus">
          Estimated, not simulated. Bonus is a weighted function of expected goals, assists
          and clean sheet share, capped at 1.5. Treat it as the softest part of the number.
        </Item>
      </div>
      <div className="card pad">
        <div className="kicker" style={{ marginBottom: 14 }}>Fixtures, difficulty, optimiser</div>
        <Item h="The calendar">
          Built with the circle method: 19 rounds in which every pair meets once, mirrored
          with venues reversed for rounds 20 to 38. Every club plays every other club home
          and away exactly once — verifiable rather than hand-entered.
        </Item>
        <Item h="Difficulty ratings">
          FDR is derived from the same goal model, not assigned by hand. The attacking lens
          scores how hard it is to score, the defensive lens how hard a clean sheet is, and
          overall averages the two before mapping onto the familiar 1 to 5 scale.
        </Item>
        <Item h="Squad optimiser">
          Constraints are the real ones: 15 players, 2/5/5/3 by position, £100.0m, maximum
          three per club. It seeds greedily on points per million, then hill-climbs single
          swaps. The objective is the best legal starting XI plus 12% of the bench, so it
          does not waste money on players who will never start.
        </Item>
        <Item h="What it does not model">
          Rotation risk, injuries, red cards, blank and double gameweeks, chip timing, and
          the transfer market's reaction to price changes. Those still need your judgement.
        </Item>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- data modal --- */
function DataModal({ onClose }) {
  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, background: "rgba(5,8,16,.72)", zIndex: 60,
      display: "grid", placeItems: "center", padding: 18
    }}>
      <div className="card pad" onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 620, maxHeight: "82vh", overflow: "auto" }}>
        <div className="kicker" style={{ marginBottom: 8 }}>Data source</div>
        <p style={{ marginTop: 0, fontSize: 14 }}>
          The 20 clubs are the confirmed 2026/27 Premier League: the 17 retained sides plus
          Coventry City, Ipswich Town and Hull City, who replaced West Ham, Wolves and Burnley.
        </p>
        <p style={{ fontSize: 14 }}>
          <strong>Player rosters, prices and per-90 rates are a sample dataset</strong>, not a
          live feed. Use them to exercise the tools, not to make a transfer. To run this on
          real numbers, replace the <code>SAMPLE_PLAYERS</code> constant with a fetch from the
          official endpoint:
        </p>
        <pre className="num" style={{
          background: "var(--panel2)", border: "1px solid var(--line)", borderRadius: 10,
          padding: 12, fontSize: 11.5, overflowX: "auto", lineHeight: 1.6
        }}>{`// server side or via your own proxy — the FPL API sends
// no CORS headers, so a browser fetch will be blocked
const r = await fetch(
  "https://fantasy.premierleague.com/api/bootstrap-static/"
);
const { elements, teams } = await r.json();

const players = elements.map(e => ({
  name:  e.web_name,
  team:  e.team - 1,
  pos:   e.element_type,
  price: e.now_cost,           // already in tenths
  xMins: e.minutes / Math.max(1, e.starts || 1),
  xG90:  +e.expected_goals_per_90,
  xA90:  +e.expected_assists_per_90,
  sel:   +e.selected_by_percent,
  nt:    (e.transfers_in_event - e.transfers_out_event) / 1e4,
  pk:    e.penalties_order === 1,
}));`}</pre>
        <p className="muted" style={{ fontSize: 13 }}>
          Real fixtures come from <code>/api/fixtures/</code>, which replaces the generated
          calendar and brings blanks and doubles with it. Everything downstream — the model,
          the difficulty grid, the optimiser — reads from those two arrays and needs no changes.
        </p>
        <button className="btn" data-primary="1" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
