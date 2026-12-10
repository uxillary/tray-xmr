export type EmberIconKind = 'workshop' | 'collection' | 'personalise' | 'spark' | 'foundry' | 'core' | 'check' | 'lock';

/** EA08's workshop, chest and crystal concepts, drawn on a quiet 24px grid.
 * Decorative only: the containing control supplies its own accessible name. */
export function EmberIcon({kind,className=''}:{kind:EmberIconKind;className?:string}) {
  return <svg className={`ember-icon ${className}`} viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {kind==='workshop'&&<><path d="M3 20h18M5 20V9l7-5 7 5v11M9 20v-6h6v6M5 10h14"/><path d="M11 8h2"/></>}
    {kind==='collection'&&<><path d="M3 10h18v10H3zM4 10V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3M3 14h7m4 0h7"/><path d="m12 11 2 3-2 3-2-3z"/></>}
    {kind==='personalise'&&<><path d="m14 4 6 6M3 21l5-1L21 7l-4-4L4 16zM4 16l4 4"/><path d="M3 5h5M5.5 2.5v5"/></>}
    {kind==='spark'&&<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/>}
    {kind==='foundry'&&<><path d="M3 20V10l6 3V8l6 4V4h4l2 16H3Z"/><path d="M7 17h1m4 0h1m4 0h1"/></>}
    {kind==='core'&&<><path d="m12 2 7 7-3 12H8L5 9zM5 9h14M12 2 9 9l3 12 3-12z"/></>}
    {kind==='check'&&<path d="m5 12 4 4L19 6"/>}
    {kind==='lock'&&<><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></>}
  </svg>;
}

export const MILESTONE_ICONS: readonly EmberIconKind[] = ['spark','workshop','foundry','core'];
