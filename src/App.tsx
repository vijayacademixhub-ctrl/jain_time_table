import { useMemo, useState } from 'react';
import { dataset } from './dataLoader';
import { DAYS } from './domain/types';
import type { Clash, Day, Severity } from './domain/types';
import ClashPanel from './ui/ClashPanel';
import Grid from './ui/Grid';
import PublishBar from './ui/PublishBar';
import { buildTimetable, RULE_LABEL, time } from './ui/model';

export default function App() {
  if (!dataset) {
    return (
      <main className="mx-auto max-w-2xl p-8">
        <h1 className="text-2xl font-semibold">CMS Business School · Timetable Platform</h1>
        <p className="mt-2 text-slate-600">
          No timetable data is loaded. Generate <code>src/data/dataset.json</code> with <code>python3 scripts/build_data.py</code>.
        </p>
      </main>
    );
  }
  return <Committee />;
}

function Committee() {
  const tt = useMemo(() => buildTimetable(dataset!), []);
  const [semester, setSemester] = useState(tt.semesters[0]);
  const [day, setDay] = useState<Day>('Mon');
  const [severity, setSeverity] = useState<Severity | 'all'>('all');
  const [faculty, setFaculty] = useState('');
  const [clash, setClash] = useState<Clash | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const highlight = useMemo(() => new Set(clash?.sessions ?? []), [clash]);
  const selected = selectedId ? tt.sessionById.get(selectedId) : undefined;
  const selectedClashes = selectedId ? tt.clashesBySession.get(selectedId) ?? [] : [];

  const pickClash = (c: Clash) => {
    setClash(c);
    const first = tt.sessionById.get(c.sessions[0]);
    if (first) {
      setSemester(first.semester);
      setDay(first.day);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900 lg:h-screen">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-300 bg-white px-4 py-2">
        <div>
          <h1 className="text-base font-semibold">CMS Business School · Committee Console</h1>
          <p className="text-xs text-slate-600">Even Semester 2026–27 · Lalbagh Campus · Draft from the 27 Dec 2026 export</p>
        </div>
        <div className="flex gap-1" role="tablist" aria-label="Semester">
          {tt.semesters.map((s) => (
            <button key={s} role="tab" aria-selected={s === semester} onClick={() => setSemester(s)} className={tab(s === semester)}>
              Semester {s}
            </button>
          ))}
        </div>
        <div className="flex gap-1" role="tablist" aria-label="Day">
          {DAYS.map((d) => (
            <button key={d} role="tab" aria-selected={d === day} onClick={() => setDay(d)} className={tab(d === day)}>
              {d}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={faculty}
          onChange={(e) => setFaculty(e.target.value)}
          placeholder="Find a faculty member"
          aria-label="Find a faculty member"
          className="ml-auto w-52 rounded border border-slate-300 px-2 py-1 text-sm"
        />
      </header>

      <div className="px-4 pt-3">
        <PublishBar clashes={tt.analysis.clashes} />
        <Legend />
      </div>

      <main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-3 p-4 pt-2 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          <div className="h-[30rem] min-h-0 overflow-hidden lg:h-auto lg:flex-1 [&>div]:h-full">
            <Grid tt={tt} semester={semester} day={day} highlight={highlight} facultyFilter={faculty} selectedId={selectedId} onSelect={setSelectedId} />
          </div>
          {selected && (
            <section aria-label="Selected class" className="rounded-lg border border-slate-300 bg-white p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">
                  {selected.subject} · Sem {selected.semester} {selected.section}
                </h2>
                <button type="button" className="text-xs text-slate-600 underline" onClick={() => setSelectedId(null)}>
                  Close
                </button>
              </div>
              <p className="text-slate-700">
                {selected.day} {time(selected.start)}–{time(selected.end)}
                {selected.endInferred ? ' (end time assumed)' : ''} · {selected.type} · {selected.needsLab ? 'Laboratory' : `Room ${selected.room ?? '—'}`} ·{' '}
                {selected.faculty.map((f) => tt.facultyName.get(f) ?? f).join(', ') || 'No faculty named'}
              </p>
              {selectedClashes.length > 0 && (
                <ul className="mt-1 list-disc pl-5 text-xs">
                  {selectedClashes.map((c, i) => (
                    <li key={i}>
                      <strong>{RULE_LABEL[c.rule]}:</strong> {c.message}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
        <ClashPanel clashes={tt.analysis.clashes} counts={tt.analysis.counts} severityFilter={severity} onSeverityFilter={setSeverity} selected={clash} onSelect={pickClash} />
      </main>
    </div>
  );
}

const tab = (on: boolean) => `rounded px-2.5 py-1 text-sm ${on ? 'bg-slate-800 text-white' : 'border border-slate-300 bg-white hover:bg-slate-100'}`;

function Legend() {
  const chip = (cls: string, label: string) => (
    <span className="flex items-center gap-1">
      <span className={`inline-block h-3 w-3 rounded border ${cls}`} /> {label}
    </span>
  );
  return (
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
      {chip('border-yellow-400 bg-yellow-100', 'External')}
      {chip('border-pink-300 bg-pink-100', 'Language')}
      {chip('border-violet-300 bg-violet-100', 'Toastmasters')}
      {chip('border-slate-300 bg-slate-100', 'Activity block')}
      <span>Outlines: red = critical, amber = warning, blue = advisory</span>
    </p>
  );
}
