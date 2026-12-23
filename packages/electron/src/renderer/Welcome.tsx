import { MagnifyingGlass, RefreshClockwise } from "@nebutra/icons";
import { Button, EmptyState } from "./ui/controls";

export function StudioMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" fill="currentColor" aria-hidden="true">
      <path d="M14 1 28 8.5 14 16 0 8.5zM0 14l3.4-1.8L14 17.9l10.6-5.7L28 14l-14 7.5zM0 19.5l3.4-1.8L14 23.4l10.6-5.7 3.4 1.8L14 27z" />
    </svg>
  );
}

function ThreadLayers() {
  return (
    <div className="welcome-art" aria-hidden="true">
      <svg
        aria-hidden="true"
        width="336"
        height="184"
        viewBox="0 0 336 184"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <defs>
          <path id="layer" d="M164 22q4-2 8 0l64 34q5 3 0 6l-64 34q-4 2-8 0l-64-34q-5-3 0-6Z" />
          <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse">
            <path d="m0 4 4-4" stroke="var(--ds-gray-400)" />
          </pattern>
        </defs>
        <g stroke="var(--ds-gray-500)" strokeDasharray="2 4">
          <path d="m59 39 212 113M67 152 277 40M97 59v64m142-64v64M168 7v161" />
        </g>
        <g stroke="var(--ds-gray-600)">
          {[
            [57, 38],
            [279, 38],
            [65, 153],
            [273, 153],
          ].map(([x, y]) => (
            <path key={x} transform={`translate(${x} ${y})`} d="M-4 0h8M0 -4v8" />
          ))}
        </g>
        <use href="#layer" y="68" fill="url(#hatch)" />
        <use href="#layer" y="60" fill="var(--ds-gray-100)" stroke="var(--ds-gray-600)" />
        <use href="#layer" y="56" fill="var(--surface)" stroke="var(--ds-gray-600)" />
        <use href="#layer" y="32" fill="var(--ds-blue-400)" stroke="var(--ds-blue-700)" />
        <use href="#layer" y="28" fill="var(--ds-blue-200)" stroke="var(--ds-blue-700)" />
        <use href="#layer" y="4" fill="var(--ds-gray-200)" stroke="var(--ds-gray-800)" />
        <use href="#layer" fill="var(--surface)" stroke="var(--ds-gray-900)" />
        <g
          transform="matrix(.92 .49 -.92 .49 168 32)"
          strokeWidth="3.5"
          stroke="var(--ds-gray-500)"
        >
          <circle cx="6" cy="9" r="5" fill="var(--ds-blue-700)" stroke="none" />
          <path d="M18 9h32" stroke="var(--fg)" />
          <path d="M4 24h46M4 34h46M4 44h26" />
        </g>
      </svg>
    </div>
  );
}

export function Welcome({
  search,
  empty,
  refresh,
  offline,
}: {
  search: () => void;
  empty: boolean;
  refresh: () => void;
  offline: boolean;
}) {
  return (
    <div id="emptyEditor">
      <EmptyState
        icon={<ThreadLayers />}
        title={empty ? "No threads yet" : "Open a thread"}
        description={
          empty
            ? "Start a conversation in Codex, then refresh to see it here."
            : offline
              ? "Choose an idle Codex thread to edit its local history."
              : "Select a Codex thread to inspect its context, preview edits, and manage backups."
        }
      >
        {empty ? (
          <Button onClick={refresh}>
            <RefreshClockwise />
            Refresh threads
          </Button>
        ) : (
          <Button variant="primary" onClick={search}>
            <MagnifyingGlass />
            Search threads<kbd>⌘ K</kbd>
          </Button>
        )}
      </EmptyState>
    </div>
  );
}
