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
      const ss = await fsReq("GET", "tklab_psessions?pageSize=300");
      S.sessions = ((ss && ss.documents) || []).map((doc) => { try { return JSON.parse(fget(doc, "json")); } catch (e) { return null; } }).filter((x) => x && x.profile === id);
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

  // ---------- 진단 기록 저장 ----------
  const LV = /^(A0|A1|A2|B1|B2|C1|C2)\+?/;
  const lvClean = (v) => String(v == null ? "" : v).trim().slice(0, 20);
  const arr = (x, n, len) => (Array.isArray(x) ? x : x ? [x] : []).map((v) => String(v && v.text != null ? v.text : v).trim()).filter(Boolean).slice(0, n).map((v) => v.slice(0, len));
  async function saveDiag() {
    const raw = document.getElementById("dgText").value, msg = document.getElementById("dgMsg");
    const m = raw.match(/```(?:json)?\s*([\s\S]*?)```/), txt = m ? m[1] : raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
    let r; try { r = JSON.parse(txt); } catch (e) { msg.textContent = "JSON을 읽지 못했어요. Claude가 출력한 ```json 블록을 통째로 붙여 넣어 주세요."; return; }
    if (!r || !r.tkdiag || !r.levels) { msg.textContent = "진단 기록(tkdiag, levels)이 아니에요."; return; }
    if (r.profile && r.profile !== P.id) { msg.textContent = "이 기록은 " + r.profile + " 프로필 거예요. 메뉴에서 맞는 프로필을 골라 저장해 주세요."; return; }
    const lv = r.levels || {}, sd = r.speak_detail || {};
    const d = { profile: P.id, date: /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : TODAY,
      levels: { listen: lvClean(lv.listen), read: lvClean(lv.read), speak: lvClean(lv.speak) },
      speak_detail: { range: lvClean(sd.range), accuracy: lvClean(sd.accuracy), fluency: lvClean(sd.fluency), coherence: lvClean(sd.coherence), interaction: lvClean(sd.interaction) },
      evidence: arr(r.evidence, 12, 500), utterances: arr(r.utterances, 200, 600),
      steps: (Array.isArray(r.steps) ? r.steps : []).slice(0, 5).map((x) => ({ level: lvClean(x && x.level), by: lvClean(x && x.by), focus: String(x && x.focus || "").slice(0, 300) })),
      lesson_plan: String(r.lesson_plan || "").slice(0, 1500),
      report: { summary: String(r.report && r.report.summary || "").slice(0, 400), strengths: arr(r.report && r.report.strengths, 8, 400), weaknesses: arr(r.report && r.report.weaknesses, 8, 400) },
      saved_at: new Date().toISOString() };
    if (!LV.test(d.levels.speak)) { msg.textContent = "말하기 수준(levels.speak)이 A0~C2 형식이 아니에요."; return; }
    msg.textContent = "저장 중…";
    try {
      const sid = P.id + "__diag-" + d.date + "-" + Date.now();
      await fsReq("PATCH", "tklab_psessions/" + sid, { fields: { json: fstr(JSON.stringify(Object.assign({ id: sid, type: "diag" }, d))), profile: fstr(P.id), date: fstr(d.date), updated: fstr(d.saved_at) } });
      await fsReq("PATCH", "tklab_profiles/" + P.id, { fields: { json: fstr(JSON.stringify(d)), updated: fstr(d.saved_at) } });
    } catch (e) { msg.textContent = e.status === 403 ? "Firebase 규칙이 저장을 막고 있어요." : "저장 실패. 인터넷 연결을 확인해 주세요."; return; }
    S.diag[P.id] = d; S.sessions.push(Object.assign({ id: "diag", type: "diag" }, d));
    if (location.hash) history.replaceState(null, "", urlFor(P.id));
    toast("진단 결과를 저장했어요. 말하기 " + d.levels.speak); bar(); home();
  }

  // ---------- 화면 ----------
  function home() {
    const tabs = document.getElementById("tabs"); if (tabs) tabs.style.display = "none";
    const dg = S.diag[P.id];
    const lv = dg ? "듣기 " + esc(dg.levels.listen) + " · 읽기 " + esc(dg.levels.read) + " · 말하기 <b>" + esc(dg.levels.speak) + "</b>"
      : P.levels ? "읽기 " + P.levels.read + " · 듣기 " + P.levels.listen + " · 말하기 " + P.levels.speak : esc(P.levelHint || "미정") + " (진단 전)";
    const row = (k, v) => '<tr><th style="width:110px">' + k + '</th><td>' + v + '</td></tr>';
    const list = (t, a) => a && a.length ? '<div class="sp"><b>' + t + '</b>' + a.map((x) => '<div class="ks">· ' + esc(x) + '</div>').join("") + '</div>' : "";
    const goal = dg && dg.steps.length ? dg.steps.map((s) => esc(s.level) + (s.by ? " (" + esc(s.by) + ")" : "")).join(" → ") : P.goal ? esc(P.goal) : "첫 수업 진단 뒤 단계별로 정해요";
    const profileCard = '<div class="card"><h3>프로필' + (S.err ? ' <span class="sync">' + S.err + '</span>' : S.loaded ? ' <span class="sync on">Firebase 연결됨</span>' : "") + '</h3><table>' +
      row("이름", esc(P.person) + (P.age ? " (" + P.age + "살)" : P.born ? " (" + P.born + "년생)" : "")) +
      row("배우는 언어", esc(P.langKo)) + row("현재 수준", lv) + row("단계별 목표", goal) +
      row("수업", esc(P.schedule)) + row("시작일", dg ? esc(dg.date) : "첫 수업(진단) 날") + row("메모", esc(P.note || "")) + '</table></div>';
    const startCard = '<div class="card"><h3>' + (dg ? "다시 진단하기" : "첫 수업 · 수준 진단 (" + (P.min || 45) + "분)") + '</h3>' +
      '<div style="font-size:15px;line-height:1.7">진단 15분 → 그 수준에 맞춘 맛보기 수업 ' + ((P.min || 45) - 20) + '분 → 마무리 5분이에요. ' + (P.lang === "es" ? "코치는 스페인어로 말하고, 막힐 때만 짧은 영어 설명을 써요." : "코치는 영어로만 말해요.") + '</div>' +
      '<button class="btn" id="dgStart" style="margin-top:14px;width:100%">▶ 진단 수업 시작 (지시문 복사)</button>' +
      '<div id="dgGo" style="display:none;margin-top:10px"><a class="btn ghost" href="https://claude.ai/new" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none">Claude 앱 열기</a>' +
      '<ol class="small" style="margin:8px 0 0 18px;line-height:1.8"><li>새 채팅에 붙여넣기 후 보내요.</li><li>음파 아이콘을 눌러 음성 수업을 시작해요. (이어폰 필수)</li><li>끝나면 글로 <b>기록</b>이라고 입력하고, 나온 JSON을 복사해 아래에 붙여 넣어요.</li></ol></div>' +
      '</div>';
    const recCard = '<div class="card" id="dgRec" style="margin-top:14px"><h3>진단 기록 넣기</h3>' +
      '<button class="btn ghost sm" id="dgPaste" style="margin-bottom:8px">📋 복사한 기록 붙여넣고 저장</button>' +
      '<textarea id="dgText" placeholder=\'```json&#10;{ "tkdiag": 1, "profile": "' + P.id + '", ... }&#10;```\'></textarea>' +
      '<div id="dgMsg" class="small" style="margin:8px 0;color:var(--warn)"></div>' +
      '<div style="text-align:right"><button class="btn sm" id="dgSave">저장</button></div></div>';
    const resCard = dg ? '<div class="card" style="margin-top:14px"><h3>진단 결과 · ' + esc(dg.date) + '</h3>' +
      (dg.report.summary ? '<div style="font-size:15px;margin-bottom:8px"><b>' + esc(dg.report.summary) + '</b></div>' : "") +
      '<div class="sp"><b>말하기 세부</b><div class="ks">어휘 ' + esc(dg.speak_detail.range) + ' · 정확성 ' + esc(dg.speak_detail.accuracy) + ' · 유창성 ' + esc(dg.speak_detail.fluency) + ' · 논리 ' + esc(dg.speak_detail.coherence) + ' · 상호작용 ' + esc(dg.speak_detail.interaction) + '</div></div>' +
      (dg.steps.length ? '<div class="sp"><b>단계별 목표</b>' + dg.steps.map((s) => '<div class="ks">· ' + esc(s.level) + (s.by ? " (" + esc(s.by) + "까지)" : "") + (s.focus ? ": " + esc(s.focus) : "") + '</div>').join("") + '</div>' : "") +
      list("잘한 점", dg.report.strengths) + list("부족한 점", dg.report.weaknesses) + list("판단 근거", dg.evidence) +
      (dg.lesson_plan ? '<div class="sp"><b>매일 ' + (P.min || 45) + '분 수업 제안</b><div class="ks">' + esc(dg.lesson_plan) + '</div></div>' : "") +
      list("학습자 발화 (그대로)", dg.utterances) + '</div>' : "";
    document.getElementById("view").innerHTML = '<div class="g c2e">' + profileCard + startCard + '</div>' + resCard + recCard;
    if (location.hash === "#save") { const r = document.getElementById("dgRec"); if (r) r.scrollIntoView({ block: "start" }); }
  }

  document.addEventListener("click", async (e) => {
    if (id === DEFAULT) return;
    const t = e.target;
    if (t.closest("#dgStart")) { const ok = await copy(buildDiag()); document.getElementById("dgGo").style.display = "block"; if (!IS_MOBILE) window.open("https://claude.ai/new", "_blank", "noopener"); toast(ok ? "진단 지시문을 복사했어요. Claude 새 채팅에 붙여 넣으세요." : "복사가 안 됐어요. 다시 눌러 주세요."); return; }
    if (t.closest("#dgPaste")) { try { document.getElementById("dgText").value = await navigator.clipboard.readText(); } catch (x) { document.getElementById("dgMsg").textContent = "붙여넣기 권한이 없어요. 입력칸을 길게 눌러 직접 붙여 넣어 주세요."; return; } saveDiag(); return; }
    if (t.closest("#dgSave")) { saveDiag(); return; }
  });
  window.buildDiag = buildDiag; // 점검용

  function init() { bar(); if (id !== DEFAULT) home(); loadAll(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
