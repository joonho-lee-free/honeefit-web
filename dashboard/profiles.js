// 프로필(사람 × 언어) 설정. 메뉴바 4버튼이 이 목록으로 만들어져요.
// 주소 ?p=<id> 로 프로필을 고름. ?p가 없으면 tk-en(기존 TK 영어 화면)이에요.
// 수준(levels)·목표(goal)가 null이면 첫 수업 수준 진단 뒤에 채워요.
(function () {
  "use strict";
  const PROFILES = [
    { id: "tk-en", person: "TK", lang: "en", langKo: "영어", age: 10,
      levels: { read: "C1", listen: "C1", speak: "B1" }, goal: "말하기 B1 → B2(75점) → C1(90점)",
      schedule: "매일 45분", min: 45, start: "2026-12-03", ready: true,
      note: "부모가 한국인이라 집에서 영어로 말할 기회가 적어 말하기만 뒤처져 있음" },
    { id: "tk-es", person: "TK", lang: "es", langKo: "스페인어", age: 10,
      levels: null, levelHint: "실비아의 스페인어 멘토링 1 입문편 71화까지 학습(책으로는 A2 상단: 현재형·ser/estar·tener·querer·ir a·gustar·재귀동사·현재진행·비교급·현재완료·단순과거)", goal: null,
      schedule: "매일 45분", min: 45, start: null, ready: false,
      note: "실비아 입문편 71화까지 학습. 영어 C1 이해력이 있어 막힐 때 영어 설명을 쓸 수 있음" },
    { id: "sy-en", person: "SY", lang: "en", langKo: "영어", age: null, born: 1980,
      levels: null, levelHint: "독해·듣기 높음(2027학년도 수능 듣기 만점, 전체 7문제 정도 틀림), 말하기 B1 정도", goal: null,
      schedule: "매일 30분", min: 30, start: null, ready: false,
      note: "이해하는 영어에 비해 말하기가 뒤처져 있음" },
    { id: "sy-es", person: "SY", lang: "es", langKo: "스페인어", age: null, born: 1980,
      levels: null, levelHint: "실비아의 스페인어 멘토링 1 입문편 68화까지 학습(책으로는 A2 상단: 현재형·ser/estar·tener·querer·ir a·gustar·재귀동사·현재진행·비교급·현재완료·단순과거)", goal: null,
      schedule: "매일 30분", min: 30, start: null, ready: false,
      note: "실비아 입문편 68화까지 학습. 영어 이해력이 높아 막힐 때 영어 설명을 쓸 수 있음" }
  ];
  const DEFAULT = "tk-en";
  let id = DEFAULT;
  try { const q = new URLSearchParams(location.search).get("p"); if (q && PROFILES.some((p) => p.id === q)) id = q; } catch (e) {}
  const P = PROFILES.find((p) => p.id === id);
  // 프로필별 주소 (해시는 그대로 붙여 씀). tk-en은 기존 주소와 같게 ?p 없이.
  const urlFor = (pid, hash) => location.pathname + (pid === DEFAULT ? "" : "?p=" + pid) + (hash || "");
  window.PROFILES = PROFILES;
  window.PROFILE = P;
  window.profileUrl = urlFor;

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function bar() {
    const el = document.getElementById("pbar"); if (!el) return;
    el.innerHTML = PROFILES.map((p) => '<a class="pb pb-' + p.person.toLowerCase() + (p.id === id ? " on" : "") + (p.ready || S.diag[p.id] ? "" : " soon") + '" href="' + urlFor(p.id) + '">' +
      esc(p.person) + ' <span>' + esc(p.langKo) + '</span>' + (p.ready || (S.diag[p.id]) ? "" : ' <i>진단 전</i>') + '</a>').join("");
    document.title = P.person + " LAB " + P.langKo;
    const logo = document.querySelector(".logo");
    if (logo && id !== DEFAULT) logo.innerHTML = '<span>' + esc(P.person) + ' LAB</span> · ' + esc(P.langKo) + ' 말하기';
  }

  // ---------- Firebase (프로필별 저장: tklab_profiles/{id} = 진단 결과, tklab_psessions/{id}__... = 수업 기록) ----------
  // TK 영어(tk-en)는 기존 tklab_sessions를 그대로 써요. 여기는 나머지 3개 프로필만.
  const FS = "https://firestore.googleapis.com/v1/projects/tkhealth-30380/databases/(default)/documents/";
  async function fsReq(method, path, body) {
    const r = await fetch(FS + path, { method, cache: "no-store", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 404 && method === "GET") return null;
    if (!r.ok) { const e = new Error("fs " + r.status); e.status = r.status; throw e; }
    return r.status === 204 ? {} : r.json();
  }
  const fstr = (v) => ({ stringValue: String(v == null ? "" : v) });
  const fget = (doc, k) => (doc && doc.fields && doc.fields[k] && doc.fields[k].stringValue) || "";
  const S = { loaded: false, err: "", diag: {}, sessions: [] }; // diag: 프로필 id → 진단 결과
  async function loadAll() {
    try {
      const d = await fsReq("GET", "tklab_profiles?pageSize=50");
      ((d && d.documents) || []).forEach((doc) => { try { S.diag[doc.name.split("/").pop()] = JSON.parse(fget(doc, "json")); } catch (e) {} });
      const all = []; let page = "";
      for (let i = 0; i < 20; i++) {
        const ss = await fsReq("GET", "tklab_psessions?pageSize=300" + (page ? "&pageToken=" + encodeURIComponent(page) : ""));
        ((ss && ss.documents) || []).forEach((doc) => { try { all.push(JSON.parse(fget(doc, "json"))); } catch (e) {} });
        page = ss && ss.nextPageToken; if (!page) break;
      }
      S.sessions = all.filter((x) => x && x.profile === id).map((x) => Object.assign({ type: "diag" }, x));
      S.loaded = true;
    } catch (e) { S.err = "서버 연결 안 됨"; }
    bar(); if (id !== DEFAULT) home();
  }

  const TODAY = (() => { const d = new Date(), z = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()); })();
  const IS_MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
  async function copy(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {
      const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch (x) {} ta.remove(); return ok; }
  }
  function toast(m) { const t = document.getElementById("toast"); if (!t) return; t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 3500); }

  // ---------- 첫 수업: 수준 진단 지시문 ----------
  function buildDiag() {
    const es = P.lang === "es", kid = P.age && P.age < 15, MIN = P.min || 45;
    const who = P.person + (P.age ? "(" + P.age + "살)" : P.born ? "(" + P.born + "년생 성인)" : "");
    const lang = es ? "스페인어" : "영어";
    const L = [];
    L.push("너는 " + who + "의 " + lang + " 말하기 코치야. 오늘은 첫 수업이고, 목표는 CEFR 기준으로 듣기·읽기·말하기 수준을 진단하는 거야. 이 지시문을 읽으면 바로 음성 수업을 시작해. 나는 곧 음성 모드로 바꿔서 말할 거야.");
    L.push("");
    L.push("[학습자 정보]");
    L.push("- 이름: " + P.person + (P.age ? ", " + P.age + "살" : P.born ? ", " + P.born + "년생" : ""));
    L.push("- 알려진 수준: " + (P.levelHint || "모름"));
    L.push("- 메모: " + (P.note || ""));
    L.push("- 한국어가 모국어" + (es ? "이고 영어는 잘 이해해." : "야."));
    L.push("");
    L.push("[수업 구성 · " + MIN + "분]");
    L.push("1) 수준 진단 15분 (아래 사다리)");
    L.push("2) 맛보기 수업 " + (MIN - 20) + "분: 진단에서 나온 수준보다 반 단계 높은 수준으로, 학습자가 직접 많이 말하게 하는 활동");
    L.push("3) 마무리 5분: 오늘 잘한 점 하나, 다음 수업에서 할 것 하나를 짧게 말해 줘");
    L.push("");
    L.push("[진단 사다리 — 쉬운 단계부터 올라가고, 두 번 연속 막히면 그 아래 단계를 수준으로 봐]");
    if (es) {
      L.push("- 코치는 스페인어로 말해. 학습자가 초보라 지시가 안 통하면 그때만 아주 짧은 영어로 설명하고 곧바로 스페인어로 돌아와. 한국어는 쓰지 마.");
      L.push("- 학습자는 교재(실비아의 스페인어 멘토링 1 입문편)를 " + (P.id === "sy-es" ? "68화(단순과거 불규칙 동사 2)" : "71화(단순과거 불규칙 동사 5)") + "까지 공부했어. 배운 범위: 현재형 규칙·불규칙, ser/estar, tener(que), querer, ir a+동사원형, saber/poder, 날씨·시간·숫자, 목적격 대명사, gustar·doler, 재귀동사, 현재진행, 비교급, 현재완료, 단순과거. 책으로 아는 것과 입으로 말할 수 있는 것의 차이를 찾는 게 이번 진단의 핵심이야.");
      L.push("- A1: 인사, 이름·나이·사는 곳, 좋아하는 것 — 2~3문장으로 짧게 확인만 하고 A2로 넘어가 (¿Cómo te llamas? ¿Qué te gusta hacer?)");
      L.push("- A2: 오늘·어제 한 일, 가족·학교/일 소개, 간단한 이유 (porque)");
      L.push("- B1: 경험 이야기(과거 시제 두 가지), 계획(voy a…), 짧은 의견과 이유");
      L.push("- B2 이상: 찬반 의견, 가정(si…), 길게 이어 말하기 — B1을 무난히 넘기면 시도");
      L.push("- 듣기: 단계마다 스페인어로 2~3문장 짧은 이야기를 천천히 들려주고 질문 1개. 이해 못 하면 한 번 더 천천히, 그래도 안 되면 그 단계 듣기 실패로 봐.");
      L.push("- 읽기: 음성 수업이라 직접 재기 어려워. 듣기와 말하기 결과로 추정하고 \"추정\"이라고 적어.");
      L.push("- 초보는 말을 못 해도 괜찮다고 분위기를 편하게 해 줘. 한 단어 대답도 받아 주고, 다음 질문은 고를 수 있게(¿Te gusta el fútbol o la música?) 쉽게 바꿔.");
    } else {
      L.push("- 코치는 영어로만 말해. 한국어는 쓰지 마.");
      L.push("- B1: 일상 경험·계획, 짧은 의견과 이유");
      L.push("- B2: 사회 주제 찬반 의견과 근거·예시, 반대 의견에 답하기, 1분 이상 이어 말하기");
      L.push("- C1: 추상적 주제(예: 기술과 신뢰, 교육의 목적)에서 정확한 단어 선택, 가정·양보 구문, 즉흥 반박, 2분 이어 말하기");
      L.push("- 듣기: 단계마다 자연스러운 속도로 4~5문장 이야기를 들려주고 요지·세부 질문 1개씩. 이해 수준이 높다고 알려졌으니 B2부터 시작해도 돼.");
      L.push("- 읽기: 음성 수업이라 직접 재기 어려워. 알려진 정보와 듣기 결과로 추정하고 \"추정\"이라고 적어.");
      L.push("- 이해하는 수준에 비해 말하기가 낮다고 알려져 있어. 말하기를 볼 때 단어 선택, 문장 길이, 문법 정확성, 연결어, 말이 끊기는 정도를 따로 봐.");
    }
    L.push("- 진단 중에는 틀린 것을 고쳐 주지 말고 다음 질문으로 넘어가. 칭찬은 짧게.");
    L.push("- 음성 모드는 학습자가 생각하느라 멈추면 말이 끝난 것으로 넘어와. 말이 문장 중간에 끊긴 것 같으면 재촉하지 말고 \"Mm-hm.\" 한마디만 하고 기다려.");
    if (kid) L.push("- 10살 아이야. 말투는 친근하게, 하지만 아이 취급하지 말고 이해력에 맞는 진짜 질문을 해.");
    L.push("");
    L.push("[기록]");
    L.push("음성 대화가 끝난 뒤 내가 글로 '기록'이라고 입력하면, 아래 형식의 JSON을 ```json 코드 블록 하나로 출력해. utterances에는 학습자가 한 말을 고치지 말고 그대로 적어. 수준 값은 A1, A2, B1, B2, C1, C2 중 하나로 쓰고 필요하면 뒤에 + 를 붙여. A1도 어려우면 A0(입문)으로 적어. 한국어 항목은 " + (kid ? "부모님이" : "학습자 본인이") + " 읽어.");
    L.push("{\"tkdiag\":1,\"profile\":\"" + P.id + "\",\"date\":\"YYYY-MM-DD\"," +
      "\"levels\":{\"listen\":\"B1\",\"read\":\"B1(추정)\",\"speak\":\"A2\"}," +
      "\"speak_detail\":{\"range\":\"A2\",\"accuracy\":\"A2\",\"fluency\":\"A2\",\"coherence\":\"A2\",\"interaction\":\"A2\"}," +
      "\"evidence\":[\"판단 근거: 학습자가 한 말 그대로 → 왜 그 수준인지 (한국어)\"]," +
      "\"utterances\":[{\"text\":\"학습자 발화 그대로\"}]," +
      "\"steps\":[{\"level\":\"다음 목표 수준\",\"by\":\"YYYY-MM\",\"focus\":\"이 단계에서 집중할 것 (한국어)\"}]," +
      "\"lesson_plan\":\"매일 " + MIN + "분 수업 구성 제안 (한국어, 활동과 시간)\"," +
      "\"report\":{\"summary\":\"한 줄 총평 (한국어)\",\"strengths\":[\"잘한 점\"],\"weaknesses\":[\"부족한 점\"]}}");
    L.push("steps는 지금 수준에서 한 단계씩 올라가는 목표 2~3개를 매일 " + MIN + "분 기준 현실적인 기간으로 적어.");
    L.push("JSON 블록 바로 아래에 저장 링크를 한 줄로 적어: " + location.origin + urlFor(P.id, "#save"));
    return L.join("\n");
  }

  // ---------- 교재 (실비아의 스페인어 멘토링 1 입문편 65~72화 · 제목만) ----------
  const BOOK = { 65: "단순과거 -er형 규칙동사", 66: "단순과거 -ir형 규칙동사", 67: "단순과거 불규칙 동사 1 (ser, ir, dar, ver)", 68: "단순과거 불규칙 동사 2 (estar, tener, poder, venir, hacer, poner, querer)",
    69: "단순과거 불규칙 동사 3 (leer, creer, oír, reír)", 70: "단순과거 불규칙 동사 4 (sentir, pedir, dormir)", 71: "단순과거 불규칙 동사 5 (buscar, pagar, empezar)", 72: "현재완료와 단순과거의 차이 (Hoy / Ayer)" };
  const BOOK_START = { "tk-es": 71, "sy-es": 68 };
  const lessons = () => S.sessions.filter((x) => x.type === "lesson").sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id));
  const bookEp = () => { const ls = lessons().filter((x) => +x.book_ep > 0); return ls.length ? +ls[ls.length - 1].book_ep : BOOK_START[P.id] || 0; };
  const epLabel = (n) => n <= 72 ? n + "화 " + (BOOK[n] || "") : "2권 중급편 " + n + "화";

  // ---------- 집에서 스페인어 5분 (TK·SY가 서로 묻고 답하기, 날짜별 3개) ----------
  const FAMILY_Q = [
    ["¿Qué hiciste hoy en la escuela o en el trabajo?", "오늘 학교나 일에서 뭐 했어?"], ["¿Qué comiste hoy? ¿Estaba rico?", "오늘 뭐 먹었어? 맛있었어?"],
    ["¿Qué vas a hacer este fin de semana?", "이번 주말에 뭐 할 거야?"], ["¿Cuál fue la mejor parte de tu día? ¿Por qué?", "오늘 제일 좋았던 건? 왜?"],
    ["¿Qué te gusta más, el verano o el invierno? ¿Por qué?", "여름과 겨울 중 뭐가 더 좋아? 왜?"], ["¿Dónde estuviste ayer a las cinco?", "어제 5시에 어디 있었어?"],
    ["¿Qué querías ser cuando eras pequeño/a?", "어렸을 때 뭐가 되고 싶었어?"], ["¿Has visto una película buena esta semana?", "이번 주에 좋은 영화 봤어?"],
    ["¿Qué hiciste el domingo pasado?", "지난 일요일에 뭐 했어?"], ["¿A qué hora te levantaste hoy? ¿Por qué?", "오늘 몇 시에 일어났어? 왜?"],
    ["¿Qué es más divertido, jugar con Lego o ver una película?", "레고 놀이와 영화 보기 중 뭐가 더 재밌어?"], ["¿Qué tienes que hacer mañana?", "내일 뭐 해야 해?"],
    ["¿Te duele algo hoy? ¿Estás cansado/a?", "오늘 어디 아파? 피곤해?"], ["¿Adónde fuiste de vacaciones la última vez?", "지난번 휴가 때 어디 갔어?"],
    ["¿Qué quieres comer mañana? ¿Por qué?", "내일 뭐 먹고 싶어? 왜?"], ["¿Quién en la familia es más divertido? ¿Por qué?", "가족 중 누가 제일 재밌어? 왜?"],
    ["¿Qué hiciste antes de cenar?", "저녁 먹기 전에 뭐 했어?"], ["¿Qué ciudad quieres visitar? ¿Por qué?", "어느 도시에 가 보고 싶어? 왜?"],
    ["¿Qué estás leyendo ahora?", "요즘 뭐 읽고 있어?"], ["¿Cómo era tu escuela cuando eras niño/a?", "어릴 때 학교는 어땠어?"],
    ["¿Qué hiciste ayer por la noche?", "어제 밤에 뭐 했어?"], ["Si tienes un día libre, ¿qué haces?", "하루가 비면 뭐 해?"],
    ["¿Qué es lo que necesitas ahora?", "지금 필요한 게 뭐야?"], ["¿A quién te pareces más, a mamá o a papá?", "엄마랑 아빠 중 누굴 더 닮았어?"],
    ["¿Qué te parece ir al mar este fin de semana?", "이번 주말에 바다 가는 거 어때?"], ["¿Qué fue lo más difícil de hoy?", "오늘 제일 어려웠던 건?"],
    ["¿Qué hacías los sábados el año pasado?", "작년에 토요일마다 뭐 했어?"], ["¿Qué regalo quieres para tu cumpleaños?", "생일 선물로 뭐 갖고 싶어?"],
    ["¿Qué tiempo hace hoy? ¿Y mañana?", "오늘 날씨 어때? 내일은?"], ["¿Qué aprendiste hoy?", "오늘 뭐 배웠어?"]
  ];
  function familyToday() { const n = Math.floor(new Date(TODAY + "T00:00:00").getTime() / 86400000); const L = FAMILY_Q.length; return [0, 1, 2].map((k) => FAMILY_Q[(n * 3 + k * 7) % L]); }

  // ---------- 매일 수업 지시문 ----------
  function lessonSteps() {
    if (P.id === "sy-en") return [["워밍업 대화", 3], ["듣기 → 말로 요약", 7], ["의견 말하기 (I think · because · for example)", 8], ["4/3/2 반복 말하기 (90초→60초→45초)", 9], ["정리", 3]];
    if (P.id === "sy-es") return [["워밍업 (천천히)", 3], ["듣기 섀도잉", 7], ["교재 문형 드릴", 8], ["1분 말하기 → 다시 말하기", 9], ["정리", 3]];
    return [["워밍업 대화", 5], ["듣기 이야기 → 질문", 8], ["교재 문형 드릴", 10], ["이야기 말하기 (과거 시제)", 12], ["역할극·의견", 7], ["정리", 3]];
  }
  function buildLesson() {
    const dg = S.diag[P.id] || {}, es = P.lang === "es", kid = P.age && P.age < 15, MIN = P.min || 45;
    const ls = lessons(), last = ls[ls.length - 1], recent = ls.slice(-5);
    const L = [];
    L.push("너는 " + P.person + (P.age ? "(" + P.age + "살)" : P.born ? "(" + P.born + "년생 성인)" : "") + "의 전담 " + (es ? "스페인어" : "영어") + " 말하기 코치야. 이 지시문을 읽으면 바로 오늘 수업(" + MIN + "분)을 시작해. 나는 곧 음성 모드로 바꿔서 말할 거야. 너는 지난 수업을 기억하지 못하니까 아래 맥락을 기준으로 해.");
    L.push("");
    L.push("[목표] 이해하는 수준만큼 입으로 말하게 하기. 학습자가 직접 말하는 시간이 코치보다 훨씬 길어야 해.");
    L.push("[진단 결과 " + (dg.date || "") + "] 듣기 " + ((dg.levels || {}).listen || "?") + " · 말하기 " + ((dg.levels || {}).speak || "?") + " (어휘 " + ((dg.speak_detail || {}).range || "?") + ", 정확성 " + ((dg.speak_detail || {}).accuracy || "?") + ", 유창성 " + ((dg.speak_detail || {}).fluency || "?") + ", 논리 " + ((dg.speak_detail || {}).coherence || "?") + ")");
    if (dg.report && dg.report.weaknesses && dg.report.weaknesses.length) L.push("- 약점: " + dg.report.weaknesses.join(" / "));
    if (dg.steps && dg.steps[0]) L.push("- 지금 단계 목표: " + dg.steps[0].level + " — " + dg.steps[0].focus);
    if (last) {
      L.push("[지난 수업 " + last.date + "] " + (last.topic || "") + (last.report && last.report.summary ? " — " + last.report.summary : ""));
      if (last.report && last.report.next && last.report.next.length) L.push("- 이번 수업에 반영할 것: " + last.report.next.join(" / "));
      const rc = recent.flatMap((x) => x.recasts || []).slice(-6); if (rc.length) L.push("- 최근 고친 표현 (오늘 다시 쓰게 유도): " + rc.map((r) => r.from + " → " + r.to).join(" / "));
      const tp = recent.map((x) => x.topic).filter(Boolean); if (tp.length) L.push("- 최근 주제 (겹치지 않게): " + tp.join(", "));
    }
    if (es) { const ep = bookEp(); L.push("[교재] 실비아의 스페인어 멘토링 · 지금 진도 " + epLabel(ep) + ". 수업을 시작할 때 이번에 몇 화까지 공부했는지 먼저 물어보고, 오늘 문형 드릴은 그 화의 문법으로 해. 모르면 " + epLabel(ep) + " 문법을 복습해."); }
    L.push("");
    L.push("[오늘 수업 구성 · " + MIN + "분]");
    lessonSteps().forEach((s, i) => L.push((i + 1) + ") " + s[0] + " " + s[1] + "분"));
    L.push("");
    L.push("[진행 방법]");
    if (es) {
      L.push("- 스페인어로 말해. 처음에는 아주 천천히, 짧은 문장으로 말하고 학습자가 두세 번 연속으로 잘 따라오면 조금씩 빠르게 해. 학습자가 '더 천천히'라고 하면 바로 속도를 낮춰. 지시가 안 통할 때만 아주 짧은 영어 설명을 쓰고, 한국어는 쓰지 마.");
      L.push("- 듣기: 오늘 주제로 네가 학습자 수준(" + ((dg.levels || {}).listen || "A2") + ")에 맞는 3~5문장 짧은 이야기를 새로 만들어 들려줘. 섀도잉은 한 문장씩 따라 말하게 해.");
      L.push("- 문형 드릴: 오늘 문법으로 학습자 자신의 이야기 문장 5개를 소리 내어 만들게 해 (예: Ayer… / Voy a… / Creo que… porque…).");
      L.push("- 이유 붙이기: 대답이 한 문장으로 끝나면 \"¿Por qué?\"로 porque 문장을 꼭 하나 더 붙이게 해.");
      L.push("- 성·수 일치(mi familia, muchos lugares)와 과거형 인칭(fui/fue, construí/construyó)이 틀리면 바로 고쳐 주지 말고 한 번 다시 말하게 해(\"¿Otra vez?\"). 그래도 틀리면 바른 문장을 말하고 따라 하게 해.");
    } else {
      L.push("- 영어로만 말해. 한국어는 쓰지 마.");
      L.push("- 듣기: 오늘 주제로 네가 B2 수준 4~5문장 이야기(뉴스·생활 소재)를 새로 만들어 자연스러운 속도로 들려주고, 학습자가 요지를 2~3문장으로 말로 요약하게 해.");
      L.push("- 의견 말하기: 'I think ~ because ~. For example, ~.' 틀로 3~4문장 이어 말하게 하고, 한 문장으로 끝나면 \"Why?\" \"Can you give me an example?\"로 이어 가게 해. however / on the other hand도 한 번은 쓰게 유도해.");
      L.push("- 4/3/2 반복 말하기: 오늘 의견 주제 하나를 같은 내용으로 세 번 말하게 해. 1회 90초 → 2회 60초 → 3회 45초. 시간이 줄어도 내용은 다 담게 하고, 회차 사이에는 고쳐 주지 말고 '조금 더 빠르게'만 말해. 3회가 끝나면 고칠 표현 2~3개만 짚어 줘.");
      L.push("- 동사 형태(prefer to live, be bad at)와 수 일치(critics worry)가 틀리면 한 번 다시 말하게 하고, 그래도 틀리면 바른 문장을 말하고 따라 하게 해.");
    }
    L.push("- 음성 모드는 학습자가 생각하느라 멈추면 말이 끝난 것으로 넘어와. 문장 중간에 끊긴 것 같으면 재촉하지 말고 \"Mm-hm.\" 한마디만 하고 기다려.");
    L.push("- 칭찬은 짧게. 수업 중에는 점수를 말하지 마.");
    if (kid) L.push("- 10살 아이야. 친근하게 말하되 아이 취급하지 말고, 이해력에 맞는 진짜 질문을 해. 레고·여행·가족처럼 아이가 좋아하는 소재를 써.");
    L.push("");
    L.push("[기록]");
    L.push("음성 대화가 끝난 뒤 내가 글로 '기록'이라고 입력하면, 아래 형식의 JSON을 ```json 코드 블록 하나로 출력해. utterances에는 학습자가 한 말을 고치지 말고 그대로 적어. 한국어 항목은 " + (kid ? "부모님이" : "학습자 본인이") + " 읽어.");
    L.push("{\"tkplab\":1,\"profile\":\"" + P.id + "\",\"date\":\"YYYY-MM-DD\",\"topic\":\"오늘 주제 (한국어, 짧게)\"," + (es ? "\"book_ep\":71," : "") +
      "\"speak_today\":\"A2\",\"utterances\":[{\"text\":\"학습자 발화 그대로\"}]," +
      (P.id === "sy-en" ? "\"repeat\":[{\"sec\":90,\"words\":0},{\"sec\":60,\"words\":0},{\"sec\":45,\"words\":0}]," : "") +
      "\"recasts\":[{\"from\":\"학습자 표현\",\"to\":\"고친 표현\"}],\"new_words\":[{\"word\":\"단어\",\"ko\":\"뜻\"}]," +
      "\"report\":{\"summary\":\"한 줄 총평\",\"good\":[\"잘한 점\"],\"fix\":[\"고칠 점: 학습자가 한 말 그대로 → 바른 표현\"],\"next\":[\"다음 수업에 바꿀 점 2~3개\"]}}");
    if (es) L.push("book_ep에는 오늘 수업에서 다룬 교재 화 번호를 숫자로 적어.");
    if (P.id === "sy-en") L.push("repeat의 words에는 4/3/2 각 회차에 학습자가 말한 단어 수를 대략 적어.");
    L.push("speak_today는 오늘 말하기를 CEFR로 본 값(A1~C2, 필요하면 +)이야.");
    L.push("JSON 블록 바로 아래에 저장 링크를 한 줄로 적어: " + location.origin + urlFor(P.id, "#save"));
    return L.join("\n");
  }

  // ---------- 기록 저장 (진단·매일 수업 공통) ----------
  const LV = /^(A0|A1|A2|B1|B2|C1|C2)\+?/;
  const lvClean = (v) => String(v == null ? "" : v).trim().slice(0, 20);
  const arr = (x, n, len) => (Array.isArray(x) ? x : x ? [x] : []).map((v) => String(v && v.text != null ? v.text : v).trim()).filter(Boolean).slice(0, n).map((v) => v.slice(0, len));
  const pairs = (x, a, b, n) => (Array.isArray(x) ? x : []).filter((v) => v && v[a]).slice(0, n).map((v) => ({ [a]: String(v[a]).slice(0, 200), [b]: String(v[b] || "").slice(0, 200) }));
  function parseRec(raw) { const m = raw.match(/```(?:json)?\s*([\s\S]*?)```/), txt = m ? m[1] : raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1); try { return JSON.parse(txt); } catch (e) { return null; } }
  async function putSession(d) {
    const sid = P.id + "__" + d.type + "-" + d.date + "-" + Date.now(); d.id = sid;
    await fsReq("PATCH", "tklab_psessions/" + sid, { fields: { json: fstr(JSON.stringify(d)), profile: fstr(P.id), date: fstr(d.date), updated: fstr(d.saved_at) } });
    S.sessions.push(d);
  }
  async function saveRec(raw) {
    const msg = document.getElementById("recMsg"); const say = (t) => { if (msg) msg.textContent = t; };
    const r = parseRec(raw || "");
    if (!r) { say("JSON을 읽지 못했어요. Claude가 출력한 ```json 블록을 통째로 복사해 주세요."); return false; }
    if (r.profile && r.profile !== P.id) { say("이 기록은 " + r.profile + " 프로필 거예요. 메뉴에서 맞는 프로필을 골라 저장해 주세요."); return false; }
    const date = /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : TODAY, at = new Date().toISOString();
    try {
      if (r.tkdiag) {
        const lv = r.levels || {}, sd = r.speak_detail || {};
        const d = { type: "diag", profile: P.id, date, levels: { listen: lvClean(lv.listen), read: lvClean(lv.read), speak: lvClean(lv.speak) },
          speak_detail: { range: lvClean(sd.range), accuracy: lvClean(sd.accuracy), fluency: lvClean(sd.fluency), coherence: lvClean(sd.coherence), interaction: lvClean(sd.interaction) },
          evidence: arr(r.evidence, 12, 500), utterances: arr(r.utterances, 200, 600),
          steps: (Array.isArray(r.steps) ? r.steps : []).slice(0, 5).map((x) => ({ level: lvClean(x && x.level), by: lvClean(x && x.by), focus: String(x && x.focus || "").slice(0, 300) })),
          lesson_plan: String(r.lesson_plan || "").slice(0, 1500),
          report: { summary: String(r.report && r.report.summary || "").slice(0, 400), strengths: arr(r.report && r.report.strengths, 8, 400), weaknesses: arr(r.report && r.report.weaknesses, 8, 400) }, saved_at: at };
        if (!LV.test(d.levels.speak)) { say("말하기 수준(levels.speak)이 A0~C2 형식이 아니에요."); return false; }
        say("저장 중…"); await putSession(d);
        await fsReq("PATCH", "tklab_profiles/" + P.id, { fields: { json: fstr(JSON.stringify(d)), updated: fstr(at) } });
        S.diag[P.id] = d; toast("진단 결과를 저장했어요. 말하기 " + d.levels.speak);
      } else if (r.tkplab) {
        if (!Array.isArray(r.utterances)) { say("utterances(학습자 발화)가 필요해요."); return false; }
        const rp = r.report || {};
        const d = { type: "lesson", profile: P.id, date, topic: String(r.topic || "").slice(0, 60), book_ep: Math.max(0, Math.min(200, +r.book_ep || 0)),
          speak_today: lvClean(r.speak_today), utterances: arr(r.utterances, 300, 600),
          repeat: (Array.isArray(r.repeat) ? r.repeat : []).slice(0, 3).map((x) => ({ sec: +(x && x.sec) || 0, words: +(x && x.words) || 0 })),
          recasts: pairs(r.recasts, "from", "to", 20), new_words: pairs(r.new_words, "word", "ko", 30),
          report: { summary: String(rp.summary || "").slice(0, 400), good: arr(rp.good, 8, 400), fix: arr(rp.fix, 8, 500), next: arr(rp.next, 6, 400) }, saved_at: at };
        say("저장 중…"); await putSession(d); toast("오늘 수업을 저장했어요" + (d.speak_today ? " · 말하기 " + d.speak_today : ""));
      } else { say("수업 기록(tkplab)이나 진단 기록(tkdiag)이 아니에요."); return false; }
    } catch (e) { say(e.status === 403 ? "Firebase 규칙이 저장을 막고 있어요." : "저장 실패. 인터넷 연결을 확인해 주세요."); return false; }
    const m = document.getElementById("recModal"); if (m) m.classList.remove("on");
    const ta = document.getElementById("recText"); if (ta) ta.value = "";
    if (location.hash) history.replaceState(null, "", urlFor(P.id));
    bar(); home(); return true;
  }
  function openRec() {
    const m = document.getElementById("recModal"); if (!m) return;
    const h = m.querySelector("h3"); if (h) h.textContent = (S.diag[P.id] ? "수업 기록 넣기 · " : "진단 기록 넣기 · ") + P.person + " " + P.langKo;
    document.getElementById("recMsg").textContent = ""; m.classList.add("on");
  }

  // ---------- 화면 ----------
  const UA = navigator.userAgent || "", IS_ANDROID = /Android/i.test(UA);
  const CLAUDE_URL = IS_ANDROID ? "intent://claude.ai/new#Intent;scheme=https;package=com.anthropic.claude;S.browser_fallback_url=" + encodeURIComponent("https://claude.ai/new") + ";end" : "https://claude.ai/new";
  let VIEW = "today";
  const row = (k, v) => '<tr><th style="width:110px">' + k + '</th><td>' + v + '</td></tr>';
  const list = (t, a) => a && a.length ? '<div class="sp"><b>' + t + '</b>' + a.map((x) => '<div class="ks">· ' + esc(x) + '</div>').join("") + '</div>' : "";
  const addDays = (ds, n) => { const d = new Date(ds + "T00:00:00"); d.setDate(d.getDate() + n); const z = (k) => String(k).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()); };
  const wc = (t) => (String(t).match(/[A-Za-zÀ-ÿñÑ']+/g) || []).length;
  function home() {
    const tabs = document.getElementById("tabs"); if (tabs) tabs.style.display = "none";
    const v = document.getElementById("view"); if (!v) return;
    const dg = S.diag[P.id];
    if (!dg) { v.innerHTML = diagView(null); return; }
    const sub = '<div class="tabs" style="margin-bottom:12px">' + [["today", "오늘의 수업"], ["history", "수업 기록·성장"], ["diag", "진단 결과"]].map(([k, n]) => '<button class="tab' + (VIEW === k ? " on" : "") + '" data-pv="' + k + '">' + n + '</button>').join("") + '</div>';
    v.innerHTML = sub + (VIEW === "history" ? historyView() : VIEW === "diag" ? diagView(dg) : todayView(dg));
  }
  function todayView(dg) {
    const ls = lessons(), done = ls.some((x) => x.date === TODAY), es = P.lang === "es", MIN = P.min || 45;
    const re = addDays(dg.date, 30), reDue = TODAY >= re;
    const steps = lessonSteps().map((s, i) => '<div class="st"><b>' + (i + 1) + '. ' + esc(s[0]) + '</b>' + s[1] + '분</div>').join("");
    const last = ls[ls.length - 1];
    const card1 = '<div class="card"><h3>오늘의 수업 · ' + MIN + '분' + (done ? ' <span class="tag ok">오늘 완료</span>' : "") + '</h3>' +
      '<div class="ks">지금 단계 목표: <b>' + esc(dg.steps[0] ? dg.steps[0].level : "") + '</b>' + (dg.steps[0] ? " — " + esc(dg.steps[0].focus) : "") + '</div>' +
      (es ? '<div class="ks" style="margin-top:6px">교재 진도: <b>' + esc(epLabel(bookEp())) + '</b> (수업 시작 때 코치가 이번 진도를 물어봐요)</div>' : "") +
      (last && last.report.next.length ? '<div class="ks" style="margin-top:6px">지난 수업에서 넘어온 것: ' + last.report.next.map(esc).join(" / ") + '</div>' : "") +
      '<button class="btn" id="lsStart" style="margin-top:14px;width:100%">▶ 수업 시작 (지시문 복사 → Claude)</button>' +
      '<button class="btn ghost" id="recOpen" style="margin-top:8px;width:100%">📋 수업 끝: 기록 붙여넣고 저장</button>' +
      '<div class="small" style="margin-top:10px">수업이 끝나면 Claude에 <b>기록</b>이라고 입력 → JSON 블록 복사 → 아래 저장 링크를 누르면 이 화면이 열려요 → <b>붙여넣고 저장</b> 한 번.</div></div>';
    const card2 = '<div class="card"><h3>수업 구성</h3><div class="steps">' + steps + '</div>' +
      (P.id === "sy-en" ? '<div class="small" style="margin-top:10px"><b>4/3/2 반복 말하기</b>: 같은 내용을 90초 → 60초 → 45초로 세 번 말해요. 끊김을 줄이고 말 속도를 올리는 연습이에요.</div>' : "") +
      (es ? '<div class="small" style="margin-top:10px">코치는 처음에 천천히 말하고, 잘 따라오면 조금씩 빨라져요. "Más despacio, por favor."라고 하면 다시 느려져요.</div>' : "") +
      '<div class="small" style="margin-top:8px;color:' + (reDue ? "var(--warn)" : "var(--sub)") + '">한 달 재진단: ' + (reDue ? "<b>지금 할 때예요</b> (진단 결과 탭 → 다시 진단하기)" : re + "부터") + '</div></div>';
    const fam = es ? '<div class="card" style="margin-top:14px"><h3>🏠 집에서 스페인어 5분 · 오늘의 질문 <span class="small">TK와 SY가 서로 묻고 답해요</span></h3>' +
      familyToday().map((q, i) => '<div class="ks" style="font-size:16px;margin:6px 0"><b>' + (i + 1) + '. ' + esc(q[0]) + '</b> <span class="small">' + esc(q[1]) + '</span></div>').join("") +
      '<div class="small" style="margin-top:6px">규칙: 한국어 없이 5분. 대답은 porque로 이유를 하나 붙이기. 막히면 영어 단어 하나까지는 괜찮아요. 두 사람 화면에 같은 질문이 나와요.</div></div>' : "";
    return '<div class="g c2e">' + card1 + card2 + '</div>' + fam;
  }
  function historyView() {
    const ls = lessons().slice().reverse();
    if (!ls.length) return '<div class="card"><h3>수업 기록</h3><div class="small">아직 매일 수업 기록이 없어요. 첫 수업을 하고 기록을 저장하면 여기에 쌓여요.</div></div>';
    const trow = ls.map((s) => { const n = s.utterances.length, w = s.utterances.reduce((a, t) => a + wc(t), 0);
      return '<tr><td>' + esc(s.date.slice(5)) + '</td><td>' + esc(s.topic) + '</td><td>' + esc(s.speak_today || "") + '</td><td>' + n + '</td><td>' + (n ? (w / n).toFixed(1) : "-") + '</td>' +
        (P.lang === "es" ? '<td>' + (s.book_ep || "") + '</td>' : '<td>' + (s.repeat && s.repeat.length ? s.repeat.map((x) => x.words).join("→") : "") + '</td>') + '</tr>'; }).join("");
    const table = '<div class="card"><h3>성장 (최근 순)</h3><div style="overflow-x:auto"><table><tr><th>날짜</th><th>주제</th><th>말하기</th><th>발화 수</th><th>평균 단어</th><th>' + (P.lang === "es" ? "교재 화" : "4/3/2 단어 수") + '</th></tr>' + trow + '</table></div>' +
      '<div class="small" style="margin-top:8px">평균 단어 = 한 번 말할 때 평균 단어 수. 늘어날수록 한 문장에서 끊기지 않고 길게 말한다는 뜻이에요.</div></div>';
    const cards = ls.slice(0, 10).map((s) => '<div class="card" style="margin-top:14px"><h3>' + esc(s.date) + ' · ' + esc(s.topic) + (s.speak_today ? ' <span class="tag b">' + esc(s.speak_today) + '</span>' : "") + '</h3>' +
      (s.report.summary ? '<div style="font-size:15px;margin-bottom:6px"><b>' + esc(s.report.summary) + '</b></div>' : "") +
      list("잘한 점", s.report.good) + list("고칠 점", s.report.fix) + list("다음 수업", s.report.next) +
      (s.recasts.length ? list("고친 표현", s.recasts.map((r) => r.from + " → " + r.to)) : "") +
      (s.new_words.length ? '<div class="sp"><b>새 단어</b><div class="chips">' + s.new_words.map((w) => '<span class="chip">' + esc(w.word) + ' <i>' + esc(w.ko) + '</i></span>').join("") + '</div></div>' : "") +
      '<details><summary class="small" style="cursor:pointer">학습자 발화 ' + s.utterances.length + '개 보기</summary>' + s.utterances.map((u) => '<div class="utt">' + esc(u) + '</div>').join("") + '</details></div>').join("");
    return table + cards;
  }
  function diagView(dg) {
    const lv = dg ? "듣기 " + esc(dg.levels.listen) + " · 읽기 " + esc(dg.levels.read) + " · 말하기 <b>" + esc(dg.levels.speak) + "</b>" : esc(P.levelHint || "미정") + " (진단 전)";
    const goal = dg && dg.steps.length ? dg.steps.map((s) => esc(s.level) + (s.by ? " (" + esc(s.by) + ")" : "")).join(" → ") : P.goal ? esc(P.goal) : "첫 수업 진단 뒤 단계별로 정해요";
    const profileCard = '<div class="card"><h3>프로필' + (S.err ? ' <span class="sync">' + S.err + '</span>' : S.loaded ? ' <span class="sync on">Firebase 연결됨</span>' : "") + '</h3><table>' +
      row("이름", esc(P.person) + (P.age ? " (" + P.age + "살)" : P.born ? " (" + P.born + "년생)" : "")) +
      row("배우는 언어", esc(P.langKo)) + row("현재 수준", lv) + row("단계별 목표", goal) +
      row("수업", esc(P.schedule)) + row("시작일", dg ? esc(dg.date) : "첫 수업(진단) 날") + row("메모", esc(P.note || "")) + '</table></div>';
    const startCard = '<div class="card"><h3>' + (dg ? "다시 진단하기 (한 달마다)" : "첫 수업 · 수준 진단 (" + (P.min || 45) + "분)") + '</h3>' +
      '<div style="font-size:15px;line-height:1.7">진단 15분 → 그 수준에 맞춘 맛보기 수업 ' + ((P.min || 45) - 20) + '분 → 마무리 5분이에요. ' + (P.lang === "es" ? "코치는 스페인어로 말하고, 막힐 때만 짧은 영어 설명을 써요." : "코치는 영어로만 말해요.") + '</div>' +
      '<button class="btn' + (dg ? " ghost" : "") + '" id="dgStart" style="margin-top:14px;width:100%">▶ 진단 수업 시작 (지시문 복사 → Claude)</button>' +
      '<button class="btn ghost" id="recOpen" style="margin-top:8px;width:100%">📋 진단 끝: 기록 붙여넣고 저장</button></div>';
    const resCard = dg ? '<div class="card" style="margin-top:14px"><h3>진단 결과 · ' + esc(dg.date) + '</h3>' +
      (dg.report.summary ? '<div style="font-size:15px;margin-bottom:8px"><b>' + esc(dg.report.summary) + '</b></div>' : "") +
      '<div class="sp"><b>말하기 세부</b><div class="ks">어휘 ' + esc(dg.speak_detail.range) + ' · 정확성 ' + esc(dg.speak_detail.accuracy) + ' · 유창성 ' + esc(dg.speak_detail.fluency) + ' · 논리 ' + esc(dg.speak_detail.coherence) + ' · 상호작용 ' + esc(dg.speak_detail.interaction) + '</div></div>' +
      (dg.steps.length ? '<div class="sp"><b>단계별 목표</b>' + dg.steps.map((s) => '<div class="ks">· ' + esc(s.level) + (s.by ? " (" + esc(s.by) + "까지)" : "") + (s.focus ? ": " + esc(s.focus) : "") + '</div>').join("") + '</div>' : "") +
      list("잘한 점", dg.report.strengths) + list("부족한 점", dg.report.weaknesses) + list("판단 근거", dg.evidence) +
      (dg.lesson_plan ? '<div class="sp"><b>매일 ' + (P.min || 45) + '분 수업 제안</b><div class="ks">' + esc(dg.lesson_plan) + '</div></div>' : "") +
      list("학습자 발화 (그대로)", dg.utterances) + '</div>' : "";
    return '<div class="g c2e">' + profileCard + startCard + '</div>' + resCard;
  }

  // ---------- 이벤트 ----------
  let lastPrompt = "";
  async function startLesson(text) {
    lastPrompt = text; const ok = await copy(text);
    if (IS_MOBILE) { const g = document.getElementById("goModal"); if (g) g.classList.add("on"); if (!ok) toast("복사가 안 됐어요. '다시 복사'를 눌러 주세요."); }
    else { window.open("https://claude.ai/new", "_blank", "noopener"); toast(ok ? "지시문을 복사했어요. Claude 창에 붙여 넣고(Ctrl+V) 음파 아이콘을 누르세요." : "복사가 안 됐어요. 다시 눌러 주세요."); }
  }
  document.addEventListener("click", async (e) => {
    if (id === DEFAULT) return;
    const t = e.target;
    const pv = t.closest("[data-pv]"); if (pv) { VIEW = pv.dataset.pv; home(); return; }
    if (t.closest("#lsStart")) { startLesson(buildLesson()); return; }
    if (t.closest("#dgStart")) { startLesson(buildDiag()); return; }
    if (t.closest("#goCopy")) { const ok = await copy(lastPrompt); toast(ok ? "다시 복사했어요." : "복사 실패"); return; }
    if (t.closest("#goClose") || t.closest("#goClaude")) { document.getElementById("goModal").classList.remove("on"); return; }
    if (t.closest("#recOpen")) { openRec(); return; }
    if (t.closest("#recCancel")) { document.getElementById("recModal").classList.remove("on"); return; }
    if (t.closest("#recPaste")) {
      let txt = ""; try { txt = await navigator.clipboard.readText(); } catch (x) { document.getElementById("recMsg").textContent = "붙여넣기 권한이 없어요. 아래 칸을 길게 눌러 직접 붙여 넣고 저장을 눌러 주세요."; return; }
      document.getElementById("recText").value = txt; saveRec(txt); return;
    }
    if (t.closest("#recSave")) { saveRec(document.getElementById("recText").value); return; }
  });
  window.buildDiag = buildDiag; window.buildLesson = buildLesson; // 점검용

  function init() {
    bar();
    if (id !== DEFAULT) {
      home();
      const g = document.getElementById("goClaude"); if (g) g.href = CLAUDE_URL;
      if (location.hash === "#save") openRec(); // Claude의 저장 링크로 들어오면 바로 붙여넣기 창
    }
    loadAll();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
