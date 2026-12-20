"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Info, Pause, Play, RotateCcw, ShieldCheck } from "lucide-react";
import { tagCombinationKey } from "@/lib/data";
import { buildComparison, type ComparisonRun } from "@/lib/comparisonPipeline";
import { cities, weatherOptions, timeOptions, type MomentControls, contentPresets, resolveContent, testScenarios, type SimulatorInputs } from "@/lib/simulatorData";
import { useContextStore } from "@/lib/store";
import SimulatedTag from "./SimulatedTag";
import SimulatorPreview from "./SimulatorPreview";
import DataPipeline from "./DataPipeline";
import { collectSignals, precisionRows, type PrecisionRow } from "@/lib/signals";
import { mockCall } from "@/lib/api";
import SignalsCollected from "./SignalsCollected";
import PrecisionLadder from "./PrecisionLadder";
import ModeComparison from "./ModeComparison";
import DecisionResults from "./DecisionResults";
import IntegrationMap from "./IntegrationMap";
import IntegrationApiInspector from "./IntegrationApiInspector";
import ExtraSignals from "./ExtraSignals";
import ContextCardTools from "./ContextCardTools";
import AdCreative from "./AdCreative";
import { creativeFor, type CreativeFormat } from "@/lib/creatives";
import AIReadPanel from "./AIReadPanel";
import { fallbackReadResult,validatePageLabels,type PageReadResult,readResultToUnderstanding } from "@/lib/pageRead";
import TryOwn from "./TryOwn";
import LiveWeatherControl from "./LiveWeatherControl";
import AIBadge from "./AIBadge";
import { classify } from "@/lib/classify";
import { validateUnderstanding,type UnderstandingResult } from "@/lib/understanding";
import { liveInput } from "@/lib/liveInput";
import PublisherControls from "./PublisherControls";



export default function LiveSimulator() {
  const store = useContextStore();
  const { resetFailureModes } = store;
  useEffect(() => { resetFailureModes(); }, [resetFailureModes]);
  const inputs = store.simulatorInputs;
  const { channel, contentId, customText, moment } = inputs;
  const [shortcutId, setShortcutId] = useState("cricket-live");
  // Mount the editor only after opening it on the client, so writing extensions
  // cannot mutate a server-rendered textarea before React hydrates it.
  const [analysing, setAnalysing] = useState(false);
  const [aiResult,setAIResult]=useState<PageReadResult|null>(null);
  const [backgroundReading,setBackgroundReading]=useState(false);
  const backgroundStarted=useRef(false);
  const [aiError,setAIError]=useState<string>();
  const [ownPayload,setOwnPayload]=useState<{url:string}|{text:string}|null>(null);
  const readAbort=useRef<AbortController|null>(null),readGeneration=useRef(0);
  useEffect(()=>()=>{readGeneration.current++;readAbort.current?.abort();},[]);
  const [playing, setPlaying] = useState(false);
  const [revealed, setRevealed] = useState(0);
  const [run, setRun] = useState<ComparisonRun | null>(null);
  const plan = run?.enhanced ?? null;
  const revealedSteps = run?.frames.slice(0, revealed).reduce((sum, frame) => sum + frame.enhancedSteps.length + frame.deepSteps.length, 0) ?? 0;
  const impressionId = useRef("");
  const executionLock = useRef(false);
  const [clicked, setClicked] = useState(false);
  const [selectedRow, setSelectedRow] = useState<PrecisionRow | null>(null);
  const content = resolveContent(inputs);
  const previewContent=content.id==="live"&&aiResult?{...content,title:aiResult.headline,understanding:{...readResultToUnderstanding(aiResult),summary:aiResult.labels.reason}}:content;
  const customEmpty = contentId === "custom" && !customText.trim();

  const busy = playing || analysing;
  const finished = Boolean(run && revealed === run.frames.length);
  const hasContext = Boolean(plan && plan.steps.slice(0, revealedSteps).some(step => step.id === "fast-3"));
  function reset() { readGeneration.current++;readAbort.current?.abort();setAnalysing(false);setBackgroundReading(false);backgroundStarted.current=false;setAIResult(null);setAIError(undefined);setRun(null); setPlaying(false); setRevealed(0); setClicked(false); setSelectedRow(null); executionLock.current = false; }
  function updateInputs(changes: Partial<SimulatorInputs>) {
    const nextInputs={...inputs,...changes},cached=store.cache[content.url],previousResult=aiResult;
    const reuse=content.id==="live"&&finished&&cached&&cached.source!=="quick_guess"&&Date.now()-cached.cachedAt<cached.ttl&&!("contentId" in changes)&&!("liveContent" in changes);
    reset();setShortcutId("");store.setSimulatorInputs(nextInputs);
    if(reuse){const nextRun=buildComparison({liveComparison:true,inputs:nextInputs,cache:store.cache,deals:store.deals,brands:store.brands,publisherControls:store.publisherControls,mode:"enhanced",integrationToggles:store.integrationToggles});backgroundStarted.current=true;setAIResult(previousResult);setRun(nextRun);setRevealed(nextRun.frames.length);impressionId.current=crypto.randomUUID();store.logImpression(impressionId.current,nextRun.enhanced.servedMode,nextRun.enhanced.decision.loggedCard,{scenarioId:content.id,dealId:nextRun.enhanced.winner.dealId,brandId:nextRun.enhanced.winner.brandId,cpm:nextRun.enhanced.winner.finalBid,monetised:nextRun.enhanced.winner.monetised,safetyIncident:nextRun.enhanced.decision.resultBadge==="Unsafe placement",spotRecovered:nextRun.enhanced.decision.resultBadge==="Safe page recovered"});}
  }
  function updateMoment(changes: Partial<MomentControls>) { updateInputs({ moment: { ...moment, ...changes }, ...(changes.city && inputs.useLiveWeather ? { liveWeather: undefined, weatherUnavailable: true } : {}) }); }
  function applyScenario(id: string, enableMoments = false) {
    const scenario = testScenarios.find(item => item.id === id);
    if (!scenario) return;
    reset(); setOwnPayload(null); setShortcutId(id);
    store.setSimulatorInputs({ ...inputs, channel: scenario.channel, contentId: scenario.contentId, useLiveWeather: false, liveWeather: undefined, weatherUnavailable: false, moment: { ...scenario.moment }, momentsEnabled: enableMoments ? true : inputs.momentsEnabled });
    const selectedContent = contentPresets.find(item => item.id === scenario.contentId)!;
    if (selectedContent.isNew && !store.cache[selectedContent.url]?.card.understanding?.labelsSource) store.invalidateCache(selectedContent.url);
  }

  const advance = useCallback(() => {
    if (analysing || customEmpty || finished || executionLock.current) return;
    executionLock.current = true;
    const activeRun = run ?? buildComparison({ liveComparison: true, inputs, cache: store.cache, deals: store.deals, brands: store.brands, publisherControls: store.publisherControls, mode: "enhanced", integrationToggles: store.integrationToggles });
    const active = activeRun.enhanced;
    if (!run) { setRun(activeRun); impressionId.current = crypto.randomUUID(); }
    const frame = activeRun.frames[revealed];
    if (!frame) { executionLock.current = false; return; }
    for (const step of frame.baselineSteps) if (step.api) store.recordApiCall({ ...step.api, request: { input: step.api.request, counterfactual: true }, response: { output: step.api.response, counterfactual: true, served: false } });
    for (const step of [...frame.enhancedSteps, ...frame.deepSteps]) {
      if (step.api) store.recordApiCall(step.effect === "log" ? { ...step.api, request: { event: "impression", impressionId: impressionId.current, brandId: active.winner.brandId, channel, tagCombination: tagCombinationKey(active.servedMode, active.decision.loggedCard), userDataUsed: false } } : step.api);
      if (step.effect === "queue" && !backgroundStarted.current) store.enqueueDeepPath(content.url, active.queueReason);
      if (step.effect === "cache" && active.writtenEntry && !backgroundStarted.current) {
        const entry = { ...active.writtenEntry, cachedAt: Date.now() };
        store.putCache(entry);
        const job = store.deepPathQueue.find(job => job.url === content.url && job.status === "pending");
        if (job) store.completeDeepPath(job.id, entry);
      }
    }
    const next = revealed + 1;
    setRevealed(next);
    if (next === activeRun.frames.length) {
      store.logImpression(impressionId.current, active.servedMode, active.decision.loggedCard, { scenarioId: content.id, dealId: active.winner.dealId, brandId: active.winner.brandId, cpm: active.winner.finalBid, monetised: active.winner.monetised, safetyIncident: active.decision.resultBadge === "Unsafe placement", spotRecovered: active.decision.resultBadge === "Safe page recovered" });
      setPlaying(false);
    }
    window.setTimeout(() => { executionLock.current = false; }, 0);
  }, [analysing, customEmpty, finished, run, inputs, store, revealed, content, channel, aiResult, ownPayload]);

  useEffect(()=>{
    if(!run||revealed<2||backgroundStarted.current)return;
    backgroundStarted.current=true;
    const saved=run.enhanced.fastEntry;
    const needsRead=!run.enhanced.decision.baselineInfo&&(!run.enhanced.cacheHit||saved.source==="quick_guess");
    if(!needsRead){
      const demo=contentPresets.find(item=>item.id===content.id);
      const result=fallbackReadResult(demo?.id,content.title);
      const existing=saved.card.understanding;
      if(existing?.source==="gemini"&&existing.pageLabels){result.labels=existing.pageLabels;result.raw=existing.pageLabels;result.source="gemini";result.model=existing.model;result.fallbackModel=existing.fallbackModel===true;}
      result.headline=existing?.title??saved.card.title;result.url=content.url;result.fetchStatus=existing?.fetchStatus;result.pageLanguage=existing?.pageLanguage;
      result.cachedAt=saved.cachedAt;result.ttlMs=saved.ttl;result.latencyMs=0;result.cached=true;
      setAIResult(result);return;
    }
    store.enqueueDeepPath(content.url,run.enhanced.queueReason);
    async function readBackground(){

      const generation=readGeneration.current,controller=new AbortController();readAbort.current=controller;
      const timer=setTimeout(()=>controller.abort(),10500),started=performance.now();setBackgroundReading(true);
      const demo=contentPresets.find(item=>item.id===content.id);
      const payload=demo?{action:"read_page",demoId:demo.id}:ownPayload??{action:"read_page",headline:content.title.slice(0,200),text:content.text.join("\n").slice(0,1500)};
      let result:PageReadResult,understanding:UnderstandingResult;
      try {
        const response=await fetch("/api/understand",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:controller.signal});
        const data=await response.json();if(generation!==readGeneration.current)return;
        store.recordApiCall(mockCall("POST","/api/understand",payload,data,response.status,Math.round(performance.now()-started)));
        if(!response.ok||data.error)throw new Error(typeof data.error==="string"?data.error:"model_error");
        if("action" in payload){
          const labels=validatePageLabels(data.labels);if(!labels)throw new SyntaxError("parse_error");
          result={...data,labels,raw:labels,demoId:demo?.id} as PageReadResult;
          understanding=readResultToUnderstanding(result);
        }else{
          const parsed=validateUnderstanding(data);if(!parsed||data.source!=="gemini")throw new Error("model_error");
          understanding={...parsed,source:"gemini",model:data.model??null,fallbackModel:data.fallbackModel===true,fetchStatus:data.fetchStatus,url:data.url,title:data.title,pageLanguage:data.pageLanguage};
          const topics=(parsed.topic??"general").split(/\s*>\s*/);
          const labels:PageReadResult["labels"]={topic:topics[0],subtopics:topics.slice(1),content_type:parsed.contentType,tone:parsed.mood??"neutral",risk:parsed.riskTier??"Sensitive",notFor:parsed.notFor,intent:parsed.intent,audience_age:parsed.audienceAge??"general",language:parsed.language,brands_mentioned:parsed.brandsMentioned,quality_score:parsed.qualityScore/100,confidence:parsed.confidence,reason:parsed.summary?.replace(/[\r\n]+/g," ").slice(0,400)??"Page read by Gemini"};
          result={labels,raw:labels,source:"gemini",model:understanding.model,fallbackModel:understanding.fallbackModel===true,latencyMs:Math.round(performance.now()-started),cachedAt:Date.now(),ttlMs:parsed.contentType==="live"?900000:604800000,headline:understanding.title??content.title,url:understanding.url??content.url,fetchStatus:understanding.fetchStatus,pageLanguage:understanding.pageLanguage,excerpt:typeof data.excerpt==="string"?data.excerpt:undefined};
        }
      }catch(error){
        if(generation!==readGeneration.current)return;
        const code=controller.signal.aborted?"timeout":error instanceof Error&&["missing_key","unauthenticated","rate_limited","timeout","model_error","parse_error"].includes(error.message)?error.message:"model_error";
        setAIError(code);result=fallbackReadResult(demo?.id,content.title,Math.round(performance.now()-started));understanding=readResultToUnderstanding(result);
        store.recordApiCall(mockCall("POST","/api/understand",payload,{error:code,source:result.source},code==="timeout"?504:503,result.latencyMs));
      }finally{clearTimeout(timer);if(generation===readGeneration.current)setBackgroundReading(false);}
      if(generation!==readGeneration.current)return;
      setAIResult(result);
      understanding.pageLabels=result.labels;
      const prepared=liveInput(understanding,"web",result.excerpt??content.text.join("\n"));
      prepared.entry.card={...prepared.entry.card,url:content.url,title:result.headline};
      prepared.content={...prepared.content,url:content.url,title:result.headline};
      prepared.entry.cachedAt=result.cachedAt;prepared.entry.ttl=result.ttlMs;prepared.entry.source=result.source==="quick_estimate"||demo?.isNew&&result.source!=="gemini"?"quick_guess":"deep_path";
      store.putCache(prepared.entry);
      if(content.id==="live"&&result.source==="gemini")store.setSimulatorInputs({...inputs,liveContent:prepared.content});
      const job=store.deepPathQueue.find(job=>job.url===content.url&&job.status==="pending");
      if(job)store.completeDeepPath(job.id,prepared.entry);

    }
    void readBackground();
  },[run,revealed,content,ownPayload,store,inputs]);

  useEffect(() => {
    if (!playing || finished) return;
    const timer = window.setTimeout(advance, 1000);
    return () => window.clearTimeout(timer);
  }, [playing, finished, advance]);

  const baselineActive = store.integrationToggles.killSwitch || store.integrationToggles.contextSlow;
  const settings = { liveComparison: true, inputs, cache: store.cache, deals: store.deals, brands: store.brands, publisherControls: store.publisherControls, mode: baselineActive ? "baseline" as const : "enhanced" as const, integrationToggles: store.integrationToggles };
  const signals = collectSignals(settings, store.brands, plan, revealedSteps);
  const ladder = precisionRows(settings, signals, finished);
  const contextSignals = <SignalsCollected signals={signals} baseline={baselineActive} momentsEnabled={inputs.momentsEnabled !== false} embedded />;
  const displayedDecision = selectedRow?.decision ?? plan?.decision;
  const displayedWinner = displayedDecision?.winner;
  const creativeFormat: CreativeFormat = "display";

  function serveLadderRow(row: PrecisionRow) {
    if (finished && row.ready) setSelectedRow(row);
  }

  function clickAd() {
    if (clicked || !displayedDecision || selectedRow || !displayedWinner?.monetised) return;
    const id = impressionId.current;
    store.logClick(id);
    store.recordApiCall(mockCall("POST", "/events/log", { event: "click", impressionId: id, tagCombination: tagCombinationKey(displayedDecision.servedMode, displayedDecision.loggedCard), userDataUsed: false }, { logged: true }, 200, 2));
    setClicked(true);
  }

  const displayedAd = finished && plan && displayedWinner && displayedDecision ? <div key={impressionId.current + ":" + (selectedRow?.id ?? "full")} className="ad-placement flex-col gap-2" aria-label="Served ad" aria-live="polite"><span className="mb-2 inline-block rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-700">{displayedDecision.savedDemoLabels ? "Labels: Saved demo" : displayedDecision.card.understanding?.source === "gemini" ? "Labels: Live AI" : displayedDecision.baselineInfo ? "Labels: Basic context" : "Labels: Quick estimate"}</span><AdCreative data={creativeFor(displayedWinner, displayedDecision.loggedCard, creativeFormat)} onClick={selectedRow ? undefined : clickAd} clicked={selectedRow ? false : clicked} preview={Boolean(selectedRow)} />{displayedDecision.safetyNote && <p className="mt-3 text-xs font-semibold text-amber-900">{displayedDecision.safetyNote}</p>}</div> : undefined;
  const basicAd = finished && run ? <div key={impressionId.current + ":basic"} className="ad-placement flex-col gap-2" aria-label="Basic contextual ad"><span aria-hidden="true" className="invisible mb-2 inline-block rounded-full px-2 py-1 text-[10px] font-semibold">Labels: Basic context</span><AdCreative data={creativeFor(run.baseline.winner, run.baseline.decision.loggedCard, creativeFormat)} preview /></div> : undefined;

  return <div className="grid min-w-0 items-start gap-5 lg:grid-cols-2">
    <section className="card lg:col-span-2">
      <h2 className="text-lg font-bold">Live Simulator</h2>
      <label className="mt-5 block text-xs font-semibold text-slate-600">Test scenarios<select value={shortcutId} disabled={busy} onChange={event => applyScenario(event.target.value)} className="field mt-1.5"><option value="" disabled>Choose a scenario</option>{testScenarios.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {item.label}</option>)}</select></label>
      <TryOwn onSelect={payload=>{reset();setOwnPayload(payload);setShortcutId("");const text="text" in payload?payload.text:payload.url;const prepared=liveInput({...classify(text,"web"),source:"simulated",model:null,fallbackModel:false,fetchStatus:"not_applicable",...("url" in payload?{url:payload.url}:{})},"web",text);store.setSimulatorInputs({...inputs,contentId:"live",liveContent:prepared.content,customText:""});}} channel={channel} disabled={busy} onBusy={setAnalysing} onCall={(request, response, status, latency) => store.recordApiCall(mockCall("POST", "/api/understand", request, response, status, latency))} onReady={(result, nextChannel, originalText) => {
        reset(); const adapted = liveInput(result, nextChannel, originalText);
        store.putCache(adapted.entry); setShortcutId("");
        store.setSimulatorInputs({ ...inputs, channel: nextChannel, contentId: "live", liveContent: adapted.content, customText: "" });
      }} />
      <p className="mt-3 text-[11px] text-slate-500">Videos and apps: later phase (P2)</p>
      <label className="mt-4 block text-xs font-semibold text-slate-600">Web article<select className="field mt-1.5" value={contentId} disabled={busy} onChange={event => { updateInputs({ contentId: event.target.value }); const item = contentPresets.find(preset => preset.id === event.target.value); if (item?.isNew) store.invalidateCache(item.url); }} >{contentPresets.filter(item => item.channel === channel).map(item => <option key={item.id} value={item.id}>{item.title}</option>)}{contentId === "live" && <option value="live">Your analysed content</option>}</select></label>

      {content.id === "cricket-live" && <label className="mt-4 flex items-center gap-2 text-xs font-semibold"><input type="checkbox" role="switch" className="size-4 accent-indigo-700" disabled={busy} checked={moment.weather === "Rain" && moment.time === "Evening" && moment.city === "Mumbai"} onChange={event => updateInputs({ useLiveWeather: false, weatherUnavailable: false, moment: { ...moment, city: "Mumbai", weather: event.target.checked ? "Rain" : "Clear", time: "Evening", liveMatch: true } })}/>Rainy evening, Mumbai <SimulatedTag/></label>}
      <details className="mt-5 border-t border-slate-100 pt-4"><summary className="cursor-pointer text-xs font-semibold text-slate-600">Adjust moment</summary><LiveWeatherControl city={moment.city} enabled={Boolean(inputs.useLiveWeather)} disabled={busy} onToggle={enabled => updateInputs({ useLiveWeather: enabled, liveWeather: undefined, weatherUnavailable: enabled })} onWeather={weather => updateInputs({liveWeather:weather??undefined,weatherUnavailable:!weather,moment:weather?{...moment,weather:weather.weather,time:weather.timeOfDay}:moment})} onCall={(request, response, status, latency) => store.recordApiCall(mockCall("POST", "/api/weather", request, response, status, latency))} /><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{([{ label: "City", key: "city", options: cities }, { label: "Weather", key: "weather", options: weatherOptions }, { label: "Time", key: "time", options: timeOptions }, { label: "Region", key: "region", options: ["IN", "EU", "US"] }] as const).map(({ label, key, options }) => <label key={key} className="text-xs font-semibold text-slate-600">{label}<select className="field mt-1.5" value={moment[key]} disabled={busy || Boolean(inputs.useLiveWeather && (key === "weather" || key === "time"))} onChange={event => updateMoment({ [key]: event.target.value } as Partial<MomentControls>)}>{options.map(value => <option key={value}>{value}</option>)}</select></label>)}</div><div className="mt-3 flex flex-wrap gap-4"><label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" role="switch" checked={inputs.momentsEnabled !== false} disabled={busy} onChange={event => updateInputs({ momentsEnabled: event.target.checked })} className="size-4 accent-indigo-700" />Use moment signals</label><label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" role="switch" checked={moment.liveMatch} disabled={busy} onChange={event => updateMoment({ liveMatch: event.target.checked })} className="size-4 accent-indigo-700" />Live match</label></div></details>
      <div className="mt-4"><span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800"><ShieldCheck size={13} aria-hidden />No user data used</span></div>
      <div className="mt-5 flex flex-wrap gap-2"><button type="button" disabled={analysing || customEmpty || finished} onClick={() => setPlaying(!playing)} className="btn-primary">{playing ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}{playing ? "Pause" : "Play"}</button><button type="button" className="btn-secondary" disabled={analysing || customEmpty || finished} onClick={() => { setPlaying(false); advance(); }}>Next<ArrowRight size={15} aria-hidden /></button><button type="button" className="btn-secondary" disabled={analysing} onClick={() => { reset(); resetFailureModes(); }}><RotateCcw size={15} aria-hidden />Reset</button>{finished && <button type="button" className="btn-secondary" onClick={() => { reset(); setPlaying(true); }}>Replay as next visitor<ArrowRight size={15} aria-hidden /></button>}</div>
    </section>
    <ModeComparison run={run} finished={finished} previews={[<SimulatorPreview key="basic" content={previewContent} ad={basicAd} baseline />, <SimulatorPreview key="enhanced" content={previewContent} ad={displayedAd} baseline={baselineActive} />]} />
    <DataPipeline aiResult={aiResult} aiError={aiError} readingAI={backgroundReading} run={run} revealed={revealed} playing={playing} contextSignals={contextSignals} />
    <AIReadPanel result={aiResult} loading={backgroundReading} error={aiError} />
    <IntegrationMap plan={plan} revealed={revealedSteps} playing={busy} finished={finished} activeStep={run?.frames[revealed - 1]?.enhancedSteps.at(-1)} baseline={baselineActive} toggles={store.integrationToggles} onToggle={(key, value) => { reset(); store.updateIntegrationToggles({ [key]: value }); }}>
      <PublisherControls controls={store.publisherControls} disabled={busy} onChange={changes => { reset(); store.updatePublisherControls(changes); store.recordApiCall(mockCall("PATCH", "/publisher/controls", changes, { ...store.publisherControls, ...changes })); }} />
    </IntegrationMap>
    <PrecisionLadder rows={ladder} brands={store.brands} selected={selectedRow?.id ?? null} onSelect={serveLadderRow} leadingContent={<SignalsCollected signals={signals} baseline={baselineActive} momentsEnabled={inputs.momentsEnabled !== false} />}>
      <div className="grid min-w-0 items-start gap-5 md:grid-cols-2" aria-label="Ad preview and context">
        <SimulatorPreview content={content} ad={displayedAd} baseline={baselineActive} />
      <section className="card" aria-live="polite"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-bold">Auction context card</h3><div className="flex items-center gap-2"><SimulatedTag /><IntegrationApiInspector title="Context signals" dialogLabel="Context card signals" content={contextSignals}><span className="grid size-8 place-items-center rounded-lg text-indigo-700 hover:bg-indigo-50"><Info size={15} aria-hidden /></span></IntegrationApiInspector></div></div>{hasContext && plan ? <div className="flow-step mt-4 space-y-4">{plan.decision.savedDemoLabels || plan.card.understanding?.labelsSource === "saved_demo" ? <div className="space-y-2"><span className="inline-block rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-900">Saved demo labels</span><p className="text-xs text-slate-600">AI unavailable right now: showing reviewed labels saved earlier for this page.</p></div> : plan.card.understanding && <div className="flex flex-wrap items-center gap-2"><AIBadge source={plan.card.understanding.source} model={plan.card.understanding.model} fallbackModel={plan.card.understanding.fallbackModel}/><span className="text-xs text-slate-600">Confidence {Math.round((plan.card.confidence ?? 0) * 100)}%</span></div>}<span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">{plan.cacheHit ? "Cache HIT" : "Cache MISS"} · {plan.fastEntry.source.replaceAll("_", " ")}</span>{[{ label: "Topics", values: plan.card.topics }, ...(baselineActive ? [] : [{ label: "Moments", values: plan.steps.slice(0, revealedSteps).some(step => step.name === "Moment") ? plan.card.moments : [] }, { label: "Safety", values: plan.card.safetyTags }])].map(({ label, values }) => <div key={label}><h4 className="mb-1.5 text-xs font-semibold text-slate-500">{label}</h4><div className="flex flex-wrap gap-1.5">{values.length ? values.map(value => <span key={value} className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[10px] text-slate-700">{value.replaceAll("_", " ")}</span>) : <span className="text-xs text-slate-500">None</span>}</div></div>)}{!baselineActive && <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3"><div><span className="text-xs text-slate-500">Risk</span><div className="mt-1 font-mono text-sm font-semibold">{Math.round(plan.card.risk * 100)}%</div></div></div>}{!baselineActive && <ExtraSignals card={plan.card}/>} {!baselineActive && <ContextCardTools key={plan.card.url} entry={plan.fastEntry} card={plan.card} disabled={busy} />}</div> : <div className="grid min-h-48 place-items-center text-xs text-slate-500">Awaiting context step</div>}</section>
      </div>
      {selectedRow && <p className="text-xs font-semibold text-indigo-800">Inspection · {selectedRow.groupsUsed}</p>}
      {displayedDecision && plan?.steps.slice(0, revealedSteps).some(step => step.id === "fast-5") ? <DecisionResults decision={selectedRow?.decision ?? displayedDecision} showActivation={Boolean(plan?.steps.slice(0, revealedSteps).some(step => step.id === "fast-6"))} showAuction={Boolean(plan?.steps.slice(0, revealedSteps).some(step => step.id === "fast-7"))} logged={finished} /> : <section className="card" aria-label="Suitability checks"><h3 className="text-sm font-bold">Suitability</h3><p className="mt-3 text-xs text-slate-600">Appears at the Safety stage.</p></section>}
    </PrecisionLadder>
  </div>;
}
