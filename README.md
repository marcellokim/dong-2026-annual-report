# DONG 2026: THE ANNUAL REPORT

엠티 근황 발표용 **Awwwards급 3D AI-Slop 인터랙티브 웹 매거진 + 실시간 폰 탄막 컨트롤러**입니다.
빌드 과정 없는 순수 정적 HTML/CSS/JS 앱으로 GitHub Pages에 바로 올릴 수 있습니다.

## 1. 로컬 미리보기

```bash
cd /Users/ydmac/workspace/dong-2026-annual-report
python3 -m http.server 8000
```

- 발표 화면: `http://localhost:8000/`
- 모바일 리모컨 테스트: 발표 화면 우상단 `QR` 클릭 또는 `http://localhost:8000/?remote=룸코드`

## 2. 사진 / 시각 자료 구성

`assets/photos/` 폴더에 아래 파일이 반영되어 있습니다.

- BMW (Ch 01): `bmw-1.jpg` (가로 단체 셀카), `bmw-2.jpg` (세로 단체샷), `bmw-3.jpg` (바이크 탑승샷)
- F45 (Ch 02): 사진 없음 → 내장 인터랙티브 **45분 멘탈 붕괴 바이오 모니터** (`⚡ INTENSITY BOOST` 연동)
- 피시방 사건 (Ch 03): 사진 없음 → 내장 인터랙티브 **손 X-Ray & 사건 포렌식 도시에** (`💥 REPLAY IMPACT` 연동)
- 율촌 (Ch 04): `yulchon-1.png` (합격 이메일 원문 캡처, 클릭 확대 가능)

## 3. 발표 단축키 & 사용 팁

- 시작 화면: `⛶ 전체화면으로 시작` (또는 `창 모드로 시작`) — 시작 시 화면 절전 방지(Wake Lock) 자동 활성화
- 다음 챕터: `→` / `↓` / `PageDown` / `Space` / 터치 스와이프(좌) *(발표용 클리커 호환)*
- 이전 챕터: `←` / `↑` / `PageUp` / 터치 스와이프(우)
- `Home` / `End`: 첫 / 마지막 챕터 이동, `1` ~ `6`: 해당 챕터 바로 이동
- `Q` 또는 상단 `📱 참여` 칩: **대형 QR 모달** 열기/닫기 (멀리서도 스캔 가능 + 대형 룸 코드 표시)
- `V`: 영어 다큐 AI TTS 다시 듣기 / 중지 (챕터 재방문 시 자동 재생 안 함)
- `B`: BGM 켜기 / 끄기
- `T`: 데모 탄막 5발 발사 (연결 테스트용, 통계에는 합산 안 됨)
- `F`: 전체화면 토글
- 모바일에서 기본 URL(쿼리/해시 없음)을 열면 자동으로 **방 코드 입력 화면**으로 이동합니다. 모바일에서 발표하려면 `?presenter=1`을 붙이세요.

## 4. GitHub Pages 3줄 배포

```bash
git add . && git commit -m "DONG 2026 Annual Report"
gh repo create dong-2026-annual-report --public --source=. --push
# GitHub 저장소 Settings > Pages > Deploy from branch (main / root) 선택
```

배포된 `https://<아이디>.github.io/dong-2026-annual-report/` 링크를 열면 QR 코드도 자동으로 배포 URL을 가리킵니다.

## 5. 실시간 탄막 구조

별도 서버/회원가입 없이 공개 MQTT WSS 브로커(`broker.emqx.io`, 장애 시 `broker.hivemq.com` 자동 전환)를 사용합니다. 발표 화면을 열면 고유 룸 코드가 생성되어 URL 해시에 고정됩니다.

## 6. 나레이션 재생성

```bash
python3 scripts/generate_tts.py
```

`edge-tts`(영국 남성 다큐 톤 `en-GB-RyanNeural`)를 우선 시도하고, 실패 시 macOS `say -v Daniel` + `ffmpeg` 시네마틱 마스터링으로 폴백합니다.
