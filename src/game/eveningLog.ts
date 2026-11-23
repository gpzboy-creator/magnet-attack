/**
 * What happened to the photographer during the evening, for the summary on the stars screen
 * (Shahar 23.11: a full-evening playtest needs to show what hurt and how much, without memorising it).
 */

export type EveningHitKind =
  | 'unplug'
  | 'harass'
  | 'prank'
  | 'waiter'
  | 'desk_bump'
  | 'jam'
  | 'paper_out'
  | 'missed_guest';

export interface EveningLog {
  hits: Record<EveningHitKind, { count: number; points: number }>;
  /** Seconds the station was set up but could not print (no power, booting, blocked by the manager). */
  stationDownSec: number;
  /** Highest anger the event manager reached (eventManager.ts, 0..6). */
  peakManagerAnger: number;
  /** Last sampled state, to count jams and empty paper once per occurrence. */
  wasJammed: boolean;
  hadPaper: boolean;
}

const HIT_LABELS_HE: Record<EveningHitKind, { icon: string; labelHe: string }> = {
  unplug: { icon: '🔌', labelHe: 'מנהל האירוע ניתק את החשמל' },
  harass: { icon: '📋', labelHe: 'הצקות של מנהל האירוע' },
  prank: { icon: '😤', labelHe: 'מעשי קונדס של המנהל (לוח, מגנטים, עמדה, נייר, תלונה)' },
  waiter: { icon: '🍽️', labelHe: 'נתקלת במלצרים' },
  desk_bump: { icon: '💥', labelHe: 'אורחים נתקלו בעמדה' },
  jam: { icon: '🛠️', labelHe: 'תקלות מדפסת' },
  paper_out: { icon: '📄', labelHe: 'נגמר הנייר' },
  missed_guest: { icon: '🚶', labelHe: 'אורחים שנכנסו בלי צילום' },
};

export function createEveningLog(): EveningLog {
  const hits = {} as EveningLog['hits'];
  for (const k of Object.keys(HIT_LABELS_HE) as EveningHitKind[]) hits[k] = { count: 0, points: 0 };
  return { hits, stationDownSec: 0, peakManagerAnger: 0, wasJammed: false, hadPaper: true };
}

/** Something hurt the photographer; `points` = score it cost (0 if none). */
export function logHit(log: EveningLog, kind: EveningHitKind, points = 0): void {
  log.hits[kind].count += 1;
  log.hits[kind].points += Math.max(0, Math.round(points));
}

/** Called every frame: counts jams and running out of paper once each, the station's down time and peak anger. */
export function sampleEveningLog(
  log: EveningLog,
  s: { jammed: boolean; sheets: number; stationPlaced: boolean; printerReady: boolean; managerAnger: number },
  dt: number
): void {
  if (s.jammed && !log.wasJammed) logHit(log, 'jam');
  log.wasJammed = s.jammed;
  const hasPaper = s.sheets > 0;
  if (!hasPaper && log.hadPaper && s.stationPlaced) logHit(log, 'paper_out');
  log.hadPaper = hasPaper;
  if (s.stationPlaced && !s.printerReady) log.stationDownSec += dt;
  log.peakManagerAnger = Math.max(log.peakManagerAnger, s.managerAnger);
}

export interface EveningHitLine {
  kind: EveningHitKind;
  icon: string;
  labelHe: string;
  count: number;
  points: number;
}

/** What hurt, worst first (by points, then by count); only what actually happened. */
export function summarizeEveningLog(log: EveningLog): { lines: EveningHitLine[]; stationDownSec: number; peakManagerAnger: number } {
  const lines = (Object.keys(log.hits) as EveningHitKind[])
    .filter((k) => log.hits[k].count > 0)
    .map((k) => ({ kind: k, ...HIT_LABELS_HE[k], ...log.hits[k] }))
    .sort((a, b) => b.points - a.points || b.count - a.count);
  return { lines, stationDownSec: Math.round(log.stationDownSec), peakManagerAnger: log.peakManagerAnger };
}
