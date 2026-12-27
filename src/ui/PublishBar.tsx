import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { publishDecision } from '../domain/clash';
import type { Clash } from '../domain/types';

export default function PublishBar({ clashes }: { clashes: Clash[] }) {
  const [admin, setAdmin] = useState(false);
  const [reason, setReason] = useState('');
  const decision = publishDecision(clashes, { admin, reason });
  const critical = decision.blockedBy.length;

  if (critical === 0) {
    return (
      <div role="status" className="flex items-center gap-2 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-900">
        <CheckCircle2 size={16} aria-hidden="true" /> No critical clashes. This timetable can be published.
      </div>
    );
  }
  return (
    <div role="status" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="flex items-center gap-2 font-semibold">
          <ShieldAlert size={16} aria-hidden="true" />
          {decision.allowed ? 'Publishing allowed by administrator override' : `Publishing is blocked: ${critical} critical clash${critical === 1 ? '' : 'es'}`}
        </span>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={admin} onChange={(e) => setAdmin(e.target.checked)} /> I am an administrator
        </label>
        <input
          type="text"
          value={reason}
          disabled={!admin}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Written reason for override"
          aria-label="Reason for override"
          className="min-w-56 flex-1 rounded border border-red-300 bg-white px-2 py-1 text-slate-900 disabled:bg-red-100"
        />
        <button
          type="button"
          disabled={!decision.allowed}
          className="rounded bg-red-700 px-3 py-1 font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
          title="Publishing is not connected yet"
        >
          Publish
        </button>
      </div>
    </div>
  );
}
