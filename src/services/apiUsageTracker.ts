
export interface YouTubeUsage {
    totalUnits: number;
    dailyLimit: number;
}

export interface GeminiUsage {
    promptTokens: number;
    candidatesTokens: number;
    totalCost: number; // USD
    requestCount: number;
}

export interface UsageData {
    youtube: YouTubeUsage;
    gemini: GeminiUsage;
}

const STORAGE_KEY = 'api_usage_tracking';

// Pricing for Gemini 3.0 Flash Preview
const GEMINI_INPUT_PRICE_PER_1M = 0.10;
const GEMINI_OUTPUT_PRICE_PER_1M = 0.40;

class ApiUsageTracker {
    private data: UsageData;
    private listeners: (() => void)[] = [];

    constructor() {
        this.data = this.loadFromStorage() || {
            youtube: { totalUnits: 0, dailyLimit: 10000 },
            gemini: { promptTokens: 0, candidatesTokens: 0, totalCost: 0, requestCount: 0 }
        };
    }

    private loadFromStorage(): UsageData | null {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (!saved) return null;
        try {
            return JSON.parse(saved);
        } catch {
            return null;
        }
    }

    private saveToStorage() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
        this.notify();
    }

    private notify() {
        this.listeners.forEach(l => l());
    }

    subscribe(listener: () => void) {
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener);
        };
    }

    getUsage(): UsageData {
        return { ...this.data };
    }

    logYouTube(units: number) {
        this.data.youtube.totalUnits += units;
        this.saveToStorage();
        console.log(`[Usage] YouTube +${units} units (Total: ${this.data.youtube.totalUnits})`);
    }

    logGemini(promptTokens: number, candidatesTokens: number) {
        this.data.gemini.promptTokens += promptTokens;
        this.data.gemini.candidatesTokens += candidatesTokens;
        this.data.gemini.requestCount += 1;

        const inputCost = (promptTokens / 1000000) * GEMINI_INPUT_PRICE_PER_1M;
        const outputCost = (candidatesTokens / 1000000) * GEMINI_OUTPUT_PRICE_PER_1M;
        this.data.gemini.totalCost += (inputCost + outputCost);

        this.saveToStorage();
        console.log(`[Usage] Gemini: ${promptTokens} in / ${candidatesTokens} out (Cost: $${this.data.gemini.totalCost.toFixed(5)})`);
    }

    reset() {
        this.data = {
            youtube: { totalUnits: 0, dailyLimit: 10000 },
            gemini: { promptTokens: 0, candidatesTokens: 0, totalCost: 0, requestCount: 0 }
        };
        this.saveToStorage();
    }
}

export const apiUsageTracker = new ApiUsageTracker();
