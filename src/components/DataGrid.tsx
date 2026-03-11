import { useState } from 'react';
import type { AnalyzedVideo, SortField, SortDirection } from '../types';
import { formatNumber, formatPercent, formatShortDate } from '../utils/formatters';

interface DataGridProps {
    videos: AnalyzedVideo[];
    onCaptionClick: (video: AnalyzedVideo) => void;
    onChannelClick: (video: AnalyzedVideo) => void;
    isLoading: boolean;
}

function getCiiClass(grade: string): string {
    switch (grade) {
        case 'Great!!': return 'great';
        case 'Good': return 'good';
        case 'Not bad': return 'notbad';
        case 'Soso': return 'soso';
        case 'Bad': return 'bad';
        default: return '';
    }
}

export default function DataGrid({ videos, onCaptionClick, onChannelClick, isLoading }: DataGridProps) {
    const [sortField, setSortField] = useState<SortField>('index');
    const [sortDir, setSortDir] = useState<SortDirection>('asc');

    const handleSort = (field: SortField) => {
        if (sortField === field) {
            setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortField(field);
            setSortDir('desc');
        }
    };

    const sortedVideos = [...videos].sort((a, b) => {
        const aVal = a[sortField];
        const bVal = b[sortField];
        if (typeof aVal === 'number' && typeof bVal === 'number') {
            return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
        }
        if (typeof aVal === 'string' && typeof bVal === 'string') {
            return sortDir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
        }
        return 0;
    });

    const SortIcon = ({ field }: { field: SortField }) => (
        <span className="sort-icon">
            {sortField === field ? (sortDir === 'asc' ? '▲' : '▼') : '⇅'}
        </span>
    );

    const ThCell = ({ field, children, className }: { field: SortField; children: React.ReactNode; className?: string }) => (
        <th
            className={`${className || ''} ${sortField === field ? 'sorted' : ''}`}
            onClick={() => handleSort(field)}
        >
            {children}<SortIcon field={field} />
        </th>
    );

    if (isLoading) {
        return (
            <div className="loading-overlay">
                <div className="spinner" />
                <span>영상 데이터를 분석하고 있습니다...</span>
            </div>
        );
    }

    if (videos.length === 0) {
        return (
            <div className="empty-state">
                <div className="empty-state-icon">📊</div>
                <div className="empty-state-title">검색 결과가 없습니다</div>
                <div className="empty-state-desc">
                    좌측 검색 패널에서 키워드와 필터를 설정한 뒤 [영상 검색] 버튼을 클릭해주세요.
                </div>
            </div>
        );
    }

    return (
        <div className="data-grid-wrapper">
            <table className="data-grid">
                <thead>
                    <tr>
                        <ThCell field="index" className="col-n">N</ThCell>
                        <th className="col-thumb">썸네일</th>
                        <ThCell field="channelTitle" className="col-channel">채널명</ThCell>
                        <ThCell field="title" className="col-title">제목</ThCell>
                        <ThCell field="publishedAt" className="col-date">게시일</ThCell>
                        <ThCell field="subscriberCount" className="col-subs">구독자수</ThCell>
                        <ThCell field="viewCount" className="col-views">조회수</ThCell>
                        <ThCell field="channelContribution" className="col-contrib">채널 기여도</ThCell>
                        <ThCell field="performanceRatio" className="col-perf">성과도 비율</ThCell>
                        <ThCell field="cii" className="col-cii">CII</ThCell>
                        <ThCell field="duration" className="col-dur">영상 길이</ThCell>
                        <ThCell field="likeCount" className="col-likes">좋아요수</ThCell>
                        <ThCell field="commentCount" className="col-comments">댓글수</ThCell>
                        <ThCell field="engagementRate" className="col-engage">참여율</ThCell>
                        <ThCell field="totalVideos" className="col-total">총영상수</ThCell>
                        <th className="col-caption">자막</th>
                    </tr>
                </thead>
                <tbody>
                    {sortedVideos.map((v) => (
                        <tr key={v.id}>
                            <td className="td-center">{v.index}</td>
                            <td>
                                <a href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noreferrer">
                                    <img className="video-thumb" src={v.thumbnailUrl} alt="" loading="lazy" />
                                </a>
                            </td>
                            <td>
                                <span
                                    className="channel-name-link"
                                    title={v.channelTitle}
                                    onClick={() => onChannelClick(v)}
                                >
                                    {v.channelTitle}
                                </span>
                            </td>
                            <td title={v.title}>
                                <a
                                    className="video-title-link"
                                    href={`https://www.youtube.com/watch?v=${v.id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    {v.title}
                                </a>
                            </td>
                            <td>{formatShortDate(v.publishedAt)}</td>
                            <td className="td-right">{formatNumber(v.subscriberCount)}</td>
                            <td className="td-right">{formatNumber(v.viewCount)}</td>
                            <td className="td-center">
                                <div className="metric-bar-cell">
                                    <span>{formatPercent(v.channelContribution)}</span>
                                    <div className="metric-bar">
                                        <div
                                            className="metric-bar-fill mint"
                                            style={{ width: `${Math.min(v.channelContribution, 100)}%` }}
                                        />
                                    </div>
                                </div>
                            </td>
                            <td className="td-center">{v.performanceRatio.toFixed(1)}</td>
                            <td className="td-center">
                                <span className={`cii-badge ${getCiiClass(v.ciiGrade)}`}>
                                    {v.ciiGrade}
                                </span>
                            </td>
                            <td className="td-center">{v.duration}</td>
                            <td className="td-right">{formatNumber(v.likeCount)}</td>
                            <td className="td-right">{formatNumber(v.commentCount)}</td>
                            <td className="td-center">{formatPercent(v.engagementRate)}</td>
                            <td className="td-right">{formatNumber(v.totalVideos)}</td>
                            <td className="td-center">
                                <button className="caption-btn" onClick={() => onCaptionClick(v)} title="자막 추출">
                                    📝
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
