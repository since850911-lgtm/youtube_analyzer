import { useState } from 'react';
import type { AnalyzedVideo } from '../types';
import { fetchCaptions } from '../services/captionService';
import { analyzeWithGemini } from '../services/geminiService';

interface CaptionModalProps {
    video: AnalyzedVideo;
    onClose: () => void;
}

type AnalysisType = 'summary' | 'benchmark' | 'keywords' | 'custom';

export default function CaptionModal({ video, onClose }: CaptionModalProps) {
    const [captionText, setCaptionText] = useState('');
    const [isLoadingCaption, setIsLoadingCaption] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [analysisResult, setAnalysisResult] = useState('');
    const [activeAnalysis, setActiveAnalysis] = useState<AnalysisType | null>(null);
    const [captionError, setCaptionError] = useState('');
    const [customPrompt, setCustomPrompt] = useState('');

    const handleExtract = async () => {
        setIsLoadingCaption(true);
        setCaptionError('');
        try {
            const result = await fetchCaptions(video.id);
            setCaptionText(result.fullText);
        } catch (err: any) {
            setCaptionError(err.message || '자막을 가져올 수 없습니다.');
        } finally {
            setIsLoadingCaption(false);
        }
    };

    const handleAnalyze = async (type: AnalysisType) => {
        if (!captionText) {
            setCaptionError('먼저 자막을 추출해주세요.');
            return;
        }

        setIsAnalyzing(true);
        setActiveAnalysis(type);
        setAnalysisResult('');
        setCaptionError('');
        try {
            const result = await analyzeWithGemini(captionText, type, customPrompt);
            setAnalysisResult(result.result);
        } catch (err: any) {
            setCaptionError(err.message || 'AI 분석 중 오류가 발생했습니다.');
        } finally {
            setIsAnalyzing(false);
        }
    };

    const [copied, setCopied] = useState<'caption' | 'result' | null>(null);

    const handleCopy = (text: string, type: 'caption' | 'result') => {
        navigator.clipboard.writeText(text);
        setCopied(type);
        setTimeout(() => setCopied(null), 2000);
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" style={{ maxWidth: '800px' }} onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <div className="modal-title">
                        📝 자막 추출 & AI 분석
                    </div>
                    <button className="modal-close" onClick={onClose}>✕</button>
                </div>

                <div className="modal-body">
                    {/* 영상 정보 */}
                    <div style={{ marginBottom: '16px', padding: '12px', background: 'var(--bg-input)', borderRadius: '8px' }}>
                        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                            <img
                                src={video.thumbnailUrl}
                                alt=""
                                style={{ width: '120px', height: '68px', borderRadius: '6px', objectFit: 'cover' }}
                            />
                            <div>
                                <div style={{ fontWeight: 600, fontSize: '13px', marginBottom: '4px' }}>{video.title}</div>
                                <div style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>
                                    {video.channelTitle} · 조회수 {video.viewCount.toLocaleString()}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 자막 추출 */}
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                        <button className="sidebar-search-btn" style={{ flex: 'none', padding: '8px 20px' }} onClick={handleExtract} disabled={isLoadingCaption}>
                            {isLoadingCaption ? '추출 중...' : '🎯 자막 추출'}
                        </button>
                    </div>

                    {captionError && (
                        <div style={{ color: 'var(--cii-bad)', fontSize: '12px', marginBottom: '12px', padding: '8px', background: 'rgba(239,68,68,0.1)', borderRadius: '6px' }}>
                            ⚠️ {captionError}
                        </div>
                    )}

                    {captionText && (
                        <>
                            <textarea
                                className="caption-text-area"
                                value={captionText}
                                readOnly
                            />
                            <div style={{ marginTop: '8px', marginBottom: '4px' }}>
                                <button
                                    className="caption-btn"
                                    onClick={() => handleCopy(captionText, 'caption')}
                                    style={{
                                        padding: '8px 20px',
                                        fontSize: '12px',
                                        background: copied === 'caption' ? 'rgba(34,197,94,0.2)' : undefined,
                                        borderColor: copied === 'caption' ? 'var(--cii-great)' : undefined,
                                        color: copied === 'caption' ? 'var(--cii-great)' : undefined,
                                    }}
                                >
                                    {copied === 'caption' ? '✅ 복사 완료!' : '📋 자막 복사'}
                                </button>
                            </div>
                        </>
                    )}

                    {/* AI 분석 */}
                    {captionText && (
                        <div className="ai-analysis-section">
                            <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px', color: 'var(--text-secondary)' }}>
                                🤖 AI 분석 (Gemini)
                            </div>
                            <div className="ai-btn-group">
                                <button className={`ai-btn ${activeAnalysis === 'summary' ? 'active' : ''}`} onClick={() => handleAnalyze('summary')} disabled={isAnalyzing}>
                                    📋 내용 요약
                                </button>
                                <button className={`ai-btn ${activeAnalysis === 'benchmark' ? 'active' : ''}`} onClick={() => handleAnalyze('benchmark')} disabled={isAnalyzing}>
                                    🎯 벤치마킹 포인트
                                </button>
                                <button className={`ai-btn ${activeAnalysis === 'keywords' ? 'active' : ''}`} onClick={() => handleAnalyze('keywords')} disabled={isAnalyzing}>
                                    🔑 키워드 추출
                                </button>
                            </div>

                            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                                <input
                                    className="sidebar-input"
                                    placeholder="커스텀 프롬프트 입력..."
                                    value={customPrompt}
                                    onChange={(e) => setCustomPrompt(e.target.value)}
                                    style={{ flex: 1 }}
                                />
                                <button className="ai-btn" onClick={() => handleAnalyze('custom')} disabled={isAnalyzing || !customPrompt}>
                                    실행
                                </button>
                            </div>

                            {isAnalyzing && (
                                <div className="loading-overlay" style={{ padding: '30px' }}>
                                    <div className="spinner" />
                                    <span>AI가 분석 중입니다...</span>
                                </div>
                            )}

                            {analysisResult && (
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '6px' }}>
                                        <button className="caption-btn" onClick={() => handleCopy(analysisResult, 'result')} style={{ background: copied === 'result' ? 'rgba(34,197,94,0.2)' : undefined, borderColor: copied === 'result' ? 'var(--cii-great)' : undefined, color: copied === 'result' ? 'var(--cii-great)' : undefined }}>
                                            {copied === 'result' ? '✅ 복사 완료!' : '📋 결과 복사'}
                                        </button>
                                    </div>
                                    <div className="ai-result">{analysisResult}</div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
