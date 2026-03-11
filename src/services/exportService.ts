import * as XLSX from 'xlsx';
import type { AnalyzedVideo } from '../types';

/**
 * 분석된 영상 목록을 엑셀 파일로 내보내기
 */
export function exportToExcel(videos: AnalyzedVideo[], filename?: string): void {
    const data = videos.map((v) => ({
        'No': v.index,
        '채널명': v.channelTitle,
        '영상 제목': v.title,
        '게시일': v.publishedAt,
        '구독자수': v.subscriberCount,
        '조회수': v.viewCount,
        '채널 기여도(%)': Math.round(v.channelContribution * 100) / 100,
        '성과도 비율': Math.round(v.performanceRatio * 100) / 100,
        'CII': Math.round(v.cii),
        'CII 등급': v.ciiGrade,
        '영상 길이': v.duration,
        '좋아요수': v.likeCount,
        '댓글수': v.commentCount,
        '참여율(%)': Math.round(v.engagementRate * 1000) / 1000,
        '총 영상수': v.totalVideos,
        '영상 URL': `https://www.youtube.com/watch?v=${v.id}`,
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '벤치마킹 데이터');

    // 컬럼 너비 자동 조정
    const colWidths = Object.keys(data[0] || {}).map((key) => ({
        wch: Math.max(key.length * 2, 12),
    }));
    worksheet['!cols'] = colWidths;

    const dateStr = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, filename || `유튜브_벤치마킹_${dateStr}.xlsx`);
}
