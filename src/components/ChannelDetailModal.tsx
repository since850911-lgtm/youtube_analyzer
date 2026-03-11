import { useState, useEffect } from 'react';
import { getChannelFullInfo, getChannelTopVideos, getChannelLatestVideo } from '../services/youtubeApi';
import {
    toggleFavoriteChannel,
    getFavoriteFolders,
    getFavoriteChannels,
    type FavoriteFolder
} from '../utils/storage';
import { formatNumber, formatShortDate, formatDuration } from '../utils/formatters';

interface ChannelDetailModalProps {
    channelId: string;
    channelTitle: string;
    subscriberCount: number;
    onClose: () => void;
}

interface ChannelInfo {
    title: string;
    description: string;
    thumbnailUrl: string;
    customUrl: string;
    subscriberCount: number;
    videoCount: number;
    viewCount: number;
}

interface TopVideo {
    id: string;
    title: string;
    publishedAt: string;
    thumbnailUrl: string;
    viewCount: number;
    likeCount: number;
    duration: string;
}

export default function ChannelDetailModal({ channelId, channelTitle, subscriberCount, onClose }: ChannelDetailModalProps) {
    const [channelInfo, setChannelInfo] = useState<ChannelInfo | null>(null);
    const [topVideos, setTopVideos] = useState<TopVideo[]>([]);
    const [lastUpload, setLastUpload] = useState<string | null>(null);
    const [avgViews, setAvgViews] = useState(0);
    const [avgLikes, setAvgLikes] = useState(0);
    const [isFavorite, setIsFavorite] = useState(false);
    const [folders, setFolders] = useState<FavoriteFolder[]>([]);
    const [selectedFolderId, setSelectedFolderId] = useState('default');
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const favs = getFavoriteChannels();
        const existing = favs.find(c => c.channelId === channelId);
        if (existing) {
            setSelectedFolderId(existing.folderId || 'default');
        }
        setFolders(getFavoriteFolders());
        setIsFavorite(!!existing);
        loadChannelData();
    }, [channelId]);

    const loadChannelData = async () => {
        try {
            setIsLoading(true);

            const [info, videos, latest] = await Promise.all([
                getChannelFullInfo(channelId),
                getChannelTopVideos(channelId, 10),
                getChannelLatestVideo(channelId),
            ]);

            setChannelInfo(info);
            setTopVideos(videos.slice(0, 3));
            setLastUpload(latest?.publishedAt || null);

            // 평균 계산 (Top 10 영상 기준)
            if (videos.length > 0) {
                const totalViews = videos.reduce((sum, v) => sum + v.viewCount, 0);
                const totalLikes = videos.reduce((sum, v) => sum + v.likeCount, 0);
                setAvgViews(Math.round(totalViews / videos.length));
                setAvgLikes(Math.round(totalLikes / videos.length));
            }
        } catch (err: any) {
            setError(err.message || '채널 정보를 불러오는데 실패했습니다.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleToggleFavorite = () => {
        const result = toggleFavoriteChannel({
            channelId,
            channelTitle: channelInfo?.title || channelTitle,
            thumbnailUrl: channelInfo?.thumbnailUrl || '',
            subscriberCount: channelInfo?.subscriberCount || subscriberCount,
            addedAt: new Date().toISOString(),
            folderId: selectedFolderId
        });
        setIsFavorite(result);
    };

    const calcPerformance = (viewCount: number) => {
        const subs = channelInfo?.subscriberCount || subscriberCount;
        if (subs === 0) return '0';
        return (viewCount / subs).toFixed(1);
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="channel-detail-modal" onClick={(e) => e.stopPropagation()}>
                {/* 헤더 */}
                <div className="channel-modal-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                        {channelInfo?.thumbnailUrl && (
                            <img
                                src={channelInfo.thumbnailUrl}
                                alt=""
                                style={{
                                    width: '48px',
                                    height: '48px',
                                    borderRadius: '50%',
                                    objectFit: 'cover',
                                    border: '2px solid var(--border-color)',
                                }}
                            />
                        )}
                        <div>
                            <h2 style={{ margin: 0, fontSize: '16px', color: 'var(--text-primary)' }}>
                                {channelInfo?.title || channelTitle}
                            </h2>
                            {channelInfo?.customUrl && (
                                <a
                                    href={`https://www.youtube.com/${channelInfo.customUrl}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{ fontSize: '12px', color: 'var(--accent-mint)', textDecoration: 'none' }}
                                >
                                    {channelInfo.customUrl}
                                </a>
                            )}
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        {!isFavorite && (
                            <select
                                className="fav-folder-select"
                                value={selectedFolderId}
                                onChange={(e) => setSelectedFolderId(e.target.value)}
                                title="즐겨찾기 폴더 선택"
                            >
                                {folders.map(f => (
                                    <option key={f.id} value={f.id}>{f.name}</option>
                                ))}
                            </select>
                        )}
                        {isFavorite && (
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                #{folders.find(f => f.id === selectedFolderId)?.name || '기본 폴더'}
                            </span>
                        )}
                        <button
                            className={`favorite-btn ${isFavorite ? 'active' : ''}`}
                            onClick={handleToggleFavorite}
                            title={isFavorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
                        >
                            {isFavorite ? '⭐ 즐겨찾기' : '☆ 즐겨찾기'}
                        </button>
                        <button className="modal-close-btn" onClick={onClose}>✕</button>
                    </div>
                </div>

                {isLoading ? (
                    <div style={{ padding: '40px', textAlign: 'center' }}>
                        <div className="spinner" />
                        <p style={{ marginTop: '12px', color: 'var(--text-secondary)' }}>채널 정보를 불러오는 중...</p>
                    </div>
                ) : error ? (
                    <div style={{ padding: '24px', color: 'var(--cii-bad)', textAlign: 'center' }}>⚠️ {error}</div>
                ) : (
                    <div className="channel-modal-body">
                        {/* 통계 카드 */}
                        <div className="channel-stats-grid">
                            <div className="channel-stat-card">
                                <div className="stat-label">구독자수</div>
                                <div className="stat-value">{formatNumber(channelInfo?.subscriberCount || 0)}</div>
                            </div>
                            <div className="channel-stat-card">
                                <div className="stat-label">총영상수</div>
                                <div className="stat-value">{formatNumber(channelInfo?.videoCount || 0)}</div>
                            </div>
                            <div className="channel-stat-card">
                                <div className="stat-label">마지막 업로드</div>
                                <div className="stat-value">{lastUpload ? formatShortDate(lastUpload) : '-'}</div>
                            </div>
                            <div className="channel-stat-card">
                                <div className="stat-label">총조회수</div>
                                <div className="stat-value">{formatNumber(channelInfo?.viewCount || 0)}</div>
                            </div>
                            <div className="channel-stat-card">
                                <div className="stat-label">평균조회수</div>
                                <div className="stat-value">{formatNumber(avgViews)}</div>
                            </div>
                            <div className="channel-stat-card">
                                <div className="stat-label">평균좋아요</div>
                                <div className="stat-value">{formatNumber(avgLikes)}</div>
                            </div>
                        </div>

                        {/* 인기 영상 Top 3 */}
                        <div className="channel-top-videos">
                            <h3 style={{ margin: '0 0 12px', fontSize: '14px', color: 'var(--text-primary)' }}>
                                🏆 인기 영상 Top 3
                            </h3>
                            {topVideos.length === 0 ? (
                                <p style={{ color: 'var(--text-muted)', fontSize: '12px' }}>인기 영상 데이터가 없습니다.</p>
                            ) : (
                                <div className="top-videos-list">
                                    {topVideos.map((video, idx) => (
                                        <div key={video.id} className="top-video-item">
                                            <div className="top-video-rank">#{idx + 1}</div>
                                            <a
                                                href={`https://www.youtube.com/watch?v=${video.id}`}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                <img
                                                    className="top-video-thumb"
                                                    src={video.thumbnailUrl}
                                                    alt=""
                                                    loading="lazy"
                                                />
                                            </a>
                                            <div className="top-video-info">
                                                <a
                                                    className="top-video-title"
                                                    href={`https://www.youtube.com/watch?v=${video.id}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    {video.title}
                                                </a>
                                                <div className="top-video-meta">
                                                    <span>👁 {formatNumber(video.viewCount)}</span>
                                                    <span>📅 {formatShortDate(video.publishedAt)}</span>
                                                    <span>📊 성과도 {calcPerformance(video.viewCount)}</span>
                                                    <span>⏱ {formatDuration(video.duration)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
