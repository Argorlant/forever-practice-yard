// The review at the end of an encounter: how long it took, what hit you and
// how often, with a tip for each mistake, and your job in the raid: where your
// damage went, in shares, beside raiders of your spec in the logs' first kills.
// No damage numbers, as everywhere in the yard.
import type { Review, Share } from '../encounters/onyxia';
import type { Job } from '../encounters/onyxia-jobs';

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

export function showFightReview(parent: HTMLElement, r: Review, again: () => void): void {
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
  const logs = r.logs;
  for (const ph of [2, 3] as const) {
    const s = r.share[ph];
    const all = s.ony + s.whelp + s.guard;
    const theirs = logs ? (ph === 2 ? logs.p2 : { ...logs.p3, guard: 0 }) : null;
    const name = ph === 2 ? 'Phase two' : 'Phase three';
    if (all > 0) job.push(`<tr><td>You, ${name.toLowerCase()}</td><td>${pct(s.ony, all)} %</td><td>${pct(s.whelp, all)} %</td><td>${ph === 2 ? `${pct(s.guard, all)} %` : '–'}</td></tr>`);
    if (theirs && (all > 0 || ph === 2)) {
      job.push(`<tr class="theirs"><td>${logs!.name}s, ${name.toLowerCase()}</td><td>${theirs.ony} %</td><td>${theirs.whelp} %</td><td>${ph === 2 ? `${theirs.guard} %` : '–'}</td></tr>`);
    }
    // A tip when your job got much less of your damage than it got from raiders of your spec.
    if (theirs && all > 0) {
      const on = ph === 2 ? TARGETS[r.job] : r.job === 'whelpTank' || r.job === 'aoe' ? ['ony', 'whelp'] as (keyof Share)[] : ['ony'] as (keyof Share)[];
      const yours = on.reduce((n, k) => n + pct(s[k], all), 0);
      const want = on.reduce((n, k) => n + theirs[k], 0);
      if (yours < want - 25) tips.push(`${name}: ${yours} % of your damage went to your job, where ${logs!.name}s put ${want} %.`);
    }
  }
  const jobTable = job.length
    ? `<table class="chances shares"><tr class="head"><td></td><td>Onyxia</td><td>Whelps</td><td>Guards</td></tr>${job.join('')}</table>`
    : '';

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const title = r.won ? 'Onyxia is defeated' : `Wiped in phase ${r.phase}`;
  overlay.innerHTML = `<div class="modal fight-review"><div class="modal-body">
    <h2>${title}</h2>
    <p class="note">${r.won ? 'Killed' : 'Fought'} in ${time(r.time)}${r.from > 1 ? `, from phase ${r.from}` : ''}.</p>
    <table class="chances">${rows.map(([k, v, tip]) => `<tr><td>${k}${tip ? `<div class="tip">${tip}</div>` : ''}</td><td>${v}</td></tr>`).join('')}</table>
    <h3>Your job</h3>
    <p class="note">${JOB[r.job]} Where your damage went, in shares${logs ? `, beside ${logs.name}s in 20 first kills on Warcraft Logs` : ''}:</p>
    ${jobTable || '<p class="note">You dealt no damage after phase two began.</p>'}
    ${tips.map((t) => `<div class="tip">${t}</div>`).join('')}
    <div class="presets"><button class="hud-btn again">Try again</button><button class="hud-btn small close">Close</button></div>
  </div></div>`;
  parent.append(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('.again')!.addEventListener('click', () => { close(); again(); });
  overlay.querySelector('.close')!.addEventListener('click', close);
}
