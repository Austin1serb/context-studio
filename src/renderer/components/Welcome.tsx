import { MagnifyingGlass } from "@nebutra/icons";
import { Button, EmptyState } from "../ui/controls";

export function StudioMark() {
  return <span className="studio-mark aspect-square flex-none bg-current" aria-hidden="true" />;
}

function ThreadLayers() {
  return (
    <div
      className="welcome-art relative mb-2 grid w-full max-w-130 place-items-center"
      aria-hidden="true"
    >
      <svg
        className="relative max-w-full"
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

export function Welcome({ search, empty }: { search: () => void; empty: boolean }) {
  return (
    <div id="emptyEditor" className="grid h-full min-h-0 place-items-center overflow-auto">
      <EmptyState
        icon={<ThreadLayers />}
        title={empty ? "No threads yet" : "Open a thread"}
        description={
          empty
            ? "Start a conversation in Codex and it will appear here."
            : "Choose a conversation to view and edit its current context."
        }
      >
        {!empty && (
          <Button variant="primary" onClick={search}>
            <MagnifyingGlass />
            Search threads<kbd className="ml-1.5 text-inherit shadow-none">⌘ K</kbd>
          </Button>
        )}
      </EmptyState>
    </div>
  );
}
