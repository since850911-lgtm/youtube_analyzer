import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// .env 파일에서 환경변수 로드
try {
  const envContent = fs.readFileSync(path.join(__dirname, '.env'), 'utf-8');
  for (const line of envContent.split('\n')) {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = (match[2] || '').trim().replace(/^['"]|['"]$/g, '');
    }
  }
} catch {}

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'user-data.json');

const DEFAULT_DATA = {
  favoriteChannels: [],
  favoriteFolders: [{ id: 'default', name: '기본 폴더' }],
  searchHistory: [],
};

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// 환경변수 상태 확인
app.get('/api/env-status', (req, res) => {
  res.json({
    youtube: !!process.env.YOUTUBE_API_KEY,
    gemini: !!process.env.GEMINI_API_KEY,
  });
});

// YouTube API 범용 프록시 — 프론트엔드 대신 API 키를 붙여서 Google에 요청
app.get('/api/youtube/:endpoint', async (req, res) => {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: { message: 'YOUTUBE_API_KEY 환경변수가 설정되지 않았습니다.' } });
  }

  try {
    const url = new URL(`https://www.googleapis.com/youtube/v3/${req.params.endpoint}`);
    for (const [key, value] of Object.entries(req.query)) {
      url.searchParams.set(key, String(value));
    }
    url.searchParams.set('key', apiKey);

    const response = await fetch(url.toString());
    const data = await response.json();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
});

/**
 * HTML 엔티티 디코딩
 */
function decodeHtmlEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n)))
    .replace(/\n/g, ' ');
}

/**
 * YouTube innertube IOS 클라이언트를 통해 자막 트랙 목록 가져오기
 */
async function getCaptionTracks(videoId) {
  const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'com.google.ios.youtube/19.45.4 (iPhone16,2; U; CPU iOS 18_1_0 like Mac OS X;)',
    },
    body: JSON.stringify({
      videoId,
      context: {
        client: {
          hl: 'ko',
          gl: 'KR',
          clientName: 'IOS',
          clientVersion: '19.45.4',
          deviceMake: 'Apple',
          deviceModel: 'iPhone16,2',
          osName: 'iPhone',
          osVersion: '18.1.0.22B83',
        }
      },
      contentCheckOk: true,
      racyCheckOk: true,
    }),
  });

  const data = await res.json();
  const tracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks;

  if (!tracks || tracks.length === 0) {
    throw new Error('이 영상에는 사용 가능한 자막이 없습니다.');
  }

  return tracks;
}

/**
 * 자막 XML을 가져와서 파싱
 */
async function fetchCaptionText(baseUrl) {
  const res = await fetch(baseUrl, {
    headers: {
      'User-Agent': 'com.google.ios.youtube/19.45.4 (iPhone16,2; U; CPU iOS 18_1_0 like Mac OS X;)',
    }
  });

  const xml = await res.text();

  if (!xml || xml.length < 10) {
    throw new Error('자막 데이터를 가져올 수 없습니다.');
  }

  const captions = [];
  const regex = /<text\s+start="([\d.]+)"\s+dur="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g;
  let match;
  while ((match = regex.exec(xml)) !== null) {
    const text = decodeHtmlEntities(match[3]).trim();
    if (text) {
      captions.push({
        text,
        start: parseFloat(match[1]),
        dur: parseFloat(match[2]),
      });
    }
  }

  if (captions.length === 0) {
    throw new Error('자막 텍스트를 파싱할 수 없습니다.');
  }

  return captions;
}

// 자막 추출 엔드포인트
app.get('/api/captions/:videoId', async (req, res) => {
  try {
    const { videoId } = req.params;
    const preferredLang = req.query.lang || 'ko';

    const tracks = await getCaptionTracks(videoId);

    // 우선 순위: 선호 언어 수동 > 선호 언어 자동 > 영어 수동 > 영어 자동 > 첫 번째
    let selectedTrack = tracks.find(t => t.languageCode === preferredLang && t.kind !== 'asr');
    if (!selectedTrack) selectedTrack = tracks.find(t => t.languageCode === preferredLang);
    if (!selectedTrack) selectedTrack = tracks.find(t => t.languageCode === 'en' && t.kind !== 'asr');
    if (!selectedTrack) selectedTrack = tracks.find(t => t.languageCode === 'en');
    if (!selectedTrack) selectedTrack = tracks[0];

    const captions = await fetchCaptionText(selectedTrack.baseUrl);
    const fullText = captions.map(c => c.text).join(' ');

    res.json({
      success: true,
      captions,
      fullText,
      language: selectedTrack.languageCode,
      languageName: selectedTrack.name?.simpleText || selectedTrack.languageCode,
      isAutoGenerated: selectedTrack.kind === 'asr',
    });
  } catch (error) {
    console.error('자막 추출 오류:', error.message);
    res.status(500).json({ success: false, error: error.message || '자막을 가져올 수 없습니다.' });
  }
});

// Gemini API 프록시
app.post('/api/gemini', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY 환경변수가 설정되지 않았습니다.');
    }
    const { prompt, text } = req.body;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: `${prompt}\n\n---\n\n${text}` }]
          }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 4096,
          }
        })
      }
    );

    const data = await response.json();

    if (data.error) {
      throw new Error(data.error.message);
    }

    const result = data.candidates?.[0]?.content?.parts?.[0]?.text || '결과를 생성할 수 없습니다.';
    const usage = data.usageMetadata || { promptTokenCount: 0, candidatesTokenCount: 0 };
    res.json({ success: true, result, usage });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message || 'Gemini API 오류' });
  }
});

// === 사용자 데이터 파일 저장 API ===
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readUserData() {
  ensureDataDir();
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(DEFAULT_DATA, null, 2), 'utf-8');
    return { ...DEFAULT_DATA };
  }
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
  } catch {
    return { ...DEFAULT_DATA };
  }
}

app.get('/api/user-data', (req, res) => {
  try {
    const data = readUserData();
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/user-data', (req, res) => {
  try {
    ensureDataDir();
    const data = req.body;
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`🚀 프록시 서버가 포트 ${PORT}에서 실행 중입니다.`);
});
