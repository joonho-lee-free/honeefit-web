// TK LAB 말하기 대시보드 데이터
// 처음 3회 기록입니다. 서버 저장소(Firebase)가 연결되면 첫 저장 때 서버로 한 번 옮겨지고, 이후 기록은 모두 서버에 저장됩니다.
window.TK = {
  student: "TK",
  start: "2026-12-03",
  end: "2027-03-03",
  listeningLevel: "C1",

  // 100점 채점표: CEFR 말하기 질적 기준 5개 영역 × 20점
  rubric: [
    { key: "range", name: "어휘 범위", b2: "의견을 말할 만큼 어휘가 충분하고, 단어를 찾느라 크게 머뭇거리지 않음",
      items: [["어휘 다양성", 8], ["B2+ 단어 사용", 8], ["알맞은 단어 선택", 4]], target: "수업당 B2+ 단어 5개, 고유 단어 60개", c1: "관용 표현·연어(make a difference, take something for granted)와 뉘앙스 있는 단어를 골라 씀 · 수업당 C1 표현 3개" },
    { key: "accuracy", name: "문법 정확성", b2: "문법을 비교적 잘 다루고, 오해를 부르는 실수가 없음",
      items: [["오류 없는 문장 비율", 10], ["복문 사용", 6], ["시제·일치", 4]], target: "오류 없는 문장 80%, 복문 3개", c1: "가정(If I were…, would have)·양보(Although, Even if) 구문을 실수 없이 씀 · 오류 없는 문장 90%" },
    { key: "fluency", name: "유창성", b2: "비교적 고른 속도로 길게 말하고, 긴 멈춤이 적음",
      items: [["평균 문장 길이", 8], ["망설임", 6], ["생각 끝까지 말하기", 6]], target: "평균 15단어, 긴 멈춤 2회 이하", c1: "2분 넘게 끊김 없이 이어 말하고, 막히면 Well, Actually, What I mean is…로 자연스럽게 시간 벌기" },
    { key: "coherence", name: "논리·일관성", b2: "여러 연결어로 생각을 분명하게 이어 말함",
      items: [["주장-이유-예시", 8], ["연결어 종류", 6], ["반대 입장·해결책", 6]], target: "연결어 6종 (However, Therefore 포함)", c1: "상대 말을 받아 즉흥으로 반박(That is a fair point, but…)하고 결론을 스스로 정리 · 연결어 8종" },
    { key: "expansion", name: "확장·상호작용", b2: "상대 말에 반응하며 토론을 넓혀 감", bonus: true,
      items: [["지난 단어 재사용", 8], ["오늘 단어 사용", 6], ["한국어 연결", 6]], target: "지난 단어 4개 재사용", c1: "지난 수업 C1 표현을 다시 쓰고, 같은 생각을 2가지 이상 표현으로 바꿔 말함" }
  ],
  bands: [[0, "A2"], [40, "B1"], [60, "B1 상단"], [75, "B2"], [90, "C1"]],
  monthTargets: [68, 73, 78],

  // 12주 커리큘럼 (근거: 약한 영역부터)
  months: [
    { name: "1개월 · 문장 늘리기", focus: "유창성 · 논리", act: "PRE 공식, 연결어 미션, 1분 30초 스피치", target: 68 },
    { name: "2개월 · 어휘 끌어올리기", focus: "어휘 범위", act: "주 3단어 정착, 바꿔 말하기 게임", target: 73 },
    { name: "3개월 · 길게 말하고 반박", focus: "정확성 · 상호작용", act: "복문 만들기, 반박 토론, 2분 30초 스피치", target: 78 }
  ],
  weeks: [
    { n: 1, topic: "Should kids have homework?", ko: "숙제는 필요한가", words: ["responsibility", "essential", "pressure"] },
    { n: 2, topic: "Should kids' screen time be limited?", ko: "화면 시간 제한", words: ["limit", "addictive", "balance"] },
    { n: 3, topic: "Should students wear school uniforms?", ko: "교복", words: ["express", "identity", "equal"] },
    { n: 4, topic: "Should every family have a pet?", ko: "반려동물", words: ["companion", "commitment", "neglect"] },
    { n: 5, topic: "Should we protect endangered animals at any cost?", ko: "멸종 위기 동물", words: ["endangered", "extinct", "preserve"] },
    { n: 6, topic: "Should we stop buying fast fashion?", ko: "패스트 패션", words: ["disposable", "consume", "sustainable"] },
    { n: 7, topic: "Should countries spend money on space exploration?", ko: "우주 탐사", words: ["explore", "invest", "benefit"] },
    { n: 8, topic: "Should robots do people's jobs?", ko: "로봇과 일자리", words: ["replace", "efficient", "impact"] },
    { n: 9, topic: "Should students use AI for homework?", ko: "AI와 숙제", words: ["rely on", "original", "honest"] },
    { n: 10, topic: "Are video games a real sport?", ko: "e스포츠", words: ["compete", "skill", "recognize"] },
    { n: 11, topic: "Should schools have a four-day week?", ko: "주 4일 수업", words: ["productive", "schedule", "exhausted"] },
    { n: 12, topic: "Should kids have homework? (다시)", ko: "1주차 재토론", words: ["responsibility", "essential", "pressure"] }
  ],
  // 요일별 토론 활동 (0=일 ... 6=토)
  days: {
    1: { name: "월", debate: "이번 주 주제 토론 (요약 → 의견 → 반대 입장 → 해결책)", speech: "내 의견" },
    2: { name: "화", debate: "같은 주제를 반대 입장에서 토론", speech: "반대 입장" },
    3: { name: "수", debate: "역할극 (예: 선생님 vs 학생)", speech: "내가 낸 해결책" },
    4: { name: "목", debate: "관련 기사를 다시 읽고 토론", speech: "핵심 단어 3개를 모두 넣어 말하기" },
    5: { name: "금", debate: "필리핀 선생님 프리토킹에서 이번 주 단어 3개 쓰기", speech: "한 주 정리 (가장 긴 버전)" },
    6: { name: "토", debate: "이번 주 기사로 찬반 바꿔 토론 + 지난 기사와 연결하기", speech: "이번 주에 배운 단어 5개로 말하기" },
    0: { name: "일", debate: "한 주 복습 자유 토론 (가장 기억에 남는 기사)", speech: "한 주 정리 (가장 긴 버전)" }
  },

  // AI가 알려 준 단어와 TK 스스로 쓴 고급 단어 (메모장)
  vocab: [
    { word: "disruptive", ko: "방해가 되는", level: "B2", first: "2026-12-03", src: "휴대폰" },
    { word: "distracted", ko: "산만한", level: "B1", first: "2026-12-03", src: "휴대폰" },
    { word: "pay attention", ko: "집중하다", level: "B1", first: "2026-12-03", src: "휴대폰" },
    { word: "compromise", ko: "타협안", level: "B2", first: "2026-12-03", src: "휴대폰" },
    { word: "debate", ko: "토론, 논쟁", level: "B1", first: "2026-12-03", src: "동물원" },
    { word: "balanced view", ko: "균형 잡힌 시각", level: "B2", first: "2026-12-03", src: "동물원" },
    { word: "medical care", ko: "치료", level: "B1", first: "2026-12-03", src: "동물원" },
    { word: "vet", ko: "수의사", level: "B1", first: "2026-12-03", src: "동물원" },
    { word: "habitat", ko: "서식지", level: "B2", first: "2026-12-03", src: "동물원" },
    { word: "enrichment", ko: "행동 풍부화", level: "C1", first: "2026-12-03", src: "동물원" },
    { word: "pollution", ko: "오염", level: "B1", first: "2026-12-03", src: "비닐봉지" },
    { word: "recycle", ko: "재활용하다", level: "B1", first: "2026-12-03", src: "비닐봉지" },
    { word: "reusable", ko: "재사용 가능한", level: "B2", first: "2026-12-03", src: "비닐봉지" },
    { word: "harmful", ko: "해로운", level: "B1", first: "2026-12-03", src: "휴대폰" },
    { word: "inconvenient", ko: "불편한", level: "B2", first: "2026-12-03", src: "TK 스스로", self: true },
    { word: "natural instincts", ko: "본능", level: "B2", first: "2026-12-03", src: "TK 스스로", self: true },
    { word: "enclosures", ko: "동물 우리", level: "C1", first: "2026-12-03", src: "TK 스스로", self: true }
  ],

  // 수업 기록. scores는 영역별 세부 항목 점수 (rubric 순서와 같음)
  sessions: [
    { id: "2026-12-03-1", date: "2026-12-03", topic: "학교 휴대폰 금지", note: "새 채점표로 다시 매긴 추정치",
      utterances: [
        { stage: "summary", text: "Some schools are making kids put their phones in a locker, but some parents are worried because they can't reach their kids in an emergency." },
        { stage: "opinion", text: "I think that schools ban phones." },
        { stage: "opinion", text: "Schools should ban phones because spam calls are noisy and can interrupt the class." },
        { stage: "opinion", text: "Students may not listen to the class more, and just look at the phones." },
        { stage: "other_side", text: "I would argue it like this." },
        { stage: "other_side", text: "In an emergency, I can't reach my kid and my child can't reach me." },
        { stage: "solution", text: "Yes, you can. Parents can reach the teacher and tell the teacher that the parent wants to reach their kid." }
      ],
      scores: { range: [4, 2, 3], accuracy: [6, 4, 3], fluency: [7, 2, 3], coherence: [5, 4, 6], expansion: [0, 2, 6] },
      bonus: [{ text: "Parents can reach the teacher…", pts: 3, reason: "스스로 해결책" }],
      recasts: [{ from: "noisy and can interrupt the class", to: "disruptive" }, { from: "just look at the phones", to: "distracted / pay attention" }, { from: "reach the teacher", to: "contact the school office" }],
      korean: [{ en: "distracted", ko: "집중이 안 되다", ok: true }] },
    { id: "2026-12-03-2", date: "2026-12-03", topic: "동물원은 동물에게 좋은가", note: "새 채점표로 다시 매긴 추정치",
      utterances: [
        { stage: "summary", text: "It's about people saying that zoos are good or bad for animals." },
        { stage: "opinion", text: "I think it could be better." },
        { stage: "opinion", text: "I think it's good and bad." },
        { stage: "opinion", text: "A good thing is zoos keep animals safe and well fed, and zoos take care of animals." },
        { stage: "other_side", text: "A bad thing about zoos is they keep animals in small spaces away from their homes and the places that they're kept in may not be accurate." },
        { stage: "solution", text: "The enclosures could be bigger and more like their natural habitat." },
        { stage: "solution", text: "And once in a while, they need to use their natural instincts." }
      ],
      scores: { range: [5, 5, 3], accuracy: [6, 4, 3], fluency: [6, 2, 3], coherence: [6, 3, 6], expansion: [3, 5, 6] },
      bonus: [{ text: "…like their natural habitat.", pts: 3, reason: "방금 배운 단어 바로 사용" }, { text: "natural instincts", pts: 2, reason: "고급 단어" }],
      recasts: [{ from: "may not be accurate", to: "may not be like their natural habitat" }, { from: "use their natural instincts", to: "enrichment" }],
      korean: [{ en: "habitat", ko: "서식지", ok: true }] },
    { id: "2026-12-03-3", date: "2026-12-03", topic: "비닐봉지·빨대 금지", note: "새 채점표로 다시 매긴 추정치",
      utterances: [
        { stage: "opinion", text: "I have a balanced view about this." },
        { stage: "opinion", text: "Banning plastic bags can reduce waste." },
        { stage: "other_side", text: "Banning plastic bags can be inconvenient for people." },
        { stage: "solution", text: "We should reuse plastic bags into something better, or maybe use plastic bags as plastic bags another time." }
      ],
      scores: { range: [4, 5, 3], accuracy: [6, 3, 3], fluency: [4, 3, 3], coherence: [6, 3, 6], expansion: [5, 5, 6] },
      bonus: [{ text: "I have a balanced view…", pts: 3, reason: "지난 단어 재사용" }, { text: "inconvenient", pts: 2, reason: "고급 단어" }, { text: "…or maybe…", pts: 1, reason: "연결어" }, { text: "reuse / use again", pts: 3, reason: "해결책 2개" }],
      recasts: [{ from: "reuse plastic bags into something better", to: "recycle plastic bags into something useful" }, { from: "reduce waste", to: "reduce pollution" }],
      korean: [{ en: "inconvenient", ko: "불편한", ok: true }] }
  ]
};
