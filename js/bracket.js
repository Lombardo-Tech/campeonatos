import { knockoutTies, isKnockoutStage, stageDisplayName } from './knockout.js';
import { esc, timeLabel } from './common.js';

export function buildRounds(stages, matches, belongs) {
  const rounds = stages.filter(isKnockoutStage).map(stage => ({
    title: stageDisplayName(stage),
    ties: knockoutTies(stage, matches.filter(match => belongs(match, stage)))
  })).filter(round => round.ties.length);
  // Follow the actual qualifiers, including penalty shootouts and reversed home teams.
  for (let i = rounds.length - 2; i >= 0; i--) {
    const previous = rounds[i].ties;
    const ordered = [];
    for (const parent of rounds[i + 1].ties) {
      for (const team of parent.teams) {
        const child = previous.find(tie => team && tie.winner === team && !ordered.includes(tie));
        if (child) {
          child.target = parent;
          ordered.push(child);
        }
      }
    }
    rounds[i].ties = ordered.concat(previous.filter(tie => !ordered.includes(tie)));
  }
  return rounds;
}

export function drawBracket(grid, rounds, name, logo) {
  const height = Math.max(...rounds.map(round => round.ties.length)) * 138;
  grid.style.setProperty('--tree-height', height + 'px');
  grid.innerHTML = rounds.map((round, column) => {
    const cards = round.ties.map((tie, index) => {
      const game = tie.games.at(-1);
      const live = ['en juego', 'descanso'].includes(game.status);
      const rows = tie.teams.map((team, side) => {
        const score = live && !tie.twoLegs ? Number(side ? game.awayScore : game.homeScore)
          : tie.played ? tie.aggregate[side] : '–';
        const pens = tie.penalties ? '<small>Pen. ' + esc(tie.penalties[side]) + '</small>' : '';
        return '<span class="club ' + (team && tie.winner === team ? 'won' : '') + '">' +
          logo(team, 'crest') + '<b>' + esc(name(team)) + '</b>' + pens + '<strong>' + score + '</strong></span>';
      }).join('');
      const links = tie.games.map(match => {
        const date = match.dateValue ? new Date(match.dateValue + 'T12:00:00').toLocaleDateString('es-EC', {day:'numeric',month:'short'}) : '';
        const label = [date, match.time && timeLabel(match.time)].filter(Boolean).join(' · ');
        return '<button data-match-id="' + esc(match.id) + '">' + esc(label || 'Ver partido') + '</button>';
      }).join('');
      let connector = '';
      if (tie.target && rounds[column + 1]) {
        const next = rounds[column + 1].ties;
        const delta = height * ((next.indexOf(tie.target) + .5) / next.length - (index + .5) / round.ties.length);
        connector = '<i class="branch ' + (delta < 0 ? 'up' : '') + '" style="--distance:' + Math.abs(delta) / height + ';height:' + Math.abs(delta) + 'px"></i>';
      }
      return '<article class="fixture">' + connector + '<button class="pair" data-match-id="' + esc(game.id) + '">' +
        rows + '</button><div class="kickoff">' + (live ? 'En vivo · ' : tie.twoLegs ? 'Global · ' : '') + links + '</div></article>';
    }).join('');
    return '<section class="round"><h3>' + esc(round.title) + '</h3><div>' + cards + '</div></section>';
  }).join('');
}
