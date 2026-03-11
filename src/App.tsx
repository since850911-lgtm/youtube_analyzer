import { useState, useCallback, useEffect } from 'react';
import './App.css';
import type { AnalyzedVideo, SearchFilters } from './types';
import { searchVideos, getVideoDetails, getVideoSnippet, getChannelDetails } from './services/youtubeApi';
import { buildAnalyzedVideos } from './services/metrics';
import { exportToExcel } from './services/exportService';
import { apiUsageTracker, type UsageData } from './services/apiUsageTracker';
import Sidebar from './components/Sidebar';
import DataGrid from './components/DataGrid';
import CaptionModal from './components/CaptionModal';
import ChannelDetailModal from './components/ChannelDetailModal';
import FavoriteChannelsModal from './components/FavoriteChannelsModal';
import SettingsModal from './components/SettingsModal';

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

function App() {
  const [videos, setVideos] = useState<AnalyzedVideo[]>([]);
  const [filteredVideos, setFilteredVideos] = useState<AnalyzedVideo[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [captionVideo, setCaptionVideo] = useState<AnalyzedVideo | null>(null);
  const [channelVideo, setChannelVideo] = useState<AnalyzedVideo | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showFavorites, setShowFavorites] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [searchInfo, setSearchInfo] = useState('');
  const [usage, setUsage] = useState<UsageData>(apiUsageTracker.getUsage());

  // URL 분석 상태
  const [urlInput, setUrlInput] = useState('');

  const addToast = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  useEffect(() => {
    const unsubscribe = apiUsageTracker.subscribe(() => {
      setUsage(apiUsageTracker.getUsage());
    });
    return unsubscribe;
  }, []);

  // 필터 적용
  const applyFilters = useCallback(
    (allVideos: AnalyzedVideo[], filters: SearchFilters) => {
      let result = [...allVideos];

      if (filters.ciiFilter && filters.ciiFilter.length > 0) {
        result = result.filter((v) => filters.ciiFilter.includes(v.ciiGrade));
      }

      if (filters.minViews !== undefined) {
        result = result.filter((v) => v.viewCount >= filters.minViews!);
      }
      if (filters.maxViews !== undefined) {
        result = result.filter((v) => v.viewCount <= filters.maxViews!);
      }

      if (filters.minSubscribers !== undefined) {
        result = result.filter((v) => v.subscriberCount >= filters.minSubscribers!);
      }
      if (filters.maxSubscribers !== undefined) {
        result = result.filter((v) => v.subscriberCount <= filters.maxSubscribers!);
      }

      result.forEach((v, i) => {
        v.index = i + 1;
      });

      setFilteredVideos(result);
    },
    []
  );

  // 검색
  const handleSearch = useCallback(
    async (filters: SearchFilters) => {
      setIsLoading(true);
      setSearchInfo('');

      try {
        addToast(`"${filters.query}" 검색 중... (요청: ${filters.maxResults}개)`, 'info');
        const searchResults = await searchVideos(filters.query, {
          maxResults: filters.maxResults,
          order: filters.sortBy,
          publishedAfter: filters.publishedAfter,
          publishedBefore: filters.publishedBefore,
          regionCode: filters.regionCode,
        });

        console.log(`[검색] 요청: ${filters.maxResults}개, API 반환: ${searchResults.length}개`);

        if (searchResults.length === 0) {
          setVideos([]);
          setFilteredVideos([]);
          setSearchInfo('검색 결과가 없습니다.');
          addToast('검색 결과가 없습니다.', 'warning');
          return;
        }

        const uniqueResults = searchResults.filter(
          (v, i, arr) => arr.findIndex((x) => x.id === v.id) === i
        );
        console.log(`[검색] 중복 제거 후: ${uniqueResults.length}개`);

        const videoIds = uniqueResults.map((v) => v.id);
        const videoStats = await getVideoDetails(videoIds);
        console.log(`[검색] 영상 통계 조회: ${videoStats.size}개`);

        const channelIds = uniqueResults.map((v) => v.channelId);
        const channelStats = await getChannelDetails(channelIds);
        console.log(`[검색] 채널 통계 조회: ${channelStats.size}개`);

        const analyzed = buildAnalyzedVideos(
          uniqueResults,
          videoStats,
          channelStats,
          filters.includeShorts,
          filters.includeLongform
        );
        console.log(`[검색] 최종 분석 결과: ${analyzed.length}개`);

        setVideos(analyzed);
        applyFilters(analyzed, filters);
        setSearchInfo(`검색 완료 - ${analyzed.length}개 결과 (API ${uniqueResults.length}개 중)`);
        addToast(`${analyzed.length}개 영상을 분석했습니다.`, 'success');
      } catch (err: any) {
        addToast(err.message || '검색 중 오류가 발생했습니다.', 'error');
        setSearchInfo('오류 발생');
      } finally {
        setIsLoading(false);
      }
    },
    [addToast, applyFilters]
  );

  // URL 분석
  const handleUrlAnalyze = useCallback(async () => {
    if (!urlInput.trim()) return;

    const match = urlInput.match(/(?:v=|youtu\.be\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
    if (!match) {
      addToast('유효한 YouTube URL이 아닙니다.', 'error');
      return;
    }

    const videoId = match[1];
    setIsLoading(true);

    try {
      const videoStats = await getVideoDetails([videoId]);
      const snippet = await getVideoSnippet(videoId);

      if (!snippet) {
        addToast('영상 정보를 찾을 수 없습니다.', 'error');
        return;
      }

      const channelStats = await getChannelDetails([snippet.channelId]);

      const analyzed = buildAnalyzedVideos(
        [{
          id: videoId,
          title: snippet.title,
          channelId: snippet.channelId,
          channelTitle: snippet.channelTitle,
          publishedAt: snippet.publishedAt,
          thumbnailUrl: snippet.thumbnails?.medium?.url || '',
          description: snippet.description || '',
        }],
        videoStats,
        channelStats,
        true
      );

      setVideos(analyzed);
      setFilteredVideos(analyzed);
      setSearchInfo(`URL 분석 완료 - 1개 결과`);
      addToast('URL 분석이 완료되었습니다.', 'success');
    } catch (err: any) {
      addToast(err.message || 'URL 분석 중 오류가 발생했습니다.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [urlInput, addToast]);

  // 엑셀 내보내기
  const handleExport = useCallback(() => {
    if (filteredVideos.length === 0) {
      addToast('내보낼 데이터가 없습니다.', 'warning');
      return;
    }
    try {
      exportToExcel(filteredVideos);
      addToast('엑셀 파일이 다운로드되었습니다.', 'success');
    } catch (err: any) {
      addToast('엑셀 내보내기 실패: ' + err.message, 'error');
    }
  }, [filteredVideos, addToast]);

  return (
    <div className="app-layout">
      <Sidebar
        onSearch={handleSearch}
        isLoading={isLoading}
      />

      <div className="main-content">
        {/* Header */}
        <header className="header">
          <div className="header-logo">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            YT Bench
          </div>

          <div className="header-tabs">
            <button className="header-tab active">영상 검색</button>
          </div>

          <div className="header-url-bar">
            <input
              className="header-url-input"
              placeholder="YouTube URL 입력"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleUrlAnalyze()}
            />
            <button className="header-url-btn" onClick={handleUrlAnalyze} disabled={isLoading}>
              URL 분석
            </button>
          </div>

          <div className="header-right">
            <button className="header-icon-btn" onClick={() => setShowFavorites(true)} title="즐겨찾기 채널">
              ⭐
            </button>
            <button className="header-icon-btn" onClick={() => setShowSettings(true)} title="설정">
              ⚙️
            </button>
          </div>
        </header>

        {/* Data Area */}
        <div className="content-area">
          <DataGrid
            videos={filteredVideos}
            onCaptionClick={(v) => setCaptionVideo(v)}
            onChannelClick={(v) => setChannelVideo(v)}
            isLoading={isLoading}
          />
        </div>

        {/* Status Bar */}
        <div className="status-bar">
          <div className="status-bar-left">
            <div className="status-usage">
              <span title="YouTube Quota 사용량">
                📺 YT: <b className={usage.youtube.totalUnits > 7000 ? 'high-usage' : ''}>{usage.youtube.totalUnits.toLocaleString()}</b> / {usage.youtube.dailyLimit.toLocaleString()}
              </span>
              <span title="Gemini API 호출 비용">
                🤖 AI: <b>${usage.gemini.totalCost.toFixed(4)}</b>
              </span>
            </div>
            <span>{searchInfo || '좌측 검색 패널에서 검색을 시작하세요.'}</span>
          </div>
          <div className="status-bar-right">
            <span>{filteredVideos.length}개 / {videos.length}개</span>
            <button className="export-btn" onClick={handleExport} disabled={filteredVideos.length === 0}>
              📥 엑셀 내보내기
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      {captionVideo && (
        <CaptionModal
          video={captionVideo}
          onClose={() => setCaptionVideo(null)}
        />
      )}

      {channelVideo && (
        <ChannelDetailModal
          channelId={channelVideo.channelId}
          channelTitle={channelVideo.channelTitle}
          subscriberCount={channelVideo.subscriberCount}
          onClose={() => setChannelVideo(null)}
        />
      )}

      {showFavorites && (
        <FavoriteChannelsModal
          onClose={() => setShowFavorites(false)}
          onChannelClick={(channelId, channelTitle, subscriberCount) => {
            setChannelVideo({
              channelId,
              channelTitle,
              subscriberCount,
            } as AnalyzedVideo);
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Toasts */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
