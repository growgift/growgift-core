import type { ReactNode } from "react";

const line = "border-[#c9a86a]";

/**
 * A family tree drawn sideways: the adults on the left and the children branching off to the right. On narrow screens
 * it stacks, with the trunk down the left.
 */
export function FamilyTreeLayout({ adults, branches }: { adults: ReactNode[]; branches: ReactNode[] }) {
  return (
    <div className="flex flex-col md:flex-row md:items-center">
      <ul className="space-y-2 md:w-80 md:shrink-0">
        {adults.map((adult, i) => (
          <li key={i}>{adult}</li>
        ))}
      </ul>
      {branches.length > 0 && (
        <>
          {/* From the adults across to the trunk. */}
          <span aria-hidden="true" className={`hidden w-6 shrink-0 border-t-2 md:block ${line}`} />
          <ul className="ml-4 min-w-0 md:ml-0">
            {branches.map((branch, i) => (
              <li key={i} className="relative pl-6 pt-2 md:w-[21.5rem] md:py-1">
                {/* The trunk runs from the first branch to the last (on narrow screens it starts under the adults). */}
                <span aria-hidden="true" className={`absolute left-0 top-0 border-l-2 md:hidden ${line} ${i === branches.length - 1 ? "h-8" : "h-full"}`} />
                {branches.length > 1 && (
                  <span aria-hidden="true" className={`absolute left-0 hidden border-l-2 md:block ${line} ${i === 0 ? "bottom-0 top-1/2" : i === branches.length - 1 ? "top-0 h-1/2" : "inset-y-0"}`} />
                )}
                <span aria-hidden="true" className={`absolute left-0 top-8 w-6 border-t-2 md:top-1/2 ${line}`} />
                {branch}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
