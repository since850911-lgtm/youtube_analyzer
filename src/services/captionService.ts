const PROXY_BASE = 'http://localhost:3001';

/**
 * 영상 자막 추출
 */
export async function fetchCaptions(videoId: string): Promise<{ fullText: string; captions: Array<{ text: string; start: number; dur: number }> }> {
    const response = await fetch(`${PROXY_BASE}/api/captions/${videoId}`);
    const data = await response.json();

    if (!data.success) {
        throw new Error(data.error || '자막을 가져올 수 없습니다.');
    }

    return { fullText: data.fullText, captions: data.captions };
}
