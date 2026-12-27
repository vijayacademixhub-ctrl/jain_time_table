export type Day = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
export const DAYS: readonly Day[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export type EntryType = 'Internal' | 'External' | 'Language' | 'Toastmasters' | 'Activity block';

/** One row of the source timetable export (one section, one day, one slot). */
export interface RawEntry {
  entryID: string;
  programme: string;
  semester: number;
  section: string;
  day: Day;
  period: number;
  start: string;
  end: string | null;
  subject: string;
  facultyCodes: string | null;
  type: EntryType;
  homeRoom: string | null;
  needsLab: string | null;
  note?: string | null;
}

export interface Faculty {
  facultyCode: string;
  name: string;
  type: string;
  logIn: string | null;
  logOut: string | null;
  sem2Hours?: number | null;
  sem4Hours?: number | null;
  sem6Hours?: number | null;
}

export interface Room {
  roomCode: string;
  name: string;
  type: string;
  minSeats: number | null;
  maxSeats: number | null;
  bookable: string | null;
}

export interface Section {
  programme: string;
  semester: number;
  section: string;
  homeRoom: string | null;
  group: string | null;
  strength: number | null;
}

export interface Dataset {
  timetable: RawEntry[];
  faculty: Faculty[];
  rooms: Room[];
  sections: Section[];
}

/** A normalised class held on one day in one time interval. */
export interface Session {
  id: string;
  semester: number;
  section: string;
  day: Day;
  period: number;
  /** Minutes after midnight. */
  start: number;
  end: number;
  /** True when the source gave no end time and 45 minutes were assumed. */
  endInferred: boolean;
  subject: string;
  type: EntryType;
  faculty: string[];
  /** Room the class is held in; null for lab classes (they draw on the lab pool). */
  room: string | null;
  needsLab: boolean;
  /** Identifies "one class" so combined sections taught together count once. */
  classKey: string;
}

export type Severity = 'critical' | 'warning' | 'advisory';

export type RuleId =
  | 'FACULTY_OVERLAP'
  | 'ROOM_OVERLAP'
  | 'SECTION_OVERLAP'
  | 'ROOM_UNAVAILABLE'
  | 'LAB_CAPACITY'
  | 'ROOM_CAPACITY'
  | 'TOASTMASTERS_SATURDAY'
  | 'TOASTMASTERS_BLOCK'
  | 'THREE_IN_A_ROW'
  | 'OUTSIDE_FACULTY_HOURS'
  | 'OFF_SLOT_GRID'
  | 'SAME_SUBJECT_SAME_DAY'
  | 'UNKNOWN_FACULTY';

export interface Clash {
  rule: RuleId;
  severity: Severity;
  day: Day;
  message: string;
  /** Session ids involved. */
  sessions: string[];
  faculty?: string;
  room?: string;
  semester?: number;
  section?: string;
}
