"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { initialsFor } from "@/lib/initials";

/** A family member's picture in a circle, or their initials until they have one. */
export function Avatar({
  personId,
  name,
  version,
  className = "h-12 w-12 text-sm",
  fallback,
}: {
  personId: string;
  name: string;
  /** Changes when the picture does; null when there is none. */
  version: number | null;
  className?: string;
  fallback?: React.ReactNode;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (version === null) return;
    let made: string | null = null;
    let gone = false;
    api
      .personPhoto(personId)
      .then((blob) => {
        if (gone) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      })
      .catch(() => {});
    return () => {
      gone = true;
      if (made) URL.revokeObjectURL(made);
      setUrl(null);
    };
  }, [personId, version]);

  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={name} className={`${className} shrink-0 rounded-full object-cover border-[1.5px] border-ink`} />;
  }
  if (fallback) return <>{fallback}</>;
  return (
    <span aria-hidden="true" className={`${className} shrink-0 inline-flex items-center justify-center rounded-full bg-sand border-[1.5px] border-ink font-bold`}>
      {initialsFor(name.includes("@") ? null : name, name)}
    </span>
  );
}
