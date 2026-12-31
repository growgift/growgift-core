"use client";

import { useState } from "react";
import { LESSONS, lessonState, type Lesson } from "@/lib/lessons";
import { Modal } from "@/components/FamilyModals";
import { GGIcon } from "@/components/GGIcon";

/**
 * The lessons and how far the child has got. With onComplete (the child's own login) passing a quiz completes a
 * lesson; without it (a parent looking) lessons can be read but not completed.
 */
export function LearningPanel({ done, onComplete }: { done: string[]; onComplete?: (lessonId: string) => Promise<void> }) {
  const [open, setOpen] = useState<Lesson | null>(null);
  const finished = LESSONS.filter((l) => done.includes(l.id)).length;

  return (
    <section className="space-y-4">
      <div className="ticket p-5 space-y-2">
        <p className="font-bold">
          {finished} of {LESSONS.length} lessons completed
        </p>
        <div role="progressbar" aria-label="Lessons completed" aria-valuemin={0} aria-valuemax={LESSONS.length} aria-valuenow={finished} className="h-2 overflow-hidden rounded-full bg-ink/10">
          <div className="h-full rounded-full bg-brand" style={{ width: `${(finished / LESSONS.length) * 100}%` }} />
        </div>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LESSONS.map((lesson, i) => {
          const state = lessonState(i, done);
          const locked = state === "locked" && !!onComplete;
          return (
            <li key={lesson.id} className="rounded-2xl border-[1.5px] border-ink/20 bg-white p-5 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-ink/60">
                Lesson {i + 1} · {lesson.minutes} min
                {state === "done" ? " · Completed" : locked ? " · Locked" : ""}
              </p>
              <p className="font-display text-2xl">
                {state === "done" && <GGIcon name="check" />} {lesson.title}
              </p>
              <p className="text-sm text-ink/70">{lesson.summary}</p>
              <button
                type="button"
                disabled={locked}
                onClick={() => setOpen(lesson)}
                className="rounded-full border-[1.5px] border-ink px-4 py-2 text-sm font-bold hover:bg-sand-soft disabled:opacity-40"
              >
                {state === "done" ? "Read again" : locked ? "Locked" : onComplete ? "Start" : "Read"}
              </button>
            </li>
          );
        })}
      </ul>
      {open && <LessonModal lesson={open} done={done.includes(open.id)} onComplete={onComplete} onClose={() => setOpen(null)} />}
    </section>
  );
}

function LessonModal({ lesson, done, onComplete, onClose }: { lesson: Lesson; done: boolean; onComplete?: (id: string) => Promise<void>; onClose: () => void }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const quiz = !!onComplete && !done;

  async function check() {
    if (lesson.quiz.some((q, i) => picked[i] !== q.answer)) return setMessage("Not quite. Read it again and have another go.");
    setBusy(true);
    try {
      await onComplete!(lesson.id);
      onClose();
    } catch {
      setMessage("Couldn't save that just now. Please try again.");
      setBusy(false);
    }
  }

  return (
    <Modal title={lesson.title} onClose={onClose}>
      <div className="max-h-[65vh] space-y-4 overflow-y-auto">
        {lesson.story.map((p) => (
          <p key={p}>{p}</p>
        ))}
        {quiz &&
          lesson.quiz.map((q, i) => (
            <fieldset key={q.question} className="space-y-1">
              <legend className="font-bold">{q.question}</legend>
              {q.options.map((option, j) => (
                <label key={option} className="flex items-center gap-2 text-sm">
                  <input type="radio" name={`q${i}`} checked={picked[i] === j} onChange={() => (setPicked({ ...picked, [i]: j }), setMessage(null))} />
                  {option}
                </label>
              ))}
            </fieldset>
          ))}
        {message && <p role="alert" className="font-bold text-red-700">{message}</p>}
        {quiz && (
          <button type="button" onClick={check} disabled={busy || Object.keys(picked).length < lesson.quiz.length} className="w-full rounded-full bg-brand py-2.5 font-semibold text-white disabled:opacity-40">
            {busy ? "Saving…" : "Check my answers"}
          </button>
        )}
      </div>
    </Modal>
  );
}
