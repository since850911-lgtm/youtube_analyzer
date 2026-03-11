const PROXY_BASE = 'http://localhost:3001';
import { apiUsageTracker } from './apiUsageTracker';

export interface GeminiAnalysisResult {
    result: string;
}

/**
 * Gemini AI를 통한 자막 분석
 * API 키는 서버 환경변수에서 관리 — 프론트엔드에 노출되지 않음
 */
export async function analyzeWithGemini(
    captionText: string,
    analysisType: 'summary' | 'benchmark' | 'keywords' | 'custom',
    customPrompt?: string
): Promise<GeminiAnalysisResult> {
    const prompts: Record<string, string> = {
        summary: `다음 유튜브 영상의 자막을 분석하여 핵심 내용을 한국어로 요약해주세요.
주요 포인트를 불릿 포인트로 정리하고, 전체적인 영상의 주제와 메시지를 파악해주세요.`,
        benchmark: `다음 유튜브 영상의 자막을 분석하여 벤치마킹 포인트를 도출해주세요.
다음 항목을 포함해주세요:
1. 영상 구성 방식 (도입-본론-결론 구조)
2. 사용된 후킹 기법
3. CTA(Call to Action) 전략
4. 참여 유도 방법 (댓글, 좋아요 등)
5. 콘텐츠 차별화 포인트
6. 적용 가능한 아이디어`,
        keywords: `다음 유튜브 영상의 자막에서 핵심 키워드를 추출해주세요.
- 주요 키워드 10개를 선정하고 각각의 중요도와 출현 빈도를 분석
- 영상의 SEO 관련 태그로 활용 가능한 키워드 제안
- 연관 키워드 클러스터 구성`,
        custom: customPrompt || '다음 텍스트를 분석해주세요.',
    };

    const response = await fetch(`${PROXY_BASE}/api/gemini`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            prompt: prompts[analysisType],
            text: captionText,
        }),
    });

    const data = await response.json();

    if (!data.success) {
        throw new Error(data.error || 'Gemini API 오류');
    }

    if (data.usage && data.usage.promptTokenCount > 0) {
        apiUsageTracker.logGemini(data.usage.promptTokenCount, data.usage.candidatesTokenCount);
    } else {
        const promptTokens = Math.ceil((prompts[analysisType].length + captionText.length) * 1.5);
        const candidateTokens = Math.ceil((data.result || "").length * 1.5);
        apiUsageTracker.logGemini(promptTokens, candidateTokens);
    }

    return { result: data.result };
}
