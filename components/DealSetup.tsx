"use client";

import { useRef, useState } from "react";
import { Check, LockKeyhole, Sparkles, X } from "lucide-react";
import { mockCall } from "@/lib/api";
import { useContextStore } from "@/lib/store";
import { emphasisWeights, type Emphasis } from "@/lib/scoring";
import { prepareDeal, type DealDraft } from "@/lib/deals";
import { avoidOptions, industries, moodOptions, momentOptions, safetyCeiling, fallbackRuleDraft, validateRuleDraft, splitKeywords, topicOptions, validateRules, type Rules } from "@/lib/dealRules";
import { buildPipeline } from "@/lib/pipeline";
import { contentPresets, initialContextCache } from "@/lib/simulatorData";
import type { Deal } from "@/lib/data";
import SimulatedTag from "./SimulatedTag";

function Chips({ label, options, values, onChange, disabled = false }: { label: string; options: readonly string[]; values: string[]; onChange: (values: string[]) => void; disabled?: boolean }) {
  return <fieldset><legend className="mb-2 text-xs font-semibold text-slate-600">{label}</legend><div className="flex flex-wrap gap-1.5">{options.map(value => <button key={value} type="button" aria-pressed={values.includes(value)} disabled={disabled} onClick={() => onChange(values.includes(value) ? values.filter(item => item !== value) : [...values, value])} className={`inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] ${values.includes(value) ? "border-indigo-200 bg-indigo-50 font-semibold text-indigo-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>{values.includes(value) && <Check size={11} aria-hidden />}{value.replaceAll("_", " ")}</button>)}</div></fieldset>;
}

export default function DealSetup() {
  const store = useContextStore();
  const [buyer, setBuyer] = useState("FreshCart");
  const [industry, setIndustry] = useState("Grocery");
  const [topics, setTopics] = useState(["sports", "cricket"]);
  const [moments, setMoments] = useState(["rainy_evening", "live_match"]);
  const [safety, setSafety] = useState<"Strict" | "Moderate">("Strict");
  const [emphasis, setEmphasis] = useState<Emphasis>("Balanced");
  const [floor, setFloor] = useState("1.50");
  const [brief, setBrief] = useState("Avoid alcohol, violence and negative news.");
  const [rules, setRules] = useState<Rules>({ avoid: [], avoidMoods: [], maxRisk: 0.15 });
  const [generated, setGenerated] = useState(false);
  const [approved, setApproved] = useState(false);
  const [source, setSource] = useState("");
  const [model, setModel] = useState<string | null>(null);
  const [editing,setEditing]=useState(false);
  const [draftReason,setDraftReason]=useState("");
  const [loading, setLoading] = useState(false);
  const [include, setInclude] = useState("");
  const [exclude, setExclude] = useState("");
  const [created, setCreated] = useState<Deal | null>(null);
  const [error, setError] = useState("");
  const createLock = useRef(false);
  const known = store.brands.find(brand => brand.name.toLowerCase() === buyer.trim().toLowerCase());
  const ceiling = Math.min(known?.maxRisk ?? 1, safetyCeiling(industry, safety));
  const effectiveRules = { ...rules, maxRisk: Math.min(ceiling, rules.maxRisk) };
  const draft: DealDraft = { emphasis, ...effectiveRules, buyer, industry, wantedTopics: topics, wantedMoments: moments, safetyLevel: safety, floorPrice: Number(floor), includeKeywords: splitKeywords(include), excludeKeywords: splitKeywords(exclude), rulesApproved: approved };
  function dirty() { setApproved(false); setCreated(null); setError(""); createLock.current = false; }
  function editRules(next: Rules) { dirty(); setRules(next); }
  async function generate() {
    if (loading || !brief.trim()) return;
    dirty(); setLoading(true); setGenerated(false);
    const request = { description: brief.trim() };
    const start = performance.now();
    try {
      const response = await fetch("/api/rules", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request), signal: AbortSignal.timeout(10000) });
      const data = await response.json();
      store.recordApiCall(mockCall("POST", "/api/rules", request, data, response.status, Math.round(performance.now() - start)));
      const generated = validateRuleDraft(data);
      if(!response.ok || !generated || data.error)throw new Error("AI unavailable");
      const validated=validateRules({avoid:generated.notFor,avoidMoods:generated.blockedTones,blockedRisk:generated.blockedRisk,maxRisk:ceiling},ceiling);
      if(!validated)throw new Error("Invalid rule draft");
      setRules(validated);setGenerated(true);setEditing(false);setDraftReason(generated.reason);setSource(data.source==="gemini"?"gemini":"fallback");setModel(typeof data.model==="string"?data.model:null);
    } catch {
      const fallback=fallbackRuleDraft(brief);
      store.recordApiCall(mockCall("POST", "/api/rules", request, { ...fallback, source:"simulated" }, 503, Math.round(performance.now() - start)));
      setRules({avoid:fallback.notFor,avoidMoods:fallback.blockedTones,blockedRisk:fallback.blockedRisk,maxRisk:ceiling});setGenerated(true);setEditing(false);setDraftReason(fallback.reason);setSource("fallback");setModel(null);
    } finally { setLoading(false); }
  }
  const previewDraft = prepareDeal({ ...draft, ...(!approved?{avoid:[],avoidMoods:[],blockedRisk:[],maxRisk:ceiling}:{}), buyer: buyer.trim() || "Preview buyer", floorPrice: Math.max(0.01, Number(floor) || 1), rulesApproved: true }, store.brands, []);
  const preview = contentPresets.map(content => {
    if (!previewDraft) return { content, allowed: false, reason: "Deal: complete buyer details" };
    const plan = buildPipeline({ inputs: { ...store.simulatorInputs, channel: content.channel, contentId: content.id }, cache: { ...initialContextCache(), ...store.cache }, brands: [...store.brands.filter(brand => brand.id !== previewDraft.brand.id), previewDraft.brand], deals: [previewDraft.deal], publisherControls: store.publisherControls, mode: "enhanced", integrationToggles: store.integrationToggles });
    const result = plan.decision.suitability.find(item => item.dealId === previewDraft.deal.id);
    return { content, allowed: result?.allowed ?? false, reason: result?.reason.replace(/^Deal rule:/, "Deal:") ?? "Platform: layer bypassed" };
  });
  const curated = store.deals.filter(deal => deal.curated);
  return <div className="min-w-0 w-full space-y-5">
    <form className="card space-y-5" onSubmit={event => {
      event.preventDefault();
      if (!approved || !generated || loading || createLock.current) return;
      createLock.current = true;
      const deal = store.createDeal(draft);
      if (!deal) { createLock.current = false; setError("Check buyer, topics and floor price."); return; }
      setCreated(deal);
      store.recordApiCall(mockCall("POST", "/deals", draft, { deal, buyer: buyer.trim(), status: "Ready — activate this Deal ID in your DSP" }, 201, 35));
    }}>
      <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold">Curated deal setup (sell-side)</h2><SimulatedTag /></div>
      <p className="text-xs text-slate-600">Set which pages and moments are included in this deal; the buyer targets the Deal ID in their DSP.</p>
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Buyer / brand<input className="field mt-2" required maxLength={80} disabled={loading} value={buyer} onChange={event => { dirty(); setBuyer(event.target.value); const brand = store.brands.find(item => item.name.toLowerCase() === event.target.value.trim().toLowerCase()); if (brand) setIndustry(brand.industry); }} /></label><label className="text-xs font-semibold text-slate-600">Industry<select className="field mt-2" value={industry} disabled={loading} onChange={event => { dirty(); setGenerated(false); setIndustry(event.target.value); }}>{industries.map(value => <option key={value} value={value}>{value}</option>)}</select></label></div>
      {known && known.industry !== industry && <p role="alert" className="text-xs text-amber-900">This buyer is registered as {known.industry}. Use a new buyer name for a different industry.</p>}
      <Chips label="Target topics · any match" options={topicOptions} values={topics} disabled={loading} onChange={values => { dirty(); setTopics(values); }} />
      <Chips label="Wanted moments · any selected" options={momentOptions.filter(value => ["rainy_evening", "live_match", "celebration", "festival", "weekend_cooking"].includes(value))} values={moments} disabled={loading} onChange={values => { dirty(); setMoments(values); }} />
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Safety level<select className="field mt-2" value={safety} disabled={loading} onChange={event => { dirty(); setGenerated(false); setSafety(event.target.value as "Strict" | "Moderate"); }}>{["Strict", "Moderate"].map(value => <option key={value}>{value}</option>)}</select></label><label className="text-xs font-semibold text-slate-600">Floor price · USD CPM <SimulatedTag /><input className="field mt-2" type="number" required min="0.01" max="1000" step="0.01" value={floor} disabled={loading} onChange={event => { setCreated(null); createLock.current = false; setFloor(event.target.value); }} /></label></div>
      <label className="block text-xs font-semibold text-slate-600">Emphasis<select className="field mt-2" value={emphasis} disabled={loading} onChange={event => { dirty(); setEmphasis(event.target.value as Emphasis); }}>{(Object.keys(emphasisWeights) as Emphasis[]).map(value => <option key={value} value={value}>{value} (Topic {emphasisWeights[value].topic} / Tone {emphasisWeights[value].tone} / Moment {emphasisWeights[value].moment})</option>)}</select></label>
      <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"><label className="block text-xs font-semibold text-slate-600">What doesn’t suit your brand? · Deal exclusions<textarea className="field mt-2" placeholder="Avoid alcohol, violence and negative news." rows={3} required maxLength={2000} disabled={loading} value={brief} onChange={event => { dirty(); setGenerated(false); setBrief(event.target.value); }} /></label><button type="button" className="btn-secondary" onClick={generate} disabled={loading || !brief.trim()}><Sparkles size={14} aria-hidden />{loading ? "Generating…" : "Generate rules"}</button>
        {generated && <div className="space-y-4 border-t border-slate-200 pt-3"><div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600"><span className="rounded-full bg-indigo-50 px-2 py-1 font-semibold text-indigo-800">{source==="gemini"?`Drafted by AI · ${model}`:"Rule draft: fallback (AI unavailable)"}</span><span>{approved?"Approved by: buyer (simulated)":"Human approval required"}</span></div><p className="text-xs text-slate-600">{draftReason}</p><div className="flex flex-wrap gap-1.5">{effectiveRules.avoid.map(tag => <button type="button" key={tag} className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-800" disabled={!editing} aria-label={`Remove avoid rule ${tag}`} onClick={() => editRules({ ...rules, avoid: rules.avoid.filter(item => item !== tag) })}>{tag.replaceAll("_", " ")}<X size={12} aria-hidden /></button>)}</div><label className="block text-xs font-semibold text-slate-600">Add avoid rule<select className="field mt-1" value="" disabled={!editing} onChange={event => editRules({ ...rules, avoid: [...new Set([...rules.avoid, event.target.value])] })}><option value="" disabled>Choose a rule</option>{avoidOptions.filter(tag => !rules.avoid.includes(tag)).map(tag => <option key={tag} value={tag}>{tag.replaceAll("_", " ")}</option>)}</select></label><Chips label="Blocked tones" disabled={!editing} options={moodOptions} values={rules.avoidMoods} onChange={values => editRules({ ...rules, avoidMoods: values })} /><Chips label="Blocked risk" options={["Safe","Sensitive","Unsafe"]} values={rules.blockedRisk??[]} disabled={!editing} onChange={values=>editRules({...rules,blockedRisk:values})}/><label className="block text-xs font-semibold text-slate-600">Maximum risk · ceiling {ceiling} <SimulatedTag /><input className="field mt-1" type="number" min="0" max={ceiling} step="0.01" required disabled={!editing} value={effectiveRules.maxRisk} onChange={event => editRules({ ...rules, maxRisk: Math.max(0, Math.min(ceiling, Number(event.target.value))) })} /></label><button type="button" className="btn-secondary" disabled={approved} onClick={() => { setApproved(true);setEditing(false); store.addChange("Deal rules approved", buyer); store.recordApiCall(mockCall("POST", "/deals/rules/approve", effectiveRules, { approved: true, humanApproved: true }, 200, 20)); }}>{approved ? <><Check size={14} aria-hidden />Rules approved</> : "Approve rules"}</button><button type="button" className="btn-secondary ml-2" onClick={()=>{dirty();setEditing(true);}}>Edit</button></div>}
      </section>
    <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white" aria-label="Deal eligibility preview"><div className="flex flex-wrap items-center justify-between gap-2 p-5"><div><h3 className="text-sm font-bold">Placement preview · approved rules</h3><p className="mt-1 text-[11px] text-slate-600">{!approved&&"Draft exclusions do not apply until approved · "}{store.simulatorInputs.moment.city} · {store.simulatorInputs.moment.weather} · {store.simulatorInputs.moment.time}</p></div><SimulatedTag /></div><div className="overflow-x-auto" tabIndex={0}><table className="w-full min-w-[560px] text-left text-xs"><thead className="bg-slate-50 text-slate-600"><tr>{["Web page", "Eligibility", "Layer reason"].map(label => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{preview.map(({ content, allowed, reason }) => <tr key={content.id} className="border-t border-slate-100"><td className="max-w-56 px-4 py-3 font-medium">{content.title}</td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${allowed ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{allowed ? "Allowed" : "Blocked"}</span></td><td className="px-4 py-3 text-slate-600">{reason}</td></tr>)}</tbody></table></div></section>
      <details><summary className="cursor-pointer text-xs font-semibold text-slate-600">Advanced: include/exclude keywords</summary><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Include keywords<input className="field mt-1" maxLength={240} value={include} disabled={loading} placeholder="Any match · comma separated" onChange={event => { dirty(); setInclude(event.target.value); }} /></label><label className="text-xs font-semibold text-slate-600">Exclude keywords<input className="field mt-1" maxLength={240} value={exclude} disabled={loading} placeholder="Any match · comma separated" onChange={event => { dirty(); setExclude(event.target.value); }} /></label></div></details>
      {error && <p role="alert" className="text-xs font-semibold text-red-800">{error}</p>}
      <div className="flex flex-wrap items-center gap-3"><button type="submit" className="btn-primary" disabled={!approved || !generated || loading || !topics.length || Boolean(created) || Boolean(known && known.industry !== industry)}>Create deal</button>{!approved && <span className="text-[11px] text-slate-600">Approve rules before creating</span>}{created && <span role="status" className="text-xs font-semibold text-emerald-800">Deal created</span>}</div>
    </form>
    {curated.length > 0 && <section className="space-y-3" aria-label="Created deals"><h3 className="text-sm font-bold">Created deals</h3>{curated.map(deal => <article key={deal.id} className={`card space-y-3 ${created?.id === deal.id ? "!border-indigo-300" : ""}`}><div className="flex items-start justify-between gap-3"><p className="break-all font-mono text-xs font-bold text-indigo-800">{deal.id}</p><button type="button" className="btn-secondary btn-compact" aria-label={`Delete ${deal.id}`} onClick={() => { store.deleteDeal(deal.id); if (created?.id === deal.id) { setCreated(null); createLock.current = false; } }}>Delete</button></div><dl className="grid gap-3 text-xs sm:grid-cols-2"><div><dt className="text-slate-600">Buyer</dt><dd className="mt-1 font-semibold">{store.brands.find(brand => brand.id === deal.brandId)?.name}</dd><dt className="mt-3 text-slate-600">Industry</dt><dd>{store.brands.find(brand => brand.id === deal.brandId)?.industry}</dd></div><div><dt className="text-slate-600">Floor price <SimulatedTag /></dt><dd className="mt-1 font-mono font-semibold">${deal.floorPrice.toFixed(2)} CPM</dd></div><div><dt className="text-slate-600">Rules · approved</dt><dd className="mt-1">{[...deal.avoid, ...deal.avoidMoods.map(mood => `blockedTones ${mood}`),...(deal.blockedRisk??[]).map(risk=>`blockedRisk ${risk}`), `risk ≤ ${deal.maxRisk}`].join(" · ")}</dd></div><div><dt className="text-slate-600">Emphasis</dt><dd className="mt-1">{deal.emphasis}</dd><dt className="mt-3 text-slate-600">Moments</dt><dd className="mt-1">{deal.wantedMoments.join(" · ") || "None required"}</dd></div></dl><p role="status" className="rounded-lg bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">Ready — activate this Deal ID in your DSP</p><details className="border-t border-slate-100 pt-3"><summary className="cursor-pointer text-xs font-semibold text-indigo-700">View deal JSON</summary><pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-50 p-3 font-mono text-[11px] text-slate-700">{JSON.stringify({ ...deal, buyer: store.brands.find(brand => brand.id === deal.brandId)?.name, industry: store.brands.find(brand => brand.id === deal.brandId)?.industry }, null, 2)}</pre></details></article>)}</section>}
    <section className="card space-y-3" aria-label="Locked policy layers"><h3 className="text-sm font-bold">Locked policy layers</h3>{[{ title: "Layer 1 · Platform", text: "Unsafe: no monetisation · EU sensitive: withheld · low quality: no premium labels" }, { title: "Layer 2 · Industry", text: /Alcohol|Energy drink/.test(industry) ? "Alcohol and junk food: no kids/health" : industry === "Airline" ? "No accident or crash placements" : "Platform and industry ceilings always apply" }].map(item => <div key={item.title} className="rounded-lg bg-slate-100 p-3"><h4 className="flex items-center gap-2 text-xs font-bold"><LockKeyhole size={13} aria-hidden />{item.title}</h4><p className="mt-2 text-[11px] text-slate-600">{item.text}</p></div>)}{known && <p className="text-[11px] text-slate-600">Existing brand restrictions stay locked.</p>}<p className="text-[11px] font-semibold text-indigo-800">Brands can only be stricter</p></section>


  </div>;
}
