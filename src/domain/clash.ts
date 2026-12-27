import { groupBy, groupKey, buildSessions, isSharedBlock } from './model';
import {
  BREAK_MINUTES,
  EARLY_LOGOUT,
  REGULAR_LABS,
  ROOM_CUTOFFS,
  THIRD_LAB_MAX,
  isOnGrid,
} from './slots';
import { formatTime, overlaps, toMinutes } from './time';
import { DAYS } from './types';
import type { Clash, Dataset, Day, Session } from './types';

export interface AnalyseOptions {
  /** Minutes a class may run past a faculty log-out time before it is flagged. Default 0. */
  logoutGrace?: number;
}

export interface Analysis {
  sessions: Session[];
  clashes: Clash[];
  counts: { critical: number; warning: number; advisory: number };
}

/** One "class" = all sections taught together; the sessions share a key. */
interface ClassGroup {
  key: string;
  start: number;
  end: number;
  sessions: Session[];
}

function collapse(sessions: Session[], key: (s: Session) => string): ClassGroup[] {
  const groups: ClassGroup[] = [];
  for (const [k, list] of groupBy(sessions, key)) {
    groups.push({ key: k, start: list[0].start, end: list[0].end, sessions: list });
  }
  return groups.sort((a, b) => a.start - b.start || a.end - b.end);
}

/** One class for a teacher: combined sections (same subject) or one shared language/elective block. */
function facultyClassKey(s: Session): string {
  return isSharedBlock(s) ? `${s.day}|${s.start}|${s.end}|shared` : s.classKey;
}

function label(s: Session): string {
  return `Sem ${s.semester} ${s.section} ${s.subject} ${formatTime(s.start)}-${formatTime(s.end)}`;
}

function describe(g: ClassGroup): string {
  const first = g.sessions[0];
  const names = g.sessions.map((s) => `${s.semester}${s.section}`);
  const sections = names.length > 3 ? `${names.slice(0, 3).join('+')} and ${names.length - 3} more` : names.join('+');
  return `${first.subject} (Sem ${sections}) ${formatTime(g.start)}-${formatTime(g.end)}`;
}

/** A teacher teaching the same subject to combined sections at the same time is one class. */
function sameTimeSameSubject(a: ClassGroup, b: ClassGroup): boolean {
  return a.start === b.start && a.end === b.end && a.sessions[0].subject === b.sessions[0].subject;
}

/** An overlap that involves a class whose end time was assumed is only a warning. */
function overlapSeverity(a: ClassGroup, b: ClassGroup): 'critical' | 'warning' {
  return [...a.sessions, ...b.sessions].some((s) => s.endInferred) ? 'warning' : 'critical';
}

function ids(...groups: ClassGroup[]): string[] {
  return groups.flatMap((g) => g.sessions.map((s) => s.id));
}

/** Pairs of classes that overlap in time, within one resource (a faculty member, a room, a section). */
function overlappingPairs(groups: ClassGroup[], same?: (a: ClassGroup, b: ClassGroup) => boolean): [ClassGroup, ClassGroup][] {
  const out: [ClassGroup, ClassGroup][] = [];
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      if (same?.(groups[i], groups[j])) continue;
      if (overlaps(groups[i].start, groups[i].end, groups[j].start, groups[j].end)) out.push([groups[i], groups[j]]);
    }
  }
  return out;
}

export function analyse(data: Dataset, options: AnalyseOptions = {}): Analysis {
  const sessions = buildSessions(data);
  const clashes: Clash[] = [];
  const facultyByCode = new Map(data.faculty.map((f) => [f.facultyCode, f]));
  const roomByCode = new Map(data.rooms.map((r) => [r.roomCode, r]));
  const sectionByKey = new Map(data.sections.map((s) => [`${s.semester}|${s.section}`, s]));

  // ---- Faculty: no clashes, no three in a row, working hours ----
  const facultyDay = new Map<string, Session[]>();
  for (const s of sessions) {
    for (const f of s.faculty) {
      const k = `${f}|${s.day}`;
      const list = facultyDay.get(k);
      if (list) list.push(s);
      else facultyDay.set(k, [s]);
    }
  }
  for (const [k, list] of facultyDay) {
    const [code, day] = k.split('|') as [string, Day];
    const classes = collapse(list, facultyClassKey);
    for (const [a, b] of overlappingPairs(classes, sameTimeSameSubject)) {
      clashes.push({
        rule: 'FACULTY_OVERLAP',
        severity: overlapSeverity(a, b),
        day,
        faculty: code,
        message: `${code} is in two classes at once on ${day}: ${describe(a)} and ${describe(b)}.`,
        sessions: ids(a, b),
      });
    }
    // Three (or more) in a row; a gap of BREAK_MINUTES or more (tea, lunch) is a break.
    let chain: ClassGroup[] = [];
    const flush = () => {
      if (chain.length >= 3) {
        clashes.push({
          rule: 'THREE_IN_A_ROW',
          severity: 'warning',
          day,
          faculty: code,
          message: `${code} has ${chain.length} classes in a row on ${day}, ${formatTime(chain[0].start)} to ${formatTime(Math.max(...chain.map((c) => c.end)))}.`,
          sessions: ids(...chain),
        });
      }
      chain = [];
    };
    let chainEnd = -Infinity;
    for (const c of classes) {
      const last = chain[chain.length - 1];
      if (last && last.start === c.start && last.end === c.end) continue; // same slot: one class for this teacher
      if (chain.length && c.start - chainEnd >= BREAK_MINUTES) flush();
      if (!chain.length) chainEnd = c.end;
      chain.push(c);
      chainEnd = Math.max(chainEnd, c.end);
    }
    flush();

    const fac = facultyByCode.get(code);
    if (fac?.logIn && fac.logOut) {
      const login = toMinutes(fac.logIn);
      const logout = toMinutes(fac.logOut);
      const grace = options.logoutGrace ?? 0;
      for (const c of classes) {
        const early = login - c.start;
        const late = c.end - logout;
        if (early > 0 || late > grace) {
          const why = early > 0 ? `${early} min before log-in ${fac.logIn}` : `${late} min after log-out ${fac.logOut}${fac.logOut === EARLY_LOGOUT ? ' (early log-out)' : ''}`;
          clashes.push({
            rule: 'OUTSIDE_FACULTY_HOURS',
            severity: 'warning',
            day,
            faculty: code,
            message: `${code}: ${describe(c)} is ${why}.`,
            sessions: ids(c),
          });
        }
      }
    }
  }

  // ---- Rooms: no double booking, availability, capacity ----
  const roomDay = new Map<string, Session[]>();
  for (const s of sessions) {
    if (!s.room) continue;
    const k = `${s.room}|${s.day}`;
    const list = roomDay.get(k);
    if (list) list.push(s);
    else roomDay.set(k, [s]);
  }
  for (const [k, list] of roomDay) {
    const [room, day] = k.split('|') as [string, Day];
    const classes = collapse(list, groupKey);
    for (const [a, b] of overlappingPairs(classes)) {
      clashes.push({
        rule: 'ROOM_OVERLAP',
        severity: overlapSeverity(a, b),
        day,
        room,
        message: `Room ${room} is double-booked on ${day}: ${describe(a)} and ${describe(b)}.`,
        sessions: ids(a, b),
      });
    }
    const info = roomByCode.get(room);
    const cutoff = ROOM_CUTOFFS[room];
    for (const c of classes) {
      if (info?.bookable === 'No') {
        clashes.push({ rule: 'ROOM_UNAVAILABLE', severity: 'critical', day, room, message: `Room ${room} is not bookable: ${describe(c)}.`, sessions: ids(c) });
      } else if (cutoff && c.end > toMinutes(cutoff)) {
        clashes.push({ rule: 'ROOM_UNAVAILABLE', severity: 'critical', day, room, message: `Room ${room} is available only until ${cutoff}: ${describe(c)}.`, sessions: ids(c) });
      }
      if (info?.maxSeats) {
        const strengths = c.sessions.map((s) => sectionByKey.get(`${s.semester}|${s.section}`)?.strength);
        if (strengths.every((x) => typeof x === 'number')) {
          const total = (strengths as number[]).reduce((a, b) => a + b, 0);
          if (total > info.maxSeats) {
            clashes.push({ rule: 'ROOM_CAPACITY', severity: 'warning', day, room, message: `${describe(c)} has ${total} students; Room ${room} seats ${info.maxSeats}.`, sessions: ids(c) });
          }
        }
      }
    }
  }

  // ---- Laboratories: two regular labs, a third only with permission ----
  const labsByDay = groupBy(sessions.filter((s) => s.needsLab), (s) => s.day);
  for (const [day, list] of labsByDay) {
    const classes = collapse(list, groupKey);
    const reported = new Set<number>();
    for (const c of classes) {
      const concurrent = classes.filter((o) => o.start <= c.start && c.start < o.end);
      if (concurrent.length > REGULAR_LABS && !reported.has(c.start)) {
        reported.add(c.start);
        const over = concurrent.length > THIRD_LAB_MAX;
        clashes.push({
          rule: 'LAB_CAPACITY',
          severity: over ? 'critical' : 'warning',
          day,
          message: over
            ? `${concurrent.length} lab classes at ${formatTime(c.start)} on ${day}; only ${THIRD_LAB_MAX} labs exist.`
            : `${concurrent.length} lab classes at ${formatTime(c.start)} on ${day}: the third lab needs permission.`,
          sessions: ids(...concurrent),
        });
      }
    }
  }

  // ---- Sections: a section cannot be in two places ----
  const sectionDay = new Map<string, Session[]>();
  for (const s of sessions) {
    const k = `${s.semester}|${s.section}|${s.day}`;
    const list = sectionDay.get(k);
    if (list) list.push(s);
    else sectionDay.set(k, [s]);
  }
  for (const [k, list] of sectionDay) {
    const [sem, section, day] = k.split('|') as [string, string, Day];
    const classes = collapse(list, groupKey);
    for (const [a, b] of overlappingPairs(classes)) {
      clashes.push({
        rule: 'SECTION_OVERLAP',
        severity: overlapSeverity(a, b),
        day,
        semester: Number(sem),
        section,
        message: `Sem ${sem} ${section} has two classes at once on ${day}: ${a.sessions[0].subject} and ${b.sessions[0].subject} (${formatTime(Math.max(a.start, b.start))}).`,
        sessions: ids(a, b),
      });
    }
    // Soft: the same subject twice in one day (not for externals, labs, languages or blocks).
    const regular = classes.filter((c) => c.sessions[0].type === 'Internal' && !c.sessions[0].needsLab);
    for (const [subject, group] of groupBy(regular, (c) => c.sessions[0].subject)) {
      if (group.length > 1) {
        clashes.push({
          rule: 'SAME_SUBJECT_SAME_DAY',
          severity: 'advisory',
          day,
          semester: Number(sem),
          section,
          message: `Sem ${sem} ${section} has ${subject} ${group.length} times on ${day}.`,
          sessions: ids(...group),
        });
      }
    }
  }

  // ---- Fixed timings ----
  for (const s of sessions) {
    if (!isOnGrid(s.semester, s.start)) {
      clashes.push({
        rule: 'OFF_SLOT_GRID',
        severity: 'warning',
        day: s.day,
        semester: s.semester,
        section: s.section,
        message: `${label(s)} does not start at a Semester ${s.semester} slot time.`,
        sessions: [s.id],
      });
    }
  }

  // ---- Toastmasters: no Saturday; a two-hour block on two consecutive days ----
  const tm = sessions.filter((s) => s.type === 'Toastmasters');
  for (const s of tm.filter((x) => x.day === 'Sat')) {
    clashes.push({ rule: 'TOASTMASTERS_SATURDAY', severity: 'critical', day: s.day, semester: s.semester, section: s.section, message: `Toastmasters is on Saturday for Sem ${s.semester} ${s.section}.`, sessions: [s.id] });
  }
  for (const [k, list] of groupBy(tm, (s) => `${s.semester}|${s.section}`)) {
    const [sem, section] = k.split('|');
    const days = [...new Set(list.map((s) => s.day))].sort((a, b) => DAYS.indexOf(a) - DAYS.indexOf(b));
    const consecutive = days.length === 2 && DAYS.indexOf(days[1]) - DAYS.indexOf(days[0]) === 1;
    const perDay = days.map((d) => list.filter((s) => s.day === d));
    const twoHours = perDay.every((p) => {
      const sorted = [...p].sort((a, b) => a.start - b.start);
      return sorted.length === 2 && sorted[1].start - sorted[0].end < BREAK_MINUTES;
    });
    if (!consecutive || !twoHours) {
      clashes.push({
        rule: 'TOASTMASTERS_BLOCK',
        severity: 'warning',
        day: days[0] ?? 'Thu',
        semester: Number(sem),
        section,
        message: `Toastmasters for Sem ${sem} ${section} should be a two-hour block on two consecutive days; found ${days.join(', ') || 'none'}.`,
        sessions: list.map((s) => s.id),
      });
    }
  }
  // Corporate sections attend together: they must share one pattern.
  const corporate = tm.filter((s) => sectionByKey.get(`${s.semester}|${s.section}`)?.group === 'Corporate');
  for (const [sem, list] of groupBy(corporate, (s) => s.semester)) {
    const patterns = groupBy(list, (s) => s.section);
    const sig = (l: Session[]) => l.map((s) => `${s.day}${s.start}`).sort().join(',');
    const sigs = new Map([...patterns].map(([sec, l]) => [sec, sig(l)]));
    if (new Set(sigs.values()).size > 1) {
      clashes.push({
        rule: 'TOASTMASTERS_BLOCK',
        severity: 'warning',
        day: 'Thu',
        semester: sem,
        message: `Corporate sections of Sem ${sem} do not attend Toastmasters together.`,
        sessions: list.map((s) => s.id),
      });
    }
  }

  // ---- Data quality: a faculty code with no row in the Faculty tab ----
  const unknown = new Map<string, Session[]>();
  for (const s of sessions) for (const f of s.faculty) if (s.type !== 'External' && !facultyByCode.has(f)) (unknown.get(f) ?? unknown.set(f, []).get(f)!).push(s);
  for (const [code, list] of unknown) {
    clashes.push({ rule: 'UNKNOWN_FACULTY', severity: 'advisory', day: list[0].day, faculty: code, message: `Faculty code ${code} is not in the Faculty list (${list.length} classes).`, sessions: list.map((s) => s.id) });
  }

  const counts = { critical: 0, warning: 0, advisory: 0 };
  for (const c of clashes) counts[c.severity]++;
  return { sessions, clashes, counts };
}

export interface PublishDecision {
  allowed: boolean;
  blockedBy: Clash[];
  overridden: boolean;
}

/** Critical clashes block publishing; an administrator may override with a written reason. */
export function publishDecision(clashes: Clash[], override?: { admin: boolean; reason: string }): PublishDecision {
  const blockedBy = clashes.filter((c) => c.severity === 'critical');
  if (!blockedBy.length) return { allowed: true, blockedBy, overridden: false };
  if (override?.admin && override.reason.trim().length > 0) return { allowed: true, blockedBy, overridden: true };
  return { allowed: false, blockedBy, overridden: false };
}
