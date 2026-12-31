import type { ReactNode } from "react";

const line = "border-[#c9a86a]";

/**
 * A family tree: the adults side by side on top, a trunk down the middle, and a branch to each child. On narrow screens
 * it stacks, with the trunk down the left.
 */
export function FamilyTreeLayout({ adults, branches }: { adults: ReactNode[]; branches: ReactNode[] }) {
  return (
    <div aria-label="Family tree">
      <ul className="flex flex-col items-stretch gap-4 md:flex-row md:justify-center md:gap-0">
        {adults.map((adult, i) => (
          <li key={i} className="flex items-center">
            {/* The line joining partners. */}
            {i > 0 && <span aria-hidden="true" className={`hidden w-8 border-t-2 md:block ${line}`} />}
            <div className="w-full md:w-80">{adult}</div>
          </li>
        ))}
      </ul>
      {branches.length > 0 && (
        <>
          <div aria-hidden="true" className={`ml-4 h-6 border-l-2 md:mx-auto md:w-0 ${line}`} />
          <div className="md:overflow-x-auto md:pb-2">
            <ul className="ml-4 md:ml-0 md:flex md:w-max md:min-w-full md:justify-center">
              {branches.map((branch, i) => (
                <li key={i} className="relative pl-6 pb-4 md:w-80 md:px-3 md:pb-0 md:pt-6">
                  {/* Across: from this child towards the trunk. */}
                  <span aria-hidden="true" className={`absolute top-0 hidden border-t-2 md:block ${line} ${i === 0 ? "left-1/2" : "left-0"} ${i === branches.length - 1 ? "right-1/2" : "right-0"}`} />
                  <span aria-hidden="true" className={`absolute left-1/2 top-0 hidden h-6 border-l-2 md:block ${line}`} />
                  {/* The same, turned on its side, for narrow screens. */}
                  <span aria-hidden="true" className={`absolute left-0 top-0 border-l-2 md:hidden ${line} ${i === branches.length - 1 ? "h-10" : "h-full"}`} />
                  <span aria-hidden="true" className={`absolute left-0 top-10 w-6 border-t-2 md:hidden ${line}`} />
                  <div className="h-full">{branch}</div>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
