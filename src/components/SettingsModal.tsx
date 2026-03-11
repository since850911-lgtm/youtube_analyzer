import { useState, useEffect } from 'react';
import { apiUsageTracker, type UsageData } from '../services/apiUsageTracker';

interface SettingsModalProps {
    onClose: () => void;
}

export default function SettingsModal({ onClose }: SettingsModalProps) {
    const [usage, setUsage] = useState<UsageData>(apiUsageTracker.getUsage());
    const [envStatus, setEnvStatus] = useState<{ youtube: boolean; gemini: boolean } | null>(null);

    useEffect(() => {
        fetch('http://localhost:3001/api/env-status')
            .then(res => res.json())
            .then(data => setEnvStatus(data))
            .catch(() => setEnvStatus({ youtube: false, gemini: false }));

        const unsubscribe = apiUsageTracker.subscribe(() => {
            setUsage(apiUsageTracker.getUsage());
        });
        return unsubscribe;
    }, []);

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <div className="modal-title">⚙️ 설정</div>
                    <button className="modal-close" onClick={onClose}>✕</button>
                </div>
                <div className="modal-body">
                    {/* 환경변수 상태 */}
                    <div className="settings-group">
                        <label className="settings-label">API 키 상태</label>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                                <span style={{
                                    display: 'inline-block',
                                    width: '8px',
                                    height: '8px',
                                    borderRadius: '50%',
                                    background: envStatus?.youtube ? 'var(--cii-great, #22c55e)' : 'var(--cii-bad, #ef4444)',
                                }} />
                                YouTube Data API — {envStatus === null ? '확인 중...' : envStatus.youtube ? '연결됨' : '미설정'}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                                <span style={{
                                    display: 'inline-block',
                                    width: '8px',
                                    height: '8px',
                                    borderRadius: '50%',
                                    background: envStatus?.gemini ? 'var(--cii-great, #22c55e)' : 'var(--cii-bad, #ef4444)',
                                }} />
                                Gemini API — {envStatus === null ? '확인 중...' : envStatus.gemini ? '연결됨' : '미설정'}
                            </div>
                        </div>
                        <div className="settings-hint" style={{ marginTop: '8px' }}>
                            프로젝트 루트의 <code>.env</code> 파일에서 API 키를 설정하세요.
                            <br />
                            <code>YOUTUBE_API_KEY=...</code> / <code>GEMINI_API_KEY=...</code>
                        </div>
                    </div>

                    <div className="usage-dashboard">
                        <div className="usage-title">
                            📊 API 사용량 (현재 세션)
                        </div>
                        <div className="usage-grid">
                            <div className="usage-card">
                                <div className="usage-card-title">
                                    <span>YouTube Quota</span>
                                    <span>{((usage.youtube.totalUnits / usage.youtube.dailyLimit) * 100).toFixed(1)}%</span>
                                </div>
                                <div className="usage-value">{usage.youtube.totalUnits.toLocaleString()}</div>
                                <div className="usage-progress-bg">
                                    <div
                                        className={`usage-progress-fill ${usage.youtube.totalUnits > 8000 ? 'danger' : usage.youtube.totalUnits > 5000 ? 'warning' : ''}`}
                                        style={{ width: `${Math.min(100, (usage.youtube.totalUnits / usage.youtube.dailyLimit) * 100)}%` }}
                                    ></div>
                                </div>
                                <div className="usage-detail">한도: {usage.youtube.dailyLimit.toLocaleString()} units</div>
                            </div>

                            <div className="usage-card">
                                <div className="usage-card-title">
                                    <span>Gemini Cost</span>
                                    <span>{usage.gemini.requestCount} reqs</span>
                                </div>
                                <div className="usage-value">${usage.gemini.totalCost.toFixed(4)}</div>
                                <div className="usage-detail">
                                    In: {(usage.gemini.promptTokens / 1000).toFixed(1)}K /
                                    Out: {(usage.gemini.candidatesTokens / 1000).toFixed(1)}K tokens
                                </div>
                            </div>
                        </div>
                        <button className="usage-reset-btn" onClick={() => apiUsageTracker.reset()}>
                            사용량 초기화
                        </button>
                    </div>
                </div>
                <div className="modal-footer">
                    <button className="modal-save-btn" onClick={onClose}>닫기</button>
                </div>
            </div>
        </div>
    );
}
