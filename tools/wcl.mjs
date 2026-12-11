// Warcraft Logs, through its official API v2 only (the website answers programs
// with a human challenge, and that is not to be bypassed).
//
// The API client is the owner's own: %USERPROFILE%\.wcl\client.json holds
// { client_id, client_secret } (or WCL_CLIENT_FILE points elsewhere). This tool
// reads it and never prints it. Answers are cached under downloads/wcl/, which
// git ignores: raw logs carry player names and stay out of the repo.
//
//   node tools/wcl.mjs check                 token, rate limit, which site has Forever's raids
//   node tools/wcl.mjs gql <host> <file.graphql> [vars.json]   run a query, print JSON

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'downloads', 'wcl');
const CRED = process.env.WCL_CLIENT_FILE ?? join(homedir(), '.wcl', 'client.json');
const HOSTS = ['forever', 'classic', 'fresh', 'sod', 'vanilla', 'www'];
const UA = 'ForeverRotations-raid-tool/0.1';

let accessToken = null;

async function readJson(res, what) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${what}: HTTP ${res.status}, answer is not JSON (${text.slice(0, 60).replace(/\s+/g, ' ')}...)`);
  }
}

export async function token() {
  if (accessToken) return accessToken;
  if (!existsSync(CRED)) throw new Error(`no client file at ${CRED}`);
  const { client_id, client_secret } = JSON.parse(readFileSync(CRED, 'utf8').replace(/^﻿/, ''));
  if (!client_id || !client_secret) throw new Error('client file lacks client_id or client_secret');
  const res = await fetch('https://www.warcraftlogs.com/oauth/token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${String(client_id).trim()}:${String(client_secret).trim()}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': UA,
    },
    body: 'grant_type=client_credentials',
  });
  const json = await readJson(res, 'token');
  if (!json.access_token) throw new Error(`token refused: HTTP ${res.status} ${json.error ?? ''} ${json.error_description ?? json.message ?? ''}`.trim());
  accessToken = json.access_token;
  return accessToken;
}

export async function gql(host, query, variables = {}, { cache = true } = {}) {
  const key = createHash('sha1').update(host + '\n' + query + '\n' + JSON.stringify(variables)).digest('hex').slice(0, 16);
  const file = join(CACHE, `${host}-${key}.json`);
  if (cache && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const res = await fetch(`https://${host}.warcraftlogs.com/api/v2/client`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', 'User-Agent': UA },
    body: JSON.stringify({ query, variables }),
  });
  const json = await readJson(res, `${host} api`);
  if (json.errors?.length) throw new Error(`${host} api: ${json.errors.map((e) => e.message).join('; ')}`);
  if (!json.data) throw new Error(`${host} api: no data (${res.status}${json.error ? ', ' + json.error : ''})`);
  if (cache) {
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(file, JSON.stringify(json.data));
  }
  return json.data;
}

const RAIDS = /onyxia|hyjal|barrow/i;

async function check() {
  await token();
  console.log('token: ok');
  for (const host of HOSTS) {
    try {
      const d = await gql(host, `{
        rateLimitData { limitPerHour pointsSpentThisHour pointsResetIn }
        worldData { expansions { id name zones { id name frozen encounters { id name } } } }
      }`, {}, { cache: false });
      const r = d.rateLimitData;
      console.log(`\n${host}: ${r.pointsSpentThisHour}/${r.limitPerHour} points this hour`);
      for (const x of d.worldData.expansions) {
        const zones = x.zones ?? [];
        const hits = zones.filter((z) => RAIDS.test(z.name) || z.encounters?.some((e) => RAIDS.test(e.name)));
        console.log(`  expansion ${x.id} ${x.name}: ${zones.length} zones`);
        for (const z of hits) {
          console.log(`    zone ${z.id} ${z.name}${z.frozen ? ' (frozen)' : ''}: ${z.encounters.map((e) => `${e.id} ${e.name}`).join(', ')}`);
        }
      }
    } catch (e) {
      console.log(`\n${host}: ${e.message}`);
    }
  }
}

/** Every page of an events query, as one list. */
export async function allEvents(host, code, args) {
  const out = [];
  let start = args.startTime;
  for (;;) {
    const d = await gql(host, `query($code:String!,$fights:[Int],$start:Float,$end:Float,$type:EventDataType,$hostility:HostilityType,$filter:String,$res:Boolean){
      reportData { report(code:$code) { events(fightIDs:$fights, startTime:$start, endTime:$end, dataType:$type,
        hostilityType:$hostility, filterExpression:$filter, includeResources:$res, limit:10000) { data nextPageTimestamp } } } }`,
      { code, fights: args.fights, start, end: args.endTime, type: args.type, hostility: args.hostility, filter: args.filter ?? null, res: !!args.resources });
    const ev = d.reportData.report.events;
    out.push(...ev.data);
    if (!ev.nextPageTimestamp || ev.nextPageTimestamp >= args.endTime) return out;
    start = ev.nextPageTimestamp;
  }
}

/** One fight, boiled down for a boss script: phases, every enemy cast with its time, adds, damage and debuffs by ability, deaths. */
export async function fight(code, fightID, host = 'forever') {
  const d = await gql(host, `query($code:String!,$f:[Int]){ reportData { report(code:$code) {
    title startTime zone { id name }
    phases { encounterID separatesWipes phases { id name isIntermission } }
    fights(fightIDs:$f) { id encounterID name kill size startTime endTime fightPercentage lastPhase
      phaseTransitions { id startTime } enemyNPCs { id gameID instanceCount groupCount petOwner } friendlyPlayers }
    masterData(translate:true) { abilities { gameID name type } actors { id gameID name type subType petOwner server } }
  } } }`, { code, f: [fightID] });
  const r = d.reportData.report;
  const f = r.fights[0];
  if (!f) throw new Error(`fight ${fightID} not in report ${code}`);
  const abilities = new Map(r.masterData.abilities.map((a) => [a.gameID, a]));
  const actors = new Map(r.masterData.actors.map((a) => [a.id, a]));
  const range = { fights: [fightID], startTime: f.startTime, endTime: f.endTime };
  const t = (ms) => Math.round((ms - f.startTime) / 100) / 10;
  const who = (id) => {
    const a = actors.get(id);
    if (!a) return id === -1 ? null : `#${id}`;
    return a.type === 'Player' ? `player:${a.subType}` : a.type === 'Pet' ? `pet:${a.name}` : a.name;
  };
  const ability = (e) => abilities.get(e.abilityGameID)?.name ?? `spell ${e.abilityGameID}`;

  // With resources: the caster's health and place at each cast (where the log has them).
  const casts = (await allEvents(host, code, { ...range, type: 'Casts', hostility: 'Enemies', resources: true }))
    .map((e) => ({
      t: t(e.timestamp), type: e.type, spell: e.abilityGameID, name: ability(e), by: who(e.sourceID), byInstance: e.sourceInstance, at: who(e.targetID),
      hp: e.hitPoints !== undefined && e.maxHitPoints ? Math.round((1000 * e.hitPoints) / e.maxHitPoints) / 10 : undefined,
      maxHp: e.maxHitPoints, x: e.x, y: e.y, facing: e.facing,
    }));
  // Every hit the raid took, with what it would have done unmitigated.
  const hits = (await allEvents(host, code, { ...range, type: 'DamageTaken', hostility: 'Friendlies' }))
    .filter((e) => e.type === 'damage')
    .map((e) => ({
      t: t(e.timestamp), spell: e.abilityGameID, name: ability(e), by: who(e.sourceID), byInstance: e.sourceInstance, on: who(e.targetID), onId: e.targetID,
      amount: (e.amount ?? 0) + (e.absorbed ?? 0), raw: e.unmitigatedAmount, hitType: e.hitType, tick: e.tick || undefined, overkill: e.overkill || undefined,
    }));
  // The adds: when each one is first and last hit (close to when it comes and dies).
  const bossNames = new Set([f.name]);
  const addNames = [...new Set(f.enemyNPCs.map((n) => actors.get(n.id)?.name).filter((n) => n && !bossNames.has(n)))];
  const adds = {};
  if (addNames.length) {
    const list = addNames.map((n) => `"${n.replace(/"/g, '')}"`).join(', ');
    for (const e of await allEvents(host, code, { ...range, type: 'DamageDone', hostility: 'Friendlies', filter: `target.name in (${list})` })) {
      if (e.type !== 'damage') continue;
      const key = `${who(e.targetID)}#${e.targetInstance ?? 0}`;
      const a = (adds[key] ??= { name: who(e.targetID), first: t(e.timestamp), last: t(e.timestamp) });
      a.last = t(e.timestamp);
    }
  }
  const auras = (await allEvents(host, code, { ...range, type: 'Debuffs', hostility: 'Friendlies' }))
    .filter((e) => e.type === 'applydebuff' || e.type === 'applydebuffstack' || e.type === 'removedebuff')
    .map((e) => ({ t: t(e.timestamp), type: e.type, spell: e.abilityGameID, name: ability(e), by: who(e.sourceID), on: who(e.targetID), stack: e.stack }));
  const tables = {};
  for (const [key, type, extra] of [
    ['damageTaken', 'DamageTaken', 'viewBy:Ability'],
    ['deaths', 'Deaths', ''],
  ]) {
    const q = await gql(host, `query($code:String!,$f:[Int],$s:Float,$e:Float){ reportData { report(code:$code) {
      table(fightIDs:$f, startTime:$s, endTime:$e, dataType:${type}${extra ? ', ' + extra : ''}) } } }`,
      { code, f: [fightID], s: f.startTime, e: f.endTime });
    tables[key] = q.reportData.report.table?.data ?? q.reportData.report.table;
  }
  const enemies = f.enemyNPCs.map((n) => ({ id: n.gameID, name: actors.get(n.id)?.name, instances: n.instanceCount, groups: n.groupCount }));
  const players = f.friendlyPlayers.map((id) => actors.get(id)?.subType).filter(Boolean);
  const out = {
    code, fightID, title: r.title, zone: r.zone, encounter: f.encounterID, name: f.name, kill: f.kill, size: f.size,
    date: new Date(r.startTime + f.startTime).toISOString(), duration: t(f.endTime),
    phases: { names: r.phases?.find((p) => p.encounterID === f.encounterID)?.phases ?? [], at: (f.phaseTransitions ?? []).map((p) => ({ id: p.id, t: t(p.startTime) })) },
    enemies, players, casts, auras, hits, adds: Object.values(adds).sort((a, b) => a.first - b.first),
    damageTaken: (tables.damageTaken?.entries ?? []).map((x) => ({ spell: x.guid, name: x.name, total: x.total, hits: x.hitCount, uses: x.uses, type: x.type })),
    deaths: (tables.deaths?.entries ?? []).map((x) => ({ t: t(x.timestamp), who: `player:${x.type}`, by: x.killingBlow?.name ?? null })),
  };
  mkdirSync(join(CACHE, 'fights'), { recursive: true });
  const file = join(CACHE, 'fights', `${code}-${fightID}.json`);
  writeFileSync(file, JSON.stringify(out, null, 1));
  return { out, file };
}

const main = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
const [cmd, ...args] = main ? process.argv.slice(2) : [];
if (cmd === 'check') await check();
else if (cmd === 'gql') {
  const [host, qfile, vfile] = args;
  const vars = vfile ? JSON.parse(readFileSync(vfile, 'utf8')) : {};
  console.log(JSON.stringify(await gql(host, readFileSync(qfile, 'utf8'), vars), null, 1));
} else if (cmd === 'fight') {
  const [code, id, host] = args;
  const { out, file } = await fight(code, Number(id), host);
  const count = (list, key) => Object.entries(list.reduce((m, x) => ((m[key(x)] = (m[key(x)] ?? 0) + 1), m), {}));
  console.log(`${out.name} ${out.kill ? 'kill' : 'wipe'} ${out.duration} s, ${out.size} players, ${out.date.slice(0, 10)} -> ${file}`);
  console.log('phases:', out.phases.at.map((p) => `${out.phases.names.find((n) => n.id === p.id)?.name ?? p.id}@${p.t}`).join(', ') || 'none');
  console.log('enemies:', out.enemies.map((e) => `${e.name} x${e.instances}`).join(', '));
  console.log('enemy casts:');
  for (const [k, n] of count(out.casts.filter((c) => c.type === 'cast'), (c) => `${c.by} | ${c.name} (${c.spell})`).sort((a, b) => b[1] - a[1])) console.log(`   ${n}x ${k}`);
  console.log('debuffs on players:');
  for (const [k, n] of count(out.auras.filter((a) => a.type === 'applydebuff'), (a) => `${a.name} (${a.spell}) by ${a.by}`).sort((a, b) => b[1] - a[1])) console.log(`   ${n}x ${k}`);
  console.log('damage taken:');
  for (const x of out.damageTaken.slice(0, 25)) console.log(`   ${x.name} (${x.spell}): ${x.total} in ${x.hits ?? '?'} hits`);
  console.log(`deaths: ${out.deaths.length}`);
} else if (cmd) {
  console.error(`unknown command ${cmd}`);
  process.exit(1);
}
