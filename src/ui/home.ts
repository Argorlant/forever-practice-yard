// The first screen's words and links: what the site is, a way to every rotation guide and raid boss, and the
// common questions. The start menu draws it folded under the classes, which come first (the bosses show with
// their pictures once a class and build are chosen); folded, search engines still find every page from here.
// tools/seo_pages.ts writes the same text into dist/index.html, so the page also reads whole where no script
// runs (Bing and most AI crawlers).
import { RAIDS, type Boss } from '../encounters/catalog';
import { SPECS } from '../specs';
import { CLASSES, specTitle } from './talents-data';

export const HOME_TITLE = 'WoW Forever Training Dummy: Rotation and Raid Boss Practice';
export const HOME_DESCRIPTION = "Practise your WoW Forever rotation in the browser: a training dummy or the bosses of Onyxia's Lair, Barrow Deeps and Hyjal Summit. All nine classes, free.";
export const HOME_INTRO = 'Practise WoW Forever alone: your rotation on a training dummy, or a raid boss and its mechanics.';

/** A boss's page: raids/hyjal-summit/the-wild-king/ */
export const bossSlug = (b: Boss) => b.name.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-');

const QUESTIONS: [string, string][] = [
  ['What is Forever Rotations?', 'A free practice tool for World of Warcraft: Forever that runs in the browser. You play a level 60 character with your own keys, action bar, cooldowns and resources, and the next ability of the priority list glows until you know it by heart.'],
  ['Where do the rotations and builds come from?', 'From the community sims, above all <a href="https://www.wowsims.com/forever/" target="_blank" rel="noopener">WoWSims Forever</a>. When Blizzard tunes a class and the sims follow, the site is updated.'],
  ['Can I practise a raid boss alone?', 'Yes. A simulated raid tanks, heals and brings the boss down at the pace of a guild\'s first kill, while you play your rotation and the mechanics of the job you choose. Timers and hits come from first kills on Warcraft Logs.'],
  ['Does it work on a phone?', 'Yes, with a stick to move and buttons for your abilities. On a computer you can use the keyboard and mouse, and every key can be changed.'],
  ['Does it show my DPS?', 'No. It is for learning the order and the rhythm, so it shows how well you kept your cooldowns, buffs and debuffs going. For numbers, use a simulator.'],
];

/** Links relative to `base`, the site's own folder. */
export function homeHtml(base = ''): string {
  const guides = CLASSES.map((c) => SPECS.filter((s) => s.className === c.name)
    .map((s) => `<a href="${base}${s.id}/" style="color:${c.color}">${specTitle(s)}</a>`).join('')).join('');
  const raids = RAIDS.map((r) => `<h3><a href="${base}raids/${r.id}/">${r.name}</a></h3>
    <div class="picker-guide-list">${r.bosses.map((b) => `<a href="${base}raids/${r.id}/${bossSlug(b)}/">${b.name}</a>`).join('')}</div>`).join('');
  return `<details><summary>All rotation guides and raid bosses</summary>
    <h2>Rotation guides for every class</h2>
    <div class="picker-guide-list">${guides}</div>
    <h2>Raid boss guides and practice</h2>
    ${raids}</details>
    <details><summary>Questions</summary>
    <div class="picker-faq">${QUESTIONS.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('')}</div></details>`;
}
