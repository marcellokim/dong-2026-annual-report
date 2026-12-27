// =========================================================
// DONG 2026: THE ANNUAL REPORT — Content & Config
// =========================================================

export const APP_CONFIG = {
  title: 'DONG 2026: THE ANNUAL REPORT',
  mqttBrokers: [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
  ],
  topicPrefix: 'dong2026/annual-report',
  presenceIntervalMs: 5000,
  presenceTtlMs: 14000,
  stateIntervalMs: 5000,
  stateStaleMs: 15000,
};

export const NICK_ADJ = ['졸린', '배고픈', '에겐', '테토', '현타온', '과몰입', '억까당한', '퇴근한'];
export const NICK_NOUN = ['망동', '동보', '인턴', '헬린이', '줴줴', '티원팬'];

export function randomNick() {
  const adj = NICK_ADJ[Math.floor(Math.random() * NICK_ADJ.length)];
  const noun = NICK_NOUN[Math.floor(Math.random() * NICK_NOUN.length)];
  const num = 10 + Math.floor(Math.random() * 90);
  return `${adj} ${noun}${num}`.slice(0, 12);
}

export const MEME_BUTTONS = [
  { id: 'jje', text: '줴줴이야~', color: '#a855f7' },
  { id: 't1', text: '엄 티~원', color: '#ef4444' },
  { id: 'gjd', text: '개좆동', color: '#f97316' },
  { id: 'md', text: '망동', color: '#eab308' },
  { id: 'jr', text: '지랄ㄴ', color: '#ec4899' },
  { id: 'dbs', text: '동보내세무', color: '#22d3ee' },
  { id: 'empty', text: '알맹이 없음', color: '#8b5cf6' },
  { id: 'aislop', text: 'AI냄새', color: '#10b981' },
  { id: 'egen', text: '에겐남ㅋㅋ', color: '#fb7185', wide: true },
];

export const CHAPTERS = [
  {
    id: 0,
    code: '00',
    navLabel: 'OPENING',
    kicker: 'KEYNOTE · 2026 ANNUAL REPORT',
    title: 'DONG 2026:\nTHE ANNUAL REPORT',
    koTitle: '2026 동 근황 결산 보고서',
    slogan:
      'Reimagining the Future of Barely Getting By. Powered by Next-Gen Procrastination™',
    badges: [
      'AWWWARDS NOMINEE (SELF-AWARDED)',
      '99.97% PURE AI SLOP',
      'ZERO SUBSTANCE GUARANTEED',
    ],
    reactions: ['시작부터 AI냄새', '기대 0%', '빨리 해라'],
    audio: './assets/audio/ch00.mp3',
    ttsText:
      'Ladies and gentlemen. Welcome to the 2026 Annual Report of Dong. Engineered with cutting-edge artificial intelligence, and virtually zero actual substance. Please scan the code and prepare to roast.',
    subtitle:
      '신사 숙녀 여러분, 2026 동 근황 결산에 오신 걸 환영합니다. 최첨단 AI로 빚어냈으나 알맹이는 거의 없습니다. QR을 찍고 지금 바로 야유를 발사하세요.',
    theme: {
      primary: 0x8b5cf6,
      secondary: 0x22d3ee,
      fog: 0x05050a,
    },
  },
  {
    id: 1,
    code: '01',
    navLabel: 'BMW',
    kicker: 'CHAPTER 01 · BAVARIAN MOBILITY SYNERGY',
    title: 'GLOBAL MOBILITY\nLEADERSHIP',
    koTitle: 'BMW 인턴십 수료 & 인턴 친구들 만남',
    desc: '바이에른 정밀 공학의 최전선에서 패러다임 시프트를 주도(한 척)하며 인턴십을 무사히 수료했습니다. 무엇보다 좋은 인턴 친구들을 잔뜩 만난 것이 2026년 최대 아웃풋입니다.',
    kpis: [
      { label: 'GERMAN VIBE', value: '+420%', sub: '독일 감성 지수' },
      { label: 'NETWORK SYNERGY', value: '99.8%', sub: '인턴 친구들 획득' },
      { label: 'CAR BUYING ODDS', value: '0.00%', sub: '여전히 지하철 통근' },
    ],
    reactions: ['BMW 뽑아줘', '지하철 CEO', '독일 감성ㅋㅋ'],
    photos: [
      {
        src: './assets/photos/bmw-1.jpg',
        file: 'bmw-1.jpg',
        caption: '인턴 친구들과 로비 트리 단체 셀카',
        pos: 'center 35%',
        tag: '01 / 03',
      },
      {
        src: './assets/photos/bmw-2.jpg',
        file: 'bmw-2.jpg',
        caption: 'THE ULTIMATE DRIVING MACHINE · 단체샷',
        pos: 'center 48%',
        tag: '02 / 03',
      },
      {
        src: './assets/photos/bmw-3.jpg',
        file: 'bmw-3.jpg',
        caption: 'BMW 바이크 탑승 · 퇴근은 지하철',
        pos: 'center 25%',
        tag: '03 / 03',
      },
    ],
    audio: './assets/audio/ch01.mp3',
    ttsText:
      'Chapter One. Global Mobility Leadership. Dong successfully completed his internship at BMW—redefining Bavarian automotive synergy, forging elite alliances, and still taking the subway home.',
    subtitle:
      '챕터 1. 글로벌 모빌리티 리더십. BMW 인턴십을 무사히 수료하고 소중한 인턴 친구들도 만났습니다. 물론 퇴근은 여전히 지하철로 했습니다.',
    theme: {
      primary: 0x1c69d4,
      secondary: 0x5eead4,
      fog: 0x030814,
    },
  },
  {
    id: 2,
    code: '02',
    navLabel: 'F45',
    kicker: 'CHAPTER 02 · BIO-HACKING PROTOCOL',
    title: 'HUMAN LIMITS:\nOPTIMIZED.',
    koTitle: 'F45 입문 · 45분간의 영혼 가출',
    desc: '최첨단 바이오해킹 프로토콜(그냥 돈 내고 구르는 그룹 운동) F45를 시작했습니다. 심박수가 188을 찍을 때마다 삶의 모든 선택을 45분간 깊이 성찰합니다.',
    kpis: [
      { label: 'PEAK HEART RATE', value: '188 BPM', sub: '생존 임계치 근접' },
      { label: 'SOUL EXIT RATE', value: '94.2%', sub: '영혼 이탈률' },
      { label: 'MUSCLE DEFENSE', value: '측정불가', sub: '근손실 방어율' },
    ],
    reactions: ['3일 컷 예상', '영혼 가출', '근손실 ㅠ'],
    telemetry: {
      archiveNote: 'PHOTO ARCHIVE: 0 FILES (운동 후 손 떨려서 촬영 불가)',
      phases: [
        { range: '00–05 MIN', label: '워밍업 · "오 오늘 좀 할만한데?"', pct: 24, state: 'ok' },
        { range: '05–18 MIN', label: '서킷 1라운드 · 숨이 안 쉬어짐', pct: 62, state: 'warn' },
        { range: '18–34 MIN', label: '서킷 2라운드 · "돈 내고 왜 이러지"', pct: 88, state: 'hot' },
        { range: '34–45 MIN', label: '파이널 · 유체이탈 & 주마등 재생', pct: 99, state: 'crit' },
      ],
      metrics: [
        { k: 'CARDIO LOAD', v: 'EXTREME' },
        { k: 'REGRET INDEX', v: '99.9%', id: 'f45-regret-val' },
        { k: 'WATER INTAKE', v: '1.8L' },
      ],
    },
    audio: './assets/audio/ch02.mp3',
    ttsText:
      'Chapter Two. Bio-Hacking Optimization. Entering the F45 ecosystem, Dong pushed human physiology to its absolute limits—for forty-five agonizing minutes of questioning every life choice.',
    subtitle:
      "챕터 2. 바이오해킹 프로토콜. F45를 시작하며 인체의 한계에 도전했습니다. 45분 내내 '내가 이걸 왜 돈 내고 하지'를 깊이 성찰했습니다.",
    theme: {
      primary: 0x22d3ee,
      secondary: 0xa3e635,
      fog: 0x020c10,
    },
  },
  {
    id: 3,
    code: '03',
    navLabel: 'INCIDENT',
    kicker: 'CHAPTER 03 · CRITICAL INCIDENT REPORT',
    title: 'OPERATION:\nPINKY DOWN',
    koTitle: '어제 피시방 주먹 사건 (에겐남 최종 판정)',
    desc: '03년생 친구가 학생증도, 병원진단서도 안 된다며 입장 거부당함. 나갈 때 분노를 참지 못하고 주먹을 날렸으나… 벽은 멀쩡하고 제 새끼손가락만 나간 듯합니다.',
    timeline: [
      {
        time: 'T-00:05',
        text: '03년생 친구 피시방 입장 시도 — 학생증 ❌ / 병원진단서 ❌ 전량 반려',
      },
      {
        time: 'T-00:01',
        text: '퇴장 직전 분노 임계치 100% 돌파, 이성 프로세스 강제 종료',
      },
      {
        time: 'T-00:00',
        text: '벽/문짝을 향해 물리적 항의(분노의 주먹) 1회 시전',
      },
      {
        time: 'T+00:01',
        text: '피시방 내구도 100% vs 본인 새끼손가락 내구도 13% → 에겐남 최종 판정',
      },
    ],
    forensics: {
      caseId: 'CASE #2026-PCB-03',
      diagnosis: '5TH METACARPAL CRITICAL · 에겐남 특화 부상',
      rejectedIds: ['03년생 학생증', '병원 진단서'],
      cctvNote: 'CCTV ARCHIVE: [REDACTED — 수치심 보호 프로토콜]',
    },
    reactions: ['입장거부ㅋㅋ', '새끼손가락 RIP', '벽 승리'],
    audio: './assets/audio/ch03.mp3',
    ttsText:
      'Alert. Critical hardware failure detected yesterday at a local PC Bang. Following an outrageous ID rejection of an oh-three friend, Dong unleashed a furious kinetic strike. The wall sustained zero damage. His pinky finger, however, did not survive. Final classification: peak Egen-nam.',
    subtitle:
      '경보. 어제 피시방에서 치명적 하드웨어 결함이 발생했습니다. 03년생 친구의 학생증·진단서 입장 거부에 분노해 주먹을 날렸으나, 피시방은 무사했고 본인 새끼손가락만 나갔습니다. 최종 판정: 에겐남 그 자체.',
    theme: {
      primary: 0xef4444,
      secondary: 0xfb923c,
      fog: 0x120305,
    },
  },
  {
    id: 4,
    code: '04',
    navLabel: 'YULCHON',
    kicker: 'CHAPTER 04 · ONE MORE THING...',
    title: '2027 ROADMAP:\nSTRATEGIC APEX',
    koTitle: '법무법인(유) 율촌 · 전략팀 인턴 합류',
    desc: '수많은 AI 슬롭과 헛소리 끝에 등장한 유일한 진짜 근황입니다. 곧 율촌 전략팀 인턴을 시작합니다.',
    tags: [
      '이미 너네 다 아는 거 아는데',
      '3D로 한 번 더 자랑하고 싶었음',
      '유일하게 알맹이 있는 슬라이드',
    ],
    offerEmail: {
      src: './assets/photos/yulchon-1.png',
      from: '법무법인(유) 율촌 피플팀',
      subject: '[법무법인(유) 율촌] 전략팀 인턴 최종 합격 안내',
      badge: 'VERIFIED · 100% REAL SUBSTANCE',
      caption: '법무법인(유) 율촌 피플팀 합격 이메일 원문',
    },
    reactions: ['율촌 폼 미쳤다', '갑자기 진지', '밥 사라'],
    audio: './assets/audio/ch04.mp3',
    ttsText:
      'And... one more thing. Amid all this glorious AI slop, one undeniable milestone awaits. Joining the Strategy Team at Yulchon. Yes, you already knew this. Now admire it in three dimensions.',
    subtitle:
      '그리고... 원 모어 씽. 온갖 헛소리 속에서도 단 하나의 진짜 근황. 곧 율촌 전략팀 인턴을 시작합니다. 이미 너네 다 아는 거 알지만, 3D로 한 번 더 봐라.',
    theme: {
      primary: 0xf59e0b,
      secondary: 0xfde68a,
      fog: 0x0c0802,
    },
  },
  {
    id: 5,
    code: '05',
    navLabel: 'FINALE',
    kicker: 'CHAPTER 05 · LIVE ROAST TELEMETRY',
    title: 'THANK YOU FOR\nENDURING THIS.',
    koTitle: '실시간 탄막 결산 & 질의응답',
    desc: '알맹이 없는 과잉 엔지니어링 발표를 끝까지 봐주셔서 감사합니다. 질문, 야유, 그리고 제 새끼손가락에 대한 의학적 조언을 받겠습니다.',
    reactions: ['박수 👏', '앵콜', '퇴근하자'],
    audio: './assets/audio/ch05.mp3',
    ttsText:
      'Thank you for enduring this over-engineered masterpiece of minimal substance. Questions, roasts, and medical advice for my pinky are now open.',
    subtitle:
      '알맹이 없는 과잉 엔지니어링 발표를 견뎌주셔서 감사합니다. 질문, 야유, 그리고 제 새끼손가락에 대한 의학적 조언을 받겠습니다.',
    theme: {
      primary: 0xa855f7,
      secondary: 0x22d3ee,
      fog: 0x06040e,
    },
  },
];
