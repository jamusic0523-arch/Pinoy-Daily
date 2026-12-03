import Link from "next/link";

const tools = [
  {
    letter: "\u20B1",
    title: "Budget & gastos",
    body: "Set your monthly budget, record expenses, and keep track of where your money goes.",
    color: "#D1FAE5",
    iconColor: "#166534",
  },
  {
    letter: "\u2713",
    title: "To-do & habits",
    body: "Organize your daily tasks, build better routines, and maintain your streaks.",
    color: "#D1FAE5",
    iconColor: "#166534",
  },
  {
    letter: "\u26FD",
    title: "Gas & commute",
    body: "Track your fuel purchases and everyday transportation expenses.",
    color: "#D1FAE5",
    iconColor: "#166534",
  },
  {
    letter: "P",
    title: "PC & electricity",
    body: "Estimate computer power consumption and electricity costs.",
    color: "#DCEEFF",
    iconColor: "#2869A5",
  },
  {
    letter: "\u2197",
    title: "Map Guide",
    body: "Get helpful commuting information and understand your routes.",
    color: "#D1FAE5",
    iconColor: "#166534",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-paper text-ink">
      {/* Navigation */}
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-10">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-leaf text-sm font-black tracking-tight text-white shadow-lg">
            PD
          </span>
          <span className="text-lg font-extrabold tracking-tight">Pinoy Daily</span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/login"
            className="rounded-full px-4 py-2.5 text-sm font-semibold transition hover:bg-black/5"
          >
            Log in
          </Link>
          <Link
            href="/register"
            className="rounded-full bg-leaf px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:opacity-90 sm:px-5"
          >
            Sign up <span className="hidden sm:inline">free</span>
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto grid w-full max-w-7xl items-center gap-12 px-5 pb-20 pt-12 sm:px-8 sm:pb-28 sm:pt-16 lg:grid-cols-2 lg:gap-16 lg:px-10 lg:pt-20">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-700/15 bg-emerald-500/10 px-4 py-2 text-xs font-bold tracking-wide text-leaf">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            YOUR EVERYDAY COMPANION
          </div>

          <h1
            className="mt-7 text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl xl:text-7xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Make every day
            <span className="block text-leaf">a little easier.</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-8 text-muted sm:text-lg">
            Your budget, daily tasks, habits, commute expenses, and useful
            everyday tools Ã¢â‚¬â€ all in one simple place.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex min-h-14 items-center justify-center rounded-full bg-leaf px-8 text-base font-bold text-white shadow-xl shadow-emerald-900/15 transition hover:-translate-y-1 hover:opacity-90"
            >
              Get started for free <span className="ml-2">Ã¢â€ â€™</span>
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-14 items-center justify-center rounded-full border border-[var(--border)] px-8 text-base font-bold transition hover:bg-black/5"
            >
              I already have an account
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-muted">
            <span className="flex items-center gap-2">
              <span className="font-bold text-leaf">Ã¢Å“â€œ</span> Simple to use
            </span>
            <span className="flex items-center gap-2">
              <span className="font-bold text-leaf">Ã¢Å“â€œ</span> Made for everyday life
            </span>
          </div>
        </div>

        {/* Dashboard preview */}
        <div className="relative mx-auto w-full max-w-xl lg:ml-auto">
          <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-emerald-500/15 blur-3xl" />
          <div className="absolute -bottom-10 -left-10 h-48 w-48 rounded-full bg-sky-500/10 blur-3xl" />

          <div className="relative rounded-[2rem] border border-white/10 bg-[#14251F] p-4 shadow-2xl shadow-emerald-950/20 sm:p-6">
            <div className="flex items-center justify-between px-1 pb-5 text-white">
              <div>
                <p className="text-xs font-medium text-emerald-200">YOUR PERSONAL DASHBOARD</p>
                <h2 className="mt-1 text-xl font-bold">Good morning!</h2>
                <p className="mt-1 text-xs text-emerald-100/60">A fresh start, every day.</p>
              </div>
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-400/15 text-lg font-bold text-emerald-200">
                PD
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white p-4">
                <p className="text-xs font-semibold text-gray-500">MONTHLY BUDGET</p>
                <p className="mt-3 text-2xl font-black text-gray-900">Ã¢â€šÂ±8,500</p>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-100">
                  <div className="h-full w-[62%] rounded-full bg-emerald-600" />
                </div>
                <p className="mt-2 text-xs text-gray-500">Budget overview</p>
              </div>

              <div className="rounded-2xl bg-[#DDF4E8] p-4">
                <p className="text-xs font-semibold text-emerald-800">DAILY TASKS</p>
                <p className="mt-3 text-2xl font-black text-emerald-950">03</p>
                <p className="mt-2 text-xs text-emerald-800">Tasks to finish</p>
                <div className="mt-4 flex gap-1">
                  <span className="h-2 flex-1 rounded-full bg-emerald-700" />
                  <span className="h-2 flex-1 rounded-full bg-emerald-700" />
                  <span className="h-2 flex-1 rounded-full bg-emerald-700" />
                  <span className="h-2 flex-1 rounded-full bg-emerald-900/15" />
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-2xl bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-gray-900">Your daily checklist</p>
                <span className="text-xs font-semibold text-emerald-700">Today</span>
              </div>
              <div className="mt-4 space-y-3">
                {["Plan your day", "Review your expenses", "Build a better routine"].map((item, index) => (
                  <div key={item} className="flex items-center gap-3">
                    <span className={`grid h-5 w-5 place-items-center rounded-md text-xs font-bold ${index === 0 ? "bg-emerald-600 text-white" : "border border-gray-300 text-transparent"}`}>
                      Ã¢Å“â€œ
                    </span>
                    <span className={`text-sm ${index === 0 ? "text-gray-400 line-through" : "font-medium text-gray-800"}`}>
                      {item}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white">
              <div>
                <p className="text-xs text-emerald-100/60">ONE PLACE FOR YOUR DAY</p>
                <p className="mt-1 text-sm font-bold">Stay organized. Keep moving.</p>
              </div>
              <span className="text-2xl text-emerald-300">Ã¢Å“Â¦</span>
            </div>
          </div>

          <div className="absolute -bottom-5 -left-3 hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 shadow-xl sm:block">
            <p className="text-xs font-semibold text-muted">A little progress</p>
            <p className="mt-1 text-sm font-bold text-ink">Every day counts.</p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-y border-[var(--border)] bg-[var(--card)]/50 px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-extrabold tracking-[0.2em] text-leaf">WHAT YOU CAN DO</p>
            <h2
              className="mt-4 text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Everything you need,
              <span className="block text-leaf">all in one place.</span>
            </h2>
            <p className="mt-4 text-base leading-7 text-muted">
              Practical tools to help you manage the little things that make up your everyday life.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tools.map((tool) => (
              <article
                key={tool.title}
                className="group rounded-3xl border border-[var(--border)] bg-[var(--card)] p-6 transition duration-300 hover:-translate-y-1 hover:shadow-xl sm:p-7"
              >
                <div
                  className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-100 text-xl font-semibold text-emerald-800 transition group-hover:bg-emerald-700 group-hover:text-white"
                  style={{ backgroundColor: tool.color, color: tool.iconColor }}
                >
                  {tool.letter}
                </div>
                <h3 className="mt-6 text-xl font-bold tracking-tight">{tool.title}</h3>
                <p className="mt-3 text-sm leading-7 text-muted">{tool.body}</p>
                <div className="mt-5 text-sm font-bold text-leaf transition group-hover:translate-x-1">
                  Explore feature <span aria-hidden="true">Ã¢â€ â€™</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        <div className="mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-[#123D30] px-6 py-14 text-center text-white shadow-2xl shadow-emerald-950/10 sm:px-12 sm:py-20">
          <p className="text-xs font-bold tracking-[0.2em] text-emerald-200">START WITH TODAY</p>
          <h2
            className="mx-auto mt-4 max-w-2xl text-3xl font-black leading-tight sm:text-4xl lg:text-5xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Make room for the things that matter.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-emerald-100/75 sm:text-base">
            Take control of your everyday routine with Pinoy Daily. Start organizing one day at a time.
          </p>
          <Link
            href="/register"
            className="mt-8 inline-flex min-h-14 items-center justify-center rounded-full bg-white px-8 text-sm font-extrabold text-emerald-950 shadow-lg transition hover:-translate-y-1 hover:bg-emerald-50"
          >
            Create your free account <span className="ml-2">Ã¢â€ â€™</span>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--border)] px-5 py-7 sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-leaf text-xs font-black text-white">PD</span>
            <span className="text-sm font-bold">Pinoy Daily</span>
          </div>
          <p className="text-xs text-muted">Everyday tools for a simpler day.</p>
          <div className="flex gap-5 text-sm font-semibold">
            <Link href="/login" className="text-muted transition hover:text-leaf">Log in</Link>
            <Link href="/register" className="text-leaf transition hover:opacity-75">Sign up</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}