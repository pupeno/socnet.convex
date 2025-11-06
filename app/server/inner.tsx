'use client';

export default function Home() {
  return (
    <div className="flex flex-col gap-4 bg-slate-200 dark:bg-slate-800 p-4 rounded-md">
      <h2 className="text-xl font-bold">Reactive client-loaded data (using server data during hydration)</h2>
      <p>Add your server-side preloaded data here.</p>
    </div>
  );
}
