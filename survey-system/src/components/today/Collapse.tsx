// A card leaving the list folds away. Overflow is clipped only while leaving, so menus can escape.
export function Collapse({ leaving, children }: { leaving: boolean; children: React.ReactNode }) {
  return (
    <div
      className={`grid transition-all duration-200 ease-out motion-reduce:transition-none ${
        leaving ? 'pointer-events-none grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'
      }`}
    >
      <div className={`min-h-0 min-w-0 ${leaving ? 'overflow-hidden' : ''}`}>{children}</div>
    </div>
  )
}
