import { ArrowRight, Landmark, PiggyBank, ReceiptText, WalletCards } from "lucide-react";
import { Link } from "react-router-dom";

const highlights = [
  {
    icon: <Landmark size={22} aria-hidden="true" />,
    tone: "bg-emerald-100 text-emerald-800",
    title: "Accounts & transactions",
    description: "See what came in, what went out, and where your balance stands.",
  },
  {
    icon: <PiggyBank size={22} aria-hidden="true" />,
    tone: "bg-amber-100 text-amber-800",
    title: "Budgets & recurring expenses",
    description: "Check monthly spending against your limits and see upcoming payments.",
  },
  {
    icon: <ReceiptText size={22} aria-hidden="true" />,
    tone: "bg-sky-100 text-sky-800",
    title: "Receipts & insights",
    description: "Review AI-extracted receipt details before they become transactions.",
  },
];

export const LandingPage = () => (
  <div className="min-h-screen bg-white text-slate-950">
    <header className="border-b border-slate-200 bg-white">
      <nav aria-label="Main" className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link to="/" className="inline-flex min-w-0 items-center gap-2 font-semibold">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-emerald-900 text-white">
            <WalletCards size={19} aria-hidden="true" />
          </span>
          MoneyLens
        </Link>
        <Link to="/login" className="inline-flex min-h-10 shrink-0 items-center rounded-lg border border-slate-200 px-4 text-sm font-semibold transition hover:bg-slate-50">
          Sign in
        </Link>
      </nav>
    </header>

    <main>
      <section aria-labelledby="landing-title" className="relative isolate flex min-h-96 items-center overflow-hidden bg-slate-950 text-white sm:min-h-[28rem]">
        <img src="/login_image-4.jpg" alt="" fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover object-[65%_center]" />
        <div className="absolute inset-0 -z-10 bg-slate-950/75 sm:bg-transparent sm:bg-linear-to-r sm:from-slate-950 sm:via-slate-950/85 sm:to-slate-950/20" />
        <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
          <p className="text-sm font-semibold text-emerald-200">Personal finance workspace</p>
          <h1 id="landing-title" className="mt-3 text-5xl font-semibold sm:text-7xl">MoneyLens</h1>
          <p className="mt-4 max-w-md text-base leading-7 text-slate-100 sm:text-lg">
            See where your money goes. Track balances, review receipts, and plan the month ahead in one place.
          </p>
          <Link to="/register" className="mt-7 inline-flex min-h-11 items-center rounded-lg bg-emerald-200 px-4 text-sm font-semibold transition hover:bg-emerald-100">
            <span className="inline-flex items-center gap-2 text-emerald-950">
              Create an account <ArrowRight size={17} aria-hidden="true" />
            </span>
          </Link>
        </div>
      </section>

      <section aria-labelledby="workspace-title" className="border-b border-emerald-100 bg-emerald-50/40">
        <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-11">
          <h2 id="workspace-title" className="text-2xl font-semibold">Your money workspace</h2>
          <div className="mt-5 grid gap-6 md:grid-cols-3">
            {highlights.map(({ icon, tone, title, description }) => (
              <article key={title} className="flex min-w-0 items-start gap-3">
                <div className={`grid size-10 shrink-0 place-items-center rounded-lg ${tone}`}>{icon}</div>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>

    <footer className="mx-auto max-w-6xl px-5 py-6 text-sm text-slate-600 sm:px-8">
      MoneyLens
    </footer>
  </div>
);
