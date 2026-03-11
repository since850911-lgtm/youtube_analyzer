import type { AnalyzedVideo, CIIGrade, VideoItem, VideoStats, ChannelStats } from '../types';
import { formatDuration, isShortsDuration } from '../utils/formatters';

/**
 * CII (Content Impact Index) 계산
 * CII = (조회수 / 구독자수) × 100
 */
export function calculateCII(viewCount: number, subscriberCount: number): number {
    if (subscriberCount === 0) return 0;
    return (viewCount / subscriberCount) * 100;
}

/**
 * CII 등급 판정
 */
export function getCIIGrade(cii: number): CIIGrade {
    if (cii >= 1000) return 'Great!!';
    if (cii >= 300) return 'Good';
    if (cii >= 100) return 'Not bad';
    if (cii >= 50) return 'Soso';
    return 'Bad';
}

/**
 * 채널 기여도 계산
 * 채널 기여도 = (영상 조회수 / 채널 평균 조회수) × 100%
 * 채널 평균 조회수 = 채널 총 조회수 / 채널 총 영상수
 */
export function calculateContribution(
    videoViewCount: number,
    channelTotalViews: number,
    channelVideoCount: number
): number {
    if (channelVideoCount === 0 || channelTotalViews === 0) return 0;
    const avgViews = channelTotalViews / channelVideoCount;
    return (videoViewCount / avgViews) * 100;
}

/**
 * 성과도 비율 계산
 * 성과도 비율 = 조회수 / 구독자수
 */
export function calculatePerformanceRatio(viewCount: number, subscriberCount: number): number {
    if (subscriberCount === 0) return 0;
    return viewCount / subscriberCount;
}

/**
 * 참여율 계산
 * 참여율 = (좋아요 + 댓글) / 조회수 × 100%
 */
export function calculateEngagementRate(
    likeCount: number,
    commentCount: number,
    viewCount: number
): number {
    if (viewCount === 0) return 0;
    return ((likeCount + commentCount) / viewCount) * 100;
}

/**
 * 검색 결과와 상세 데이터를 합쳐 분석된 영상 목록 생성
 */
export function buildAnalyzedVideos(
    videos: VideoItem[],
    videoStatsMap: Map<string, VideoStats>,
    channelStatsMap: Map<string, ChannelStats>,
    includeShorts: boolean = true,
    includeLongform: boolean = true
): AnalyzedVideo[] {
    const analyzedVideos: AnalyzedVideo[] = [];

    for (const video of videos) {
        const vStats = videoStatsMap.get(video.id);
        const cStats = channelStatsMap.get(video.channelId);

        // stats가 없으면 기본값 사용 (삭제/비공개 영상 포함)
        const videoStat = vStats || { viewCount: 0, likeCount: 0, commentCount: 0, duration: 'PT0S' };
        const channelStat = cStats || { subscriberCount: 0, videoCount: 0, viewCount: 0 };

        // 쇼츠/롱폼 필터링
        const isShort = isShortsDuration(videoStat.duration);
        if (isShort && !includeShorts) continue;
        if (!isShort && !includeLongform) continue;

        const cii = calculateCII(videoStat.viewCount, channelStat.subscriberCount);

        analyzedVideos.push({
            index: 0, // 나중에 설정
            id: video.id,
            title: video.title,
            channelId: video.channelId,
            channelTitle: video.channelTitle,
            publishedAt: video.publishedAt,
            thumbnailUrl: video.thumbnailUrl,
            subscriberCount: channelStat.subscriberCount,
            viewCount: videoStat.viewCount,
            channelContribution: calculateContribution(
                videoStat.viewCount, channelStat.viewCount, channelStat.videoCount
            ),
            performanceRatio: calculatePerformanceRatio(videoStat.viewCount, channelStat.subscriberCount),
            cii,
            ciiGrade: getCIIGrade(cii),
            duration: formatDuration(videoStat.duration),
            likeCount: videoStat.likeCount,
            commentCount: videoStat.commentCount,
            engagementRate: calculateEngagementRate(videoStat.likeCount, videoStat.commentCount, videoStat.viewCount),
            totalVideos: channelStat.videoCount,
        });
    }

    // 인덱스 부여
    analyzedVideos.forEach((v, i) => { v.index = i + 1; });

    return analyzedVideos;
}
