import { AlertOctagon, AlertTriangle, Info } from 'lucide-react';
import type { Clash, Severity } from '../domain/types';
import { RULE_LABEL, SEVERITY_LABEL, SEVERITY_ORDER } from './model';

const ICON = { critical: AlertOctagon, warning: AlertTriangle, advisory: Info };
const TONE: Record<Severity, string> = {
  critical: 'border-red-300 bg-red-50 text-red-900',
  warning: 'border-amber-300 bg-amber-50 text-amber-900',
  advisory: 'border-sky-300 bg-sky-50 text-sky-900',
};

interface Props {
  clashes: Clash[];
  counts: Record<Severity, number>;
  severityFilter: Severity | 'all';
  onSeverityFilter: (s: Severity | 'all') => void;
  selected: Clash | null;
  onSelect: (c: Clash) => void;
}

export default function ClashPanel({ clashes, counts, severityFilter, onSeverityFilter, selected, onSelect }: Props) {
  const shown = clashes.filter((c) => severityFilter === 'all' || c.severity === severityFilter);
  const groups = new Map<string, Clash[]>();
  for (const c of shown) {
    const k = `${c.severity}|${c.rule}`;
    const list = groups.get(k);
    if (list) list.push(c);
    else groups.set(k, [c]);
  }
  const ordered = [...groups.entries()].sort(
    (a, b) => SEVERITY_ORDER.indexOf(a[0].split('|')[0] as Severity) - SEVERITY_ORDER.indexOf(b[0].split('|')[0] as Severity),
  );
  return (
    <section aria-label="Clash panel" className="flex max-h-[32rem] min-h-0 min-w-0 flex-col rounded-lg border border-slate-300 bg-white lg:max-h-none">
      <div className="border-b border-slate-200 p-3">
        <h2 className="text-sm font-semibold">Clash panel</h2>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Filter by severity">
          <FilterButton active={severityFilter === 'all'} onClick={() => onSeverityFilter('all')}>
            All {clashes.length}
          </FilterButton>
          {SEVERITY_ORDER.map((s) => (
            <FilterButton key={s} active={severityFilter === s} onClick={() => onSeverityFilter(s)}>
              {SEVERITY_LABEL[s]} {counts[s]}
            </FilterButton>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {ordered.length === 0 && <p className="text-sm text-slate-600">No clashes in this view.</p>}
        {ordered.map(([key, list]) => {
          const [severity, rule] = key.split('|') as [Severity, string];
          const Icon = ICON[severity];
          return (
            <details key={key} className="mb-2" open={severity === 'critical'}>
              <summary className={`flex cursor-pointer items-center gap-2 rounded border px-2 py-1.5 text-sm font-medium ${TONE[severity]}`}>
                <Icon size={14} aria-hidden="true" />
                <span className="flex-1">{RULE_LABEL[rule] ?? rule}</span>
                <span className="text-xs">{SEVERITY_LABEL[severity]} · {list.length}</span>
              </summary>
              <ul className="mt-1 space-y-1">
                {list.map((c, i) => (
                  <li key={`${c.sessions.join()}-${i}`}>
                    <button
                      type="button"
                      onClick={() => onSelect(c)}
                      aria-pressed={selected === c}
                      className={`w-full rounded border px-2 py-1.5 text-left text-xs leading-snug hover:bg-slate-50 ${selected === c ? 'border-blue-500 bg-blue-50' : 'border-slate-200'}`}
                    >
                      <span className="font-semibold">{c.day}</span> · {c.message}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
    </section>
  );
}

function FilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-2.5 py-1 text-xs font-medium ${active ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-300 bg-white hover:bg-slate-100'}`}
    >
      {children}
    </button>
  );
}
