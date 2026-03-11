import { useState } from 'react';
import type { SearchFilters, CIIGrade } from '../types';

interface SidebarProps {
    onSearch: (filters: SearchFilters) => void;
    isLoading: boolean;
}

const COUNTRIES = [
    { code: 'KR', name: '한국(KR)' },
    { code: 'US', name: '미국(US)' },
    { code: 'JP', name: '일본(JP)' },
    { code: 'GB', name: '영국(GB)' },
    { code: '', name: '전체' },
];

const PERIOD_OPTIONS = [
    { value: '', label: '전체 기간' },
    { value: '1', label: '1개월 이내' },
    { value: '3', label: '3개월 이내' },
    { value: '6', label: '6개월 이내' },
    { value: '12', label: '1년 이내' },
];

const CII_GRADES: { grade: CIIGrade; className: string }[] = [
    { grade: 'Great!!', className: 'great' },
    { grade: 'Good', className: 'good' },
    { grade: 'Not bad', className: 'notbad' },
    { grade: 'Soso', className: 'soso' },
    { grade: 'Bad', className: 'bad' },
];

export default function Sidebar({ onSearch, isLoading }: SidebarProps) {
    const [query, setQuery] = useState('');
    const [sortBy, setSortBy] = useState<SearchFilters['sortBy']>('relevance');
    const [maxResults, setMaxResults] = useState(30);
    const [includeShorts, setIncludeShorts] = useState(true);
    const [includeLongform, setIncludeLongform] = useState(true);
    const [period, setPeriod] = useState('');
    const [regionCode, setRegionCode] = useState('KR');
    const [ciiFilter, setCiiFilter] = useState<CIIGrade[]>([]);
    const [minViews, setMinViews] = useState('');
    const [maxViews, setMaxViews] = useState('');
    const [minSubs, setMinSubs] = useState('');
    const [maxSubs, setMaxSubs] = useState('');

    const toggleCII = (grade: CIIGrade) => {
        setCiiFilter((prev) =>
            prev.includes(grade) ? prev.filter((g) => g !== grade) : [...prev, grade]
        );
    };

    const handleSearch = () => {
        if (!query.trim()) return;

        let publishedAfter: string | undefined;
        if (period) {
            const date = new Date();
            date.setMonth(date.getMonth() - parseInt(period));
            publishedAfter = date.toISOString();
        }

        onSearch({
            query: query.trim(),
            sortBy,
            maxResults,
            includeShorts,
            includeLongform,
            publishedAfter,
            regionCode,
            ciiFilter,
            minViews: minViews ? parseInt(minViews) : undefined,
            maxViews: maxViews ? parseInt(maxViews) : undefined,
            minSubscribers: minSubs ? parseInt(minSubs) : undefined,
            maxSubscribers: maxSubs ? parseInt(maxSubs) : undefined,
        });
    };

    const handleReset = () => {
        setQuery('');
        setSortBy('relevance');
        setMaxResults(30);
        setIncludeShorts(true);
        setIncludeLongform(true);
        setPeriod('');
        setRegionCode('KR');
        setCiiFilter([]);
        setMinViews('');
        setMaxViews('');
        setMinSubs('');
        setMaxSubs('');
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') handleSearch();
    };

    return (
        <aside className="sidebar">
            <div className="sidebar-scroll">
                {/* 검색 */}
                <div className="sidebar-section">
                    <div className="sidebar-section-title">🔍 검색 조건</div>
                    <input
                        className="sidebar-input"
                        placeholder="검색어를 입력하세요"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={handleKeyDown}
                    />

                    <div className="sidebar-row">
                        <select
                            className="sidebar-select"
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value as SearchFilters['sortBy'])}
                        >
                            <option value="relevance">관련순</option>
                            <option value="viewCount">조회순</option>
                            <option value="date">최신순</option>
                            <option value="rating">평점순</option>
                        </select>
                        <select
                            className="sidebar-select"
                            value={maxResults}
                            onChange={(e) => setMaxResults(parseInt(e.target.value))}
                        >
                            <option value={10}>10개</option>
                            <option value={20}>20개</option>
                            <option value={30}>30개</option>
                            <option value={50}>50개</option>
                            <option value={100}>100개</option>
                            <option value={200}>200개</option>
                            <option value={300}>300개</option>
                        </select>
                    </div>

                    <div style={{ display: 'flex', gap: '12px' }}>
                        <label className="sidebar-checkbox">
                            <input
                                type="checkbox"
                                checked={includeShorts}
                                onChange={(e) => setIncludeShorts(e.target.checked)}
                            />
                            쇼츠
                        </label>
                        <label className="sidebar-checkbox">
                            <input
                                type="checkbox"
                                checked={includeLongform}
                                onChange={(e) => setIncludeLongform(e.target.checked)}
                            />
                            롱폼
                        </label>
                    </div>
                </div>

                <hr className="sidebar-divider" />

                {/* 기간/국가 */}
                <div className="sidebar-section">
                    <div className="sidebar-label">기간 설정</div>
                    <select
                        className="sidebar-select"
                        value={period}
                        onChange={(e) => setPeriod(e.target.value)}
                    >
                        {PERIOD_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                    </select>

                    <div className="sidebar-label" style={{ marginTop: '6px' }}>국가</div>
                    <select
                        className="sidebar-select"
                        value={regionCode}
                        onChange={(e) => setRegionCode(e.target.value)}
                    >
                        {COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>{c.name}</option>
                        ))}
                    </select>
                </div>

                <hr className="sidebar-divider" />

                {/* search + clear buttons */}
                <div className="sidebar-section">
                    <div className="sidebar-btn-row">
                        <button
                            className="sidebar-search-btn"
                            onClick={handleSearch}
                            disabled={isLoading || !query.trim()}
                        >
                            {isLoading ? '검색 중...' : '🔍 영상 검색'}
                        </button>
                        <button className="sidebar-reset-btn" onClick={handleReset}>Clear</button>
                    </div>
                </div>

                <hr className="sidebar-divider" />

                {/* 이후 필터 */}
                <div className="sidebar-section">
                    <div className="sidebar-section-title">📊 필터 설정</div>

                    <div className="sidebar-label">CII 필터</div>
                    <div className="cii-filter-group">
                        {CII_GRADES.map(({ grade, className }) => (
                            <button
                                key={grade}
                                className={`cii-filter-badge ${className} ${ciiFilter.includes(grade) ? 'active' : ''}`}
                                onClick={() => toggleCII(grade)}
                            >
                                {grade}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="sidebar-section">
                    <div className="sidebar-label">조회수</div>
                    <div className="sidebar-row">
                        <input
                            className="sidebar-input"
                            placeholder="최소"
                            type="number"
                            value={minViews}
                            onChange={(e) => setMinViews(e.target.value)}
                        />
                        <span style={{ color: 'var(--text-muted)' }}>~</span>
                        <input
                            className="sidebar-input"
                            placeholder="최대"
                            type="number"
                            value={maxViews}
                            onChange={(e) => setMaxViews(e.target.value)}
                        />
                    </div>

                    <div className="sidebar-label" style={{ marginTop: '6px' }}>구독자수</div>
                    <div className="sidebar-row">
                        <input
                            className="sidebar-input"
                            placeholder="최소"
                            type="number"
                            value={minSubs}
                            onChange={(e) => setMinSubs(e.target.value)}
                        />
                        <span style={{ color: 'var(--text-muted)' }}>~</span>
                        <input
                            className="sidebar-input"
                            placeholder="최대"
                            type="number"
                            value={maxSubs}
                            onChange={(e) => setMaxSubs(e.target.value)}
                        />
                    </div>
                </div>
            </div>

            <div className="filter-bottom-btns">
                <button className="filter-apply-btn" onClick={handleSearch} disabled={isLoading}>
                    필터 적용
                </button>
                <button className="filter-reset-btn" onClick={handleReset}>
                    필터 해제
                </button>
            </div>
        </aside>
    );
}
