/**
 * 숫자를 한국식 축약 포맷으로 변환
 * 예: 1234 -> "1,234", 12345 -> "1.2만", 1234567 -> "123.5만"
 */
export function formatNumber(num: number): string {
    if (num >= 100000000) {
        return (num / 100000000).toFixed(1).replace(/\.0$/, '') + '억';
    }
    if (num >= 10000) {
        return (num / 10000).toFixed(1).replace(/\.0$/, '') + '만';
    }
    return num.toLocaleString('ko-KR');
}

/**
 * 숫자를 전체 포맷으로 변환 (콤마 포함)
 */
export function formatFullNumber(num: number): string {
    return num.toLocaleString('ko-KR');
}

/**
 * 퍼센트 포맷
 */
export function formatPercent(value: number): string {
    if (value >= 100) return Math.round(value).toString() + '%';
    if (value >= 10) return value.toFixed(1) + '%';
    return value.toFixed(2) + '%';
}

/**
 * ISO 8601 날짜를 한국식 포맷으로 변환
 * 예: "2026-02-14T05:00:00Z" -> "2026. 2. 14. 오전 05:00"
 */
export function formatDate(isoDate: string): string {
    const date = new Date(isoDate);
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hours = date.getHours();
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? '오후' : '오전';
    const displayHours = (hours % 12 || 12).toString().padStart(2, '0');

    return `${year}. ${month}. ${day}. ${ampm} ${displayHours}:${minutes}`;
}

/**
 * 짧은 날짜 포맷
 */
export function formatShortDate(isoDate: string): string {
    const date = new Date(isoDate);
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `${year}. ${month}. ${day}.`;
}

/**
 * ISO 8601 Duration을 시:분:초 포맷으로 변환
 * 예: "PT1H44M30S" -> "1:44:30", "PT5M30S" -> "5:30"
 */
export function formatDuration(isoDuration: string): string {
    const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!match) return '0:00';

    const hours = parseInt(match[1] || '0');
    const minutes = parseInt(match[2] || '0');
    const seconds = parseInt(match[3] || '0');

    if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Duration이 60초 이하인지 (쇼츠 판별용)
 */
export function isShortsDuration(isoDuration: string): boolean {
    const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!match) return false;

    const hours = parseInt(match[1] || '0');
    const minutes = parseInt(match[2] || '0');
    const seconds = parseInt(match[3] || '0');

    return hours === 0 && minutes <= 1 && (minutes === 0 || (minutes === 1 && seconds === 0));
}
