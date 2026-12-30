"use client";

import { ErrorNote } from "@/components/ErrorNote";
import { useCallback, useEffect, useState } from "react";
import { api, type ChoreHistoryPage } from "@/lib/api";
import { ViewPhotoButton } from "@/components/ChorePhoto";

/**
 * Approved chores, newest first, ten to a page. With a childId it is the parent's view of that child; without,
 * the signed-in child's own. Change refreshKey to reload after something is approved.
 */
export function ChoreHistory({ childId, refreshKey }: { childId?: string; refreshKey?: string }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ChoreHistoryPage | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    api
      .choreHistory(page, childId)
      .then((d) => {
        setData(d);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [page, childId]);

  useEffect(load, [load, refreshKey]);

  if (failed) return <ErrorNote>Couldn&apos;t load the chore history.</ErrorNote>;
  if (!data || data.total === 0) return null;
  const pages = Math.ceil(data.total / data.pageSize);
  const pageButton = "rounded-full border-[1.5px] border-ink px-4 py-1.5 text-sm font-bold disabled:opacity-30 hover:bg-sand-soft";

  return (
    <details className="border-t border-ink/10 pt-3">
      <summary className="cursor-pointer text-base font-bold">
        Chore history ({data.total}) · ${data.totalEarned.toFixed(2)} earned
      </summary>
      <ul className="mt-2 divide-y divide-ink/10">
        {data.items.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-2">
            <div>
              <p className="text-base font-semibold">{c.title}</p>
              <p className="text-sm text-ink/60">
                Approved {new Date(c.approvedAtUtc).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}
              </p>
              {c.hasPhoto && <ViewPhotoButton taskId={c.id} title={c.title} />}
            </div>
            <span className="shrink-0 font-mono text-base">${c.reward.toFixed(2)}</span>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav aria-label="Chore history pages" className="mt-3 flex items-center justify-between gap-3">
          <button type="button" className={pageButton} disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>
            Previous
          </button>
          <span className="text-sm">
            Page {data.page} of {pages}
          </span>
          <button type="button" className={pageButton} disabled={data.page >= pages} onClick={() => setPage(data.page + 1)}>
            Next
          </button>
        </nav>
      )}
    </details>
  );
}
