// 프로필(사람 × 언어) 설정. 메뉴바 4버튼이 이 목록으로 만들어져요.
// 주소 ?p=<id> 로 프로필을 고름. ?p가 없으면 tk-en(기존 TK 영어 화면)이에요.
// 화면은 모두 dashboard/app.js가 그려요. 4개 프로필이 같은 탭·화면·월별 달력을 쓰고, 값만 아래 cfg로 달라져요.
// tk-en은 data.js(window.TK)를 그대로 써요. 나머지 3개는 cfg가 수준·단계별 목표·채점 기준선·수업 단계·커리큘럼을 정해요.
(function () {
  "use strict";
  const PROFILES = [
    { id: "tk-en", person: "TK", lang: "en", langKo: "영어", age: 10,
      levels: { read: "C1", listen: "C1", speak: "B1" }, goal: "말하기 B1 → B2(75점) → C1(90점)",
      schedule: "매일 45분", min: 45, start: "2026-12-03", ready: true,
      note: "부모가 한국인이라 집에서 영어로 말할 기회가 적어 말하기만 뒤처져 있음" },

    { id: "tk-es", person: "TK", lang: "es", langKo: "스페인어", age: 10,
      levels: null, levelHint: "실비아의 스페인어 멘토링 1 입문편 71화까지 학습(책으로는 A2 상단: 현재형·ser/estar·tener·querer·ir a·gustar·재귀동사·현재진행·비교급·현재완료·단순과거)", goal: null,
      schedule: "매일 45분", min: 45, start: "2026-12-06", ready: false,
      note: "실비아 입문편 71화까지 학습. 영어 C1 이해력이 있어 막힐 때 영어 설명을 쓸 수 있음",
      cfg: {
        lv0: "A2+", lv1: "B1", lv2: "B1+", adv: ["B1", "B2"],
        bands: [[0, "A2"], [40, "A2+"], [60, "A2+ 상단"], [75, "B1"], [90, "B1+"]],
        monthTargets: [60, 68, 75],
        months: [
          { name: "1개월 · 과거 시제 인칭", focus: "문법 정확성", act: "construí/construyó 인칭 드릴, 이야기 다시 말하기", target: 60 },
          { name: "2개월 · 과거 묘사", focus: "정확성 · 유창성", act: "era·estaba·había·hacía 넣어 과거 이야기 5~6문장", target: 68 },
          { name: "3개월 · 의견과 이유 2개", focus: "논리 · 유창성", act: "creo que · porque · además, 1분 이야기", target: 75 }
        ],
        rubric: {
          range: ["가족·학교·레고·여행처럼 익숙한 주제를 교재 어휘로 말하고, 'es muy divertido' 같은 같은 이유를 반복하지 않음", "수업당 새 단어 5개를 입으로", "의견·계획·희망 표현(me gustaría, creo que, además)을 골라 씀"],
          accuracy: ["단순과거 인칭(construí/construyó, subieron)과 과거 묘사(era·estaba·había·hacía), 성·수 일치(el agua fría)를 맞게 씀", "오류 없는 문장 60%", "두 과거 시제를 섞어 이야기해도 오류가 적음 · 오류 없는 문장 75%"],
          fluency: ["과거 이야기 5~6문장을 긴 멈춤 없이 이어 말함", "평균 8단어 · 1분 이야기", "1~2분 동안 끊김 적게 이어 말함"],
          coherence: ["cuando · después · por eso · porque로 순서와 이유를 이음", "연결어 4종", "creo que … porque … además … pero 로 의견과 이유 2개를 말함"],
          expansion: ["코치 질문에 덧붙여 말하고, 못 알아들으면 스스로 다시 말해 달라고 함", "지난 표현 2개 재사용", "지난 수업에서 고친 문장을 다시 맞게 쓰고, 같은 생각을 다르게 말함"]
        },
        steps: [
          { name: "워밍업 대화", min: 5, how: "어제 한 일 3문장(단순과거 1인칭 yo) → '집에서 스페인어 5분' 오늘의 질문 하나에 porque로 답하기 → 코치에게 되묻기 (¿Y tú?)" },
          { name: "기사 듣기 → 질문", min: 8, how: "코치가 오늘 기사를 처음엔 천천히 들려주고 질문 2~3개 → TK가 기사를 보지 않고 3~4문장으로 다시 말하기" },
          { name: "교재 문형 드릴", min: 10, how: "이번 교재 진도 문법으로 TK 자신의 문장 5개 만들기 + 단순과거 인칭 드릴(yo construí / él construyó / ellos construyeron)" },
          { name: "이야기 말하기 (과거 시제)", min: 12, how: "레고·여행·가족 소재로 과거 이야기 5~6문장 → 과거 묘사(era·estaba·había·hacía) 넣기 → 마지막에 처음부터 혼자 다시 말하기" },
          { name: "역할극·의견", min: 7, how: "기사 주제로 짧은 역할극 또는 '¿Qué prefieres…? ¿Por qué?' → creo que · porque · además로 이유 2개" },
          { name: "정리", min: 3, how: "오늘 고친 문장 2개를 바른 문장으로 다시 말하기 + 잘한 점 하나" }
        ],
        article: { sub: "Claude 작성 · 스페인어 A2+~B1 · 교재 진도 맞춤", words: "80~140단어" },
        focus: {
          range: "같은 이유(es divertido)를 반복하지 않고 오늘 기사 단어로 다른 이유를 말하게 하기",
          accuracy: "단순과거 인칭(yo/él/ellos)과 과거 묘사(era·estaba·había)를 맞게 쓰기, 성·수 일치",
          fluency: "한 문장으로 끝내지 않고 cuando·después·por eso로 5문장 이상 이어 말하기",
          coherence: "creo que → porque → además 순서로 의견과 이유 2개 말하기",
          expansion: "지난 수업에서 고친 문장을 다시 맞게 말하고, 새 단어를 입으로 쓰기"
        },
        connect: ["porque", "por eso", "cuando", "después", "además", "pero"],
        frames: ["Ayer ___ y después ___.", "Creo que ___ porque ___.", "Cuando era pequeño, ___."]
      } },

    { id: "sy-en", person: "SY", lang: "en", langKo: "영어", age: null, born: 1980,
      levels: null, levelHint: "독해·듣기 높음(2027학년도 수능 듣기 만점, 전체 7문제 정도 틀림), 말하기 B1 정도", goal: null,
      schedule: "매일 30분", min: 30, start: "2026-12-06", ready: false,
      note: "이해하는 영어에 비해 말하기가 뒤처져 있음",
      cfg: {
        lv0: "B1", lv1: "B1+", lv2: "B2", adv: ["B2", "C1"],
        bands: [[0, "A2"], [40, "B1"], [60, "B1 중간"], [75, "B1+"], [90, "B2"]],
        monthTargets: [60, 68, 75],
        months: [
          { name: "1개월 · 한 문장에서 끊지 않기", focus: "유창성", act: "4/3/2 반복 말하기, I think ~ because ~ For example ~ 틀", target: 60 },
          { name: "2개월 · 동사 형태·수 일치", focus: "문법 정확성", act: "고칠 문장 3개, prefer to / be bad at 드릴", target: 68 },
          { name: "3개월 · 반대 의견에 답하기", focus: "논리 · 유창성", act: "however / on the other hand, 1분 말하기", target: 75 }
        ],
        rubric: {
          range: ["일상·사회 주제에서 기본 단어 외에 기사의 주제 단어를 섞어 의견을 말함", "수업당 주제 단어 5개를 입으로", "사회 주제 찬반에 맞는 정확한 단어를 골라 씀 · 수업당 B2 표현 3개"],
          accuracy: ["prefer to / be bad at 같은 기본 동사 형태와 수 일치(critics worry)를 지킴", "오류 없는 문장 70%", "복문(because, although, if)을 큰 실수 없이 씀 · 오류 없는 문장 80%"],
          fluency: ["한 문장에서 끊지 않고 'I think ~ because ~. For example, ~.' 3~4문장을 이어 말함", "평균 12단어 · 4/3/2 3회차까지 내용 유지", "사회 주제로 1분 이상 고른 속도로 말함 · 긴 멈춤 2회 이하"],
          coherence: ["주장 → 이유 → 예시 순서로 because · so · for example을 씀", "연결어 4종", "however · on the other hand로 반대 의견에 답하고 결론을 정리함 · 연결어 6종"],
          expansion: ["코치 말에 반응하고 되물음(How about you?)", "지난 표현 2개 재사용", "지난 수업 표현을 다시 쓰고, 같은 생각을 2가지로 바꿔 말함"]
        },
        steps: [
          { name: "워밍업 대화", min: 3, how: "오늘 하루에서 한 가지를 골라 그때 기분과 이유를 2~3문장으로 말하기 → 코치에게 되묻기" },
          { name: "기사 듣기 → 말로 요약", min: 7, how: "코치가 오늘 기사 내용을 자연스러운 속도로 1분 정도 말하듯 들려주기 → SY가 요지를 2~3문장으로 말로 요약 → 코치가 빠진 핵심 하나를 질문" },
          { name: "의견 말하기", min: 8, how: "'I think ~ because ~. For example, ~.' 틀로 3~4문장 → 코치가 반대 의견을 짧게 말하면 however / on the other hand로 답하기" },
          { name: "4/3/2 반복 말하기", min: 9, how: "같은 의견을 90초 → 60초 → 45초로 세 번. 회차 사이에는 고치지 않고 '조금 더 빠르게'만. 3회 뒤 고칠 표현 2~3개" },
          { name: "정리", min: 3, how: "오늘 고친 문장 2개를 바른 문장으로 다시 말하기 + 오늘 새로 쓴 표현 3개 짚기" }
        ],
        article: { sub: "Claude 작성 · 성인 B2", words: "220~300단어" },
        focus: {
          range: "쉬운 단어 대신 오늘 기사의 주제 단어를 입으로 직접 쓰게 하기",
          accuracy: "prefer to / be bad at 같은 동사 형태와 수 일치를 바르게 다시 말하기",
          fluency: "한 문장에서 끊지 않고 I think → because → For example 3~4문장 이어 말하기",
          coherence: "however / on the other hand로 반대 의견에 답하고 결론까지 말하기",
          expansion: "지난 수업 표현을 다시 쓰고 같은 생각을 다른 말로 바꿔 말하기"
        },
        connect: ["because", "For example", "However", "On the other hand", "So"],
        frames: ["I think ___ because ___. For example, ___.", "Some people say ___. However, ___.", "I'd prefer to ___ rather than ___."]
      } },

    { id: "sy-es", person: "SY", lang: "es", langKo: "스페인어", age: null, born: 1980,
      levels: null, levelHint: "실비아의 스페인어 멘토링 1 입문편 68화까지 학습(책으로는 A2 상단: 현재형·ser/estar·tener·querer·ir a·gustar·재귀동사·현재진행·비교급·현재완료·단순과거)", goal: null,
      schedule: "매일 30분", min: 30, start: "2026-12-06", ready: false,
      note: "실비아 입문편 68화까지 학습. 영어 이해력이 높아 막힐 때 영어 설명을 쓸 수 있음",
      cfg: {
        lv0: "A2", lv1: "A2+", lv2: "B1", adv: ["B1", "B2"],
        bands: [[0, "A1"], [40, "A2"], [60, "A2 중간"], [75, "A2+"], [90, "B1"]],
        monthTargets: [60, 68, 75],
        months: [
          { name: "1개월 · porque로 이유 붙이기", focus: "논리 · 유창성", act: "교재 문형 드릴, 집에서 스페인어 5분", target: 60 },
          { name: "2개월 · 성·수 일치", focus: "문법 정확성", act: "고칠 문장 3개, 기사 섀도잉", target: 68 },
          { name: "3개월 · 30초 → 1분 말하기", focus: "유창성", act: "1분 말하기 → 다시 말하기", target: 75 }
        ],
        rubric: {
          range: ["교재 문형(단순과거, ir a, gustar)과 생활 어휘로 오늘·어제·주말을 말함", "수업당 새 단어 3개를 입으로", "경험과 의견을 말할 만큼 어휘가 있고 다른 언어를 섞지 않음"],
          accuracy: ["명사·형용사 성·수 일치(mi familia, muchos lugares)와 단순과거 1인칭을 맞게 씀", "오류 없는 문장 60%", "단순과거와 불완료과거(fui / hacía, había)를 구분해 씀"],
          fluency: ["3~4문장, 30초를 멈추지 않고 말함", "평균 6단어 · 30초 말하기", "1분 동안 의견과 이유를 이어 말함"],
          coherence: ["porque로 이유를 혼자 붙이고 y · pero로 두 문장을 이음", "porque 문장 수업당 3개", "Creo que … porque … pero … 로 의견·이유·반대를 말함"],
          expansion: ["질문에 한 문장 더 덧붙이고, 빠르면 천천히 말해 달라고 함", "지난 표현 2개 재사용", "지난 수업에서 고친 문장을 다시 맞게 씀"]
        },
        steps: [
          { name: "워밍업 (천천히)", min: 3, how: "아주 천천히 짧은 문장으로 인사와 오늘 한 일 → '집에서 스페인어 5분' 오늘의 질문 하나에 porque로 답하기" },
          { name: "기사 듣기 섀도잉", min: 7, how: "코치가 오늘 기사를 한 문장씩 천천히 들려주면 SY가 바로 따라 말하기 → 내용 질문 1~2개" },
          { name: "교재 문형 드릴", min: 8, how: "이번 교재 진도 문법으로 SY 자신의 문장 5개 (Ayer… / Voy a… / Creo que… porque…) · 성·수 일치 확인" },
          { name: "1분 말하기 → 다시 말하기", min: 9, how: "기사 주제로 1분 말하기 → 코치가 고칠 표현 2개만 알려 주기 → 같은 주제로 한 번 더 1분" },
          { name: "정리", min: 3, how: "오늘 고친 문장 2개를 바른 문장으로 다시 말하기 + 새 단어 3개" }
        ],
        article: { sub: "Claude 작성 · 스페인어 A2 · 교재 진도 맞춤", words: "70~110단어" },
        focus: {
          range: "오늘 기사 단어를 한 문장에 하나씩 넣어 말하기",
          accuracy: "성·수 일치(mi familia, muchos lugares)와 단순과거 1인칭을 바르게 다시 말하기",
          fluency: "한 문장에서 멈추지 않고 y · pero로 3~4문장 이어 말하기",
          coherence: "대답마다 porque로 이유 하나 붙이기",
          expansion: "지난 수업에서 고친 문장을 다시 맞게 말하기"
        },
        connect: ["porque", "y", "pero", "por eso", "después"],
        frames: ["Ayer ___ porque ___.", "Me gusta ___ porque ___.", "Creo que ___, pero ___."]
      } }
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
  const DIAG = {}; // 프로필 id → 최신 진단 결과 (메뉴 '진단 전' 표시용)

  function bar() {
    const el = document.getElementById("pbar"); if (!el) return;
    el.innerHTML = PROFILES.map((p) => '<a class="pb pb-' + p.person.toLowerCase() + (p.id === id ? " on" : "") + '" href="' + urlFor(p.id) + '">' +
      esc(p.person) + ' <span>' + esc(p.langKo) + '</span>' + (p.ready || DIAG[p.id] ? "" : ' <i>진단 전</i>') + '</a>').join("");
    document.title = P.person + " LAB " + P.langKo;
    const logo = document.querySelector(".logo");
    if (logo && id !== DEFAULT) logo.innerHTML = '<span>' + esc(P.person) + ' LAB</span> · ' + esc(P.langKo) + ' 말하기 ' + esc(P.cfg.lv0) + ' → ' + esc(P.cfg.lv1) + ' → ' + esc(P.cfg.lv2);
  }

  // ---------- Firebase (프로필별 저장: tklab_profiles/{id} = 진단 결과, tklab_psessions/{id}__... = 기록) ----------
  const FS = "https://firestore.googleapis.com/v1/projects/tkhealth-30380/databases/(default)/documents/";
  async function fsReq(method, path, body) {
    const r = await fetch(FS + path, { method, cache: "no-store", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 404 && method === "GET") return null;
    if (!r.ok) { const e = new Error("fs " + r.status); e.status = r.status; throw e; }
    return r.status === 204 ? {} : r.json();
  }
  const fstr = (v) => ({ stringValue: String(v == null ? "" : v) });
  const fget = (doc, k) => (doc && doc.fields && doc.fields[k] && doc.fields[k].stringValue) || "";
  async function loadDiag() {
    try {
      const d = await fsReq("GET", "tklab_profiles?pageSize=50");
      ((d && d.documents) || []).forEach((doc) => { try { DIAG[doc.name.split("/").pop()] = JSON.parse(fget(doc, "json")); } catch (e) {} });
    } catch (e) {}
    bar();
  }

  const TODAY = (() => { const d = new Date(), z = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()); })();

  // ---------- 수준 진단 지시문 (첫 수업 · 한 달마다 재진단) ----------
  function buildDiag() {
    const es = P.lang === "es", kid = P.age && P.age < 15, MIN = P.min || 45;
    const who = P.person + (P.age ? "(" + P.age + "살)" : P.born ? "(" + P.born + "년생 성인)" : "");
    const lang = es ? "스페인어" : "영어";
    const L = [];
    L.push("너는 " + who + "의 " + lang + " 말하기 코치야. 오늘은 수준 진단 수업이고, 목표는 CEFR 기준으로 듣기·읽기·말하기 수준을 진단하는 거야. 이 지시문을 읽으면 바로 음성 수업을 시작해. 나는 곧 음성 모드로 바꿔서 말할 거야.");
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

  // ---------- 진단 기록 저장 (app.js의 붙여넣기 창에서 tkdiag 기록이면 이걸 씀) ----------
  const LVRE = /^(A0|A1|A2|B1|B2|C1|C2)\+?/;
  const lvClean = (v) => String(v == null ? "" : v).trim().slice(0, 20);
  const arr = (x, n, len) => (Array.isArray(x) ? x : x ? [x] : []).map((v) => String(v && v.text != null ? v.text : v).trim()).filter(Boolean).slice(0, n).map((v) => v.slice(0, len));
  async function saveDiag(r) { // 성공하면 { ok: true, d }, 실패하면 { ok: false, why }
    const date = /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : TODAY, at = new Date().toISOString();
    const lv = r.levels || {}, sd = r.speak_detail || {};
    const d = { type: "diag", profile: P.id, date, levels: { listen: lvClean(lv.listen), read: lvClean(lv.read), speak: lvClean(lv.speak) },
      speak_detail: { range: lvClean(sd.range), accuracy: lvClean(sd.accuracy), fluency: lvClean(sd.fluency), coherence: lvClean(sd.coherence), interaction: lvClean(sd.interaction) },
      evidence: arr(r.evidence, 12, 500), utterances: arr(r.utterances, 200, 600),
      steps: (Array.isArray(r.steps) ? r.steps : []).slice(0, 5).map((x) => ({ level: lvClean(x && x.level), by: lvClean(x && x.by), focus: String(x && x.focus || "").slice(0, 300) })),
      lesson_plan: String(r.lesson_plan || "").slice(0, 1500),
      report: { summary: String(r.report && r.report.summary || "").slice(0, 400), strengths: arr(r.report && r.report.strengths, 8, 400), weaknesses: arr(r.report && r.report.weaknesses, 8, 400) }, saved_at: at };
    if (!LVRE.test(d.levels.speak)) return { ok: false, why: "말하기 수준(levels.speak)이 A0~C2 형식이 아니에요." };
    try {
      const sid = P.id + "__diag-" + date + "-" + Date.now(); d.id = sid;
      await fsReq("PATCH", "tklab_psessions/" + sid, { fields: { json: fstr(JSON.stringify(d)), profile: fstr(P.id), date: fstr(date), updated: fstr(at) } });
      await fsReq("PATCH", "tklab_profiles/" + P.id, { fields: { json: fstr(JSON.stringify(d)), updated: fstr(at) } });
    } catch (e) { return { ok: false, why: e.status === 403 ? "Firebase 규칙이 저장을 막고 있어요." : "저장 실패. 인터넷 연결을 확인해 주세요." }; }
    DIAG[P.id] = d; bar(); return { ok: true, d };
  }

  // ---------- 교재 (실비아의 스페인어 멘토링 1 입문편 65~72화 · 제목만) ----------
  const BOOK = { 65: "단순과거 -er형 규칙동사", 66: "단순과거 -ir형 규칙동사", 67: "단순과거 불규칙 동사 1 (ser, ir, dar, ver)", 68: "단순과거 불규칙 동사 2 (estar, tener, poder, venir, hacer, poner, querer)",
    69: "단순과거 불규칙 동사 3 (leer, creer, oír, reír)", 70: "단순과거 불규칙 동사 4 (sentir, pedir, dormir)", 71: "단순과거 불규칙 동사 5 (buscar, pagar, empezar)", 72: "현재완료와 단순과거의 차이 (Hoy / Ayer)" };
  const BOOK_START = { "tk-es": 71, "sy-es": 68 };
  const bookEp = (sessions) => { const ls = (sessions || []).filter((x) => +x.book_ep > 0); return ls.length ? +ls[ls.length - 1].book_ep : BOOK_START[P.id] || 0; };
  const epLabel = (n) => n <= 72 ? n + "화 " + (BOOK[n] || "") : "2권 중급편 " + n + "화";

  // ---------- 집에서 스페인어 5분 (TK·SY가 서로 묻고 답하기, 날짜별 3개 · 두 사람 화면에 같은 질문) ----------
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

  window.PX = { buildDiag, saveDiag, bookEp, epLabel, familyToday, diag: DIAG };
  window.buildDiag = buildDiag; // 점검용

  function init() { bar(); loadDiag(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
