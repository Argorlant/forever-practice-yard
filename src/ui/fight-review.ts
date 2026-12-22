// The review at the end of an encounter: how long it took, what hit you and
// how often, with a tip for each mistake, and your job in the raid: where your
// damage went, in shares, beside raiders of your spec in the logs' first kills.
// No damage numbers, as everywhere in the yard.
import type { Reference } from '../encounters/deeps-logs';
import type { Review, Share } from '../encounters/onyxia';
import { prisonJobs, prisonNames, type PrisonId, type PrisonReview } from '../encounters/prison';
import { trialJobs, trials, type TrialReview } from '../encounters/trials';
import { deepsJobs, encounters, type DeepsReview } from '../encounters/deeps';
import type { KhalithReview } from '../encounters/khalith';
import { khalithJobs } from '../encounters/khalith-jobs';
import { jobAverage, type Job } from '../encounters/onyxia-jobs';

const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const JOB: Record<Job, string> = {
  guard: 'In phase two, the Lair Guard from the cave on your side, then the whelps there.',
  onyxia: 'In phase two, Onyxia: the raid kills the whelps that reach you.',
  aoe: 'In phase two, Onyxia, and you sweep each whelp wave at your side\'s whelp tank.',
  whelpTank: 'In phase two, you hold the whelps from the cave on your side while the raid\'s area damage kills them.',
  guardTank: 'In phase two, you hold the Lair Guard from the cave on your side while the raid kills it.',
};

/** What your job is on, in each phase: her, the whelps, the guards. */
const TARGETS: Record<Job, (keyof Share)[]> = {
  guard: ['guard', 'whelp'], onyxia: ['ony'], aoe: ['ony', 'whelp'], whelpTank: ['whelp'], guardTank: ['guard', 'whelp'],
};

const pct = (part: number, all: number) => (all > 0 ? Math.round((100 * part) / all) : 0);

function comparison(ref: Reference | null, labels: string[], shares: number[], total: number): string {
  if (!ref) return '';
  const cells = (values: string[]) => values.map(v => '<td>' + v + '</td>').join('');
  return '<table class="chances shares"><tr class="head"><td></td>' + cells(labels) + '</tr>' +
    '<tr><td>You</td>' + cells(shares.map(v => total ? pct(v, total) + ' %' : '—')) + '</tr>' +
    '<tr class="theirs"><td>' + ref.name + ' (n=' + ref.players + ')</td>' +
    cells(ref.values.map(v => v + ' %')) + '</tr></table>';
}

export function showFightReview(parent: HTMLElement, r: Review | KhalithReview | DeepsReview | TrialReview | PrisonReview, again: () => void, openOptional?: () => void): void {
  if ('prison' in r) {
    if (r.script) {
      const s = r.script;
      return render(parent, s.title, r, s.rows, s.task, comparison(r.logs, s.labels, r.share, r.damage), s.notes, again);
    }
    if (r.legion) {
      const l = r.legion;
      const rows: Row[] = [
        [r.job === 'second' ? 'Slash turns handled' : 'Slashes shared', r.attempts ? r.good + ' / ' + r.attempts : '—',
          r.good === r.attempts ? null : r.job === 'second' ? 'Stand in front for gold and away from the red sector.' : 'Stand in front of him in gold for every slash.'],
        ['Marks handled', l.marks ? l.cleared + ' / ' + l.marks : '—',
          l.marks === l.cleared ? null : 'Leave the group before the dispel or the Infernal lands.'],
        ['Time in flames', r.ground.toFixed(1) + 's', r.ground > 2 ? 'Keep walking while Chaos is active.' : null],
        ['Portal waves · adds defeated', l.waves + ' · ' + l.kills, null],
      ];
      if (r.cause) rows.push(['Last hit', r.cause, null]);
      const task = prisonJobs(r.prison as PrisonId).choices.find(j => j.id === r.job)!;
      return render(parent, 'Umbrinoth' + (r.won ? ' defeated' : ' · Wipe'), r, rows, task.name + ' · ' + task.description,
        comparison(r.logs, ['Boss', 'Imps', 'Guard', 'Hounds'], r.share, r.damage),
        ['15 ranked kills on Warcraft Logs. Raid support and dispels are simulated.'], again);
    }
    const duo = r.prison === 'ravus', orb = r.prison === 'dellynar';
    const rows: Row[] = [
      [duo ? 'Assigned raiders freed' : orb ? 'Orb turns handled' : 'Full Raven marks avoided',
        r.attempts ? r.good + ' / ' + r.attempts : '—', r.good === r.attempts ? null :
          duo ? 'Slow the gold target and hit it down to half health.' :
          orb ? 'Stand in gold on your turn and avoid the red line on the next.' : 'Get behind the pillar before the beam turns red.'],
      [duo ? 'Marks near allies' : orb ? 'Hit by the sweep' : 'Knife and barrage hits', String(r.misses), r.misses ?
        duo ? 'Move 15 yards from blue allies.' : orb ? 'Stand between the lanes, or behind the row that just went off.' : 'Leave the red circles before impact.' : null],
      ['Time in pools', r.ground.toFixed(1) + 's', r.ground > 2 ? 'Move out of purple.' : null],
    ];
    if (r.burst) rows.push(['Avatar defeated in', r.burst.toFixed(1) + 's', null]);
    if (r.cause) rows.push(['Last hit', r.cause, r.cause === 'Avatar overload' ? 'Save cooldowns for the Avatar.' : null]);
    const task = prisonJobs(r.prison as PrisonId).choices.find(j => j.id === r.job)!;
    return render(parent, prisonNames[r.prison as PrisonId] + (r.won ? ' defeated' : ' · Wipe'), r, rows,
      task.name + ' · ' + task.description,
      comparison(r.logs, duo ? ['Ravus', 'Darlissa', 'Charmed'] : orb ? ['Songwood'] : ['Sonya', 'Avatar'], r.share, r.damage),
      [orb ? '20 first kills. The logs do not identify orb teams by spec.' :
        (duo ? '20' : '17') + ' first kills on Warcraft Logs. Percentages are rounded by target.'], again, r.prison === 'sonya' && r.won ? openOptional : undefined);
  }
  if ('trial' in r) {
    const well = r.trial === 'well';
    const rows: Row[] = well ? [
      ['Tears defeated by raid', String(r.tears), null],
      ['Cleanses', String(r.cleanses), r.peak > 20 ? 'Step into green before Flood.' : null],
      ['Highest Power', String(r.peak), null],
    ] : [
      ['Totems destroyed by raid', String(r.totems), null],
      ['Healer rescues by raid', String(r.rescues), null],
      ['Your add damage on priority', r.addDamage ? Math.round(100 * r.priorityDamage / r.addDamage) + '%' : '—',
        r.priorityDamage < r.addDamage * 0.7 ? 'Follow the gold marker.' : null],
    ];
    rows.push([well ? 'Pulses near allies' : 'Lightning bounces', String(r.splashes),
      r.splashes ? 'Stay clear of blue circles.' : null]);
    if (r.job === 'gather') rows.push(['Rumblers gathered', r.gathered + ' / ' + r.rumblers,
      r.gathered < r.rumblers ? 'Run within 5 yards of each gold target.' : null]);
    if (r.job === 'tank' && well) rows.push(['Swell hits', String(r.swells), r.swells ? 'Stay in melee range.' : null]);
    if (r.cause) rows.push(['Last hit', r.cause, r.cause === 'Enrage' ? 'Use Power to burn the boss faster.' : null]);
    const task = trialJobs(r.trial).choices.find(j => j.id === r.job)!;
    return render(parent, trials[r.trial] + (r.won ? ' defeated' : ' · Wipe'), r, rows,
      task.name + ' · ' + task.description,
      comparison(r.logs, well ? ['Well', 'Tears'] : ['Elder', 'Totems', 'Rumblers', 'Waters'], r.share, r.damage),
      ['20 first kills on Warcraft Logs. Percentages are rounded by target.'], again);
  }
  if ('drill' in r) {
    const ice = r.drill === 'chillhowl';
    const tank = r.job === 'tank' || r.job === 'second';
    const rows: Row[] = [
      [ice ? tank ? 'Slams and smashes handled' : 'Smashes avoided' : tank ? 'Breakers handled' : 'Cones avoided',
        r.attempts ? (r.attempts - r.mistakes) + ' / ' + r.attempts : '—',
        !r.mistakes ? null : tank ? 'Use the gold marker to trade places.' :
          ice ? 'Run or strafe past 20 yards before the cast ends.' : 'Stay behind the construct.'],
      [ice ? 'Time on ice' : 'Time near crystals', r.ground.toFixed(1) + 's',
        r.ground > 2 ? 'Follow the outer ring clockwise after each drop.' : null],
    ];
    if (ice) rows.push(['Snowball hits', String(r.snowballs), r.snowballs ? 'Move as soon as the orange circle appears.' : null],
      ['Upheavals too close to allies', String(r.crowded), r.crowded ? 'Stay outside the pale blue rings.' : null]);
    if (tank) rows.push([ice ? 'Peak Bitter Cold' : 'Peak Jagged Wounds', String(r.wounds), null]);
    if (r.cause) rows.push(['Last hit', r.cause, null]);
    const task = deepsJobs(r.drill).choices.find(j => j.id === r.job)!;
    return render(parent, encounters[r.drill] + (r.won ? ' defeated' : ' · Wipe'), r, rows,
      task.name + ' · ' + task.description, comparison(r.logs, [encounters[r.drill]], [r.damage], r.damage),
      ['20 first kills on Warcraft Logs. Tank order is a practice choice.'], again);
  }
  if ('blights' in r) return khalithReview(parent, r, again);
  // Her front is the tank's place: holding her yourself, what hits you there is no mistake.
  const front = (n: number, tip: string) => (n && !r.tank ? tip : null);
  const rows: [string, string, string | null][] = [
    ['Flame Breath', `${r.flameBreath}×`, front(r.flameBreath, 'Stand at her sides: the breath reaches far in front of her.')],
    ['Cleave', `${r.cleave}×`, front(r.cleave, 'Not in front of her: Cleave hits everyone beside the tank.')],
    ['Wing Buffet', `${r.wingBuffet}×`, front(r.wingBuffet, 'Not in front of her: her wings strike the front.')],
    ['Tail Sweep', `${r.tailSweep}×`, r.tailSweep ? 'Not behind her either: the tail throws you aside.' : null],
    ['Deep Breath', `${r.deepBreath}×`, r.deepBreath ? 'When she takes a deep breath, run out of her line across the room (the red band).' : null],
    ['Fireballs at you', `${r.fireball}×`, null],
    ['Fireball splash', `${r.fireballSplash}×`, r.fireballSplash >= 2 ? 'Spread out: a fireball burns everyone within 8 yards of where it lands.' : null],
    ['Blast Nova', `${r.blastNova}×`, r.blastNova ? 'Step out of the red ring while a Lair Guard casts Blast Nova.' : null],
    ['Lava Eruption', `${r.lava}×`, r.lava ? 'As she starts to roar, stand off the cracks: the lava erupts while everyone flees.' : null],
    ['Feared', `${r.fears}×`, r.fears ? 'Berserker Rage, Fear Ward or Will of the Forsaken keep you from fleeing.' : null],
    r.job === 'whelpTank'
      ? ['Whelps you held', `${r.whelpsHeld}`, null]
      : ['Loose whelps that reached you', `${r.whelpsAtYou}`, null],
  ];

  // Your job: your shares beside your spec's, phase by phase (phase two from 25 s after 65 %, as the logs).
  const job: string[] = [];
  const tips: string[] = [];
  const logs = r.logs ?? jobAverage(r.job);
  for (const ph of [2, 3] as const) {
    const s = r.share[ph];
    const all = s.ony + s.whelp + s.guard;
    const theirs = ph === 2 ? logs.p2 : { ...logs.p3, guard: 0 };
    const name = ph === 2 ? 'Phase two' : 'Phase three';
    if (all > 0) job.push(`<tr><td>You, ${name.toLowerCase()}</td><td>${pct(s.ony, all)} %</td><td>${pct(s.whelp, all)} %</td><td>${ph === 2 ? `${pct(s.guard, all)} %` : '–'}</td></tr>`);
    if (all > 0 || (ph === 2 && r.from !== 3) || (ph === 3 && r.phase === 3)) {
      job.push(`<tr class="theirs"><td>${logs.name}, ${name.toLowerCase()}</td><td>${theirs.ony} %</td><td>${theirs.whelp} %</td><td>${ph === 2 ? `${theirs.guard} %` : '–'}</td></tr>`);
    }
    // A tip when your job got much less of your damage than it got from raiders of your spec.
    if (all > 0) {
      const on = ph === 2 ? TARGETS[r.job] : r.job === 'whelpTank' || r.job === 'aoe' ? ['ony', 'whelp'] as (keyof Share)[] : ['ony'] as (keyof Share)[];
      const yours = on.reduce((n, k) => n + pct(s[k], all), 0);
      const want = on.reduce((n, k) => n + theirs[k], 0);
      if (yours < want - 25) tips.push(`${name}: ${yours} % of your damage went to your job, where ${logs.name} put ${want} %.`);
    }
  }
  const jobTable = job.length
    ? `<table class="chances shares"><tr class="head"><td></td><td>Onyxia</td><td>Whelps</td><td>Guards</td></tr>${job.join('')}</table>`
    : '';

  const title = r.won ? 'Onyxia is defeated' : `Wiped in phase ${r.phase}`;
  const intro = `${JOB[r.job]} Your shares beside ${logs.name} in 20 first kills on Warcraft Logs.`;
  render(parent, title, r, rows, intro, jobTable || '<p class="note">You dealt no damage after phase two began.</p>', tips, again);
}

type Row = [string, string, string | null];
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

function khalithReview(parent: HTMLElement, r: KhalithReview, again: () => void): void {
  const rows: Row[] = [
    ['Ruinous Blight', `${count(r.blights, 'hit')}, ${count(r.ticks, 'tick')}`, null],
    ['Fixate on you', count(r.fixates, 'time'), null],
    ['Caught by Khalith', count(r.caught, 'time'), r.caught ? 'Start running when the line turns red. Keep circling Arrax.' : null],
    ['In Coiled Gallows', r.trapped.toFixed(1) + ' s', null],
  ];
  if (r.job === 'tank') rows.push(['Dreadful Pierce', count(r.pierces, 'hit'), 'Save a defensive for the end of the cast.']);
  if (r.job === 'slow') rows.push(['Khalith slowed while alive', pct(r.slowed, r.chaseTime) + ' %', null]);
  if (r.first) rows.push([r.first + ' died first', r.alone.toFixed(1) + ' s of frenzy', 'Keep their health close to shorten the frenzy.']);
  const { arrax, khalith, cocoon } = r.share;
  const sum = arrax + khalith + cocoon;
  const ref = r.logs;
  const table = `<table class="chances shares"><tr class="head"><td></td><td>Arrax</td><td>Khalith</td><td>Gallows</td></tr>
    <tr><td>You</td><td>${pct(arrax, sum)} %</td><td>${pct(khalith, sum)} %</td><td>${pct(cocoon, sum)} %</td></tr>
    ${ref ? `<tr class="theirs"><td>${ref.name}</td><td>${ref.arrax} %</td><td>${ref.khalith} %</td><td>${ref.cocoon} %</td></tr>` : ''}
    </table>`;
  const intro = khalithJobs.choices.find(j => j.id === r.job)!.description + ' Shares from 20 first kills on Warcraft Logs.';
  const tips = r.job === 'kite' || r.job === 'slow' ? ['The logs do not identify kiters or slowers. Compare with the damage group.'] : [];
  render(parent, r.won ? 'Arrax and Khalith are defeated' : 'Wiped in Barrow Deeps', r, rows, intro, table, tips, again);
}

function render(parent: HTMLElement, title: string, r: Review | KhalithReview | DeepsReview | TrialReview | PrisonReview, rows: Row[], intro: string,
  jobTable: string, tips: string[], again: () => void, optional?: () => void): void {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `<div class="modal fight-review"><div class="modal-body">
    <h2>${title}</h2>
    <p class="note">${r.won ? 'Killed' : 'Fought'} in ${time(r.time)}${'from' in r && r.from > 1 ? `, from phase ${r.from}` : ''}.</p>
    <table class="chances">${rows.map(([k, v, tip]) => `<tr><td>${k}${tip ? `<div class="tip">${tip}</div>` : ''}</td><td>${v}</td></tr>`).join('')}</table>
    <h3>Your job</h3>
    <p class="note">${intro}</p>
    ${jobTable}
    ${tips.map((t) => `<div class="tip">${t}</div>`).join('')}
    <div class="presets"><button class="hud-btn again">Try again</button><button class="hud-btn small close">Close</button></div>
  </div></div>`;
  parent.append(overlay);
  const close = () => overlay.remove();
  if (optional) {
    const button = document.createElement('button');
    button.className = 'hud-btn';
    button.textContent = 'Practice Umbrinoth';
    button.addEventListener('click', () => { close(); optional(); });
    overlay.querySelector('.presets')!.prepend(button);
  }
  overlay.querySelector('.again')!.addEventListener('click', () => { close(); again(); });
  overlay.querySelector('.close')!.addEventListener('click', close);
}
