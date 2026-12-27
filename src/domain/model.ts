import { DEFAULT_CLASS_MINUTES } from './slots';
import { toMinutes } from './time';
import type { Dataset, RawEntry, Session } from './types';

export function splitFaculty(codes: string | null): string[] {
  if (!codes) return [];
  return codes
    .split(';')
    .map((c) => c.trim())
    .filter(Boolean);
}

/** Turns one source row into a normalised session. */
export function toSession(e: RawEntry): Session {
  const start = toMinutes(e.start);
  const endInferred = !e.end;
  const end = e.end ? toMinutes(e.end) : start + DEFAULT_CLASS_MINUTES;
  const faculty = splitFaculty(e.facultyCodes);
  const needsLab = e.needsLab === 'Yes';
  return {
    id: e.entryID,
    semester: e.semester,
    section: e.section,
    day: e.day,
    period: e.period,
    start,
    end,
    endInferred,
    subject: e.subject,
    type: e.type,
    faculty,
    room: needsLab ? null : e.homeRoom,
    needsLab,
    classKey: `${e.day}|${start}|${end}|${e.subject}`,
  };
}

export function buildSessions(data: Pick<Dataset, 'timetable'>): Session[] {
  return data.timetable.map(toSession);
}

/**
 * Language slots and combined/elective cells list a pool of teachers who teach in parallel for many sections.
 * Within one time interval such a cell is one shared block, whatever each section's subject text says.
 */
export function isSharedBlock(s: Session): boolean {
  return s.type === 'Language' || s.faculty.length > 1;
}

/** Key that also includes who teaches, used for rooms and sections (same room + same teacher + same subject = one class). */
export function groupKey(s: Session): string {
  return `${s.classKey}|${[...s.faculty].sort().join(';')}`;
}

export function groupBy<T, K>(items: T[], key: (t: T) => K): Map<K, T[]> {
  const m = new Map<K, T[]>();
  for (const it of items) {
    const k = key(it);
    const list = m.get(k);
    if (list) list.push(it);
    else m.set(k, [it]);
  }
  return m;
}
