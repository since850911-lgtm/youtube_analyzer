import type { VideoItem, VideoStats, ChannelStats } from '../types';
import { apiUsageTracker } from './apiUsageTracker';

// Express 프록시 경유 — 서버가 API 키를 붙여서 Google에 요청
const YOUTUBE_API_BASE = 'http://localhost:3001/api/youtube';

/**
 * YouTube 영상 검색 (페이지네이션 지원)
 * YouTube Search API는 한 번에 최대 50개만 반환하므로,
 * maxResults가 50 초과 시 nextPageToken으로 여러 페이지를 요청합니다.
 */
export async function searchVideos(
    query: string,
    options: {
        maxResults?: number;
        order?: string;
        publishedAfter?: string;
        publishedBefore?: string;
        regionCode?: string;
    } = {}
): Promise<VideoItem[]> {
    const totalRequested = options.maxResults || 50;
    // YouTube API가 요청보다 적게 반환하는 경우가 많아 50% 여유분 추가 요청
    const totalToFetch = Math.ceil(totalRequested * 1.5);
    const allItems: VideoItem[] = [];
    let nextPageToken: string | undefined;
    let pageCount = 0;
    const maxPages = Math.ceil(totalToFetch / 50) + 2; // 무한 루프 방지

    while (allItems.length < totalToFetch && pageCount < maxPages) {
        pageCount++;
        const perPage = Math.min(50, totalToFetch - allItems.length);

        const params = new URLSearchParams({
            part: 'snippet',
            q: query,
            type: 'video',
            maxResults: String(perPage),
            order: options.order || 'relevance',
        });

        if (options.publishedAfter) params.set('publishedAfter', options.publishedAfter);
        if (options.publishedBefore) params.set('publishedBefore', options.publishedBefore);
        if (options.regionCode) params.set('regionCode', options.regionCode);
        if (nextPageToken) params.set('pageToken', nextPageToken);

        const response = await fetch(`${YOUTUBE_API_BASE}/search?${params}`);
        apiUsageTracker.logYouTube(100);
        const data = await response.json();

        if (data.error) {
            throw new Error(data.error.message || 'YouTube 검색 API 오류');
        }

        const items: VideoItem[] = (data.items || [])
            .filter((item: any) => item.id?.videoId)
            .map((item: any) => ({
                id: item.id.videoId,
                title: item.snippet.title,
                channelId: item.snippet.channelId,
                channelTitle: item.snippet.channelTitle,
                publishedAt: item.snippet.publishedAt,
                thumbnailUrl: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url || '',
                description: item.snippet.description,
            }));

        allItems.push(...items);
        console.log(`[YouTube API] 페이지 ${pageCount}: ${items.length}개 (누적: ${allItems.length}/${totalToFetch})`);

        nextPageToken = data.nextPageToken;
        if (!nextPageToken || items.length === 0) break;
    }

    // 요청한 갯수에 맞게 자르기 (여유분 제거)
    return allItems.slice(0, totalRequested);
}

/**
 * 채널 검색 (명칭 또는 핸들/URL 대응)
 */
export async function searchChannels(
    query: string
): Promise<Array<{
    channelId: string;
    channelTitle: string;
    thumbnailUrl: string;
    subscriberCount: number;
}>> {
    const params = new URLSearchParams({
        part: 'snippet',
        q: query,
        type: 'channel',
        maxResults: '5',
    });

    const response = await fetch(`${YOUTUBE_API_BASE}/search?${params}`);
    apiUsageTracker.logYouTube(100);
    const data = await response.json();

    if (data.error) throw new Error(data.error.message);

    const channelIds = (data.items || [])
        .map((item: any) => item.id.channelId)
        .filter(Boolean);

    if (channelIds.length === 0) return [];

    const statsMap = await getChannelDetails(channelIds);

    return (data.items || []).map((item: any) => {
        const cid = item.id.channelId;
        const stats = statsMap.get(cid);
        return {
            channelId: cid,
            channelTitle: item.snippet.channelTitle || item.snippet.title,
            thumbnailUrl: item.snippet.thumbnails?.default?.url || '',
            subscriberCount: stats?.subscriberCount || 0,
        };
    });
}

/**
 * 영상 상세 통계 (조회수, 좋아요, 댓글, 영상길이)
 * 최대 50개 영상 배치 조회
 */
export async function getVideoDetails(
    videoIds: string[]
): Promise<Map<string, VideoStats>> {
    const results = new Map<string, VideoStats>();

    for (let i = 0; i < videoIds.length; i += 50) {
        const batch = videoIds.slice(i, i + 50);
        const params = new URLSearchParams({
            part: 'statistics,contentDetails',
            id: batch.join(','),
        });

        const response = await fetch(`${YOUTUBE_API_BASE}/videos?${params}`);
        apiUsageTracker.logYouTube(1);
        const data = await response.json();

        if (data.error) {
            throw new Error(data.error.message || '영상 상세 정보 API 오류');
        }

        for (const item of data.items || []) {
            results.set(item.id, {
                viewCount: parseInt(item.statistics.viewCount || '0'),
                likeCount: parseInt(item.statistics.likeCount || '0'),
                commentCount: parseInt(item.statistics.commentCount || '0'),
                duration: item.contentDetails.duration || 'PT0S',
            });
        }
    }

    return results;
}

/**
 * 영상 snippet 조회 (URL 분석용)
 */
export async function getVideoSnippet(
    videoId: string
): Promise<any> {
    const params = new URLSearchParams({
        part: 'snippet',
        id: videoId,
    });

    const response = await fetch(`${YOUTUBE_API_BASE}/videos?${params}`);
    apiUsageTracker.logYouTube(1);
    const data = await response.json();

    if (data.error) throw new Error(data.error.message);
    return data.items?.[0]?.snippet || null;
}

/**
 * 채널 상세 통계 (구독자수, 총 영상수, 총 조회수)
 * 최대 50개 채널 배치 조회
 */
export async function getChannelDetails(
    channelIds: string[]
): Promise<Map<string, ChannelStats>> {
    const results = new Map<string, ChannelStats>();
    const uniqueIds = [...new Set(channelIds)];

    for (let i = 0; i < uniqueIds.length; i += 50) {
        const batch = uniqueIds.slice(i, i + 50);
        const params = new URLSearchParams({
            part: 'statistics',
            id: batch.join(','),
        });

        const response = await fetch(`${YOUTUBE_API_BASE}/channels?${params}`);
        apiUsageTracker.logYouTube(1);
        const data = await response.json();

        if (data.error) {
            throw new Error(data.error.message || '채널 정보 API 오류');
        }

        for (const item of data.items || []) {
            results.set(item.id, {
                subscriberCount: parseInt(item.statistics.subscriberCount || '0'),
                videoCount: parseInt(item.statistics.videoCount || '0'),
                viewCount: parseInt(item.statistics.viewCount || '0'),
            });
        }
    }

    return results;
}

/**
 * 채널 상세 정보 (snippet + statistics)
 */
export async function getChannelFullInfo(
    channelId: string
): Promise<{
    title: string;
    description: string;
    thumbnailUrl: string;
    customUrl: string;
    publishedAt: string;
    subscriberCount: number;
    videoCount: number;
    viewCount: number;
}> {
    const params = new URLSearchParams({
        part: 'snippet,statistics',
        id: channelId,
    });

    const response = await fetch(`${YOUTUBE_API_BASE}/channels?${params}`);
    apiUsageTracker.logYouTube(1);
    const data = await response.json();

    if (data.error) throw new Error(data.error.message);
    const item = data.items?.[0];
    if (!item) throw new Error('채널을 찾을 수 없습니다.');

    return {
        title: item.snippet.title,
        description: item.snippet.description || '',
        thumbnailUrl: item.snippet.thumbnails?.medium?.url || '',
        customUrl: item.snippet.customUrl || '',
        publishedAt: item.snippet.publishedAt,
        subscriberCount: parseInt(item.statistics.subscriberCount || '0'),
        videoCount: parseInt(item.statistics.videoCount || '0'),
        viewCount: parseInt(item.statistics.viewCount || '0'),
    };
}

/**
 * 채널의 인기 영상 목록 조회
 * 업로드 재생목록에서 최대 500개 영상을 가져온 뒤, 실제 조회수로 정렬하여 Top N 반환
 * (PlaylistItems + Videos API는 요청당 1 unit으로 저렴 — 500개 기준 ~20 units)
 */
export async function getChannelTopVideos(
    channelId: string,
    maxResults: number = 10
): Promise<Array<{
    id: string;
    title: string;
    publishedAt: string;
    thumbnailUrl: string;
    viewCount: number;
    likeCount: number;
    commentCount: number;
    duration: string;
}>> {
    // 채널 ID에서 업로드 재생목록 ID 유도 (UC... → UU...)
    const uploadsPlaylistId = channelId.replace(/^UC/, 'UU');

    // 1. 업로드 재생목록에서 영상 ID 수집 (최대 500개, 페이지네이션)
    const MAX_VIDEOS = 500;
    const allVideoIds: string[] = [];
    let nextPageToken: string | undefined;

    while (allVideoIds.length < MAX_VIDEOS) {
        const playlistParams = new URLSearchParams({
            part: 'snippet',
            playlistId: uploadsPlaylistId,
            maxResults: '50',
        });
        if (nextPageToken) playlistParams.set('pageToken', nextPageToken);

        const playlistRes = await fetch(`${YOUTUBE_API_BASE}/playlistItems?${playlistParams}`);
        apiUsageTracker.logYouTube(1);
        const playlistData = await playlistRes.json();

        if (playlistData.error) throw new Error(playlistData.error.message);

        const ids = (playlistData.items || [])
            .map((item: any) => item.snippet?.resourceId?.videoId)
            .filter(Boolean);

        allVideoIds.push(...ids);

        nextPageToken = playlistData.nextPageToken;
        if (!nextPageToken || ids.length === 0) break;
    }

    if (allVideoIds.length === 0) return [];

    // 2. 영상 상세 통계 조회 (50개씩 배치)
    const allVideos: Array<{
        id: string;
        title: string;
        publishedAt: string;
        thumbnailUrl: string;
        viewCount: number;
        likeCount: number;
        commentCount: number;
        duration: string;
    }> = [];

    for (let i = 0; i < allVideoIds.length; i += 50) {
        const batch = allVideoIds.slice(i, i + 50);
        const statsParams = new URLSearchParams({
            part: 'statistics,contentDetails,snippet',
            id: batch.join(','),
        });

        const statsRes = await fetch(`${YOUTUBE_API_BASE}/videos?${statsParams}`);
        apiUsageTracker.logYouTube(1);
        const statsData = await statsRes.json();

        if (statsData.error) throw new Error(statsData.error.message);

        for (const item of statsData.items || []) {
            allVideos.push({
                id: item.id,
                title: item.snippet.title,
                publishedAt: item.snippet.publishedAt,
                thumbnailUrl: item.snippet.thumbnails?.medium?.url || '',
                viewCount: parseInt(item.statistics.viewCount || '0'),
                likeCount: parseInt(item.statistics.likeCount || '0'),
                commentCount: parseInt(item.statistics.commentCount || '0'),
                duration: item.contentDetails.duration || 'PT0S',
            });
        }
    }

    // 3. 조회수 기준으로 정렬하여 Top N 반환
    allVideos.sort((a, b) => b.viewCount - a.viewCount);

    return allVideos.slice(0, maxResults);
}

/**
 * 채널 최신 영상 조회 (마지막 업로드 날짜 확인용)
 */
export async function getChannelLatestVideo(
    channelId: string
): Promise<{ publishedAt: string; title: string } | null> {
    const params = new URLSearchParams({
        part: 'snippet',
        channelId,
        type: 'video',
        order: 'date',
        maxResults: '1',
    });

    const res = await fetch(`${YOUTUBE_API_BASE}/search?${params}`);
    apiUsageTracker.logYouTube(100);
    const data = await res.json();

    if (data.error || !data.items?.length) return null;
    const item = data.items[0];
    return {
        publishedAt: item.snippet.publishedAt,
        title: item.snippet.title,
    };
}
