const API_URL = 'http://localhost:3001/api/user-data';

// === 메모리 캐시 ===
interface UserData {
    favoriteChannels: FavoriteChannel[];
    favoriteFolders: FavoriteFolder[];
    searchHistory: string[];
}

let cache: UserData = {
    favoriteChannels: [],
    favoriteFolders: [{ id: 'default', name: '기본 폴더' }],
    searchHistory: [],
};

let loaded = false;
let loadPromise: Promise<void> | null = null;

// === 서버 통신 ===
async function loadFromServer(): Promise<void> {
    if (loaded) return;
    if (loadPromise) return loadPromise;

    loadPromise = (async () => {
        try {
            const res = await fetch(API_URL);
            const json = await res.json();
            if (json.success && json.data) {
                cache = { ...cache, ...json.data };
            }
        } catch (e) {
            console.warn('서버에서 데이터 로드 실패, 기본값 사용:', e);
        }
        loaded = true;
    })();

    return loadPromise;
}

function saveToServer(): void {
    fetch(API_URL, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cache),
    }).catch((e) => console.warn('서버에 데이터 저장 실패:', e));
}

// 앱 시작 시 호출
export async function initStorage(): Promise<void> {
    await loadFromServer();
}

// === 검색 기록 ===
export function saveSearchHistory(queries: string[]): void {
    cache.searchHistory = queries.slice(0, 20);
    saveToServer();
}

export function getSearchHistory(): string[] {
    return cache.searchHistory;
}

// === 채널 즐겨찾기 ===
export interface FavoriteFolder {
    id: string;
    name: string;
}

export interface FavoriteChannel {
    channelId: string;
    channelTitle: string;
    thumbnailUrl: string;
    subscriberCount: number;
    addedAt: string;
    folderId?: string;
}

export function getFavoriteFolders(): FavoriteFolder[] {
    if (cache.favoriteFolders.length === 0) {
        return [{ id: 'default', name: '기본 폴더' }];
    }
    return cache.favoriteFolders;
}

export function saveFavoriteFolders(folders: FavoriteFolder[]): void {
    cache.favoriteFolders = folders;
    saveToServer();
}

export function getFavoriteChannels(): FavoriteChannel[] {
    return cache.favoriteChannels;
}

export function saveFavoriteChannels(channels: FavoriteChannel[]): void {
    cache.favoriteChannels = channels;
    saveToServer();
}

export function isChannelFavorite(channelId: string): boolean {
    return cache.favoriteChannels.some((c) => c.channelId === channelId);
}

export function toggleFavoriteChannel(channel: FavoriteChannel): boolean {
    const channels = [...cache.favoriteChannels];
    const idx = channels.findIndex((c) => c.channelId === channel.channelId);
    if (idx >= 0) {
        channels.splice(idx, 1);
        saveFavoriteChannels(channels);
        return false;
    } else {
        if (!channel.folderId) channel.folderId = 'default';
        channels.unshift(channel);
        saveFavoriteChannels(channels);
        return true;
    }
}
