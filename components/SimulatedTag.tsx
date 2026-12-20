export default function SimulatedTag({ dark = false }: { dark?: boolean }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium tracking-wide ${dark ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"}`}>simulated</span>;
}
