import { useState, useEffect } from 'react';
import {
    getFavoriteChannels,
    saveFavoriteChannels,
    getFavoriteFolders,
    saveFavoriteFolders,
    type FavoriteChannel,
    type FavoriteFolder,
    toggleFavoriteChannel
} from '../utils/storage';
import { searchChannels } from '../services/youtubeApi';
import { formatNumber } from '../utils/formatters';

interface FavoriteChannelsModalProps {
    onClose: () => void;
    onChannelClick: (channelId: string, channelTitle: string, subscriberCount: number) => void;
}

export default function FavoriteChannelsModal({ onClose, onChannelClick }: FavoriteChannelsModalProps) {
    const [channels, setChannels] = useState<FavoriteChannel[]>([]);
    const [folders, setFolders] = useState<FavoriteFolder[]>([]);
    const [activeFolderId, setActiveFolderId] = useState<string>('all');

    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);

    const [newFolderName, setNewFolderName] = useState('');

    useEffect(() => {
        setChannels(getFavoriteChannels());
        setFolders(getFavoriteFolders());
    }, []);

    const handleSearch = async () => {
        if (!searchQuery.trim()) return;

        setIsSearching(true);
        try {
            const results = await searchChannels(searchQuery);
            setSearchResults(results);
        } catch (err) {
            console.error(err);
        } finally {
            setIsSearching(false);
        }
    };

    const handleAddFromSearch = (ch: any) => {
        const success = toggleFavoriteChannel({
            channelId: ch.channelId,
            channelTitle: ch.channelTitle,
            thumbnailUrl: ch.thumbnailUrl,
            subscriberCount: ch.subscriberCount,
            addedAt: new Date().toISOString(),
            folderId: activeFolderId === 'all' || activeFolderId === 'default' ? 'default' : activeFolderId
        });
        if (success) {
            setChannels(getFavoriteChannels());
            setSearchResults([]);
            setSearchQuery('');
        }
    };

    const handleMoveFolder = (channelId: string, newFolderId: string) => {
        const updated = channels.map(c =>
            c.channelId === channelId ? { ...c, folderId: newFolderId } : c
        );
        saveFavoriteChannels(updated);
        setChannels(updated);
    };

    const handleRemove = (channelId: string) => {
        const updated = channels.filter((c) => c.channelId !== channelId);
        saveFavoriteChannels(updated);
        setChannels(updated);
    };

    const handleCreateFolder = () => {
        if (!newFolderName.trim()) return;
        const newFolder = { id: Date.now().toString(), name: newFolderName };
        const updated = [...folders, newFolder];
        saveFavoriteFolders(updated);
        setFolders(updated);
        setNewFolderName('');
        setActiveFolderId(newFolder.id);
    };

    const handleDeleteFolder = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        if (id === 'default') return;
        if (!confirm('폴더를 삭제하시겠습니까? 해당 폴더의 채널은 기본 폴더로 이동됩니다.')) return;

        const updatedFolders = folders.filter(f => f.id !== id);
        saveFavoriteFolders(updatedFolders);
        setFolders(updatedFolders);

        const updatedChannels = channels.map(c =>
            (c.folderId || 'default') === id ? { ...c, folderId: 'default' } : c
        );
        saveFavoriteChannels(updatedChannels);
        setChannels(updatedChannels);

        if (activeFolderId === id) setActiveFolderId('all');
    };

    const filteredChannels = activeFolderId === 'all'
        ? channels
        : channels.filter(c => (c.folderId || 'default') === activeFolderId);

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="favorite-channels-modal" onClick={(e) => e.stopPropagation()}>
                <div className="fav-modal-header">
                    <h2 style={{ margin: 0, fontSize: '16px', color: 'var(--text-primary)' }}>
                        ⭐ 즐겨찾기 관리
                    </h2>
                    <button className="modal-close-btn" onClick={onClose}>✕</button>
                </div>

                <div className="fav-modal-layout">
                    {/* Sidebar: Folders */}
                    <aside className="fav-sidebar">
                        <div className="fav-sidebar-title">Categories</div>
                        <div className="fav-folder-list">
                            <div
                                className={`fav-folder-item ${activeFolderId === 'all' ? 'active' : ''}`}
                                onClick={() => setActiveFolderId('all')}
                            >
                                📂 전체 보기
                            </div>
                            {folders.map(f => (
                                <div
                                    key={f.id}
                                    className={`fav-folder-item ${activeFolderId === f.id ? 'active' : ''}`}
                                    onClick={() => setActiveFolderId(f.id)}
                                >
                                    <span>#{f.name}</span>
                                    {f.id !== 'default' && (
                                        <button
                                            className="fav-folder-delete"
                                            onClick={(e) => handleDeleteFolder(e, f.id)}
                                        >✕</button>
                                    )}
                                </div>
                            ))}
                        </div>
                        <div style={{ marginTop: 'auto', paddingTop: '10px' }}>
                            <input
                                className="fav-search-input"
                                style={{ width: '100%', fontSize: '11px', marginBottom: '4px', boxSizing: 'border-box' }}
                                placeholder="새 폴더 이름"
                                value={newFolderName}
                                onChange={(e) => setNewFolderName(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleCreateFolder()}
                            />
                            <button className="fav-new-folder-btn" onClick={handleCreateFolder} style={{ width: '100%' }}>
                                + 폴더 추가
                            </button>
                        </div>
                    </aside>

                    {/* Main: Search and List */}
                    <main className="fav-main">
                        <div className="fav-search-bar">
                            <input
                                className="fav-search-input"
                                placeholder="채널명 또는 핸들(@) 또는 URL 검색"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                            />
                            <button className="fav-search-btn" onClick={handleSearch} disabled={isSearching}>
                                {isSearching ? '...' : '검색'}
                            </button>
                        </div>

                        <div className="fav-content-scroll">
                            {/* Search Results */}
                            {searchResults.length > 0 && (
                                <div className="fav-search-results">
                                    <h4 style={{ margin: '0 0 10px', fontSize: '12px', color: 'var(--accent-mint)' }}>
                                        🔍 검색 결과
                                    </h4>
                                    {searchResults.map(ch => (
                                        <div key={ch.channelId} className="search-result-item">
                                            <div className="search-result-info">
                                                <img src={ch.thumbnailUrl} className="search-result-thumb" alt="" />
                                                <div className="search-result-name">{ch.channelTitle}</div>
                                            </div>
                                            <button
                                                className="search-result-add-btn"
                                                onClick={() => handleAddFromSearch(ch)}
                                            >
                                                + 이 폴더에 추가
                                            </button>
                                        </div>
                                    ))}
                                    <button
                                        className="filter-reset-btn"
                                        onClick={() => setSearchResults([])}
                                        style={{ width: '100%', marginTop: '4px', fontSize: '11px' }}
                                    >
                                        결과 닫기
                                    </button>
                                </div>
                            )}

                            {/* Channel List */}
                            <div className="fav-channel-list">
                                {filteredChannels.length === 0 ? (
                                    <div className="fav-empty">
                                        즐겨찾기한 채널이 없습니다.
                                    </div>
                                ) : (
                                    filteredChannels.map(ch => (
                                        <div key={ch.channelId} className="fav-channel-item">
                                            <div
                                                className="fav-channel-info"
                                                onClick={() => {
                                                    onChannelClick(ch.channelId, ch.channelTitle, ch.subscriberCount);
                                                    onClose();
                                                }}
                                            >
                                                <img src={ch.thumbnailUrl} className="fav-channel-thumb" alt="" />
                                                <div className="fav-channel-text">
                                                    <div className="fav-channel-name">{ch.channelTitle}</div>
                                                    <div className="fav-channel-subs">구독자 {formatNumber(ch.subscriberCount)}</div>
                                                </div>
                                            </div>
                                            <select
                                                className="fav-folder-select"
                                                value={ch.folderId || 'default'}
                                                onChange={(e) => handleMoveFolder(ch.channelId, e.target.value)}
                                                onClick={(e) => e.stopPropagation()}
                                                title="폴더 이동"
                                            >
                                                {folders.map(f => (
                                                    <option key={f.id} value={f.id}>{f.name}</option>
                                                ))}
                                            </select>
                                            <button
                                                className="fav-remove-btn"
                                                onClick={() => handleRemove(ch.channelId)}
                                                title="즐겨찾기 해제"
                                            >✕</button>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </main>
                </div>
            </div>
        </div>
    );
}
