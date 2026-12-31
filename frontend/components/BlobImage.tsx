"use client";

import { useEffect, useRef, useState } from "react";

/** A picture that has to be fetched with the sign-in token. It reloads when cacheKey changes. */
export function BlobImage({ load, cacheKey, alt, className }: { load: () => Promise<Blob>; cacheKey: string; alt: string; className: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const loader = useRef(load);
  loader.current = load;

  useEffect(() => {
    let made: string | null = null;
    let gone = false;
    loader
      .current()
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
  }, [cacheKey]);

  if (!url) return <span aria-hidden="true" className={`${className} block bg-sand-soft`} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className={className} />;
}
