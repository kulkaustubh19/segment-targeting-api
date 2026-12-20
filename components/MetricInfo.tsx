"use client";
import type { ReactNode } from "react";
import { Info } from "lucide-react";
import IntegrationApiInspector from "./IntegrationApiInspector";
export default function MetricInfo({formula,inputs,source="computed from simulated traffic mix",children}: {formula:string;inputs:string;source?:string;children?:ReactNode}) { return <IntegrationApiInspector title="How calculated" dialogLabel="How calculated" content={<dl className="space-y-3 p-4 text-xs"><dt className="font-bold">Formula</dt><dd>{formula}</dd><dt className="font-bold">Inputs (values)</dt><dd className="break-words">{inputs}</dd><dt className="font-bold">Source</dt><dd>{source}</dd><dt className="font-bold">Note</dt><dd>illustrative — to be validated in shadow/A/B</dd></dl>}><span className="inline-flex items-center gap-1">{children}<Info size={13} className="shrink-0 text-indigo-700" aria-hidden /></span></IntegrationApiInspector>; }
