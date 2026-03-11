# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 개요

YT Bench — YouTube 영상 검색·분석 도구. YouTube Data API로 영상/채널 통계를 수집하고, CII(Content Impact Index) 등 자체 지표를 계산하며, Gemini AI로 자막을 분석한다.

## 개발 명령어

```bash
npm run dev          # Vite 프론트엔드(5173) + Express 백엔드(3001) 동시 실행
npm run dev:front    # Vite 프론트엔드만
npm run dev:server   # Express 서버만
npm run build        # TypeScript 빌드 + Vite 프로덕션 빌드
npm run lint         # ESLint 실행
```

## 아키텍처

**프론트엔드**: React 19 + TypeScript + Vite (SPA)
**백엔드**: Express (server.js) — 포트 3001, 네 가지 역할:
1. `/api/youtube/:endpoint` — YouTube Data API 범용 프록시 (서버에서 API 키 주입)
2. `/api/captions/:videoId` — YouTube innertube IOS 클라이언트로 자막 추출 (CORS 우회)
3. `/api/gemini` — Gemini API 프록시 (서버 환경변수의 API 키 사용)
4. `/api/user-data` — 사용자 설정(즐겨찾기, 검색기록) 파일 저장 (`data/user-data.json`)

**데이터 흐름**: 검색 → YouTube Search API → Video Details API → Channel Details API → metrics 계산 → DataGrid 표시

## 핵심 모듈

- `src/services/youtubeApi.ts` — YouTube Data API v3 래퍼. 페이지네이션, 배치 처리(50개씩) 포함. API quota 사용량을 `apiUsageTracker`에 기록
- `src/services/metrics.ts` — CII, 채널 기여도, 성과도, 참여율 계산. `buildAnalyzedVideos()`가 검색 결과+통계를 합쳐 `AnalyzedVideo` 배열 생성
- `src/services/geminiService.ts` — 자막 AI 분석 (요약/벤치마킹/키워드/커스텀). Express 프록시 경유
- `src/services/captionService.ts` — 프론트에서 자막 요청
- `src/services/apiUsageTracker.ts` — YouTube quota(단위) + Gemini 비용($) 실시간 추적. localStorage 저장, 옵저버 패턴
- `src/utils/storage.ts` — 즐겨찾기, 검색 기록. 메모리 캐시 + 서버 파일 동기화
- `src/types/index.ts` — 모든 타입 정의

## 주요 지표 공식

- **CII** = (조회수 / 구독자수) × 100 → 등급: Great!!(≥1000), Good(≥300), Not bad(≥100), Soso(≥50), Bad
- **채널 기여도** = (영상 조회수 / 채널 평균 조회수) × 100%
- **참여율** = (좋아요 + 댓글) / 조회수 × 100%

## 설계 결정과 이유

### 자막 추출을 서버에서 하는 이유
`server.js`의 `/api/captions/:videoId`는 YouTube innertube IOS 클라이언트를 에뮬레이션하여 자막을 가져온다. 브라우저에서 직접 호출하면 CORS로 차단되기 때문. User-Agent를 iOS YouTube 앱으로 위장하므로 이 값을 변경하면 자막 추출이 깨진다.

### 모든 외부 API 호출을 서버 프록시하는 이유
YouTube Data API와 Gemini API 호출 모두 Express 서버를 경유한다. API 키는 서버의 `.env` 환경변수에만 존재하며, 프론트엔드에는 전혀 노출되지 않는다.

### 검색 시 1.5배 여유분 요청
`youtubeApi.ts`의 `searchVideos()`는 요청 수의 150%를 API에 요청한 뒤 잘라서 반환한다. YouTube Search API가 요청한 maxResults보다 적게 반환하는 경우가 빈번하기 때문. 이 비율(1.5)을 줄이면 사용자가 기대한 결과 수보다 적게 나올 수 있다.

### 채널 Top 영상 조회 방식
`getChannelTopVideos()`는 업로드 재생목록에서 최대 500개 영상 ID를 수집한 뒤 Videos API로 통계를 가져와 조회수 정렬한다. Search API의 `order=viewCount`를 쓰지 않는 이유: Search는 호출당 100 quota이고, PlaylistItems+Videos는 호출당 1 quota이므로 quota 효율이 10배 이상 좋다.

### 스토리지 이중 구조
`storage.ts`는 메모리 캐시 + Express 서버 파일(`data/user-data.json`) 동기화 구조. localStorage가 아닌 서버 파일을 쓰는 이유: 브라우저 데이터 초기화에 대비하여 즐겨찾기와 검색 기록을 영구 보존하기 위함. 반면 `apiUsageTracker.ts`는 localStorage만 사용 — 사용량 데이터는 세션 간 영속성이 덜 중요하기 때문.

### API 키는 서버 환경변수에서 관리
`.env` 파일에 `YOUTUBE_API_KEY`와 `GEMINI_API_KEY`를 설정. `server.js`가 시작 시 읽어서 모든 외부 API 호출에 사용. 프론트엔드 코드에는 API 키가 전혀 존재하지 않는다.

### CII 필터는 프론트엔드 후처리
CII 등급, 조회수, 구독자수 필터는 API 호출 후 클라이언트에서 필터링한다. YouTube API에는 이런 복합 필터가 없으므로, 먼저 넉넉하게 가져온 뒤 클라이언트에서 걸러내는 구조.

### CSS는 단일 파일
모든 스타일은 `App.css` 한 파일에 작성되어 있다. CSS Modules나 styled-components를 쓰지 않는다. 컴포넌트별 분리 없이 클래스명 기반으로 관리.

## 수정 시 위험 요소 (Sonnet 대비)

### 절대 변경하면 안 되는 것
- `server.js`의 innertube User-Agent 문자열과 IOS 클라이언트 context — 값이 바뀌면 자막 추출이 완전히 깨짐. 현재 버전: `20.03.2` (iOS 18.3). YouTube가 구버전을 차단하면 최신 버전으로 업데이트 필요
- `server.js`의 자막 XML 파싱 정규식 — YouTube 응답 형식에 맞춰져 있음
- YouTube API quota 단위 (`logYouTube(100)` for Search, `logYouTube(1)` for Videos/Channels/PlaylistItems) — 실제 Google quota 비용에 맞춘 값
- 업로드 재생목록 ID 변환 로직 `channelId.replace(/^UC/, 'UU')` — YouTube 내부 규칙

### 흔한 실수 패턴
- `storage.ts`를 localStorage로 바꾸려 하면 안 됨 — 서버 파일 영속성이 핵심 설계 의도
- `searchVideos()`의 1.5배 요청 로직을 "비효율적"으로 판단해 제거하면 결과가 부족해짐
- `server.js`를 TypeScript로 마이그레이션하면 `npm run dev:server`가 ts-node/tsx 없이는 깨짐
- Gemini 모델명(`gemini-3-flash-preview`)은 `server.js`에 하드코딩되어 있음 — 모델 변경 시 서버 파일도 수정 필요
- `formatDuration()`과 `isShortsDuration()`은 ISO 8601 duration 파싱에 정규식 사용 — Day.js 등으로 교체 시 동작이 미묘하게 달라질 수 있음
- 엑셀 내보내기(`exportService.ts`)의 한국어 컬럼명은 의도적 — 영어로 바꾸면 사용자 경험이 깨짐
- `.env` 파일에 API 키가 있으므로 절대 커밋하면 안 됨 (`.gitignore`에 등록됨)

### 포트와 URL 하드코딩
- Express 서버: 포트 3001 (`server.js`)
- 프론트엔드에서 서버 참조: `http://localhost:3001` (`youtubeApi.ts`, `captionService.ts`, `geminiService.ts`, `storage.ts`)
- 포트를 바꾸려면 이 5개 파일을 모두 수정해야 함
