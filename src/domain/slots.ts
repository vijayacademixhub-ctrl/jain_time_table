import { toMinutes } from './time';

/** Class start times per semester, from "Timetable Rules and Notes" (fixed timings). */
export const SLOT_STARTS: Record<number, string[]> = {
  2: ['11:40', '12:35', '14:00', '14:50', '15:40'],
  4: ['08:45', '09:35', '11:00', '11:50', '12:35', '13:20'],
  6: ['07:45', '08:35', '09:55', '10:45', '11:35', '12:20'],
};

/** Length assumed when the source gives no end time (e.g. the last Semester 6 column). */
export const DEFAULT_CLASS_MINUTES = 45;

/** Two classes with a gap shorter than this are "in a row"; tea and lunch breaks are 30 minutes or more. */
export const BREAK_MINUTES = 15;

/** Faculty who log out at 15:30 must not teach past it, apart from a ten-minute grace. */
export const EARLY_LOGOUT = '15:30';

/** Rooms with a daily cut-off. */
export const ROOM_CUTOFFS: Record<string, string> = { '507': '12:30', '508': '12:30' };

export const REGULAR_LABS = 2;
export const THIRD_LAB_MAX = 3;

export function isOnGrid(semester: number, start: number): boolean {
  const starts = SLOT_STARTS[semester];
  return !starts || starts.some((s) => toMinutes(s) === start);
}
