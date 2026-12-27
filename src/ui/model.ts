import { analyse } from '../domain/clash';
import { SLOT_STARTS } from '../domain/slots';
import { formatTime, toMinutes } from '../domain/time';
import type { Analysis } from '../domain/clash';
import type { Clash, Dataset, Session, Severity } from '../domain/types';

export const SEVERITY_ORDER: Severity[] = ['critical', 'warning', 'advisory'];

export const SEVERITY_LABEL: Record<Severity, string> = {
  critical: 'Critical',
  warning: 'Warning',
  advisory: 'Advisory',
};

export const RULE_LABEL: Record<string, string> = {
  FACULTY_OVERLAP: 'Faculty double-booked',
  ROOM_OVERLAP: 'Room double-booked',
  SECTION_OVERLAP: 'Section double-booked',
  ROOM_UNAVAILABLE: 'Room not available',
  LAB_CAPACITY: 'Laboratory capacity',
  ROOM_CAPACITY: 'Room capacity',
  TOASTMASTERS_SATURDAY: 'Toastmasters on Saturday',
  TOASTMASTERS_BLOCK: 'Toastmasters block',
  THREE_IN_A_ROW: 'Three in a row',
  OUTSIDE_FACULTY_HOURS: 'Outside faculty hours',
  OFF_SLOT_GRID: 'Off the slot grid',
  SAME_SUBJECT_SAME_DAY: 'Subject repeats in a day',
  UNKNOWN_FACULTY: 'Unknown faculty code',
};

export interface Timetable {
  analysis: Analysis;
  sessionById: Map<string, Session>;
  /** Clashes per session id, worst first. */
  clashesBySession: Map<string, Clash[]>;
  semesters: number[];
  /** Sections of each semester, in the order of the Sections tab. */
  sectionsBySemester: Map<number, string[]>;
  /** Column start times (minutes) for each semester. */
  columnsBySemester: Map<number, number[]>;
  facultyName: Map<string, string>;
}

export function buildTimetable(data: Dataset): Timetable {
  const analysis = analyse(data);
  const sessionById = new Map(analysis.sessions.map((s) => [s.id, s]));
  const clashesBySession = new Map<string, Clash[]>();
  for (const c of analysis.clashes) {
    for (const id of c.sessions) {
      const list = clashesBySession.get(id);
      if (list) list.push(c);
      else clashesBySession.set(id, [c]);
    }
  }
  for (const list of clashesBySession.values()) {
    list.sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
  }

  const semesters = [...new Set(analysis.sessions.map((s) => s.semester))].sort((a, b) => a - b);
  const sectionsBySemester = new Map<number, string[]>();
  const columnsBySemester = new Map<number, number[]>();
  for (const sem of semesters) {
    const inSem = analysis.sessions.filter((s) => s.semester === sem);
    const ordered = data.sections.filter((s) => s.semester === sem).map((s) => s.section);
    const extra = [...new Set(inSem.map((s) => s.section))].filter((s) => !ordered.includes(s));
    sectionsBySemester.set(sem, [...ordered, ...extra]);
    const starts = new Set([...(SLOT_STARTS[sem] ?? []).map(toMinutes), ...inSem.map((s) => s.start)]);
    columnsBySemester.set(sem, [...starts].sort((a, b) => a - b));
  }
  return {
    analysis,
    sessionById,
    clashesBySession,
    semesters,
    sectionsBySemester,
    columnsBySemester,
    facultyName: new Map(data.faculty.map((f) => [f.facultyCode, f.name])),
  };
}

export function worstSeverity(clashes: Clash[] | undefined): Severity | null {
  if (!clashes?.length) return null;
  return clashes[0].severity;
}

export const time = formatTime;
