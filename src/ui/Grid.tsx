import { AlertOctagon, AlertTriangle, Info } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Day, Session, Severity } from '../domain/types';
import { SEVERITY_LABEL, time, worstSeverity } from './model';
import type { Timetable } from './model';

const TYPE_STYLE: Record<string, string> = {
  Internal: 'bg-white border-slate-300',
  External: 'bg-yellow-100 border-yellow-400',
  Language: 'bg-pink-100 border-pink-300',
  Toastmasters: 'bg-violet-100 border-violet-300',
  'Activity block': 'bg-slate-100 border-slate-300 text-slate-600',
};

const SEVERITY_RING: Record<Severity, string> = {
  critical: 'ring-2 ring-red-600',
  warning: 'ring-2 ring-amber-500',
  advisory: 'ring-1 ring-sky-500',
};

const ICON = { critical: AlertOctagon, warning: AlertTriangle, advisory: Info };

interface Props {
  tt: Timetable;
  semester: number;
  day: Day;
  highlight: Set<string>;
  facultyFilter: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export default function Grid({ tt, semester, day, highlight, facultyFilter, selectedId, onSelect }: Props) {
  const sections = tt.sectionsBySemester.get(semester) ?? [];
  const columns = tt.columnsBySemester.get(semester) ?? [];
  const cells = new Map<string, Session[]>();
  for (const s of tt.analysis.sessions) {
    if (s.semester !== semester || s.day !== day) continue;
    const k = `${s.section}|${s.start}`;
    const list = cells.get(k);
    if (list) list.push(s);
    else cells.set(k, [s]);
  }
  const focusRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    focusRef.current?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
  }, [highlight, semester, day]);
  const query = facultyFilter.trim().toLowerCase();
  const matches = (s: Session) =>
    !query || s.faculty.some((f) => f.toLowerCase().includes(query) || (tt.facultyName.get(f) ?? '').toLowerCase().includes(query));
  let firstHighlight = true;

  return (
    <div className="overflow-auto rounded-lg border border-slate-300 bg-slate-50" role="region" aria-label={`Semester ${semester} timetable for ${day}`} tabIndex={0}>
      <table className="min-w-full border-separate border-spacing-0 text-xs">
        <thead>
          <tr>
            <th className="sticky left-0 top-0 z-30 border-b border-r border-slate-300 bg-slate-100 px-2 py-2 text-left">Section</th>
            {columns.map((c) => (
              <th key={c} className="sticky top-0 z-20 min-w-36 border-b border-slate-300 bg-slate-100 px-2 py-2 text-left font-semibold">
                {time(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sections.map((section) => (
            <tr key={section}>
              <th scope="row" className="sticky left-0 z-10 whitespace-nowrap border-b border-r border-slate-300 bg-slate-100 px-2 py-1 text-left font-semibold">
                {section}
              </th>
              {columns.map((c) => {
                const list = cells.get(`${section}|${c}`) ?? [];
                return (
                  <td key={c} className="h-16 border-b border-slate-200 p-1 align-top">
                    {list.map((s) => {
                      const clashes = tt.clashesBySession.get(s.id);
                      const worst = worstSeverity(clashes);
                      const Icon = worst ? ICON[worst] : null;
                      const isHit = highlight.has(s.id);
                      const dim = query && !matches(s);
                      const ref = isHit && firstHighlight ? focusRef : undefined;
                      if (isHit) firstHighlight = false;
                      return (
                        <button
                          key={s.id}
                          ref={ref}
                          type="button"
                          onClick={() => onSelect(s.id)}
                          aria-pressed={selectedId === s.id}
                          aria-label={`${s.subject}, ${time(s.start)} to ${time(s.end)}, ${s.faculty.join(' ') || 'no faculty'}${worst ? `, ${SEVERITY_LABEL[worst]} clash` : ''}`}
                          className={`mb-1 block w-full rounded border px-1.5 py-1 text-left leading-tight ${TYPE_STYLE[s.type] ?? ''} ${worst ? SEVERITY_RING[worst] : ''} ${isHit ? 'outline outline-4 outline-offset-1 outline-blue-500' : ''} ${selectedId === s.id ? 'shadow-md shadow-blue-300' : ''} ${dim ? 'opacity-30' : ''}`}
                        >
                          <span className="flex items-start justify-between gap-1">
                            <span className="break-words font-semibold">{s.subject.length > 28 ? `${s.subject.slice(0, 26)}…` : s.subject}</span>
                            {Icon && worst && (
                              <span className="flex shrink-0 items-center gap-0.5 text-[10px] font-semibold uppercase" title={SEVERITY_LABEL[worst]}>
                                <Icon size={12} aria-hidden="true" />
                                {worst === 'critical' ? 'Crit' : worst === 'warning' ? 'Warn' : 'Adv'}
                              </span>
                            )}
                          </span>
                          <span className="block text-slate-600">
                            {s.faculty.join(', ') || (s.type === 'Toastmasters' ? 'Toastmasters' : '—')}
                            {s.needsLab ? ' · Lab' : s.room ? ` · ${s.room}` : ''}
                          </span>
                        </button>
                      );
                    })}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
