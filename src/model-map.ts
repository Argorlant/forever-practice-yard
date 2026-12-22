// Which character models there are: file names by key, from the published
// selection (or wow.export's during development). Apart from own-model.ts so
// the start menu can list races without loading the 3D code.
export interface HostedModels {
  models: Record<string, string>;
  dependencies: Record<string, string[]>;
  maps: Record<string, string[]>;
  archives?: Record<string, string>;
  gzip: string[];
  revision: string;
}

export const HOSTED_ROOT = `${import.meta.env.BASE_URL}wow/`;
export const hosted: Promise<HostedModels | null> = import.meta.env.DEV ? Promise.resolve(null)
  : fetch(`${HOSTED_ROOT}manifest.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
/** Local development reads wow.export directly; production reads its prepared static selection. */
export const localMap: Promise<Record<string, string>> = import.meta.env.DEV
  ? fetch('/@local-wow/yard-models.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  : hosted.then((h) => h?.models ?? {});

/** The races and sexes available for the class, and its default. */
export async function localRaces(cls: string): Promise<{ list: string[]; start: string } | null> {
  const map = await localMap;
  const list = map[`@races:${cls}`]?.split(',');
  return list ? { list, start: map[`@default:${cls}`] ?? list[0] } : null;
}

/** "undead-m" as "Undead male". */
export function raceLabel(who: string): string {
  const [race, sex] = who.split('-');
  const name = ({ nightelf: 'Night Elf', highorder: 'Skyborne (High Order)', windshaper: 'Skyborne (Windshaper)' } as Record<string, string>)[race]
    ?? race[0].toUpperCase() + race.slice(1);
  return sex ? `${name} ${sex === 'm' ? 'male' : 'female'}` : name;
}

/** Where the race and sex chosen for a class are kept. */
export const raceKey = (cls: string) => `fpy.localRace.${cls}`;
