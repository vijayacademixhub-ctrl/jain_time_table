import { describe, expect, it } from 'vitest';
import { analyse, publishDecision } from './clash';
import type { Dataset, Day, EntryType, Faculty, RawEntry, Room, Section } from './types';

let n = 0;
function entry(o: Partial<RawEntry> & { start: string; end: string | null }): RawEntry {
  n++;
  return {
    entryID: `T${n}`,
    programme: 'BBA',
    semester: 2,
    section: 'A',
    day: 'Mon' as Day,
    period: 1,
    subject: 'OB',
    facultyCodes: 'AA',
    type: 'Internal' as EntryType,
    homeRoom: '201',
    needsLab: null,
    ...o,
  };
}

const faculty = (code: string, logIn: string | null = null, logOut: string | null = null): Faculty => ({
  facultyCode: code,
  name: code,
  type: 'Internal',
  logIn,
  logOut,
});

function data(entries: RawEntry[], extra: Partial<Dataset> = {}): Dataset {
  const rooms: Room[] = ['201', '202', '507', 'Auditorium'].map((r) => ({
    roomCode: r,
    name: r,
    type: 'Classroom',
    minSeats: null,
    maxSeats: r === '201' ? 60 : null,
    bookable: r === 'Auditorium' ? 'No' : 'Yes',
  }));
  return {
    timetable: entries,
    faculty: ['AA', 'BB', 'CC'].map((c) => faculty(c)),
    rooms,
    sections: [],
    ...extra,
  };
}

const rules = (d: Dataset) => analyse(d).clashes.map((c) => c.rule);

describe('faculty clashes', () => {
  it('flags a teacher in two different classes at the same time', () => {
    const d = data([
      entry({ section: 'A', start: '12:35', end: '13:25', subject: 'OB', homeRoom: '201' }),
      entry({ section: 'B', start: '12:35', end: '13:25', subject: 'PC', homeRoom: '202' }),
    ]);
    const a = analyse(d).clashes.filter((c) => c.rule === 'FACULTY_OVERLAP');
    expect(a).toHaveLength(1);
    expect(a[0].severity).toBe('critical');
  });

  it('flags partial overlaps across semesters', () => {
    const d = data([
      entry({ semester: 6, start: '08:35', end: '09:25', homeRoom: '201' }),
      entry({ semester: 4, section: 'G', start: '08:45', end: '09:35', subject: 'LA', homeRoom: '202' }),
    ]);
    expect(rules(d)).toContain('FACULTY_OVERLAP');
  });

  it('counts combined sections taught together as one class', () => {
    const d = data([
      entry({ section: 'A', start: '12:35', end: '13:25', subject: 'OB', homeRoom: '201' }),
      entry({ section: 'B', start: '12:35', end: '13:25', subject: 'OB', homeRoom: '201' }),
    ]);
    const r = rules(d);
    expect(r).not.toContain('FACULTY_OVERLAP');
    expect(r).not.toContain('ROOM_OVERLAP');
  });

  it('treats language and elective blocks as one shared block', () => {
    const d = data([
      entry({ section: 'A', type: 'Language', subject: 'ADE/HIN', facultyCodes: 'AA;BB', start: '12:35', end: '13:25', homeRoom: '201' }),
      entry({ section: 'B', type: 'Language', subject: 'HIN/ADE', facultyCodes: 'AA;BB', start: '12:35', end: '13:25', homeRoom: '202' }),
    ]);
    expect(rules(d)).not.toContain('FACULTY_OVERLAP');
  });

  it('does not flag back-to-back classes as overlapping', () => {
    const d = data([
      entry({ section: 'A', start: '12:35', end: '13:25', homeRoom: '201' }),
      entry({ section: 'B', start: '14:00', end: '14:50', subject: 'PC', homeRoom: '202' }),
    ]);
    expect(rules(d)).not.toContain('FACULTY_OVERLAP');
  });

  it('downgrades an overlap that involves an assumed end time to a warning', () => {
    const d = data([
      entry({ semester: 6, section: 'A', start: '12:20', end: null, subject: 'IKS', homeRoom: '201' }),
      entry({ semester: 2, section: 'B', start: '12:35', end: '13:25', subject: 'PC', homeRoom: '202' }),
    ]);
    const c = analyse(d).clashes.find((x) => x.rule === 'FACULTY_OVERLAP');
    expect(c?.severity).toBe('warning');
  });
});

describe('three in a row', () => {
  const three = (gap: boolean) => [
    entry({ section: 'A', start: '14:00', end: '14:50', subject: 'S1', homeRoom: '201' }),
    entry({ section: 'B', start: '14:50', end: '15:40', subject: 'S2', homeRoom: '202' }),
    entry({ section: 'C', start: gap ? '16:10' : '15:40', end: gap ? '16:55' : '16:25', subject: 'S3', homeRoom: '201' }),
  ];
  it('flags three consecutive classes', () => {
    expect(rules(data(three(false)))).toContain('THREE_IN_A_ROW');
  });
  it('treats a break of 30 minutes or more as a break', () => {
    expect(rules(data(three(true)))).not.toContain('THREE_IN_A_ROW');
  });
  it('treats lunch between 13:25 and 14:00 as a break', () => {
    const d = data([
      entry({ section: 'A', start: '11:40', end: '12:30', subject: 'S1', homeRoom: '201' }),
      entry({ section: 'B', start: '12:35', end: '13:25', subject: 'S2', homeRoom: '202' }),
      entry({ section: 'C', start: '14:00', end: '14:50', subject: 'S3', homeRoom: '201' }),
    ]);
    expect(rules(d)).not.toContain('THREE_IN_A_ROW');
  });
});

describe('rooms and labs', () => {
  it('flags a room used by two different classes at once', () => {
    const d = data([
      entry({ section: 'A', facultyCodes: 'AA', start: '12:35', end: '13:25', homeRoom: '201' }),
      entry({ section: 'B', facultyCodes: 'BB', subject: 'PC', start: '12:35', end: '13:25', homeRoom: '201' }),
    ]);
    expect(rules(d)).toContain('ROOM_OVERLAP');
  });

  it('keeps rooms 507 and 508 to 12:30 and never books the Auditorium', () => {
    const d = data([
      entry({ section: 'A', start: '11:50', end: '12:35', homeRoom: '507' }),
      entry({ section: 'B', facultyCodes: 'BB', subject: 'PC', start: '14:00', end: '14:50', homeRoom: 'Auditorium' }),
    ]);
    expect(rules(d).filter((r) => r === 'ROOM_UNAVAILABLE')).toHaveLength(2);
  });

  it('warns when a third lab is needed and blocks a fourth', () => {
    const lab = (section: string, code: string) => entry({ section, facultyCodes: code, subject: `LAB-${section}`, needsLab: 'Yes', start: '12:35', end: '13:25', homeRoom: '201' });
    const three = analyse(data([lab('A', 'AA'), lab('B', 'BB'), lab('C', 'CC')])).clashes.filter((c) => c.rule === 'LAB_CAPACITY');
    expect(three).toHaveLength(1);
    expect(three[0].severity).toBe('warning');
    const two = analyse(data([lab('A', 'AA'), lab('B', 'BB')])).clashes.filter((c) => c.rule === 'LAB_CAPACITY');
    expect(two).toHaveLength(0);
  });

  it('does not count a lab class against its home room', () => {
    const d = data([
      entry({ section: 'A', needsLab: 'Yes', subject: 'EPI-LAB', start: '12:35', end: '13:25', homeRoom: '201' }),
      entry({ section: 'B', facultyCodes: 'BB', subject: 'PC', start: '12:35', end: '13:25', homeRoom: '201' }),
    ]);
    expect(rules(d)).not.toContain('ROOM_OVERLAP');
  });

  it('flags a class larger than the frozen room capacity', () => {
    const sections: Section[] = [{ programme: 'BBA', semester: 2, section: 'A', homeRoom: '201', group: null, strength: 70 }];
    const d = data([entry({ start: '12:35', end: '13:25', homeRoom: '201' })], { sections });
    expect(rules(d)).toContain('ROOM_CAPACITY');
  });
});

describe('sections, hours and fixed timings', () => {
  it('flags a section in two classes at once', () => {
    const d = data([
      entry({ facultyCodes: 'AA', start: '12:35', end: '13:25', homeRoom: '201' }),
      entry({ facultyCodes: 'BB', subject: 'PC', start: '12:35', end: '13:25', homeRoom: '202' }),
    ]);
    expect(rules(d)).toContain('SECTION_OVERLAP');
  });

  it('flags classes outside a teacher\u2019s log-in and log-out times', () => {
    const d = data([entry({ start: '15:40', end: '16:25', homeRoom: '201' })], { faculty: [faculty('AA', '07:30', '15:30')] });
    const c = analyse(d).clashes.find((x) => x.rule === 'OUTSIDE_FACULTY_HOURS');
    expect(c?.message).toContain('55 min after log-out 15:30');
    expect(analyse(d, { logoutGrace: 60 }).clashes.some((x) => x.rule === 'OUTSIDE_FACULTY_HOURS')).toBe(false);
  });

  it('flags a class that does not start at a slot time', () => {
    expect(rules(data([entry({ start: '12:40', end: '13:25' })]))).toContain('OFF_SLOT_GRID');
    expect(rules(data([entry({ start: '12:35', end: '13:25' })]))).not.toContain('OFF_SLOT_GRID');
  });

  it('advises when a subject repeats in a day, except for externals', () => {
    const rep = (type: EntryType) => [
      entry({ type, start: '11:40', end: '12:30', homeRoom: '201' }),
      entry({ type, start: '14:00', end: '14:50', homeRoom: '201' }),
    ];
    expect(rules(data(rep('Internal')))).toContain('SAME_SUBJECT_SAME_DAY');
    expect(rules(data(rep('External')))).not.toContain('SAME_SUBJECT_SAME_DAY');
  });
});

describe('Toastmasters', () => {
  const tm = (day: Day, start: string, end: string) => entry({ type: 'Toastmasters', subject: 'TOASTMASTERS', facultyCodes: null, day, start, end });
  it('accepts a two-hour block on two consecutive days', () => {
    const d = data([tm('Thu', '14:00', '14:50'), tm('Thu', '14:50', '15:40'), tm('Fri', '14:00', '14:50'), tm('Fri', '14:50', '15:40')]);
    const r = rules(d);
    expect(r).not.toContain('TOASTMASTERS_BLOCK');
    expect(r).not.toContain('TOASTMASTERS_SATURDAY');
  });
  it('blocks Saturday and flags non-consecutive days', () => {
    const d = data([tm('Thu', '14:00', '14:50'), tm('Thu', '14:50', '15:40'), tm('Sat', '14:00', '14:50'), tm('Sat', '14:50', '15:40')]);
    const r = rules(d);
    expect(r).toContain('TOASTMASTERS_SATURDAY');
    expect(r).toContain('TOASTMASTERS_BLOCK');
  });
});

describe('publishing', () => {
  const clash = () => analyse(data([
    entry({ section: 'A', start: '12:35', end: '13:25', homeRoom: '201' }),
    entry({ section: 'B', start: '12:35', end: '13:25', subject: 'PC', homeRoom: '202' }),
  ])).clashes;

  it('is blocked by a critical clash', () => {
    expect(publishDecision(clash()).allowed).toBe(false);
  });
  it('allows an administrator override only with a written reason', () => {
    expect(publishDecision(clash(), { admin: true, reason: '  ' }).allowed).toBe(false);
    expect(publishDecision(clash(), { admin: false, reason: 'urgent' }).allowed).toBe(false);
    const ok = publishDecision(clash(), { admin: true, reason: 'External faculty confirmed by phone' });
    expect(ok.allowed).toBe(true);
    expect(ok.overridden).toBe(true);
  });
  it('is allowed when nothing is critical', () => {
    expect(publishDecision([]).allowed).toBe(true);
  });
});
