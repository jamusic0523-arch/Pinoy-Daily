import Link from "next/link";

const tools = [
  { title: "Budget & gastos", body: "Set a monthly budget, log expenses, and see where your money goes." },
  { title: "To-do & habits", body: "Organize daily tasks, build routines, and keep track of your habit streaks." },
  { title: "Gas & commute", body: "Estimate fuel expenses and plan your regular travel costs." },
  { title: "PC & electricity", body: "Estimate computer power consumption and electricity expenses." },
  { title: "Map Guide", body: "Find helpful commuting information and route guidance." },
];

export default function Home() {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col px-4 py-8">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-leaf font-bold text-white">PD</span>
          <strong>Pinoy Daily</strong>
        </div>
        <div className="flex gap-2">
          <Link href="/login" className="btn btn-ghost">Log in</Link>
          <Link href="/register" className="btn btn-primary">Create account</Link>
        </div>
      </header>

      <section className="mt-16 max-w-2xl">
        <p className="text-sm font-semibold tracking-[0.18em] text-leaf">PARA SA ARAW-ARAW</p>
        <h1 className="mt-3 text-5xl leading-[1.05] text-ink sm:text-6xl" style={{ fontFamily: "var(--font-display)" }}>
          Everyday tools for a simpler, more organized day.
        </h1>
        <p className="mt-5 text-lg text-muted">
          Manage your budget, organize tasks, build habits, estimate everyday costs, and find helpful commute information — all in one place.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/register" className="btn btn-primary">Get started for free</Link>
          <Link href="/login" className="btn btn-ghost">I already have an account</Link>
        </div>
      </section>

      <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((tool) => (
          <article key={tool.title} className="card p-6">
            <h2 className="text-2xl" style={{ fontFamily: "var(--font-display)" }}>{tool.title}</h2>
            <p className="mt-3 text-muted">{tool.body}</p>
          </article>
        ))}
      </section>
    </div>
  );
}