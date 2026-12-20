# Contextual Moments Layer

Internal prototype with simulated inventory, demand, prices and metrics. Curated deals live in React state and reset on reload. DSP activation is illustrative.

## Run

```sh
npm install
npm run dev -- --port 8080
```

Production: `npm run build`, then `npm run start -- --hostname 127.0.0.1 --port 8080`.

## Optional Gemini rule generation

Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY`. Keep it server-side. `GEMINI_MODEL` selects the model. Restart the server after changing environment variables.

`POST /api/rules` uses Gemini structured output when configured; missing credentials, timeout, provider errors and invalid output use the local keyword parser. The UI identifies the source. Rule suggestions always require human approval. See [Gemini structured output documentation](https://aistudio.google.com/docs/structured-output).

## Deal flow

Deal Setup → generate rules → edit → approve → create. Any rule or targeting change invalidates approval. Platform and industry checks remain mandatory. Existing brand limits cannot be weakened.

Creation records a simulated `POST /deals` and produces a Deal ID. Matching curated deals enter the programmatic auction at or above their USD CPM floor. Eligible IDs and floors appear in the illustrative bid request; the selected Deal ID appears on the winning ad. Keyword includes use any match, excludes block any match, topics use any match, and selected moments must all match.

Validation: `npm run build` and `npm run lint`.

## Integration edge cases

If the weather feed is unavailable, the Moment Service emits no moment labels or moment deals and the auction chooses the best non-moment ad. Feed freshness remains visible in the pipeline details. This is an integration edge case rather than a primary-screen control.

AI/provider failure uses the simple classifier or keyword fallback and identifies the simulated result. Context timeout and the layer kill switch are available under the collapsed **Test failure modes** section; both start off and Reset turns them off.
