import { isKnockoutStage } from './knockout.js';

export function registrationOpen(tournament, teams, matches) {
  if (tournament?.status !== 'active') return false;
  const format = tournament.format || {};
  const stages = format.stages || [];
  const stage = stages.find(item => item.type === 'round_robin');
  const games = Object.values(matches);
  const belongs = (match, phase) => match.stageId
    ? match.stageId === phase.id : match.phase === phase.name;
  const knockouts = stages.filter(isKnockoutStage);
  if (games.some(game => knockouts.some(phase => belongs(game, phase))
    && ['en juego', 'descanso', 'finalizado'].includes(game.status))) return false;
  if (!stage && stages.length) return true;

  const groupGames = games.filter(game => !stage || belongs(game, stage)
    || (!game.stageId && !game.phase));
  const finished = groupGames.filter(game => game.status === 'finalizado').length;
  if (!finished) return true;

  // Organizers can add one round at a time. Count all expected pairings.
  const sizes = new Map();
  const groups = Math.max(1, Number(format.groups) || 1);
  Object.values(teams).forEach((team, index) => {
    const key = String(team.group || String.fromCharCode(65 + index % groups)).toUpperCase();
    sizes.set(key, (sizes.get(key) || 0) + 1);
  });
  const legs = stage?.matchMode === 'home_away' || Number(stage?.legs) === 2 ? 2 : 1;
  let expected = 0;
  for (const size of sizes.values()) expected += size * (size - 1) / 2 * legs;
  return finished * 2 < Math.max(expected, groupGames.length);
}
