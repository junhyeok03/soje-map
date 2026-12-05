# 소제동, 사라진 호수 위에 남은 시간

대전 소제동의 시간을 따라가는 디지털 전시 웹사이트입니다. 소제동 이야기를 소개하는 전시 페이지와, 철도관사촌의 과거·현재·미래를 걸으며 탐색하는 인터랙티브 지도 "소제, 시간의 지도"로 구성됩니다.

## 사이트 구성

| 주소 | 내용 | 진입 파일 |
|---|---|---|
| `/` | 대표 페이지 (표지 · 이야기/지도 카드 · 프로젝트 소개) | `src/home/Home.jsx` |
| `/story` | 소제동 소개 전시 (세로 스크롤) | `src/App.jsx` |
| `/map` | 소제, 시간의 지도 | `src/map/MapPage.jsx` |

- `src/main.jsx`가 주소를 보고 세 페이지 중 하나만 불러옵니다(`React.lazy`). 모르는 주소는 대표 페이지로 보냅니다.
- 세 페이지 모두 `src/SiteHeader.jsx` 공통 헤더를 씁니다.
- 지도 화면: 데스크톱은 왼쪽 패널(장소 목록 ↔ 상세) + 지도 + 아래 시대 슬라이더, 모바일은 지도 + 바텀시트(손잡이를 누르거나 위아래로 끌기)입니다.

## 지도 기능

- OpenStreetMap + Leaflet 기반 소제동 지도, 실제 장소 6곳의 검증 좌표
- 장소별 근대·현대·미래 내용: 현대는 대전광역시 사진 아카이브 사진, 근대·미래는 AI 상상 이미지
- 걸으며 체험하기: 현장 모드(휴대폰 GPS)와 시연 모드(대전역 출발, 점 드래그·자동 걷기)
- 도착 이벤트: 장소 반경 30m 진입 시 도착 카드, 근대 탭 바로 열기, 방문 표시와 6곳 완주
- 지도 안 길안내: 다음 장소까지 실제 도보 경로 점선, 방향·직선거리·도보 추정 시간
- 카카오맵·구글 지도 도보 길찾기 링크 (지도의 회색 점을 출발지로 사용, API 키 불필요)

현재 사진은 대전광역시 사진 아카이브의 워터마크 웹 게시용 자료이며, 화면에 촬영일과 출처 링크를 표시합니다. 근대와 미래 이미지는 발표용 AI 상상도로서 근대는 역사적 사실 사진이 아니며 미래는 확정 계획이 아닙니다. 출처와 생성 안내는 `public/locations/ATTRIBUTIONS.md`와 `public/locations/generated/README.md`에 정리했습니다.

## 디자인 시스템

디자인과의 SOJE 디자인 시스템(`src/styles/soje.css`, Pretendard 폰트)을 씁니다. 색·간격·모서리는 `var(--text-secondary)`처럼 토큰 변수로, 버튼·칩·배지 등은 `sj-` 클래스로 씁니다. 규칙 원문은 `SOJE_HTML.zip` 안의 `디자인원칙.md`, `지도가이드.md`에 있으며, 이 파일은 공개 저장소에 올리지 않습니다.

## 로컬 실행

Node.js 22.18 이상이 필요합니다.

```bash
npm install
npm run dev
```

터미널에 표시되는 Vite 로컬 주소(기본 `http://localhost:5173/`)를 브라우저에서 엽니다.

## 작업 시 필수 사항

1. **Node.js 22.18 이상**을 사용합니다. 테스트가 TypeScript 파일(`src/map/arrival.ts` 등)을 Node로 직접 불러오는데, 이 기능이 22.18부터 기본으로 켜집니다.
2. **장소의 좌표나 순서를 바꾸면 도보 경로를 다시 생성합니다.** 장소 데이터는 `src/map/locations.ts`에 있고, 시연 모드의 걷기 경로는 `src/map/walkRoutes.ts`에 미리 저장되어 있습니다. `src/map/walkRoutes.ts`는 직접 고치지 말고 아래 명령으로 다시 만듭니다(인터넷 연결 필요).

   ```bash
   npm run routes
   ```

3. **푸시 전에 CI와 같은 검사를 통과시킵니다.**

   ```bash
   npm run build && npm test
   ```

4. **휴대폰 GPS(현장 모드)는 배포된 HTTPS 주소에서 확인합니다.** 휴대폰에서 `http://192.168.x.x:5173` 같은 주소로 접속하면 브라우저가 위치 기능을 막습니다. 노트북 로컬에서는 시연 모드로 확인합니다.
5. **이미지를 추가하면 출처를 함께 적습니다.** 지도 사진은 `public/locations/ATTRIBUTIONS.md`, AI 이미지는 `public/locations/generated/README.md`에 기록하고, AI 이미지는 화면에도 AI 생성임을 표시합니다. 소개 페이지 이미지는 `public/images/soje/`에 두고 `src/data/chapters.js`에서 경로를 지정합니다.

## 파일 구조

```txt
src/
  main.jsx          주소별 페이지 선택
  home/             대표 페이지
  SiteHeader.jsx    공통 헤더
  App.jsx, App.css  소개 페이지
  data/chapters.js  소개 페이지 장면 데이터
  styles/soje.css   디자인 시스템 (+ fonts/)
  map/              지도 페이지 (TypeScript)
    SojeMapExperience.tsx  화면 (패널, 도착 카드, 길찾기)
    InteractiveMap.tsx     Leaflet 지도
    locations.ts           장소 데이터
    arrival.ts             거리·도착 판정·경로 계산·길찾기 링크
    useWalkTracker.ts      현장 모드(GPS)·시연 모드
    walkRoutes.ts          도보 경로 데이터 (스크립트로 생성)
scripts/
  fetch-walk-routes.mjs    walkRoutes.ts 생성 스크립트
tests/                     지도 로직 테스트 (npm test)
public/
  images/soje/             소개 페이지 이미지
  locations/               지도 장소 사진과 출처 문서
backend/                   Spring Boot 백엔드 골격 (현재 프론트에서 사용하지 않음)
deployment/                배포 설정
```

## 백엔드

Maven 3.6.3 이상과 Java 21이 필요합니다. 현재 프론트엔드는 백엔드를 사용하지 않습니다.

```bash
mvn -f backend/pom.xml spring-boot:run
```

상태 확인 경로는 `http://localhost:8080/actuator/health`입니다.

## 배포

배포 방식(Vercel 또는 학교 서버)은 아직 정하지 않았습니다. 두 방식 모두를 위한 설정이 들어 있습니다.

- **Vercel:** `vercel.json`이 모든 경로를 `index.html`로 보내 `/story`, `/map`을 새로고침해도 열립니다.
- **Docker:** `docker compose up -d`로 Vite 빌드 결과를 Nginx 컨테이너(`18080` 포트)에서 서빙합니다. 지금은 루트(`/`) 경로 기준으로만 빌드되므로, 학교 Nginx를 거치는 `https://daisy.wisoft.dev/junhyeok/pj` 경로에서 쓰려면 배포 방식을 정한 뒤 경로 설정을 추가해야 합니다. 라즈베리파이 절차는 `deployment/RASPBERRY_PI.md`에 있습니다.

GitHub Actions는 빌드와 테스트(프론트엔드, 백엔드, Docker 이미지)까지만 수행합니다.
