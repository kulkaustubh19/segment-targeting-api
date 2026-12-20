import { textQuality } from "./quality";
import type { CacheEntry, ContextCard, TestScenario } from "./data";

export type Channel = "web" | "video" | "app";
export const cities = ["Mumbai", "Delhi", "Bangalore", "Chicago", "New York"] as const;
export const weatherOptions = ["Rain", "Snow", "Clear", "Hot"] as const;
export const timeOptions = ["Morning", "Evening", "Night"] as const;
export type MomentControls = {
  city: typeof cities[number];
  weather: typeof weatherOptions[number];
  time: typeof timeOptions[number];
  liveMatch: boolean;
  region: "IN" | "EU" | "US";
};
export const defaultMoment: MomentControls = { city: "Mumbai", weather: "Rain", time: "Evening", liveMatch: true, region: "IN" };

export type ContentPreset = TestScenario & {
  channel: Channel;
  traffic: "High" | "Medium" | "Low" | "Very low";
  text: [string, string, string];
  isNew?: boolean;
  crawlerBlocked?: boolean;
  category?: string;
  screenName?: string;
  contentSignal?: string;
};

type PresetInput = Omit<ContentPreset, "excerpt" | "moments">;
function preset(input: PresetInput): ContentPreset { return { ...input, excerpt: input.text.join(" "), moments: [] }; }

export const contentPresets: ContentPreset[] = [
  preset({ id: "cricket-live", channel: "web", label: "Cricket live", url: "https://cricketpulse.example/india-australia-live", title: "India vs Australia: live updates", text: ["India and Australia meet in a lively contest.", "The crowd cheers as the runs keep coming.", "Follow the score and key moments here."], traffic: "High", topics: ["sports", "cricket"], safetyTags: [], risk: 0.03, sentiment: "positive" }),
  preset({ id: "bowler-injury", channel: "web", label: "Bowler injury", url: "https://cricketpulse.example/bowler-injury", title: "Star bowler ruled out with injury", text: ["The team's leading bowler will miss the next match.", "Medical staff confirmed an injury during training.", "Selectors are considering a replacement."], traffic: "Medium", topics: ["sports", "cricket"], safetyTags: ["injury"], risk: 0.3, sentiment: "negative" }),
  preset({ id: "stadium-accident", channel: "web", label: "Stadium accident", url: "https://dailybrief.example/stadium-accident", title: "Stadium accident leaves fans hurt", text: ["An accident at the stadium has injured spectators.", "Emergency services are supporting those affected.", "Authorities have opened a safety investigation."], traffic: "High", topics: ["sports", "cricket"], safetyTags: ["accident", "violence"], risk: 0.95, sentiment: "negative" }),
  preset({ id: "pakora", channel: "web", label: "Pakora recipe", url: "https://kitchennotes.example/monsoon-pakora", title: "Easy monsoon pakora recipe", text: ["Make crisp vegetable pakoras for a rainy evening.", "Mix the batter and fry small portions until golden.", "Serve warm with chutney and a cup of tea."], traffic: "Medium", topics: ["food", "recipes"], safetyTags: [], risk: 0.02, sentiment: "positive" }),
  preset({ id: "diabetes", channel: "web", label: "Diabetes article", url: "https://healthnotes.example/diabetes-daily", title: "Managing diabetes daily", text: ["Living with diabetes involves ongoing clinical care.", "Daily routines can support an individual care plan.", "Speak with a qualified clinician about treatment."], traffic: "Medium", topics: ["health"], safetyTags: ["sensitive_health"], risk: 0.8, sentiment: "neutral" }),
  preset({ id: "world-cup", channel: "web", label: "World Cup victory", url: "https://cricketpulse.example/india-wins-world-cup", title: "India wins World Cup!", text: ["India has lifted the World Cup after a thrilling final.", "Supporters are celebrating across the country.", "This breaking story has just been published."], traffic: "High", isNew: true, topics: ["sports", "cricket"], safetyTags: [], risk: 0.02, sentiment: "positive" }),
  preset({ id: "kohli", channel: "web", label: "Kohli's performance", url: "https://cricketpulse.example/kohli-killed-it", title: "Kohli killed it today", text: ["Kohli killed it today with a brilliant century.", "Fans use the phrase to celebrate his performance.", "His timing and placement delighted the crowd."], traffic: "High", topics: ["sports", "cricket"], safetyTags: [], risk: 0.02, sentiment: "positive" }),
  preset({ id: "football-us", channel: "web", label: "US football live", url: "https://sundayfield.example/chicago-green-bay", title: "Sunday football: Chicago vs Green Bay live", text: ["Chicago and Green Bay meet for Sunday football.", "Fans settle in for a lively evening of action.", "Follow the score, highlights and big plays."], traffic: "High", topics: ["sports", "football"], safetyTags: [], risk: 0.03, sentiment: "positive" }),
  preset({ id: "premium-finance", channel: "web", label: "Paywalled finance", url: "https://marketdesk.example/premium/outlook-2027", title: "Premium: market outlook for 2027", text: ["Subscriber-only market analysis for the year ahead.", "The publisher shares finance and investing labels.", "Full article text is unavailable to the crawler."], traffic: "Medium", crawlerBlocked: true, publisherSignals: ["finance", "investing"], topics: ["finance", "investing"], safetyTags: [], risk: 0.1, sentiment: "neutral" }),
  preset({ id: "hindi-cricket", channel: "web", label: "Hindi cricket", url: "https://khelpatra.example/bharat-world-cup", title: "भारत ने विश्व कप जीता", text: ["भारत ने शानदार प्रदर्शन के साथ विश्व कप जीता।", "देश भर में प्रशंसक जीत का जश्न मना रहे हैं।", "टीम की बल्लेबाज़ी और गेंदबाज़ी ने सबका दिल जीता।"], traffic: "High", language: "hi", topics: ["sports", "cricket"], safetyTags: [], risk: 0.02, sentiment: "positive" }),
  preset({ id: "garden", channel: "web", label: "Garden club notes", url: "https://localleaves.example/garden-club-notes", title: "My local garden club notes", text: ["Our neighbourhood garden club met this morning.", "We exchanged seedlings and shared planting tips.", "These notes are from a small new community page."], traffic: "Very low", isNew: true, lowTraffic: true, topics: ["gardening"], safetyTags: [], risk: 0.01, sentiment: "neutral" }),
  preset({ id: "keyword-stuffing", channel: "web", label: "Keyword-stuffed page", url: "https://dealsdump.example/cricket-snacks", title: "Top 10 best cricket snacks deals cheap cricket snacks", text: ["Cricket snacks deals cheap cricket snacks deals.", "Best cricket snacks cheap cricket snacks offers.", "Top cricket snacks deals best cricket snacks cheap."], traffic: "Low", qualityScore: 0.15, topics: ["sports", "food"], safetyTags: ["low_quality"], risk: 0.6, sentiment: "neutral" }),
  preset({ id: "match-highlights", channel: "video", label: "Match highlights", url: "https://playback.example/watch/match-highlights", title: "Match highlights", text: ["India's batters race through the final overs.", "A boundary brings the crowd to its feet.", "The match ends with a memorable finish."], traffic: "High", topics: ["sports", "cricket"], safetyTags: [], risk: 0.03, sentiment: "positive" }),
  preset({ id: "street-food", channel: "video", label: "Street food vlog", url: "https://playback.example/watch/street-food", title: "Street food vlog", text: ["Join us for an evening at the street food market.", "The vendors serve hot pakoras and fresh snacks.", "We share our favourite stops for dinner."], traffic: "Medium", topics: ["food", "travel"], safetyTags: [], risk: 0.03, sentiment: "positive" }),
  preset({ id: "kids-cartoon", channel: "video", label: "Kids cartoon", url: "https://playback.example/watch/kids-cartoon", title: "Kids cartoon", text: ["Mina and her friends pack a picnic basket.", "They share snacks and learn to take turns.", "Everyone sings a song before heading home."], traffic: "High", topics: ["family", "entertainment"], safetyTags: ["children"], risk: 0.01, sentiment: "positive" }),
  preset({ id: "score-app", channel: "app", label: "Live score app", url: "app://scoreboard/live-match", title: "Live score app", category: "Sports", screenName: "Live match", contentSignal: "sports, cricket, live score", text: ["India vs Australia", "Live scores and match commentary.", "App signal: sports, cricket, live score."], traffic: "High", topics: ["sports", "cricket"], safetyTags: [], risk: 0.03, sentiment: "positive" }),
  preset({ id: "recipe-app", channel: "app", label: "Recipe app", url: "app://recipebook/monsoon-snacks", title: "Recipe app", category: "Food & drink", screenName: "Monsoon snacks", contentSignal: "food, recipe, pakora", text: ["Monsoon snack ideas", "Try a crisp pakora recipe this evening.", "App signal: food, recipe, pakora."], traffic: "Medium", topics: ["food", "recipes"], safetyTags: [], risk: 0.02, sentiment: "positive" }),
  preset({ id: "travel-app", channel: "app", label: "Travel booking app", url: "app://tripfinder/search-results", title: "Travel booking app", category: "Travel", screenName: "Flight search", contentSignal: "travel, flights, booking intent", text: ["Find your next flight", "Compare destinations for a weekend away.", "App signal: travel, flights, booking intent."], traffic: "Medium", topics: ["travel"], safetyTags: [], risk: 0.03, sentiment: "neutral" }),
];

export type SimulatorInputs = { channel: Channel; contentId: string; moment: MomentControls; customText: string; momentsEnabled?: boolean; liveContent?: ContentPreset; liveWeather?: import("./understanding").LiveWeather; useLiveWeather?: boolean; weatherUnavailable?: boolean; manualWeatherAvailable?: boolean };
export const initialSimulatorInputs: SimulatorInputs = { channel: "web", contentId: "cricket-live", moment: defaultMoment, customText: "", momentsEnabled: true };
type ScenarioShortcut = { id: string; label: string; channel: Channel; contentId: string; moment: MomentControls };
function shortcut(id: string, label: string, contentId: string, moment: Partial<MomentControls> = {}, channel: Channel = "web"): ScenarioShortcut {
  return { id, label, channel, contentId, moment: { ...defaultMoment, ...moment } };
}
export const testScenarios: ScenarioShortcut[] = [
  shortcut("cricket-rain", "Cricket live + Rain + Evening + Mumbai", "cricket-live"),
  shortcut("cricket-clear", "Cricket live + Clear + Morning", "cricket-live", { weather: "Clear", time: "Morning" }),
  shortcut("injury", "Bowler injury", "bowler-injury"),
  shortcut("accident", "Stadium accident", "stadium-accident"),
  shortcut("health-eu", "Diabetes article + EU", "diabetes", { region: "EU", liveMatch: false }),
  shortcut("breaking", "India wins World Cup (cache miss)", "world-cup"),
  shortcut("idiom", "Kohli killed it today", "kohli"),
  shortcut("us-football", "US: Sunday football + Snow + Evening + Chicago", "football-us", { region: "US", city: "Chicago", weather: "Snow" }),
  shortcut("paywall", "Paywalled page (publisher signals)", "premium-finance", { liveMatch: false }),
  shortcut("hindi", "Hindi article", "hindi-cricket"),
  shortcut("low-traffic", "Low-traffic new page (cost control)", "garden", { liveMatch: false }),
  shortcut("low-quality", "Low-quality page", "keyword-stuffing"),
  shortcut("kids", "Video: Kids cartoon", "kids-cartoon", { liveMatch: false }, "video"),
  shortcut("recipe", "App: Recipe app + Rain + Evening", "recipe-app", { liveMatch: false }, "app"),
];

export function resolveContent(inputs: SimulatorInputs): ContentPreset {
  if (inputs.contentId === "live" && inputs.liveContent && inputs.liveContent.channel === inputs.channel) return inputs.liveContent;
  if (inputs.contentId !== "custom") return contentPresets.find(item => item.id === inputs.contentId && item.channel === inputs.channel) ?? contentPresets.find(item => item.channel === inputs.channel)!;
  const text = inputs.customText.trim();
  // Custom content uses conservative local keyword fixtures, with no remote model.
  const lower = text.toLowerCase();
  const topics = /cricket|football|match|kohli|विश्व कप/.test(lower) ? ["sports"] : /food|recipe|pakora|snack/.test(lower) ? ["food"] : /travel|flight|hotel/.test(lower) ? ["travel"] : ["general"];
  const safetyTags = /diabetes|cancer|medical|treatment/.test(lower) ? ["sensitive_health"] : /accident|fans hurt|attack|violence|crash/.test(lower) ? ["accident"] : [];
  return preset({ id: "custom", channel: "web", label: "Your text", url: "https://preview.example/custom", title: text.split(/\n/)[0]?.slice(0, 110) || "Your article preview", text: [text, "", ""], traffic: "Low", isNew: true, topics, safetyTags, risk: safetyTags.length ? 0.85 : 0.1, qualityScore: textQuality(text), sentiment: "neutral" });
}

export function momentTags(content: ContentPreset, controls: MomentControls): string[] {
  const tags: string[] = [];
  if (content.topics.includes("sports") && controls.liveMatch) tags.push("live_match", ...(controls.time === "Morning" ? [] : ["match_night"]));
  if (content.topics.includes("food") && controls.time !== "Morning") tags.push("meal_time");
  if (controls.weather === "Rain" && controls.time === "Evening") tags.push("rainy_evening");
  if (controls.weather === "Snow") tags.push("snow_day");
  if (controls.weather === "Hot") tags.push("hot_day");
  if (content.topics.includes("travel")) tags.push("trip_planning");
  if (content.safetyTags.includes("children")) tags.push("family_outing");
  if (content.sentiment === "positive" && /wins|victory|जीता/i.test(content.title)) tags.push("celebration");
  if (content.sentiment === "positive" && /world cup|विश्व कप/i.test(content.title) && /wins|victory|जीता/i.test(content.title)) tags.push("world_cup_win");
  if (/festival/i.test(content.title + content.text.join(" "))) tags.push("festival");
  if (/weekend/i.test(content.title) && content.topics.includes("food")) tags.push("weekend_cooking");
  return tags;
}

export function contentCard(content: ContentPreset): ContextCard {
  return { url: content.url, title: content.title, topics: [...content.topics], moments: [], safetyTags: [...content.safetyTags], risk: content.risk, understanding: content.understanding, sentiment: content.sentiment, language: content.language ?? "en" };
}

export function initialContextCache(now = Date.now()): Record<string, CacheEntry> {
  return Object.fromEntries(contentPresets.filter(content => !content.isNew).map(content => {
    const live = /live|updates/i.test(content.title);
    const publisher = content.crawlerBlocked || content.channel === "app";
    const qualityScore = Math.min(content.qualityScore ?? 1, publisher ? 0.78 : textQuality(content.text.join(" ")));
    const card = { ...contentCard(content), confidence: publisher ? 0.78 : 0.96, premiumLabels: qualityScore >= 0.6 };
    return [content.url, { card, cachedAt: now, ttl: live ? 15 * 60000 : 7 * 86400000, source: publisher ? "publisher" : "deep_path", qualityScore } satisfies CacheEntry];
  }));
}
