"use client";

export function PlainEnglishGuide({
  title,
  analogy,
  points,
}: {
  title: string;
  analogy: string;
  points: Array<{ label: string; meaning: string }>;
}) {
  return (
    <details className="rounded-xl border border-indigo-800/40 bg-indigo-950/20 px-4 py-3 text-xs">
      <summary className="cursor-pointer font-semibold text-indigo-200 select-none">
        {title} — Simple Guide (Easy for Beginners)
      </summary>
      <p className="mt-2 leading-relaxed text-slate-200">{analogy}</p>
      <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {points.map((pt) => (
          <li key={pt.label} className="rounded-lg border border-slate-800 bg-slate-950/60 p-2">
            <span className="font-semibold text-indigo-300">{pt.label}: </span>
            <span className="text-slate-300">{pt.meaning}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
