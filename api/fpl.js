/**
 * Vercel serverless function — proxy for the official Fantasy Premier League API.
 *
 * The FPL endpoints send no Access-Control-Allow-Origin header, so a browser
 * fetch straight from the page is blocked. This runs server side, where CORS
 * does not apply, and hands back a normalised payload the app can use directly.
 *
 *   GET /api/fpl   ->  { season, updated, teams, players, fixtures }
 *
 * Cached at the edge for 10 minutes; prices and transfer counts do not move
 * faster than that, and it keeps you well clear of any rate limiting.
 */

const BOOTSTRAP = "https://fantasy.premierleague.com/api/bootstrap-static/";
const FIXTURES = "https://fantasy.premierleague.com/api/fixtures/";

// FPL publishes strength_attack_* / strength_defence_* on a ~1000–1400 scale.
// Ticker's model wants multipliers around 1.0, so rebase them on the league mean.
function toMultipliers(teams) {
  const meanAtt =
    teams.reduce((s, t) => s + (t.strength_attack_home + t.strength_attack_away) / 2, 0) /
    teams.length;
  const meanDef =
    teams.reduce((s, t) => s + (t.strength_defence_home + t.strength_defence_away) / 2, 0) /
    teams.length;

  return teams.map((t, i) => {
    const att = (t.strength_attack_home + t.strength_attack_away) / 2 / meanAtt;
    const def = (t.strength_defence_home + t.strength_defence_away) / 2 / meanDef;
    return {
      id: i,
      fplId: t.id,
      name: t.name,
      short: t.short_name,
      att: +att.toFixed(3),
      // FPL's defence strength is "how good", the model wants "how leaky"
      def: +(1 / def).toFixed(3),
    };
  });
}

export default async function handler(req, res) {
  try {
    const [bRes, fRes] = await Promise.all([
      fetch(BOOTSTRAP, { headers: { "User-Agent": "ticker-fpl" } }),
      fetch(FIXTURES, { headers: { "User-Agent": "ticker-fpl" } }),
    ]);

    if (!bRes.ok || !fRes.ok) {
      return res
        .status(502)
        .json({ error: "FPL API did not respond", bootstrap: bRes.status, fixtures: fRes.status });
    }

    const boot = await bRes.json();
    const rawFixtures = await fRes.json();

    const teams = toMultipliers(boot.teams);
    const index = Object.fromEntries(teams.map((t) => [t.fplId, t.id]));

    const players = boot.elements
      .filter((e) => e.status !== "u") // drop players who have left the league
      .map((e) => ({
        name: e.web_name,
        team: index[e.team],
        pos: e.element_type, // 1 GKP, 2 DEF, 3 MID, 4 FWD
        price: e.now_cost, // already in tenths of a million
        // Minutes per start is a better minutes prior than raw season minutes,
        // which punish anyone who has been injured or has just signed.
        xMins: e.starts > 0 ? Math.min(90, Math.round(e.minutes / e.starts)) : 25,
        xG90: +(e.expected_goals_per_90 || 0),
        xA90: +(e.expected_assists_per_90 || 0),
        sel: +e.selected_by_percent,
        // Net transfers this gameweek as a percentage of the active manager base
        nt: +(
          ((e.transfers_in_event - e.transfers_out_event) / Math.max(1, boot.total_players)) *
          100
        ).toFixed(2),
        pk: e.penalties_order === 1,
        chance: e.chance_of_playing_next_round, // null means fully fit
        news: e.news || "",
      }));

    // fixtures[gameweek][] — an array per gameweek, so blanks come back empty
    // and doubles come back with two entries. Do not flatten this.
    const fixtures = Array.from({ length: 38 }, () => []);
    for (const f of rawFixtures) {
      if (!f.event) continue; // not yet scheduled
      fixtures[f.event - 1].push({
        home: index[f.team_h],
        away: index[f.team_a],
        kickoff: f.kickoff_time,
        finished: f.finished,
      });
    }

    res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=1800");
    return res.status(200).json({
      season: "2026/27",
      updated: new Date().toISOString(),
      currentEvent: (boot.events.find((e) => e.is_current) || {}).id || 1,
      nextEvent: (boot.events.find((e) => e.is_next) || {}).id || 1,
      teams,
      players,
      fixtures,
    });
  } catch (err) {
    return res.status(500).json({ error: "Proxy failed", detail: String(err) });
  }
}
