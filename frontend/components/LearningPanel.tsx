"use client";

import { useState } from "react";
import { LESSONS, lessonState, type Lesson } from "@/lib/lessons";
import { Modal } from "@/components/FamilyModals";
import { GGIcon } from "@/components/GGIcon";

const badge = {
  done: ["Completed", "bg-[#6f8f7a] text-white"],
  open: ["Ready to start", "bg-[#c9a86a] text-ink"],
  locked: ["Locked", "bg-taupe/40 text-ink"],
} as const;

/**
 * The lessons and how far the child has got. With onComplete (the child's own login) passing a quiz completes a
 * lesson; without it (a parent looking) lessons can be read but not completed.
 */
export function LearningPanel({ done, onComplete }: { done: string[]; onComplete?: (lessonId: string) => Promise<void> }) {
  const [open, setOpen] = useState<Lesson | null>(null);
  const finished = LESSONS.filter((l) => done.includes(l.id)).length;
  const nextIndex = LESSONS.findIndex((l) => !done.includes(l.id));
  const next = nextIndex < 0 ? null : LESSONS[nextIndex];
  const percent = Math.round((finished / LESSONS.length) * 100);

  return (
    <section className="space-y-6">
      <h2 className="font-display text-3xl font-semibold">{next ? "Continue learning" : "You've finished every lesson!"}</h2>
      <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-[#d8c49a] bg-sand-soft p-6">
        <div className="min-w-0 flex-1 space-y-2">
          {next && (
            <>
              <p className="text-xs font-bold uppercase tracking-wider text-ink/60">
                Lesson {nextIndex + 1} of {LESSONS.length} · {next.minutes} min story
              </p>
              <p className="font-display text-3xl font-semibold">{next.title}</p>
              <p className="text-ink/70">{next.summary}</p>
            </>
          )}
          <p className="text-sm font-bold text-[#4f7a5e]">{percent}% completed</p>
          <div role="progressbar" aria-label="Lessons completed" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-2 max-w-md overflow-hidden rounded-full bg-ink/10">
            <div className="h-full rounded-full bg-[#6f8f7a]" style={{ width: `${percent}%` }} />
          </div>
          {next && (
            <button type="button" onClick={() => setOpen(next)} className="mt-2 rounded-full bg-brand px-6 py-2.5 font-semibold text-white hover:bg-brand-deep">
              {onComplete ? "Start lesson" : "Read lesson"} →
            </button>
          )}
        </div>
        <GGIcon name={next?.icon ?? "check"} badge className="h-32 w-32" />
      </div>

      <h3 className="text-sm font-bold uppercase tracking-[0.12em] text-ink/60">Learning modules</h3>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LESSONS.map((lesson, i) => {
          const state = lessonState(i, done);
          const locked = state === "locked" && !!onComplete;
          const [label, colour] = badge[state === "locked" && !onComplete ? "open" : state];
          return (
            <li key={lesson.id} className="flex flex-col gap-2 rounded-2xl border border-sand-deep bg-sand-soft/70 p-5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-bold">Lesson {i + 1}</p>
                {(onComplete || state === "done") && (
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${colour}`}>{label}</span>
                )}
              </div>
              <GGIcon name={lesson.icon} badge className="h-16 w-16" />
              <p className="font-display text-2xl">{lesson.title}</p>
              <p className="text-sm text-ink/70">
                {lesson.summary} ({lesson.minutes} min)
              </p>
              <button
                type="button"
                disabled={locked}
                onClick={() => setOpen(lesson)}
                className="mt-auto self-start rounded-full border-[1.5px] border-ink bg-white px-4 py-2 text-sm font-bold hover:bg-sand-soft disabled:opacity-40"
              >
                {state === "done" ? "Review lesson" : locked ? "Locked" : onComplete ? "Start" : "Read"}
              </button>
            </li>
          );
        })}
      </ul>
      {open && <LessonModal key={open.id} lesson={open} done={done.includes(open.id)} onComplete={onComplete} onClose={() => setOpen(null)} />}
    </section>
  );
}

function LessonModal({ lesson, done, onComplete, onClose }: { lesson: Lesson; done: boolean; onComplete?: (id: string) => Promise<void>; onClose: () => void }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allRight = lesson.quiz.every((q, i) => picked[i] === q.answer);

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      await onComplete!(lesson.id);
      onClose();
    } catch {
      setError("Couldn't save that just now. Please try again.");
      setBusy(false);
    }
  }

  return (
    <Modal title={lesson.title} onClose={onClose}>
      <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1">
        <div className="flex justify-center">
          <GGIcon name={lesson.icon} badge className="h-24 w-24" />
        </div>
        {lesson.story.map((p) => (
          <p key={p} className="text-lg">{p}</p>
        ))}
        <p className="rounded-2xl bg-kid-sun px-4 py-3">
          <b>Did you know?</b> {lesson.fact}
        </p>
        <p className="rounded-2xl bg-kid-mint px-4 py-3">
          <b>Try this:</b> {lesson.tryThis}
        </p>
        <h4 className="font-display text-2xl">Quiz time</h4>
        {lesson.quiz.map((q, i) => (
          <fieldset key={q.question} className="space-y-2 rounded-2xl bg-kid-sky/50 p-4">
            <legend className="sr-only">{q.question}</legend>
            <p className="font-bold">
              {i + 1}. {q.question}
            </p>
            {q.options.map((option, j) => (
              <label key={option} className="flex items-center gap-2">
                <input type="radio" name={`${lesson.id}-${i}`} checked={picked[i] === j} onChange={() => setPicked({ ...picked, [i]: j })} />
                {option}
              </label>
            ))}
            {picked[i] !== undefined && (
              <p role="status" className={`text-sm font-bold ${picked[i] === q.answer ? "text-[#2f6b45]" : "text-red-700"}`}>
                {picked[i] === q.answer ? `Yes! ${q.why}` : "Not quite. Try another one."}
              </p>
            )}
          </fieldset>
        ))}
        {error && <p role="alert" className="font-bold text-red-700">{error}</p>}
        {onComplete && !done && (
          <button type="button" onClick={finish} disabled={busy || !allRight} className="w-full rounded-full bg-brand py-3 font-semibold text-white disabled:opacity-40">
            {busy ? "Saving…" : allRight ? "Finish lesson" : "Answer every question to finish"}
          </button>
        )}
      </div>
    </Modal>
  );
}
