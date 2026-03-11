export interface VideoItem {
    id: string;
    title: string;
    channelId: string;
    channelTitle: string;
    publishedAt: string;
    thumbnailUrl: string;
    description: string;
}

export interface VideoStats {
    viewCount: number;
    likeCount: number;
    commentCount: number;
    duration: string; // ISO 8601
}

export interface ChannelStats {
    subscriberCount: number;
    videoCount: number;
    viewCount: number;
}

export interface AnalyzedVideo {
    index: number;
    id: string;
    title: string;
    channelId: string;
    channelTitle: string;
    publishedAt: string;
    thumbnailUrl: string;
    subscriberCount: number;
    viewCount: number;
    channelContribution: number; // 채널 기여도 (%)
    performanceRatio: number; // 성과도 비율
    cii: number; // Content Impact Index
    ciiGrade: CIIGrade;
    duration: string; // 포맷된 시간 문자열
    likeCount: number;
    commentCount: number;
    engagementRate: number; // 참여율 (%)
    totalVideos: number; // 채널 총 영상 수
}

export type CIIGrade = 'Great!!' | 'Good' | 'Not bad' | 'Soso' | 'Bad';

export interface SearchFilters {
    query: string;
    sortBy: 'relevance' | 'viewCount' | 'date' | 'rating';
    publishedAfter?: string;
    publishedBefore?: string;
    regionCode: string;
    maxResults: number;
    includeShorts: boolean;
    includeLongform: boolean;
    minViews?: number;
    maxViews?: number;
    minSubscribers?: number;
    maxSubscribers?: number;
    ciiFilter: CIIGrade[];
}

export interface AppSettings {
    youtubeApiKey: string;
    geminiApiKey: string;
}

export type SortDirection = 'asc' | 'desc';
export type SortField = keyof AnalyzedVideo;
