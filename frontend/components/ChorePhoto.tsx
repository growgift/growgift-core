"use client";

import { ErrorNote } from "@/components/ErrorNote";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { GGIcon } from "@/components/GGIcon";
import { Modal } from "@/components/FamilyModals";

/** "View photo" for a chore; the picture is only fetched when asked for. */
export function ViewPhotoButton({ taskId, title }: { taskId: string; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-sm font-bold text-bronze hover:underline">
        <GGIcon name="eye" /> View photo
      </button>
      {open && <PhotoModal taskId={taskId} title={title} onClose={() => setOpen(false)} />}
    </>
  );
}

function PhotoModal({ taskId, title, onClose }: { taskId: string; title: string; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl: string | null = null;
    let closed = false;
    api
      .chorePhoto(taskId)
      .then((blob) => {
        if (closed) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => !closed && setFailed(true));
    return () => {
      closed = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [taskId]);

  return (
    <Modal title={title} onClose={onClose}>
      {failed ? (
        <ErrorNote>Couldn&apos;t load that photo.</ErrorNote>
      ) : url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`Photo for ${title}`} className="max-h-[70vh] w-full rounded-xl object-contain" />
      ) : (
        <p className="text-sm text-ink/60">Loading photo…</p>
      )}
    </Modal>
  );
}
