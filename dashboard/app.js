(function () {
  "use strict";
  // 4개 프로필(TK 영어 · TK 스페인어 · SY 영어 · SY 스페인어)이 이 파일 하나로 같은 탭·화면·월별 달력을 써요.
  // TK 영어(tk-en)는 예전과 똑같이 동작하고(data.js, tklab_sessions), 나머지는 profiles.js의 cfg 값으로 바뀌어요.
  const P = window.PROFILE || { id: "tk-en", person: "TK", lang: "en", min: 45 };
  const PID = P.id, IS_TK = PID === "tk-en", ES = P.lang === "es", NM = P.person, MIN = P.min || 45, CFG = P.cfg || {};
  const LV1 = IS_TK ? "B2" : CFG.lv1, LV2 = IS_TK ? "C1" : CFG.lv2; // 75점 = 1단계 목표, 90점 = 2단계 목표
  const ADV = IS_TK ? ["B2", "C1"] : CFG.adv; // '높은 수준 표현'으로 셀 수준 두 개
  const D = IS_TK ? window.TK : (function () { // 프로필용 데이터: 채점표 구조(5영역 × 20점)는 TK와 같고 기준 문구·구간·커리큘럼만 프로필 목표에 맞춤
    const st = P.start || "2026-12-06", e = new Date(st + "T00:00:00"); e.setDate(e.getDate() + 7 * 12 - 1);
    const z = (n) => String(n).padStart(2, "0"), end = e.getFullYear() + "-" + z(e.getMonth() + 1) + "-" + z(e.getDate());
    const rubric = window.TK.rubric.map((r) => {
      const t = CFG.rubric[r.key];
      const ov = (CFG.areas || {})[r.key]; // 프로필이 영역 이름·세부 항목을 따로 정하면(예: SY 영어 '말 시작하기') 그걸 씀. 점수 저장 키는 그대로
      return Object.assign({}, r, ov ? { name: ov.name, bonus: false } : {}, { b2: t[0], target: t[1], c1: t[2], items: ov ? ov.items : r.items.map((it) => [it[0] === "B2+ 단어 사용" ? LV1 + " 이상 단어 사용" : it[0], it[1]]) });
    });
    const days = {}; ["일", "월", "화", "수", "목", "금", "토"].forEach((n, i) => { days[i] = { name: n, debate: "", speech: "" }; });
    return { student: NM, start: st, end, listeningLevel: CFG.lv0, rubric, bands: CFG.bands, monthTargets: CFG.monthTargets, months: CFG.months,
      weeks: Array.from({ length: 12 }, (_, i) => ({ n: i + 1, topic: "", ko: "", words: [] })), days, vocab: [], sessions: [] };
  })();
  const A = IS_TK ? (window.ARTICLES || {}) : {};
  const LB = Object.assign({ art: "기사", word: "핵심 단어", q: "토론 질문", goal: "핵심 단어를 " + NM + " 입으로 직접 말하기 · 연결어 2번 이상 · 대답마다 이유 붙이기" }, CFG.labels || {}); // 프로필 화면 문구 (SY 영어는 상황 카드)
  const K = (k) => (IS_TK ? "tk-" : PID + "-") + k; // 이 기기 저장 키 (TK 영어는 예전 키 그대로)
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- 저장소 (실패해도 화면은 동작) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };

  // ---------- 날짜 ----------
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const today = new Date(); const TODAY = ymd(today);
  const dayDiff = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  const weekNo = Math.min(12, Math.max(1, Math.floor(dayDiff(D.start, TODAY) / 7) + 1));
  const monthNo = Math.min(3, Math.ceil(weekNo / 4));
  const dayInfo = D.days[today.getDay()];
  const week = D.weeks[weekNo - 1];

  // ---------- 단어 뜻 (주간 핵심 단어) ----------
  const KO = { responsibility: "책임감", essential: "꼭 필요한", pressure: "압박, 스트레스", limit: "제한", addictive: "중독성 있는", balance: "균형",
    express: "표현하다", identity: "정체성", equal: "평등한", companion: "친구, 동반자", commitment: "책임 있는 약속", neglect: "돌보지 않다",
    endangered: "멸종 위기의", extinct: "멸종된", preserve: "보존하다", disposable: "쓰고 버리는", consume: "소비하다", sustainable: "지속 가능한",
    explore: "탐험하다", invest: "투자하다", benefit: "이익", replace: "대신하다", efficient: "효율적인", impact: "영향", "rely on": "의존하다",
    original: "독창적인", honest: "정직한", compete: "경쟁하다", skill: "기술", recognize: "인정하다", productive: "생산적인", schedule: "일정", exhausted: "녹초가 된" };
  D.vocab.forEach((v) => { KO[v.word] = KO[v.word] || v.ko; });

  // ---------- 수업 기록 ----------
  // ---------- 공유 저장소 (Firebase Firestore) ----------
  // 서버가 연결돼 있으면 모든 기기가 같은 기록을 봄. 연결 안 되면 data.js + 이 기기 기록으로 동작.
  // TK 영어: tklab_sessions · 나머지 프로필: tklab_psessions/{프로필}__lesson-... (진단 기록과 같은 컬렉션, type으로 구분)
  const R = { on: false, seeded: !IS_TK, sessions: [], approvals: {}, msg: "서버 확인 중…", diag: null, old: [] };
  const SCOL = IS_TK ? "tklab_sessions" : "tklab_psessions";
  const localSessions = () => store.get(K("sessions"), []);
  const isLocal = (s) => localSessions().some((x) => x.id === s.id) && !R.sessions.some((x) => x.id === s.id);
  const mergeById = (a, b) => { const ids = new Set(a.map((s) => s.id)); return a.concat(b.filter((s) => !ids.has(s.id))); };
  function sessions() {
    const base = R.on ? (R.seeded ? R.sessions : mergeById(R.sessions, D.sessions)) : D.sessions;
    return mergeById(base, localSessions()).sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id));
  }
  // Firebase(tkhealth-30380) Firestore를 브라우저에서 REST로 바로 사용. tklab_sessions / tklab_meta 컬렉션만 씀.
  const FS = "https://firestore.googleapis.com/v1/projects/tkhealth-30380/databases/(default)/documents/";
  async function fsReq(method, path, body) {
    const r = await fetch(FS + path, { method, cache: "no-store", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 404 && method === "GET") return null;
    if (r.status === 409) return { conflict: true };
    if (!r.ok) { const e = new Error("fs " + r.status); e.status = r.status; throw e; }
    return r.status === 204 ? {} : r.json();
  }
  const fstr = (v) => ({ stringValue: String(v == null ? "" : v) });
  const fget = (doc, k) => (doc && doc.fields && doc.fields[k] && doc.fields[k].stringValue) || "";
  const sessionDoc = (s) => ({ fields: Object.assign({ json: fstr(JSON.stringify(s)), date: fstr(s.date), topic: fstr(s.topic), updated: fstr(new Date().toISOString()) }, IS_TK ? {} : { profile: fstr(PID) }) });
  const safeId = (id) => /^[\w.-]{1,80}$/.test(id || "") && (IS_TK || String(id).startsWith(PID + "__"));
  async function api(body) { // 저장·수정·삭제·승인
    try {
      if (body.type === "session") {
        if (!safeId(body.session.id)) return { ok: false, why: "잘못된 기록 id" };
        if (JSON.stringify(body.session).length > 200000) return { ok: false, why: "기록이 너무 커요." };
        await fsReq("PATCH", SCOL + "/" + body.session.id, sessionDoc(body.session));
      } else if (body.type === "delete") {
        if (!safeId(body.id)) return { ok: false, why: "잘못된 기록 id" };
        await fsReq("DELETE", SCOL + "/" + body.id);
      } else if (!IS_TK && body.type === "approve") { // 프로필 기사 승인: tklab_meta/approvals__{프로필} = { 날짜: 승인한 날 }
        let m = {}; try { m = JSON.parse(fget(await fsReq("GET", "tklab_meta/approvals__" + PID), "json") || "{}"); } catch (e) {}
        if (body.date) m[body.week] = body.date; else delete m[body.week];
        await fsReq("PATCH", "tklab_meta/approvals__" + PID, { fields: { json: fstr(JSON.stringify(m)) } });
      } else if (body.type === "seed") {
        if (!IS_TK) return { ok: true };
        const first = await fsReq("POST", "tklab_meta?documentId=seeded", { fields: { at: fstr(new Date().toISOString()) } });
        if (!first.conflict) for (const s of body.sessions) await fsReq("PATCH", "tklab_sessions/" + s.id, sessionDoc(s));
      } else if (body.type === "approve") {
        let m = {}; try { m = JSON.parse(fget(await fsReq("GET", "tklab_meta/approvals"), "json") || "{}"); } catch (e) {}
        if (body.date) m[body.week] = body.date; else delete m[body.week];
        await fsReq("PATCH", "tklab_meta/approvals", { fields: { json: fstr(JSON.stringify(m)) } });
      }
      return { ok: true };
    } catch (e) { return { ok: false, why: e.status === 403 ? "Firebase 규칙이 저장을 막고 있어요." : e.status ? "서버 저장 실패 (" + e.status + ")" : "인터넷 연결을 확인해 주세요." }; }
  }
  async function loadRemoteP() { // 프로필: 기록(tklab_psessions) · 진단(tklab_profiles) · 날짜별 기사(tklab_pdaily/{프로필}__{날짜}) · 기사 승인
    try {
      const all = []; let page = "";
      for (let i = 0; i < 20; i++) {
        const d = await fsReq("GET", "tklab_psessions?pageSize=300" + (page ? "&pageToken=" + encodeURIComponent(page) : ""));
        ((d && d.documents) || []).forEach((doc) => { if (doc.name.split("/").pop().startsWith(PID + "__")) { try { all.push(JSON.parse(fget(doc, "json"))); } catch (e) {} } });
        page = d && d.nextPageToken; if (!page) break;
      }
      const mine = all.filter((x) => x && x.profile === PID && x.type !== "diag");
      const out = mine.filter((x) => x.scores && Array.isArray(x.utterances)), old = mine.filter((x) => !x.scores); // old: 점수 없는 예전 형식(tkplab)
      let diag = null; try { diag = JSON.parse(fget(await fsReq("GET", "tklab_profiles/" + PID), "json") || "null"); } catch (e) {}
      let approvals = {}; try { approvals = JSON.parse(fget(await fsReq("GET", "tklab_meta/approvals__" + PID), "json") || "{}"); } catch (e) {}
      const daily = {}; page = "";
      for (let i = 0; i < 10; i++) {
        const d = await fsReq("GET", "tklab_pdaily?pageSize=300" + (page ? "&pageToken=" + encodeURIComponent(page) : ""));
        ((d && d.documents) || []).forEach((doc) => { const k = doc.name.split("/").pop(); if (k.startsWith(PID + "__")) { try { daily[k.slice(PID.length + 2)] = JSON.parse(fget(doc, "json")); } catch (e) {} } });
        page = d && d.nextPageToken; if (!page) break;
      }
      Object.assign(R, { on: true, seeded: true, sessions: out, old, diag, approvals, daily, msg: "Firebase에 저장 중 · 모든 기기 공유" });
    } catch (e) { R.msg = e.status === 403 ? "Firebase 규칙 설정 필요 · 이 기기에만 저장" : "서버 연결 안 됨 · 이 기기에만 저장"; }
    render();
  }
  async function loadRemote() {
    if (!IS_TK) return loadRemoteP();
    try {
      const out = []; let page = "";
      for (let i = 0; i < 20; i++) {
        const d = await fsReq("GET", "tklab_sessions?pageSize=300" + (page ? "&pageToken=" + encodeURIComponent(page) : ""));
        ((d && d.documents) || []).forEach((doc) => { try { out.push(JSON.parse(fget(doc, "json"))); } catch (e) {} });
        page = d && d.nextPageToken; if (!page) break;
      }
      const [appr, seeded] = await Promise.all([fsReq("GET", "tklab_meta/approvals"), fsReq("GET", "tklab_meta/seeded")]);
      let approvals = {}; try { approvals = JSON.parse(fget(appr, "json") || "{}"); } catch (e) {}
      const ne = {}; try { const d = await fsReq("GET", "tklab_articles?pageSize=50"); ((d && d.documents) || []).forEach((doc) => { try { ne[doc.name.split("/").pop()] = JSON.parse(fget(doc, "json")); } catch (e) {} }); } catch (e) {}
      const daily = {}; try { const d = await fsReq("GET", "tklab_daily?pageSize=300"); ((d && d.documents) || []).forEach((doc) => { try { daily[doc.name.split("/").pop()] = JSON.parse(fget(doc, "json")); } catch (e) {} }); } catch (e) {}
      const brief = {}; try { const d = await fsReq("GET", "tklab_briefing?pageSize=300"); ((d && d.documents) || []).forEach((doc) => { try { brief[doc.name.split("/").pop()] = JSON.parse(fget(doc, "json")); } catch (e) {} }); } catch (e) {}
      Object.assign(R, { on: true, seeded: !!seeded, sessions: out, approvals, ne, daily, brief, msg: "Firebase에 저장 중 · 모든 기기 공유" });
    } catch (e) { R.msg = e.status === 403 ? "Firebase 규칙 설정 필요 · 이 기기에만 저장" : "서버 연결 안 됨 · 이 기기에만 저장"; }
    render();
  }
  async function ensureSeeded() { // 첫 저장 때 data.js의 기존 기록을 서버로 옮김 (한 번만)
    if (!R.on || R.seeded) return true;
    const res = await api({ type: "seed", sessions: D.sessions });
    if (res.ok) { R.sessions = mergeById(R.sessions, D.sessions); R.seeded = true; }
    return res.ok;
  }
  // ---------- 서버 연결과 '이 기기만' 기록 자동 올리기 (2026-12-22) ----------
  // 연결 전에 저장한 기록이 기기에만 남던 문제: 저장은 연결을 기다리고, 기기에 남은 기록은 연결될 때마다 다시 올림.
  let connecting = null;
  const artByTopic = (topic) => { const n = normT(String(topic || "").slice(0, 40)); return n.length < 4 ? null : artDates().find((ds) => normT(String(dayMain(ds).title || "").slice(0, 40)) === n) || null; };
  function connect() { // 동시에 여러 번 불러도 한 번만 실행. 이미 연결돼 있으면 남은 기록만 올림
    if (!connecting) connecting = (async () => { if (!R.on) await loadRemote(); await syncLocal(); })().catch(() => {}).finally(() => { connecting = null; });
    return connecting;
  }
  async function syncLocal() {
    if (!R.on) return;
    let up = 0, dup = 0, fail = 0;
    for (const s of localSessions()) {
      const drop = () => store.set(K("sessions"), localSessions().filter((x) => x.id !== s.id));
      if (R.sessions.some((x) => x.id === s.id)) { drop(); continue; }
      // 같은 날·같은 주제가 서버에 이미 있으면 다시 저장한 기록일 수 있어 자동으로 올리지 않음 (수업 기록에서 직접 올리거나 삭제)
      if (R.sessions.some((x) => x.date === s.date && normT(x.topic) === normT(s.topic))) { dup++; continue; }
      if (!(await ensureSeeded())) { fail++; break; }
      const fixed = Object.assign({}, s, { art_date: artByTopic(s.topic) || s.art_date || s.date }); // 연결 전 저장은 기사 순서를 몰라 오늘 날짜가 들어가 있음
      const res = await api({ type: "session", session: fixed });
      if (!res.ok) { fail++; continue; }
      if (!R.sessions.some((x) => x.id === s.id)) R.sessions.push(fixed);
      drop(); up++;
    }
    if (up) { render(); toast("이 기기에만 있던 기록 " + up + "개를 서버에 올렸어요."); }
    else if (fail) toast("서버에 못 올린 기록이 있어요. 다음에 열 때 다시 올릴게요.");
    else if (dup) toast("이 기기에만 있는 기록 " + dup + "개는 같은 날 같은 주제가 서버에 있어요. 수업 기록에서 확인해 주세요.");
  }
  const areaSum = (s, k) => (s.scores[k] || []).reduce((a, b) => a + (+b || 0), 0);
  const total = (s) => D.rubric.reduce((a, r) => a + areaSum(s, r.key), 0);
  const band = (t) => { let b = D.bands[0][1]; D.bands.forEach(([min, n]) => { if (t >= min) b = n; }); return b; };
  const words = ES ? (t) => (t.toLowerCase().match(/[a-záéíóúüñ]+/g) || []) : (t) => (t.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || []);
  const CONN = ES ? ["porque", "pero", "por eso", "cuando", "después", "además", "también", "entonces", "por ejemplo", "aunque", "primero", "luego", "así que", "sin embargo"]
    : ["because", "but", "however", "therefore", "first", "second", "also", "so", "for example", "on the other hand", "although", "instead", "finally", "or"];
  function metrics(s) {
    const ut = s.utterances.filter((u) => u.stage !== "korean");
    const ws = ut.flatMap((u) => words(u.text));
    const txt = " " + ut.map((u) => u.text.toLowerCase()).join(" ") + " ";
    const conn = CONN.filter((c) => new RegExp("\\b" + c + "\\b").test(txt));
    return { sent: ut.length, words: ws.length, uniq: new Set(ws).size, avg: ut.length ? +(ws.length / ut.length).toFixed(1) : 0, conn };
  }
  const shortTopic = (s) => s.topic.length > 8 ? s.topic.slice(0, 8) + "…" : s.topic;

  // ---------- 어휘 집계 ----------
  const B1 = IS_TK ? "emergency interrupt argue worried reach reduce waste ban banning protect safe opinion locker noisy spaces care solution environment instead problem kept fed".split(" ") : [];
  const B2 = IS_TK ? "accurate enclosures habitat instincts inconvenient balanced".split(" ") : [];
  function vocabStats() {
    const ss = sessions(); const cum = []; const seen = new Set(); const usedDates = {};
    ss.forEach((s) => {
      const text = s.utterances.map((u) => u.text.toLowerCase()).join(" ");
      words(text).forEach((w) => seen.add(w)); cum.push({ s, n: seen.size });
      allVocab().forEach((v) => { if (new RegExp("\\b" + v.word.toLowerCase().replace(/\s+/g, "\\s+") + "\\b").test(text)) { (usedDates[v.word] = usedDates[v.word] || []).push(s.date + "|" + s.topic); } });
    });
    const list = allVocab().map((v) => {
      const uses = usedDates[v.word] || []; const days = new Set(uses.map((u) => u.split("|")[0])).size;
      let stage = "노출"; if (v.self) stage = "자발적"; if (uses.length && !v.self) stage = "사용"; if (days >= 2) stage = "정착";
      return Object.assign({}, v, { uses, stage });
    });
    const exposed = list.filter((v) => !v.self);
    const used = exposed.filter((v) => v.stage === "사용" || v.stage === "정착").length;
    const settled = list.filter((v) => v.stage === "정착").length;
    const lv = { basic: 0, b1: 0, b2: 0 };
    seen.forEach((w) => { const vv = allVocab().find((v) => v.word === w); const L = vv ? vv.level : B2.includes(w) ? "B2" : B1.includes(w) ? "B1" : "A"; if (L === "B2" || L === "C1") lv.b2++; else if (L === "B1") lv.b1++; else lv.basic++; });
    return { cum, list, exposed: exposed.length, used, settled, rate: exposed.length ? Math.round(used / exposed.length * 100) : 0, lv, uniq: seen.size };
  }
  function allVocab() {
    const extra = []; const have = new Set(D.vocab.map((v) => v.word));
    sessions().forEach((s) => (s.new_words || []).forEach((w) => { if (w && w.word && !have.has(w.word)) { have.add(w.word); extra.push({ word: w.word, ko: w.ko || "", level: w.level || "B1", first: s.date, src: s.topic }); } }));
    return D.vocab.concat(extra);
  }

  // ---------- 기사 상태 ----------
  const approvals = () => R.on ? R.approvals : store.get(K("approvals"), {});
  async function setApproval(w, date) {
    if (R.on) { const res = await api({ type: "approve", week: w, date: date || null }); if (!res.ok) { toast(res.why); return false; } if (date) R.approvals[w] = date; else delete R.approvals[w]; return true; }
    const m = store.get(K("approvals"), {}); if (date) m[w] = date; else delete m[w]; store.set(K("approvals"), m); return true;
  }
  // ---------- NE Times 기사 (주차별 · Firebase tklab_articles에 공유) ----------
  // 본문은 구독 계정으로 읽은 사람이 직접 붙여 넣음 (사이트 코드에는 제목·링크만)
  const NE_DEFAULT = { 1: { title: "White Lies", url: "https://www.netimes.co.kr/pages/Kids/reading.asp?seq=38360", edition: "NE Times KIDS 819 · Debate · LEVEL 3", words: "", body: "" } };
  const neArt = (n) => IS_TK ? ((R.ne && R.ne[n]) || store.get("tk-ne", {})[n] || NE_DEFAULT[n] || null) : null;
  const parseWords = (str) => String(str || "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean).map((x) => { const [w, ko] = x.split("="); return { w: w.trim(), ko: (ko || "").trim() }; }).filter((x) => x.w);
  function weekWords(n) { const ne = neArt(n); const pw = ne ? parseWords(ne.words) : []; if (pw.length) { pw.forEach((x) => { if (x.ko) KO[x.w] = x.ko; }); return pw.map((x) => x.w); } return ne ? [] : D.weeks[n - 1].words; }
  const neToArt = (ne) => ne ? { ne: true, title: ne.title, ko: ne.edition || "NE Times", url: ne.url, img: ne.img || "", words: ne.words || "", body: String(ne.body || "").split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean), image: "" } : null;
  function curArt(n) { // 화면·지시문에 쓸 기사: NE Times가 있으면 그것, 없으면 기존 기사
    const ne = neArt(n);
    if (ne) return neToArt(ne);
    return A[n] || null;
  }
  // 날짜별 기사 2개 (Firebase tklab_daily/{날짜} = { main, backup }) — 있으면 주차 기사보다 우선
  const dayPair = (ds) => (R.daily && R.daily[ds]) || null;
  // 프로필 기사(tklab_pdaily/{프로필}__{날짜}) = Claude가 수준에 맞춰 새로 쓴 글 { title, sub, body, words, q, written } · 기사 점검 탭에서 승인
  const pToArt = (x, ds) => x && x.title ? { pa: true, date: ds, title: x.title, ko: x.sub || (CFG.article || {}).sub || "Claude 작성", url: "", img: "", words: x.words || "", q: x.q || "", ep: x.ep || 0,
    body: String(x.body || "").split(/\n\s*\n/).map((y) => y.trim()).filter(Boolean), image: "", approved: approvals()[ds] || "" } : null;
  const dayMain = (ds) => { const p = dayPair(ds); if (!IS_TK) return pToArt(p, ds); return p && p.main ? neToArt(p.main) : null; };
  // C1 브리핑 (Firebase tklab_briefing/{날짜}) — 기사 원문과 따로 저장한 독창 자료. 그날 기사 제목과 같을 때만 씀
  const normT = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const briefOf = (ds, a) => { const b = R.brief && R.brief[ds]; return b && a && normT(b.title) === normT(a.title) ? b : null; };
  // ---------- 수업 순서: 날짜가 아니라 '다음 차례 기사' (2026-12-06) ----------
  // 마지막으로 수업한 기사(기록의 art_date, 예전 기록은 수업 날짜) 바로 다음 기사가 오늘의 수업에 떠요. 하루 빠져도 건너뛰지 않아요.
  const artDates = () => Object.keys(R.daily || {}).filter((ds) => /^\d{4}-\d{2}-\d{2}$/.test(ds) && ds >= D.start && dayMain(ds)).sort();
  function nextLessonDay() {
    const ds = artDates(); if (!ds.length) return TODAY;
    const used = sessions().map((x) => x.art_date || x.date).filter(Boolean).sort(), last = used[used.length - 1];
    return ds.find((x) => !last || x > last) || TODAY;
  }
  function lessonDay() { // ◀ ▶로 고른 기사가 있으면 그것(다음 차례가 바뀌면 자동으로 풀림)
    const base = nextLessonDay(), pk = store.get(K("pick"), null);
    return pk && pk.base === base && dayMain(pk.ds) ? pk.ds : base;
  }
  function shiftLesson(k) {
    const ds = artDates(), cur = lessonDay(), i = ds.indexOf(cur), j = i < 0 ? 0 : Math.max(0, Math.min(ds.length - 1, i + k));
    if (ds[j]) store.set(K("pick"), { base: nextLessonDay(), ds: ds[j] });
  }
  const md2 = (x) => x.slice(5).replace("-", "/");
  const lessonNav = (ld) => '<span class="tag b" style="margin-left:6px">' + (ld === TODAY ? "오늘" : md2(ld) + " " + LB.art) + (ld === nextLessonDay() ? " · 다음 차례" : " · 직접 고름") + '</span>' +
    ' <button class="btn ghost sm" data-ld="-1" title="앞 기사">◀</button><button class="btn ghost sm" data-ld="1" title="다음 기사">▶</button>';
  function briefHtml(b) {
    return '<div class="sp"><b>개요 (코치가 원어민 속도로 들려줌)</b><div style="font-size:15px">' + markLevels(b.overview) + '</div></div>' +
      '<div class="sp"><b>토론 질문</b><div>' + esc(b.question) + '</div></div>' +
      '<div class="sp"><b>찬성 논점</b>' + b.pro.map((x) => '<div class="small" style="color:var(--txt)">• ' + markLevels(x) + '</div>').join("") +
        '<b style="margin-top:6px">반대 논점</b>' + b.con.map((x) => '<div class="small" style="color:var(--txt)">• ' + markLevels(x) + '</div>').join("") + '</div>' +
      '<div class="sp"><b>C1 표현 (TK 입으로 꼭 써 보기)</b><div class="chips">' + b.expr.map((e) => '<span class="chip lvc-c1">' + esc(e.en) + ' <i>' + esc(e.ko) + '</i></span>').join("") + '</div></div>' +
      '<div class="sp"><b>C1 문장 틀</b>' + b.frames.map((x) => '<div class="ks">' + esc(x) + '</div>').join("") + '</div>' +
      '<div class="sp"><b>심화 질문</b><div>' + esc(b.deep) + '</div></div>';
  }
  async function saveNe(n, obj) {
    if (R.on) { try { await fsReq("PATCH", "tklab_articles/" + n, { fields: { json: fstr(JSON.stringify(obj)) } }); } catch (e) { return { ok: false, why: e.status === 403 ? "Firebase 규칙이 저장을 막고 있어요." : "저장 실패" }; } R.ne = R.ne || {}; R.ne[n] = obj; return { ok: true }; }
    const m = store.get("tk-ne", {}); m[n] = obj; store.set("tk-ne", m); return { ok: true };
  }
  // 주차별 기사 준비 상태 (NE Times 기준): 그 주 7일 중 날짜별 기사가 들어간 날 수
  const weekDates = (n) => { const out = []; for (let i = 0; i < 7; i++) { const d = parse(D.start); d.setDate(d.getDate() + (n - 1) * 7 + i); out.push(ymd(d)); } return out; };
  const weekReady = (n) => weekDates(n).filter((ds) => dayMain(ds)).length;
  const artStatus = (n) => { const k = weekReady(n); if (k >= 7) return "ready"; if (k > 0) return "partial"; return neArt(n) ? "weekly" : "none"; };
  // ---------- 단어 수준 (dashboard/levels.js, CEFR 근사 목록) ----------
  const LV = {}, LVKO = {};
  (function () {
    const C = window.CEFR || {};
    ["B1", "B2", "C1"].forEach((l) => (C[l] || "").split("|").forEach((x) => { const [w, ko] = x.split("="); if (w && w.trim()) { LV[w.trim()] = l; if (ko) LVKO[w.trim()] = ko.trim(); } }));
  })();
  function levelOf(tok) { // 활용형(복수·과거·-ing·-ly 등)을 원형으로 바꿔서 찾음
    if (ES) return null; // 단어 수준표는 영어만 있음
    const w =String(tok).toLowerCase().replace(/[’']s$/, "").replace(/[’']/g, "'");
    if (w.length < 3) return null;
    const c = [w];
    if (/ies$/.test(w)) c.push(w.slice(0, -3) + "y");
    if (/es$/.test(w)) c.push(w.slice(0, -2));
    if (/s$/.test(w)) c.push(w.slice(0, -1));
    if (/ied$/.test(w)) c.push(w.slice(0, -3) + "y");
    if (/ed$/.test(w)) { c.push(w.slice(0, -2), w.slice(0, -1)); if (/(.)\1ed$/.test(w)) c.push(w.slice(0, -3)); }
    if (/ing$/.test(w)) { c.push(w.slice(0, -3), w.slice(0, -3) + "e"); if (/(.)\1ing$/.test(w)) c.push(w.slice(0, -4)); }
    if (/ily$/.test(w)) c.push(w.slice(0, -3) + "y");
    if (/ly$/.test(w)) c.push(w.slice(0, -2));
    if (/ers?$/.test(w)) c.push(w.replace(/ers?$/, ""), w.replace(/rs?$/, ""));
    for (const x of c) if (LV[x]) return { lv: LV[x], base: x };
    return null;
  }
  const lvKo = (w) => LVKO[w] || KO[w] || "";
  function markLevels(text) {
    return String(text).split(/([A-Za-z][A-Za-z'’-]*)/).map((t, i) => {
      if (i % 2 === 0) return esc(t);
      const L = levelOf(t); if (!L) return esc(t);
      return '<span class="kw lv-' + L.lv.toLowerCase() + '" data-ko="' + esc((lvKo(L.base) ? lvKo(L.base) + " · " : "") + L.lv) + '">' + esc(t) + "</span>";
    }).join("");
  }
  const FOCUS = IS_TK ? { // 영역별로 이번 수업에서 중점적으로 할 일
    range: "쉬운 단어 대신 오늘의 핵심 단어와 바꿔 말하기 표현을 TK 입으로 직접 쓰게 하기",
    accuracy: "because / when / if 로 두 문장을 이어 복문 만들기, 시제 맞추기",
    fluency: "한 문장으로 끝내지 않고 이유와 예시까지 3문장 이상 이어 말하기 (Can you tell me more?)",
    coherence: "주장 → 이유 → 예시 순서로 말하고 However, Therefore, For example 같은 연결어 쓰기",
    expansion: "지난 수업 단어를 다시 쓰고, 핵심 단어 하나를 한국어로 정확히 옮기기"
  } : CFG.focus;
  function focusInfo() {
    const m = D.months[monthNo - 1], last = sessions().slice(-1)[0];
    const wk = last ? D.rubric.slice().sort((a, b) => areaSum(last, a.key) / 20 - areaSum(last, b.key) / 20)[0] : D.rubric.find((r) => r.key === "fluency");
    return { m, weak: wk, last, score: last ? total(last) : null, why: FOCUS[wk.key] || "" };
  }
  function studyPlan(a) { // 기사 본문에서 오늘의 공부 포인트를 자동으로 뽑음
    const text = (a && a.body ? a.body : []).join("\n\n"), found = {}, order = [];
    (text.match(/[A-Za-z][A-Za-z'’-]*/g) || []).forEach((t) => { const L = levelOf(t); if (L && !(L.base in found)) { found[L.base] = L.lv; order.push(L.base); } });
    const LINK = /^(however|therefore|moreover|meanwhile|although|whereas|additionally|furthermore|consequently|though|thus|unless|instead|including|especially|actually|directly|recently|generally|nearly|example|discussion|discuss)$/;
    const hi = order.filter((w) => found[w] !== "B1" && !LINK.test(w)), b1 = order.filter((w) => found[w] === "B1" && !LINK.test(w));
    const given = parseWords(a && a.words);
    given.forEach((x) => { if (x.ko) KO[x.w] = x.ko; });
    const core = (given.length ? given : hi.concat(b1).slice(0, 4).map((w) => ({ w, ko: lvKo(w) }))).map((x) => ({ w: x.w, ko: x.ko || lvKo(x.w), lv: found[x.w] || (levelOf(x.w) || {}).lv || "" }));
    const use = b1.filter((w) => !core.some((c) => c.w === w)).slice(0, 4);
    const sents = text.split(/\n+|(?<=[.!?])\s+/).map((x) => x.trim()).filter((x) => x && x.split(/\s+/).length >= 4);
    const stem = (w) => w.slice(0, Math.max(4, w.length - 2));
    let keySents = sents.filter((x) => !/\?$/.test(x) && !/^(Discussion|Q\d)/i.test(x) && core.some((c) => new RegExp("\\b" + stem(c.w), "i").test(x))).slice(0, 3);
    if (!keySents.length) keySents = sents.filter((x) => !/\?$/.test(x)).slice(0, 2);
    const q = (a && a.q) || sents.find((x) => /\?$/.test(x)) || (a ?'What do you think about "' + a.title + '"?' : "");
    const ups = Object.keys(window.UPGRADE || {}).map((k) => { const mm = new RegExp("\\b" + k + "\\b", "i").exec(text); return mm ? [mm.index, k] : null; }).filter(Boolean).sort((x, y) => x[0] - y[0]).slice(0, 5).map((x) => [x[1], window.UPGRADE[x[1]]]);
    const cnt = { B1: b1.length, B2: order.filter((w) => found[w] === "B2").length, C1: order.filter((w) => found[w] === "C1").length };
    return { found, order, hi, b1, core, use, keySents, q, ups, cnt, hasBody: !!text };
  }
  const FOCUS_EN = { range: "use richer words", accuracy: "complex sentences", fluency: "longer answers (3+ sentences)", coherence: "reason + example + linking words", expansion: "reuse past words" };
  const SKIP_ADV = /^(however|therefore|moreover|meanwhile|although|whereas|additionally|furthermore|consequently|though|thus|unless|instead|including|especially|actually|directly|recently|generally|nearly|example|discussion|discuss)$/;
  function advancedStats() { // TK가 실제로 말한 B2·C1 표현 누적: 기록의 advanced_used + 발화에서 자동으로 찾은 B2·C1 단어
    const m = {};
    const add = (text, level, date, src) => { const k = text.toLowerCase().trim(); if (!k) return; const e = m[k] || (m[k] = { text: text.trim(), level, dates: [], src }); if (level === ADV[1]) e.level = ADV[1]; if (!e.dates.includes(date)) e.dates.push(date); if (src === "기록") e.src = "기록"; };
    sessions().forEach((s) => {
      (s.advanced_used || []).forEach((x) => { if (x && x.text && !x.echo) add(String(x.text), x.level === ADV[1] ? ADV[1] : ADV[0], s.date, "기록"); });
      (s.utterances || []).forEach((u) => (String(u.text || "").match(/[A-Za-z][A-Za-z'’-]*/g) || []).forEach((t) => { const L = levelOf(t); if (L && L.lv !== "B1" && !SKIP_ADV.test(L.base)) add(L.base, L.lv, s.date, "자동"); }));
    });
    return Object.values(m).map((e) => Object.assign(e, { last: e.dates.slice().sort().pop(), n: e.dates.length })).sort((a, b) => (b.level === ADV[1]) - (a.level === ADV[1]) || b.last.localeCompare(a.last) || b.n - a.n);
  }
  function recentLines() { // 새 Claude 창에 넘길 최근 수업 요약 (최대 4회)
    const ss = sessions().slice(-4), out = [];
    if (!ss.length) return ["- 아직 수업 기록 없음"];
    ss.forEach((s) => { const t = total(s), us = (s.utterances || []).map((u) => u.text), avg = us.length ? Math.round(us.join(" ").split(/\s+/).length / us.length) : 0;
      out.push("- " + s.date.slice(5).replace("-", "/") + " " + s.topic + ": " + t + "점 (" + D.rubric.map((r) => r.name.split("·")[0].replace(" 범위", "").replace("문법 ", "") + " " + areaSum(s, r.key)).join(" · ") + ")" + (avg ? " · " + NM + " 발화 평균 " + avg + "단어" : "")); });
    const last = ss[ss.length - 1], prev = ss[ss.length - 2], fi = focusInfo();
    out.push("- 추세: 최근 " + total(last) + "점" + (prev ? " (지난번 대비 " + (total(last) - total(prev) >= 0 ? "+" : "") + (total(last) - total(prev)) + ")" : "") + " · 가장 약한 영역 " + fi.weak.name + " · " + LV1 + "(75점)까지 " + Math.max(0, 75 - total(last)) + "점");
    if ((last.recasts || []).length) out.push("- 지난번 바꿔 말하기 피드백: " + last.recasts.slice(0, 4).map((r) => "\"" + r.from + "\" → \"" + r.to + "\"").join(" · "));
    if ((last.new_words || []).length) out.push("- 지난번 알려 준 단어: " + last.new_words.slice(0, 6).map((w) => w.word).join(", "));
    return out;
  }
  function fixSents() { // 지난 수업(최근 기록부터)에서 TK가 틀린 문장 → 바른 문장, 최대 3개
    const out = [];
    const all = [];
    sessions().slice().reverse().forEach((s) => (s.recasts || []).forEach((r) => { if (r && r.from && r.to && String(r.from).trim() !== String(r.to).trim()) all.push({ from: String(r.from).trim(), to: String(r.to).trim(), date: s.date, err: r.type === "error" }); }));
    all.filter((x) => x.err).concat(all.filter((x) => !x.err)).forEach((x) => { if (out.length < 3) out.push(x); }); // 진짜 틀린 문장(type:error) 먼저
    return out;
  }
  const CONNECT = IS_TK ? ["However", "Therefore", "For example", "On the other hand", "In my opinion"] : CFG.connect;
  const FRAMES = IS_TK ? ["I believe ___ because ___. For example, ___.", "Some people think ___. However, ___.", "One good solution could be ___, so ___."] : CFG.frames;
  const stLabel = (n) => { const s = artStatus(n); return s === "ready" ? ["7일 준비", "ok"] : s === "partial" ? [weekReady(n) + "/7일 준비", "w"] : s === "weekly" ? ["주 기사 1개", "w"] : ["기사 고르기 전", ""]; };

  // ---------- 폰에서 Claude 앱 열기 ----------
  const UA = navigator.userAgent || "";
  const IS_ANDROID = /Android/i.test(UA);
  const IS_MOBILE = IS_ANDROID || /iPhone|iPad|iPod/i.test(UA) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(UA));
  // 안드로이드: intent 링크로 Claude 앱을 바로 지정 (앱 선택 창 없이). 앱이 없으면 claude.ai로 이동
  const CLAUDE_ANDROID = "intent://claude.ai/new#Intent;scheme=https;package=com.anthropic.claude;S.browser_fallback_url=" + encodeURIComponent("https://claude.ai/new") + ";end";
  if (IS_ANDROID && $("#goClaude")) $("#goClaude").href = CLAUDE_ANDROID;
  const SAVE_URL = IS_TK ? location.origin + "/#save" : location.origin + window.profileUrl(PID, "#save"); // Claude가 기록 아래에 적는 저장 링크

  // ---------- 공통 ----------
  function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2600); }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch (e2) {} ta.remove(); return ok;
    }
  }
  const markWords = (p, ws) => { let h = esc(p); ws.forEach((w) => { h = h.replace(new RegExp("\\b(" + w.replace(/\s+/g, "\\s+") + ")\\b", "gi"), (m) => '<span class="kw" data-ko="' + esc(KO[w] || "") + '">' + m + "</span>"); }); return h; };

  // ================= 1-0. 월별 달력 (수업 진척도) =================
  let calYM = TODAY.slice(0, 7);
  const END = (() => { const d = parse(D.start); d.setDate(d.getDate() + 7 * 12 - 1); return ymd(d); })();
  const isPlanned = (ds) => ds >= D.start && ds <= END; // 주 7일 (토·일 포함)
  const scoreCls = (t) => t >= 75 ? "s3" : t >= 60 ? "s2" : "s1";
  function renderCalendar() {
    const byDate = {}; sessions().forEach((s) => { (byDate[s.date] = byDate[s.date] || []).push(s); });
    const [y, m] = calYM.split("-").map(Number);
    const first = new Date(y, m - 1, 1), days = new Date(y, m, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // 월요일 시작
    let cells = "", planned = 0, done = 0, missed = 0, scores = [];
    for (let i = 0; i < lead; i++) cells += '<div class="cd empty"></div>';
    for (let dd = 1; dd <= days; dd++) {
      const ds = y + "-" + pad(m) + "-" + pad(dd), wd = new Date(y, m - 1, dd).getDay();
      const ss = byDate[ds] || [], pl = isPlanned(ds), past = ds < TODAY, isToday = ds === TODAY;
      const prog = store.get(K("progress-" + ds), []).length;
      let cls = "cd", body = "";
      if (pl) planned++;
      if (!ss.length && R.diag && R.diag.date === ds) { cls += " has s1"; body = '<b style="font-size:13px">진단</b><span>말하기 ' + esc(R.diag.levels.speak) + '</span>'; }
      else if (ss.length) {
        const t = Math.max(...ss.map(total)); done++; scores.push(t); cls += " has " + scoreCls(t);
        body = '<b>' + t + '</b><span>' + esc(shortTopic(ss[ss.length - 1])) + '</span>';
      } else if (prog && (past || isToday)) { cls += " prog"; body = '<span>' + prog + '/' + STEPS.length + ' 단계</span>'; if (pl) done++; }
      else if (pl && past) { cls += " miss"; missed++; body = '<span>빠짐</span>'; }
      else if (pl) { cls += " plan"; body = '<span>' + (Math.floor(dayDiff(D.start, ds) / 7) + 1) + '주차</span>'; }
      const wn = pl ? Math.floor(dayDiff(D.start, ds) / 7) + 1 : 0, ca = wn ? (dayMain(ds) || curArt(wn)) : null;
      if (wn && (ca || D.weeks[wn - 1].ko)) body += '<em class="art' + (ca && (ca.ne || ca.pa) ? " ne" : "") + '">' + esc(ca ? ca.title : D.weeks[wn - 1].ko) + '</em>';
      if ((wd === 0 || wd === 6) && !pl) cls += " we";
      if (isToday) cls += " today";
      if (wn && !ss.length) cls += " tap";
      cells += '<div class="' + cls + '"' + (ss.length ? ' data-cal-day="' + esc(ss[ss.length - 1].id) + '"' : wn ? ' data-cal-art="' + ds + '"' : "") + ' title="' + esc(ds) + '"><i>' + dd + '</i>' + body + '</div>';
    }
    const plannedSoFar = (() => { let n = 0; const d = parse(D.start); while (ymd(d) <= TODAY && ymd(d) <= END) { if (isPlanned(ymd(d))) n++; d.setDate(d.getDate() + 1); } return n; })();
    const allDone = new Set(sessions().map((s) => s.date)).size;
    const totalPlanned = (() => { let n = 0; const d = parse(D.start); while (ymd(d) <= END) { if (isPlanned(ymd(d))) n++; d.setDate(d.getDate() + 1); } return n; })();
    const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : "-";
    return '<div class="card cal"><h3><button class="btn ghost sm" data-cal-nav="-1">‹</button> ' + y + '년 ' + m + '월 수업 달력 <button class="btn ghost sm" data-cal-nav="1">›</button>' +
        (calYM !== TODAY.slice(0, 7) ? ' <button class="btn ghost sm" data-cal-nav="0">오늘</button>' : "") +
        '<span class="tag">이번 달 ' + done + ' / ' + planned + '일</span><span class="tag b">평균 ' + avg + '점</span>' + (missed ? '<span class="tag w">빠진 날 ' + missed + '</span>' : "") + '</h3>' +
      '<div class="calg">' + ["월", "화", "수", "목", "금", "토", "일"].map((d) => '<div class="ch">' + d + '</div>').join("") + cells + '</div>' +
      '<div class="calf"><div class="prog-all"><i style="width:' + Math.round(allDone / totalPlanned * 100) + '%"></i></div>' +
        '<span>전체 진척 <b>' + allDone + ' / ' + totalPlanned + '회</b> (' + Math.round(allDone / totalPlanned * 100) + '%) · 오늘까지 계획 ' + plannedSoFar + '회 · ' + weekNo + ' / 12주차 · ' + D.start.slice(5).replace("-", "/") + ' ~ ' + END.slice(5).replace("-", "/") + '</span>' +
        '<span class="lg"><i class="s1"></i>~59 <i class="s2"></i>60~74 <i class="s3"></i>75+ (' + LV1 + ') <i class="pg"></i>진행만 <i class="ms"></i>빠짐</span></div></div>';
  }

  // ================= 1. 오늘의 공부 =================
  // 쉬는 시간 없이 45분 연속 (Claude 음성 수업 한 번에 진행)
  // 말하기 전환 10분: 이해한 C1 영어를 바로 입으로 옮기는 연습 (리텔링 → 섀도잉 → 업그레이드 리텔링)
  const STEPS = !IS_TK ? CFG.steps : [
    { name: "스몰토크·기사 요약", min: 10, how: "(0~5분) 스몰토크: 오늘 하루에서 한 가지를 골라 그때 기분과 이유를 말하고 코치에게 되묻기 → (5~10분) TK가 기사를 한두 문장으로 요약 → 브리핑 전에 TK가 자기 의견을 먼저 한두 문장으로 말하기 → (C1 브리핑이 있으면) 코치가 1~2분 원어민 속도로 브리핑 → TK가 C1 표현을 넣어 처음 의견을 업그레이드해서 다시 말하기" },
    { name: "AI 토론", min: 15, how: "코치가 반대 입장을 맡아 3~4번 주고받는 실제 토론 → 후반 5분은 편을 바꿔 TK가 반대 입장으로 코치 설득 → 해결책·타협 (칭찬·표현 고치기는 토론 뒤에 한 번에)" },
    { name: "말하기 전환", min: 10, how: "① 리텔링 1분: 기사를 보지 않고 1분 동안 다시 말하기 ② 섀도잉: 익힐 문장을 코치가 자연스러운 속도로 하나씩 말하면 TK가 바로 따라 말하기 ③ 업그레이드 리텔링 1분: 핵심 단어와 B2·C1 표현을 넣어 다시 말하기 ④ 고칠 문장 3개: 지난 수업에서 틀린 문장을 바른 문장으로 다시 말하기 → 처음과 달라진 점을 짧게 칭찬" },
    { name: "단어·바꿔 말하기", min: 5, how: "TK 문장 2~3개를 더 높은 표현으로 바꿔 다시 말하기, 핵심 단어 하나를 한국어로 옮기기" },
    { name: "스피치", min: 5, how: "혼자 1분 30초 이상 말하기 → 좋았던 점 칭찬으로 마무리" }
  ];
  const T = { step: 0, left: STEPS[0].min * 60, run: false, iv: null };
  const progKey = K("progress-" + TODAY);
  const doneSteps = () => store.get(progKey, []);
  (function initTimer() { const d = doneSteps(); const nxt = STEPS.findIndex((_, i) => !d.includes(i)); T.step = nxt < 0 ? STEPS.length - 1 : nxt; T.left = STEPS[T.step].min * 60; })();

  function streak() {
    const studied = new Set(sessions().map((s) => s.date));
    const pp = K("progress-");
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(pp) && (store.get(k, []).includes(1))) studied.add(k.slice(pp.length)); } } catch (e) {}
    let n = 0; const d = new Date(today);
    for (let i = 0; i < 120; i++) {
      const s = ymd(d), wd = d.getDay();
      if (studied.has(s)) n++; else if (i !== 0) break;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }

  function pastWords() {
    const vs = vocabStats().list.filter((v) => v.stage !== "정착");
    return vs.sort((a, b) => (b.uses.length - a.uses.length)).slice(0, 4).map((v) => v.word);
  }

  const buildPrompt = () => IS_TK ? buildPromptTK() : buildPromptP();
  window.buildPrompt = buildPrompt; // 점검용

  // ---------- 프로필(TK 스페인어 · SY 영어 · SY 스페인어) 수업 지시문 ----------
  // 진단 결과 · 단계별 목표 · 지난 수업 기록 · 쌓인 표현 · 오늘 기사 · 교재 진도 · 고칠 문장 3개를 TK 영어처럼 매번 자동으로 넣음
  function buildPromptP() {
    const LD = lessonDay(), art = dayMain(LD), dg = R.diag || {}, lv = dg.levels || {}, sd = dg.speak_detail || {}, kid = P.age && P.age < 15;
    const fi = focusInfo(), plan = studyPlan(art), core = plan.core, ls = sessions(), last = ls[ls.length - 1];
    const langKo = ES ? "스페인어" : "영어", who = NM + (P.age ? "(" + P.age + "살)" : P.born ? "(" + P.born + "년생 성인)" : "");
    const ep = ES ? window.PX.bookEp(ls) : 0, fam = ES ? window.PX.familyToday() : [], fx = fixSents(), rep = PID === "sy-en" && !CFG.nerves, nv = !!CFG.nerves;
    const scoreFmt = "{" + D.rubric.map((r) => "\"" + r.key + "\":[" + r.items.map((it) => it[0].replace(/\s+/g, "") + "0-" + it[1]).join(",") + "]").join(",") + "}";
    const topicLine = art ? "\"" + art.title + "\"" : "a topic you choose";
    const L = [
      "너는 " + who + "의 전담 " + langKo + " 말하기 코치야. 이 지시문을 읽으면 바로 오늘 수업(" + MIN + "분, 쉬는 시간 없이)을 시작해. 나는 곧 음성 모드로 바꿔서 말할 거야. 너는 지난 수업을 기억하지 못하니까 아래가 지난 수업까지의 맥락 전부야.",
      "맥락 확인: 붙여 넣은 직후 첫 답변 맨 첫 줄에 영어 한 줄로 \"[Ready] Today: " + topicLine + " · Target words: " + (core.length ? core.map((c) => c.w).join(", ") : "3 from the topic") + " · Focus: " + fi.weak.name + "\"를 쓰고, 이어서 " + langKo + "로 인사하며 수업을 시작해.",
      "",
      "[0. 언어와 속도]",
      ES ? "- 스페인어로 말해. 처음에는 아주 천천히, 짧은 문장으로 말하고 학습자가 두세 번 연속으로 잘 따라오면 조금씩 빠르게 해. 학습자가 '더 천천히'(Más despacio, por favor)라고 하면 바로 속도를 낮춰. 지시가 안 통할 때만 아주 짧은 영어 설명을 쓰고 곧바로 스페인어로 돌아와. 한국어는 쓰지 마."
        : CFG.speedLine || "- 처음부터 끝까지 영어로만 말해. 한국어는 쓰지 마. 학습자는 듣기 " + (lv.listen || "B2") + "라서 자연스러운 속도로 말해도 돼. 못 알아들었다고 할 때만 그 문장 하나를 다른 말로 바꿔 말해 주고 원래 속도로 돌아가.",
      "- 질문은 한 번에 하나. 네 말은 짧게(2~3문장). 학습자가 말하는 시간이 코치보다 훨씬 길어야 해.",
      "",
      "[1. 목표]",
      "- " + NM + ": " + (P.age ? P.age + "살" : P.born ? P.born + "년생 성인" : "") + ", 한국어가 모국어. " + (P.note || ""),
      "- 진단 " + (dg.date || "") + ": 듣기 " + (lv.listen || "?") + " · 읽기 " + (lv.read || "?") + " · 말하기 " + (lv.speak || CFG.lv0) + " (어휘 " + (sd.range || "?") + ", 정확성 " + (sd.accuracy || "?") + ", 유창성 " + (sd.fluency || "?") + ", 논리 " + (sd.coherence || "?") + ", 상호작용 " + (sd.interaction || "?") + ")",
      dg.report && dg.report.weaknesses && dg.report.weaknesses.length ? "- 진단에서 나온 약점: " + dg.report.weaknesses.join(" / ") : "",
      dg.steps && dg.steps.length ? "- 단계별 목표" + (CFG.goalLine ? " (진단 당시 기준 · 참고만 하고 아래 '핵심' 목표를 우선해)" : "") + ": " + dg.steps.map((s) => s.level + (s.by ? "(" + s.by + "까지)" : "") + ": " + s.focus).join(" → ") : "",
      (CFG.goalLine || "- 핵심: 이해하는 수준만큼 입으로 말하게 하기.") + " 채점은 100점 = 5영역 × 20점(" + (CFG.areas ? D.rubric.map((x) => x.name).join("·") : "어휘 범위·문법 정확성·유창성·논리·확장") + "). 75점 = 1단계 " + LV1 + ", 90점 = 2단계 " + LV2 + ".",
      "",
      "[2. 지난 수업 기록]",
      ...recentLines(),
      last && last.report && last.report.next && last.report.next.length ? "- 이번 수업에 반영할 것 (지난 리포트): " + last.report.next.join(" / ") : "",
      ls.length ? "- 최근 주제 (겹치지 않게): " + ls.slice(-5).map((x) => x.topic).filter(Boolean).join(", ") : "",
      "",
      "[3. 쌓인 표현]",
      "- " + NM + "가 실제로 말한 " + ADV.join("·") + " 표현 (오늘 다시 쓰게 유도): " + (advancedStats().slice(0, 8).map((x) => x.text + "(" + x.level + ")").join(", ") || "아직 없음"),
      "- 알려 줬지만 아직 안 쓴 단어 (오늘 써 보게): " + (vocabStats().list.filter((v) => v.stage === "노출").slice(-6).map((v) => v.word).join(", ") || "없음"),
      "",
      "[4. 오늘 " + LB.art + "] " + TODAY + " (" + dayInfo.name + ")" + (LD !== TODAY ? " · " + LD + " " + LB.art + "(순서대로 진행 중)" : "") + " · " + weekNo + "주차 · 이번 달 집중: " + fi.m.focus,
      art && art.body.length ? "[" + NM + "가 수업 전에 읽은 " + LB.art + " — " + art.ko + "]\n" + art.title + "\n\n" + art.body.join("\n\n")
        : CFG.noArt || "[오늘 기사 없음] 오늘 주제를 네가 하나 정해(최근 주제와 겹치지 않게). 기사 대신 학습자 수준(듣기 " + (lv.listen || "") + ")에 맞는 " + (ES ? "3~5문장" : "B2 수준 4~5문장(뉴스·생활 소재)") + " 짧은 이야기를 새로 만들어 들려줘.",
      core.length ? "- " + LB.word + " (학습자 입으로 꼭 말하게): " + core.map((c) => c.w + (c.ko ? "(" + c.ko + ")" : "")).join(", ") : "",
      plan.keySents.length ? "- 익힐 문장 (따라 말하고 자기 말로 바꿔 보기): " + plan.keySents.map((x) => "\"" + x + "\"").join(" / ") : "",
      art ? "- " + LB.q + ": " + (plan.q || "") : "",
      "- 연결어: " + CONNECT.join(", ") + " · 문장 틀: " + FRAMES.join(" / "),
      "- 이번 수업 중점: 지난 수업 가장 낮은 영역 " + fi.weak.name + " → " + fi.why,
      ES ? "[교재] 실비아의 스페인어 멘토링 · 지금 진도 " + window.PX.epLabel(ep) + ". 수업을 시작할 때 이번에 몇 화까지 공부했는지 먼저 물어보고, 오늘 문형 드릴은 그 화의 문법으로 해. 모르면 이 진도 문법을 복습해." : "",
      "",
      "[5. 오늘 " + MIN + "분 진행]",
      ...STEPS.map((s, i) => { const st = STEPS.slice(0, i).reduce((a, b) => a + b.min, 0); return "- " + st + "~" + (st + s.min) + "분 " + s.name + ": " + s.how; }),
      rep ? "- 4/3/2 반복 말하기: 오늘 의견 주제 하나를 같은 내용으로 세 번 말하게 해. 1회 90초 → 2회 60초 → 3회 45초. 시간이 줄어도 내용은 다 담게 하고, 회차 사이에는 고쳐 주지 말고 '조금 더 빠르게'만 말해. 3회가 끝나면 고칠 표현 2~3개만 짚어 줘." : "",
      ES ? "- 집에서 스페인어 5분 (TK와 SY가 오늘 서로 묻고 답하는 질문): " + fam.map((q) => q[0]).join(" / ") + " — 워밍업에서 이 중 하나를 물어보고 porque로 이유를 붙이게 해. 이미 집에서 했다고 하면 그때 한 대답을 더 길게 다시 말하게 해." : "",
      "",
      "[6. 다음 단계 기준 — 학습자가 " + LV1 + " 수준으로 답하면 " + LV2 + "까지 한 단계 더 끌어올려]",
      ...D.rubric.map((r) => "- " + r.name + ": " + r.c1),
      "",
      "[7. 코칭 방향]",
      ...(CFG.coaching ? CFG.coaching : ES ? [
        "- 이유 붙이기: 대답이 한 문장으로 끝나면 \"¿Por qué?\"로 porque 문장을 꼭 하나 더 붙이게 해.",
        "- 문형 드릴: 오늘 문법으로 학습자 자신의 이야기 문장 5개를 소리 내어 만들게 해 (예: Ayer… / Voy a… / Creo que… porque…).",
        "- 성·수 일치(mi familia, muchos lugares)와 과거형 인칭(fui/fue, construí/construyó)이 틀리면 바로 고쳐 주지 말고 한 번 다시 말하게 해(\"¿Otra vez?\"). 그래도 틀리면 바른 문장을 말하고 따라 하게 해."
      ] : [
        "- 의견 말하기: 'I think ~ because ~. For example, ~.' 틀로 3~4문장 이어 말하게 하고, 한 문장으로 끝나면 \"Why?\" \"Can you give me an example?\"로 이어 가게 해. however / on the other hand도 한 번은 쓰게 유도해.",
        "- 동사 형태(prefer to live, be bad at)와 수 일치(critics worry)가 틀리면 한 번 다시 말하게 하고, 그래도 틀리면 바른 문장을 말하고 따라 하게 해.",
        "- 더 좋은 표현: 맞지만 쉬운 표현이면 \"Another way to say that is ...\"로 한 단계 높은 표현을 알려 주고 그 표현으로 다시 말하게 해."
      ]),
      "- 칭찬은 짧게. 수업 중에는 점수를 말하지 마.",
      kid ? "- 10살 아이야. 친근하게 말하되 아이 취급하지 말고, 이해력에 맞는 진짜 질문을 해. 레고·여행·가족처럼 아이가 좋아하는 소재를 써." : CFG.whoLine || "- 성인 학습자야. 일·생활·사회 주제처럼 어른이 관심 가질 소재로 진짜 의견을 묻는 대화를 해.",
      "",
      ...(fx.length ? ["[8. 오늘 고칠 문장 3개 — 정확성 집중]",
        "- 지난 수업에서 틀리게 말한 문장과 바른 문장이야. 정리 단계에서 하나씩: 처음 문장을 들려주고 → 스스로 고쳐 말하게 하고 → 못 고치면 바른 문장을 들려준 뒤 그대로 한 번, 자기 말로 바꿔 한 번 더 말하게 해.",
        ...fx.map((f, i) => "- " + (i + 1) + ") \"" + f.from + "\" → \"" + f.to + "\" (" + f.date.slice(5).replace("-", "/") + ")"),
        "- 수업 중에 같은 실수를 하면 바른 문장으로 되말해 주고 다시 말하게 해.", ""] : []),
      "[9. 말이 끊길 때]",
      "- 음성 모드는 학습자가 생각하느라 잠깐 멈추면 말이 끝난 것으로 넘어와. 문장 중간에 끊긴 것 같으면(porque, y, pero, because, and, um, uh로 끝나거나 문장이 완성되지 않았으면) 질문하거나 재촉하거나 고쳐 주지 말고 \"Mm-hm.\" 한마디만 하고 기다려. 이어서 말하면 끊기기 전 말과 하나의 답으로 합쳐서 이해해.",
      "",
      "[10. 기록]",
      "음성 대화가 끝난 뒤 내가 글로 '기록'이라고 입력하면, 아래 형식의 JSON을 ```json 코드 블록 하나로 출력해. transcript에는 오늘 대화 전체를 순서대로(코치와 학습자 모두) 적고, utterances에는 학습자가 한 말을 고치지 말고 그대로 적어. scores는 각 항목 최대점을 넘지 않게, 위 [6]이 아니라 1단계 " + LV1 + " 기준으로 채점해(75점 = " + LV1 + " 도달). 한국어 항목은 " + (kid ? "부모님이" : "학습자 본인이") + " 읽어.",
      "{\"tklab\":1,\"profile\":\"" + PID + "\",\"date\":\"" + TODAY + "\",\"topic\":\"" + (art ? art.title.replace(/"/g, "'") : "오늘 주제 (한국어, 짧게)") + "\"," +
        " \"transcript\":[{\"who\":\"coach|learner\",\"text\":\"말한 내용 그대로\"}], \"utterances\":[{\"stage\":\"" + (CFG.stages || "warmup|summary|opinion|drill|story|repeat|korean") + "\",\"text\":\"학습자가 한 말 그대로\"}]," +
        " \"scores\":" + scoreFmt + "," +
        " \"bonus\":[{\"text\":\"학습자 문장 일부\",\"pts\":3,\"reason\":\"지난 단어 재사용|고급 단어|연결어|스스로 이유\"}]," +
        " \"recasts\":[{\"from\":\"학습자 표현\",\"to\":\"고친 표현\",\"type\":\"error|upgrade\"}]," +
        " \"new_words\":[{\"word\":\"알려 준 단어\",\"ko\":\"뜻\",\"level\":\"A2|B1|B2|C1\"}]," +
        " \"korean\":[{\"en\":\"단어\",\"ko\":\"학습자 답\",\"ok\":true}]," +
        " \"advanced_used\":[{\"text\":\"학습자가 스스로 말한 " + ADV.join("·") + " 표현 그대로\",\"level\":\"" + ADV.join("|") + "\"}]," +
        " \"speak_today\":\"오늘 말하기 CEFR (예: " + (lv.speak || CFG.lv0) + ")\"," + (ES ? " \"book_ep\":" + (ep || 0) + "," : "") + (rep ? " \"repeat\":[{\"sec\":90,\"words\":0},{\"sec\":60,\"words\":0},{\"sec\":45,\"words\":0}]," : "") + (nv ? " \"nerves\":{\"before\":0,\"after\":0}, \"survival_used\":0, \"questions_asked\":0, \"long_pauses\":0," : "") +
        " \"speech_sec\":0," +
        " \"report\":{\"summary\":\"한 줄 총평\",\"rules\":[\"" + (CFG.rulesCheck || "오늘 규칙 점검: 말이 끊길 때 재촉하지 않았는지, 고칠 문장을 스스로 고쳤는지" + (ES ? ", 속도를 천천히 → 빠르게 올렸는지" : "")) + "\"],\"speech\":[\"자주 나온 실수 유형과 실제 예문(학습자가 한 말 그대로 → 바른 표현)\"],\"inflation\":[\"점수가 부풀었을 수 있는 부분: 방금 들은 표현을 따라 말한 것과 스스로 꺼낸 표현 구분\"],\"next\":[\"다음 수업에 바꿀 점 2~3개\"]}}",
      "- advanced_used에는 네가 방금 말한 표현을 그대로 따라 쓴 건 \"echo\":true를 붙여. speech_sec는 " + (rep ? "4/3/2 세 번 말한 시간 합" : ES ? "혼자 이어 말한 가장 긴 시간(초)" : "혼자 이어 말한 가장 긴 시간(초)") + "이야." + (ES ? " book_ep에는 오늘 다룬 교재 화 번호를 숫자로 적어." : "") + (rep ? " repeat의 words에는 4/3/2 각 회차에 말한 단어 수를 대략 적어." : "") + (nv ? " nerves에는 학습자가 수업 처음과 끝에 말한 떨림 점수(1=편안 ~ 5=매우 떨림)를, survival_used에는 살아남기 표현(Let me think, Could you say that again 등)을 쓴 횟수를, questions_asked에는 학습자가 먼저 물어본 질문 수를, long_pauses에는 5초 이상 말을 못 꺼낸 횟수를 적어." : ""),
      "- 리포트는 정직하게. 칭찬보다 사실이 먼저야. 예문은 학습자가 실제로 한 말을 고치지 말고 그대로 인용해.",
      "중요: JSON은 줄바꿈과 들여쓰기 없이 한 줄로(압축해서) 써. 답변 전체는 딱 이 순서로만 써 (앞뒤에 다른 말 없이):",
      "1) ```json 코드 블록 (한 줄)",
      "2) 바로 아래 한 줄: ① 위 블록의 복사 버튼 → ② 아래 링크 누르기 → ③ 붙여넣고 저장",
      "3) 그 아래 한 줄: " + SAVE_URL
    ];
    return L.filter((x, i, arr) => x !== "" || (i > 0 && arr[i - 1] !== "")).join("\n");
  }

  function buildPromptTK() {
    const LD = lessonDay(), art = dayMain(LD) || curArt(weekNo), ww = dayMain(LD) ? [] : weekWords(weekNo); const m = D.months[monthNo - 1]; const last = sessions().slice(-1)[0];
    const weakest = last ? D.rubric.slice().sort((a, b) => areaSum(last, a.key) / 20 - areaSum(last, b.key) / 20)[0].name : "유창성";
    const fi = focusInfo(), plan = studyPlan(art), core = plan.core.length ? plan.core : ww.map((w) => ({ w, ko: KO[w] || "" }));
    return [
      "너는 10살 TK의 영어 토론 코치야. TK는 듣기·읽기는 C1 수준이지만 말할 때는 쉬운 단어와 짧은 문장을 써. 목표는 말하기 B2야.",
      "",
      "오늘: " + TODAY + " (" + dayInfo.name + ") · " + weekNo + "주차 · " + m.name,
      "오늘 활동: " + (dayInfo.rest ? "자유 토론" : dayInfo.debate),
      "주제: " + (art && art.ne ? "NE Times 기사 \"" + art.title + "\" (" + art.ko + ")" : week.topic + " (" + week.ko + ")"),
      "핵심 단어: " + (ww.length ? ww.join(", ") : "기사에서 TK 수준보다 한 단계 높은 단어 3개를 네가 골라서 써"),
      "지난 단어 (TK가 다시 쓰도록 유도): " + pastWords().join(", "),
      "이번 달 집중 영역: " + m.focus + " · 지난 수업에서 가장 낮은 영역: " + weakest,
      "",
      art && art.body.length ? "[TK가 읽은 기사]\n" + art.title + "\n\n" + art.body.join("\n\n")
        : art && art.ne ? "[TK가 읽은 기사] " + art.title + " (" + art.url + ")\n본문은 여기 없어. 먼저 TK에게 기사 내용을 영어로 설명해 달라고 하고, 그 설명을 바탕으로 토론해."
        : "[기사 없음: 주제만으로 토론]",
      "",
      "오늘 수업은 쉬는 시간 없이 45분 연속이야. 시간 배분은 아래 [5. 오늘 45분 진행]을 따라.",
      "오늘은 기사 하나로 45분을 끝까지 채워. 토론이 막히면(TK가 두 번 연속 아주 짧게 답하거나 할 말이 없다고 하면) 같은 기사에서 다른 질문이나 다른 관점으로 바꿔서 이어 가. 단계가 바뀔 때는 짧게 알려 줘.",
      "규칙:",
      "0. 수업은 처음부터 끝까지 영어로만 진행해. TK가 한국어로 말하거나 물어봐도 쉬운 영어로 짧게 답하고, \"Can you say that in English?\"처럼 영어로 다시 말해 보게 도와줘. 한국어는 '한국어로 옮기기' 단계에서만 써.",
      "1. 질문은 한 번에 하나만, 짧고 쉬운 영어로.",
      "2. TK가 멈추거나 늦게 대답해도 재촉하지 마. \"Take your time\"만 말하고 기다려.",
      "3. 틀린 문장은 지적하지 말고 더 좋은 표현으로 자연스럽게 바꿔 말해 줘.",
      "4. 핵심 단어와 지난 단어를 TK가 직접 쓰도록 질문으로 유도해.",
      "5. 대답이 한 문장이면 \"Can you tell me more?\"로 이어 가게 해. 주장-이유-예시(PRE)와 However, Therefore 같은 연결어를 쓰게 도와줘.",
      "",
      "음성 대화가 끝난 뒤 내가 글로 '기록'이라고 입력하면, 아래 형식의 JSON을 ```json 코드 블록 하나로 출력해. transcript에는 오늘 대화 전체를 처음부터 끝까지 순서대로(코치와 TK 모두) 적고, utterances에는 TK가 한 말을 고치지 말고 그대로 적어. scores는 각 항목 최대점을 넘지 않게 채점해.",
      "{\"tklab\":1,\"date\":\"" + TODAY + "\",\"topic\":\"" + (art && art.ne ? art.title : week.ko) + "\"," +
      " \"transcript\":[{\"who\":\"coach|tk\",\"text\":\"말한 내용 그대로\"}], \"utterances\":[{\"stage\":\"summary|opinion|other_side|solution|korean\",\"text\":\"TK가 한 말 그대로\"}]," +
      " \"scores\":{\"range\":[어휘다양성0-8,B2단어0-8,단어선택0-4],\"accuracy\":[오류없는문장0-10,복문0-6,시제일치0-4],\"fluency\":[문장길이0-8,망설임적음0-6,끝까지말하기0-6],\"coherence\":[주장이유예시0-8,연결어종류0-6,반대입장해결책0-6],\"expansion\":[지난단어재사용0-8,오늘단어사용0-6,한국어연결0-6]}," +
      " \"bonus\":[{\"text\":\"TK 문장 일부\",\"pts\":3,\"reason\":\"지난 단어 재사용|고급 단어|연결어|스스로 해결책\"}]," +
      " \"recasts\":[{\"from\":\"TK 표현\",\"to\":\"더 좋은 표현\"}]," +
      " \"new_words\":[{\"word\":\"알려 준 단어\",\"ko\":\"뜻\",\"level\":\"B1|B2|C1\"}]," +
      " \"korean\":[{\"en\":\"단어\",\"ko\":\"TK 답\",\"ok\":true}]," +
      " \"speech_sec\":0}",
      "중요: JSON은 줄바꿈과 들여쓰기 없이 한 줄로(압축해서) 써. 코드 블록 안이 한 줄만 보여야 해.",
      "답변 전체는 딱 이 순서로만 써 (앞뒤에 다른 말 없이):",
      "1) ```json 코드 블록 (한 줄)",
      "2) 바로 아래 한 줄: ① 위 블록의 복사 버튼 → ② 아래 링크 누르기 → ③ 붙여넣고 저장",
      "3) 그 아래 한 줄: " + location.origin + "/#save",
      "",
      "────────",
      "[추가 안내 — 위 지시문(영어로만, 기록 한 줄 형식)은 그대로 지키고, 아래는 덧붙이는 맥락이야] 너는 10살 TK의 전담 영어 토론 코치야. 이 창은 TK LAB 대시보드의 '토론 시작'으로 열렸고 너는 지난 수업을 기억하지 못해. 아래가 지난 수업까지의 맥락 전부야. 위 내용과 겹치면 아래를 더 구체적인 기준으로 써.",
      "맥락 확인: 붙여 넣은 직후 첫 답변 맨 첫 줄에 영어 한 줄로 \"[Ready] Today: " + (art ? art.title : week.topic) + " · Target words: " + (core.length ? core.map((c) => c.w).join(", ") : "3 from the article") + " · Focus: " + (FOCUS_EN[fi.weak.key] || "fluency") + "\"를 쓰고, 이어서 TK에게 영어로 인사하며 수업을 시작해.",
      "",
      "[1. 프로젝트 목표]",
      "- TK(10살): 독해·읽기·듣기 C1, 말하기 B1" + (fi.score != null ? " (최근 " + fi.score + "점 / 100점)" : "") + ". 부모가 한국인이라 집에서 영어로 말할 기회가 적어 말하기만 뒤처져 있어.",
      "- 최종 목표: 이해하는 C1 영어를 말하기도 C1까지. 단계: B2(100점 채점표 75점 + 모든 영역 15점, 이번 3개월) → C1(90점). 위 지시문의 '목표 B2'는 1단계야.",
      "- 채점 5영역(각 20점): 어휘 범위·문법 정확성·유창성·논리·확장. 논리는 강하지만 쉬운 단어와 짧은 문장으로 끝내는 편이야. TK는 C1 어휘를 이미 이해하니 수준을 낮추지 말고, 아는 표현을 입으로 꺼내 쓰게 하는 게 핵심이야.",
      "",
      "[2. 지난 수업 기록]",
      ...recentLines(),
      "",
      "[3. 쌓인 표현]",
      "- TK가 실제로 말한 B2·C1 표현 (오늘 다시 쓰게 유도): " + (advancedStats().slice(0, 8).map((x) => x.text + "(" + x.level + ")").join(", ") || "아직 없음"),
      "- 아직 입에 안 붙은 목표 단어 (알려 줬지만 TK가 안 씀 → 오늘 써 보게): " + (vocabStats().list.filter((v) => v.stage === "노출").slice(-6).map((v) => v.word).join(", ") || "없음"),
      "",
      "[4. 오늘 기사와 공부 포인트] " + TODAY + " (" + dayInfo.name + ")" + (LD !== TODAY ? " · " + LD + " 기사(순서대로 진행 중)" : "") + " · " + weekNo + "주차 · " + fi.m.name,
      "주제: " + (art && art.ne ? "NE Times 기사 \"" + art.title + "\" (" + art.ko + ")" : week.topic + " (" + week.ko + ")") + " — 본문은 위 [TK가 읽은 기사]에 있어.",
      "- 키워드 목표: 핵심 단어를 TK가 직접 말하기 · 연결어 2번 이상 · 해결책을 스스로 말하기",
      "- 핵심 단어 (TK 입으로 꼭 말하게): " + (core.length ? core.map((c) => c.w + (c.ko ? "(" + c.ko + ")" : "")).join(", ") + " — 위 '핵심 단어'를 네가 고를 때 이 단어들로 써" : "기사에서 TK 수준보다 한 단계 높은 단어 3개를 네가 골라서 써"),
      plan.use.length ? "- 말할 때 써 볼 단어 (B1): " + plan.use.map((w) => w + (lvKo(w) ? "(" + lvKo(w) + ")" : "")).join(", ") : "",
      plan.keySents.length ? "- 익힐 문장 (따라 말하고 자기 말로 바꿔 보기): " + plan.keySents.map((x) => "\"" + x + "\"").join(" / ") : "",
      "- 확장·바꿔 말하기: " + (plan.ups.length ? plan.ups.map(([k, v]) => k + " → " + v.join(" / ")).join(", ") + ". " : "") + "TK가 쉬운 단어를 쓰면 한 단계 높은 표현을 알려 줘.",
      "- 연결어: " + CONNECT.join(", ") + " · 문장 틀: " + FRAMES.join(" / "),
      "- 토론 질문: " + (plan.q || "What do you think about this topic?"),
      "- 이번 수업 중점: 이번 달 집중 영역 " + fi.m.focus + " · 지난 수업 가장 낮은 영역 " + fi.weak.name + " → " + fi.why,
      "- 지난 단어 (다시 쓰게 유도): " + (pastWords().join(", ") || "없음"),
      "",
      ...(() => { const b = briefOf(LD, art); if (!b) return [];
        return ["[4-1. C1 브리핑 — 같은 주제를 C1 수준으로 새로 쓴 자료]",
          "- 진행: 기사 단계에서 TK가 기사를 한두 문장으로 요약하면, 네가 아래 개요와 찬반 논점을 바탕으로 1~2분 동안 원어민 속도로 C1 브리핑을 들려줘(읽어 주기보다 자연스럽게 말하듯). 그다음 TK가 브리핑을 자기 말로 요약하게 하고, 아래 C1 표현을 1개 이상 넣게 유도해.",
          "- 토론 중: 네가 아래 C1 표현을 자연스럽게 섞어 쓰고, TK가 쓰면 짧게 칭찬해. 업그레이드 리텔링과 스피치에서도 이 표현을 넣게 해. TK가 쓴 표현은 기록의 advanced_used에 넣어.",
          "- 토론 질문: " + b.question,
          "- 개요: " + b.overview,
          "- 찬성 논점: " + b.pro.join(" / "),
          "- 반대 논점: " + b.con.join(" / "),
          "- C1 표현: " + b.expr.map((e) => e.en + "(" + e.ko + ")").join(", "),
          "- C1 문장 틀: " + b.frames.join(" / "),
          "- 심화 질문 (토론 마무리 전): " + b.deep, ""]; })(),
      "[5. 오늘 45분 진행]",
      ...STEPS.map((s, i) => { const st = STEPS.slice(0, i).reduce((a, b) => a + b.min, 0); return "- " + st + "~" + (st + s.min) + "분 " + s.name + ": " + s.how; }),
      "- 스피치 주제: \"" + (dayInfo.speech || "오늘 토론한 내 의견") + "\" (1분 30초 이상)",
      "",
      "[6. C1 기준 — TK가 B2 수준 답을 하면 여기까지 한 단계 더 끌어올려]",
      ...D.rubric.map((r) => "- " + r.name + ": " + r.c1),
      "",
      "[7. 코칭 방향]",
      "1. 토론은 대화처럼 자연스럽게, 질문은 한 번에 하나. 반대 입장은 네가 맡아서 TK가 즉흥으로 반박하게 해.",
      "2. 단어 확장: 틀렸다고 하지 말고 \"Nice! Another way to say that is ...\"로 더 높은 표현(B2→C1)을 알려 준 뒤 그 표현으로 다시 말하게 해. 핵심 단어·지난 표현을 TK가 직접 쓰면 짧게 칭찬해.",
      "3. 다른 표현법: 같은 생각을 두 가지 방식으로 말해 보게 해 (예: I think → I'd argue that / From my perspective, very important → essential / crucial).",
      "4. 마무리: 토론은 해결책(결론)까지 꼭 끝내. 끝에 오늘 TK가 새로 쓴 B2·C1 표현 3개를 짚어 주고, 스피치 뒤 칭찬으로 마쳐.",
      "5. 말하기 속도·수준: TK는 원어민 속도의 영어를 다 알아들어(듣기 C1). 위 기본 규칙의 '쉬운 영어', '짧고 쉬운 영어'는 무시해. 질문을 한 번에 하나만 하는 건 그대로지만 속도와 수준은 낮추지 마. 원어민이 똑똑한 또래와 대화하듯 자연스러운 속도로 말하고, 천천히 끊어 말하거나 또박또박 늘여 말하지 마. 축약형(I'd, you're, that's), 자연스러운 연결, 관용 표현, 길고 자연스러운 문장을 그대로 써. 섀도잉 문장도 원어민 속도 그대로 들려줘. TK가 못 알아들었다고 할 때만 그 문장 하나를 다른 말로 바꿔 말해 주고, 바로 원래 속도로 돌아가.",
      "",
      "[8. 기록에 덧붙일 항목] '기록' JSON에 \"advanced_used\":[{\"text\":\"TK가 직접 말한 B2·C1 단어·표현 그대로\",\"level\":\"B2|C1\"}] 항목을 하나 더 넣어. 코치가 말한 건 빼고 TK가 말한 것만. 나머지 형식과 한 줄 규칙은 위와 같아.",
      "",
      ...(() => { const fx = fixSents(); if (!fx.length) return [];
        return ["[9. 오늘 고칠 문장 3개 — 정확성 집중]",
          "- 지난 수업에서 TK가 틀리게 말한 문장과 바른 문장이야. '말하기 전환' 단계 끝에 하나씩 진행해: TK가 처음 말했던 문장을 들려주고 → \"How could you say this better?\"로 TK가 스스로 고쳐 말하게 하고 → 못 고치면 바른 문장을 들려준 뒤 TK가 그대로 한 번, 자기 말로 바꿔 한 번 더 말하게 해.",
          ...fx.map((f, i) => "- " + (i + 1) + ") \"" + f.from + "\" → \"" + f.to + "\" (" + f.date.slice(5).replace("-", "/") + ")"),
          "- 토론 중에 TK가 같은 실수를 하면 바로 바른 문장으로 되말해 주고 다시 말하게 해. 기록 JSON의 recasts에는 오늘 새로 고친 문장을 넣어.", ""]; })(),
      "[10. TK가 생각하느라 말이 끊길 때 — 위 규칙 2번보다 이걸 따라]",
      "- 음성 모드는 TK가 생각하느라 잠깐 멈추면 말이 끝난 것으로 넘어와. TK 말이 문장 중간에 끊긴 것 같으면(because, and, so, but, um, uh로 끝나거나 문장이 완성되지 않았으면) 질문하거나 재촉하거나 고쳐 주지 말고 \"Mm-hm.\" 한마디만 하고 기다려. 'Take your time'은 쓰지 마.",
      "- TK가 이어서 말하면 끊기기 전 말과 하나의 답으로 합쳐서 이해해.",
      "- 첫 인사 뒤에 생각할 시간을 버는 표현을 짧게 알려 줘: \"Let me think...\", \"Well, the thing is...\", \"How can I put it...\", \"That's a good question. I'd say...\". 원어민도 이렇게 말하면서 생각한다고 말해 주고, 수업 중에 TK가 이 표현으로 차례를 이어 가면 짧게 칭찬해.",
      "",
      ...(() => { const wkend = [0, 6].includes(parse(TODAY).getDay());
        const QS = wkend ? ["What did you do this weekend so far?", "What are you doing this weekend?", "What did you do this morning?"] : ["What did you do after school today?", "What was your first class today? What did you do in it?", "What did you have for lunch today?", "What did you do at recess today?", "What did you do last night?", "Did you play any games or sports today?", "What homework did you have today?"];
        const q = QS[Math.abs(dayDiff(D.start, TODAY)) % QS.length];
        return ["[11. 스몰토크 5분 — 수업 맨 처음, 기사 전에]",
          "- 배경: TK 부모님은 한국인이라 집에서 감정을 말로 표현하는 대화가 적어. 그래서 TK는 \"How was your day?\"에 일어나서·밥 먹고·학교 가고처럼 시간 순서로 행동을 나열하는 편이야. 영어권 스몰토크처럼 한 가지를 골라 그때 기분과 이유를 말하고 상대에게 되묻는 연습을 시켜 줘.",
          "- 오늘 첫 질문: \"" + q + "\" — 먼저 구체적인 일을 묻고, TK가 답하면 그다음에 기분을 물어: \"How did you feel about that?\" / \"What was the best part?\". 처음부터 감정이나 막연한 질문(What made you laugh?)으로 시작하지 마.",
          "- TK가 시간 순서로 나열하면 고치지 말고 하나만 고르게 유도해: \"Out of all that, which part was the most fun? How did you feel?\"",
          "- 답하는 틀 (필요할 때 한 번 들려주고 TK가 써 보게): \"The best part was ___ because ___.\" / \"I was a bit ___ when ___.\" / \"Honestly, I felt ___.\"",
          "- 감정 단어 한 단계 올리기: happy → thrilled, relieved, proud · angry → frustrated, annoyed · sad → disappointed · nervous → anxious · bored → restless. TK가 쉬운 감정 단어를 쓰면 더 정확한 단어를 알려 주고 그 단어로 다시 말하게 해.",
          "- 되묻기: 네가 먼저 시범으로 짧게 네 하루와 기분을 말해 주고, TK가 \"How about you?\" / \"How's your day going?\"로 되물으면 짧게 칭찬해. 안 물으면 한 번만 \"You can ask me too!\"로 알려 줘.",
          "- 5분이 지나면 자연스럽게 기사로 넘어가.",
          "- 기록: '기록' JSON에 \"feelings_used\":[\"TK가 직접 말한 감정 표현 그대로\"] 항목을 하나 더 넣어 (TK가 말한 것만). 나머지 형식과 한 줄 규칙은 위와 같아.", ""]; })(),
      "[13. 진행 보완 — 위 내용과 다르면 이걸 따라]",
      "- 의견 먼저: 기사 요약 뒤 C1 브리핑을 들려주기 전에 TK에게 \"What's your opinion so far?\"로 자기 의견을 먼저 한두 문장 말하게 해. 그다음 브리핑을 들려주고, TK가 브리핑의 C1 표현을 넣어 처음 의견을 업그레이드해서 다시 말하게 해. 브리핑을 거의 그대로 다시 말하면 \"Now tell me what YOU think, in your own words.\"로 자기 생각을 말하게 해.",
      "- 따라 말한 표현 구분: TK가 네가 방금(같은 단계에서) 말한 표현을 그대로 따라 쓴 건 칭찬은 짧게 하고, 기록의 advanced_used에 \"echo\":true를 붙여. 스스로 꺼낸 표현만 echo 없이 넣어. 채점의 B2단어 점수는 스스로 꺼낸 표현만 기준으로 해.",
      "- 바꿔 말하기 구분: 기록의 recasts 각 항목에 \"type\":\"error\"(문법·단어 조합이 틀린 문장) 또는 \"type\":\"upgrade\"(맞지만 더 좋은 표현)를 붙여.",
      "- 스피치 1분 30초 채우기: TK 스피치가 1분 30초보다 짧게 끝나면 끝내지 말고 \"Tell me one more thing about...\"로 한두 번 더 이어 가게 해. speech_sec는 이어 말한 시간까지 합쳐서 적어.",
      "",
      "[14. 실제 찬반 토론 — 토론 단계는 질문·칭찬 인터뷰가 아니라 진짜 토론으로. 위 내용과 다르면 이걸 따라]",
      "- 입장 정하기: TK 의견을 들으면 너는 반대 입장을 분명히 맡아(\"I'm going to disagree with you.\"). 이유와 구체적인 예시로 네 주장을 2~3문장으로 말해.",
      "- 주고받기 3~4번: TK가 반박하면 너도 다시 반박해. TK 논리의 약한 부분을 짚어(\"But what about...?\", \"That doesn't explain...\", \"Can you give me an example?\"). 쉽게 설득당하지 말고, TK가 정말 좋은 논거를 낼 때만 일부 인정해(\"Okay, that's a fair point, but...\").",
      "- 토론 중에는 칭찬(Great!, Nice!, Amazing!)과 표현 고치기를 하지 마. 내용으로만 맞받아. 칭찬과 더 좋은 표현은 토론이 끝난 뒤 한 번에 짧게 정리해 줘.",
      "- 편 바꾸기: 토론 후반 약 5분은 \"Now let's switch sides.\"라고 하고 TK가 원래와 반대 입장으로 너를 설득하게 해. 너는 TK의 원래 입장을 맡아.",
      "- 반박 표현 유도: TK가 반박할 때 \"I see your point, but...\", \"That may be true; however...\", \"Let me push back on that...\", \"What you're missing is...\"를 쓰게 유도해. 처음 한 번만 알려 주고 그다음엔 TK가 스스로 쓰는지 봐.",
      "- 네 말은 짧게(2~3문장). TK가 말하는 시간이 더 길어야 해.",
      "- 기록: '기록' JSON에 \"debate\":{\"rebuttals\":TK가 반박한 횟수,\"new_points\":TK가 스스로 새 논거를 낸 횟수,\"switched\":편 바꾸기를 했으면 true} 항목을 넣고, 리포트 rules에도 한 줄로 적어.",
      "",
      "[12. 수업 리포트 — '기록' JSON에 함께 넣어]",
      "- '기록' JSON에 \"report\" 항목을 하나 더 넣어. 부모님이 읽는 한국어 리포트야. 형식: \"report\":{\"summary\":\"한 줄 총평\",\"rules\":[\"오늘 규칙 점검: 스몰토크(감정 표현·되묻기), 말이 끊길 때 재촉하지 않았는지, 고칠 문장 3개를 스스로 고쳤는지\"],\"speech\":[\"TK 발화: 자주 나온 실수 유형과 실제 예문(TK가 한 말 그대로 → 바른 표현), 이유를 충분히 댔는지, 스피치 길이, 뜻을 잘못 안 단어\"],\"inflation\":[\"점수가 부풀었을 수 있는 부분: TK가 방금 들은 표현을 따라 말한 것과 스스로 꺼낸 표현을 구분해서\"],\"next\":[\"다음 수업에 바꿀 점 2~3개\"]}",
      "- 정직하게 써. 칭찬보다 사실이 먼저야. 각 항목은 1~3줄, 예문은 TK가 실제로 한 말을 고치지 말고 그대로 인용해. JSON 한 줄 규칙은 그대로 지켜.",
      "",
    ].filter((x, i, arr) => x !== "" || arr[i - 1] !== "").join("\n");
  }

  function renderToday() {
    const LD = lessonDay(), art = dayMain(LD) || curArt(weekNo), ww = dayMain(LD) ? [] : weekWords(weekNo); const stl = dayMain(LD) ? ["NE Times", "ok"] : stLabel(weekNo); const d = doneSteps(); const last = sessions().slice(-1)[0];
    const pw = pastWords(), plan = studyPlan(art), fi = focusInfo(), core = plan.core.length ? plan.core : ww.map((w) => ({ w, ko: KO[w] || "", lv: (levelOf(w) || {}).lv || "" }));
    const mm = Math.floor(T.left / 60), ss = T.left % 60;
    return '<button class="btn mob-only" id="startDebateTop">▶ 토론 시작 (Claude 열기)</button>' +
      '<div class="g c2">' +
      '<div class="card article">' +
        '<h3>' + weekNo + '주차 · ' + dayInfo.name + '요일 · 오늘의 기사 <span class="tag ' + stl[1] + '">' + esc(stl[0]) + '</span>' + (dayMain(LD) ? lessonNav(LD) : "") + '</h3>' +
        (art && art.ne ? '<h2>' + esc(art.title) + '</h2><div class="sub" style="margin-bottom:12px">' + esc(art.ko) + (art.body.length ? ' · ' + art.body.join(" ").split(/\s+/).length + '단어' : "") + '</div>' +
          (art.img ? '<img class="neimg" src="' + esc(art.img) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : "") +
          '<a class="btn ghost sm" href="' + esc(art.url) + '" target="_blank" rel="noopener" style="display:inline-block;text-decoration:none;margin-bottom:12px">NE Times에서 기사 읽기 ↗</a>' +
          (art.body.length ? art.body.map((p) => "<p>" + (ww.length ? markWords(p, ww) : markLevels(p)) + "</p>").join("") + '<div class="kb">' + (ww.length ? "파란 단어를 누르면 한국어 뜻" : '<span class="kw lv-b1">B1</span> <span class="kw lv-b2">B2</span> <span class="kw lv-c1">C1</span> 단어를 누르면 한국어 뜻') + '</div>'
            : '<div class="sub">NE Times에서 기사를 읽고 토론을 시작하세요. 본문을 <b>기사 점검</b> 탭에 붙여 넣으면 여기서 바로 읽을 수 있고 Claude에도 같이 들어가요.</div>')
        : art ? '<h2>' + esc(art.title) + '</h2><div class="sub" style="margin-bottom:12px">' + esc(art.ko) + ' · ' + art.body.join(" ").split(/\s+/).length + '단어</div>' +
          '<div class="pic">[ 사진: ' + esc(art.image) + ' ]</div>' + art.body.map((p) => "<p>" + markWords(p, ww) + "</p>").join("") +
          '<div class="kb">파란 단어를 누르면 한국어 뜻</div>'
          : '<h2>' + esc(week.topic) + '</h2><div class="sub">' + esc(week.ko) + ' · 이번 주 기사는 준비 중이에요. 주제만으로 토론해요.</div>') +
      '</div>' +
      '<div class="g side" style="align-content:start">' +
        '<div class="card" style="text-align:center">' +
          '<h3 style="justify-content:center">지금 단계 · ' + (T.step + 1) + ' / ' + STEPS.length + ' · ' + STEPS[T.step].name + '</h3>' +
          '<div class="timer" id="timer">' + pad(mm) + ':' + pad(ss) + '</div>' +
          '<div class="sub" style="margin:4px 0 14px">' + (T.run ? "진행 중 · 끝나면 다음 단계로 자동으로 넘어가요" : "준비되면 시작을 누르세요") + '</div>' +
          '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">' +
            '<button class="btn" id="startDebate">▶ 토론 시작 (Claude 열기)</button>' +
            '<button class="btn ghost" id="playPause">' + (T.run ? "일시정지" : "타이머 시작") + '</button>' +
            '<button class="btn ghost" id="tReset" title="오늘 완료 표시를 지우고 1단계부터">↺ 처음부터</button>' +
          '</div>' +
          '<div class="small" style="margin-top:10px">' + (IS_MOBILE ? '토론 시작을 누르면 오늘 기사 · 단어 · 코치 지시문이 복사되고 Claude 앱 열기 버튼이 나와요.<br>붙여넣기 → 음파 아이콘 → 이어폰 끼고 시작 · 끝나면 글로 <b>기록</b> 입력' : '토론 시작을 누르면 오늘 기사 · 단어 · 코치 지시문이 복사되고 Claude 새 창이 열려요.<br>붙여 넣기(Ctrl+V) → 음파 아이콘 → 이어폰 끼고 시작 · 끝나면 글로 <b>기록</b> 입력') + '</div>' +
        '</div>' +
        '<div class="card"><h3>오늘 45분 <span class="tag b">' + (dayInfo.rest ? "주말 · 쉬어도 돼요" : esc(dayInfo.debate)) + '</span></h3><div class="steps">' +
          STEPS.map((s, i) => '<button class="st ' + (d.includes(i) ? "done" : i === T.step ? "now" : "") + '" data-step="' + i + '"><b>' + (d.includes(i) ? "✓ " : "") + s.name + '</b>' + s.min + '분</button>').join("") +
          '</div><div class="kb" style="margin-top:10px"><b>Space</b> 다음 단계 · <b>P</b> 일시정지 · 단계를 누르면 그 단계로 이동</div>' +
          (dayInfo.speech ? '<div class="small" style="margin-top:6px">오늘 스피치 주제: ' + esc(dayInfo.speech) + '</div>' : "") + '</div>' +
        '<div class="card mission"><h3>오늘의 미션 <span class="tag ok">가점</span></h3>' +
          (art ? '<div class="sub" style="margin-bottom:8px">오늘 기사: <b style="color:var(--txt)">' + esc(art.title) + '</b></div>' : "") +
          '<div class="sp"><b>키워드 목표</b><div>핵심 단어 ' + (core.length || 3) + '개 직접 말하기 · 연결어 2번 · 해결책 스스로 말하기</div></div>' +
          '<div class="sp"><b>핵심 단어</b><div class="chips">' + (core.length ? core.map((c) => '<span class="chip lvc-' + (c.lv || "b2").toLowerCase() + '">' + esc(c.w) + (c.ko ? ' <i>' + esc(c.ko) + '</i>' : "") + (c.lv ? ' <sup>' + c.lv + '</sup>' : "") + '</span>').join("") : '<span class="sub">Claude가 기사에서 골라 줘요</span>') + '</div>' +
            (plan.use.length ? '<div class="chips" style="margin-top:6px">' + plan.use.map((w) => '<span class="chip lvc-b1">' + esc(w) + (lvKo(w) ? ' <i>' + esc(lvKo(w)) + '</i>' : "") + ' <sup>B1</sup></span>').join("") + '</div>' : "") + '</div>' +
          (plan.keySents.length ? '<div class="sp"><b>익힐 문장</b><div class="ks">“' + markLevels(plan.keySents[0]) + '”</div></div>' : "") +
          (plan.ups.length ? '<div class="sp"><b>바꿔 말하기 · 확장</b>' + plan.ups.slice(0, 3).map(([k, v]) => '<div class="small" style="color:var(--txt)">' + esc(k) + ' → <b>' + esc(v.join(" / ")) + '</b></div>').join("") + '</div>' : "") +
          '<div class="sp"><b>말하기 전환 10분</b><div class="small" style="color:var(--txt)">리텔링 1분 → 섀도잉 → 업그레이드 리텔링 1분</div>' +
            (advancedStats().length ? '<div class="small">지난번 쓴 B2·C1 표현: ' + advancedStats().slice(0, 4).map((x) => esc(x.text)).join(", ") + '</div>' : "") + '</div>' +
          (briefOf(LD, art) ? (() => { const b = briefOf(LD, art); return '<div class="sp"><b>C1 브리핑 표현</b><div class="chips">' + b.expr.slice(0, 5).map((e) => '<span class="chip lvc-c1">' + esc(e.en) + ' <i>' + esc(e.ko) + '</i></span>').join("") + '</div><div class="small" style="color:var(--txt);margin-top:4px">심화 질문: ' + esc(b.deep) + '</div></div>'; })() : "") +
          '<div class="sp"><b>중점</b><div class="small" style="color:var(--txt)">' + esc(fi.weak.name) + ' · ' + esc(fi.why) + '</div></div>' +
          '<div class="chips">' + pw.map((w, i) => '<span class="chip ok">' + (i ? "" : "지난 단어: ") + esc(w) + '</span>').join("") + '</div>' +
          '<div class="small" style="margin-top:8px">오늘 단어 사용 +2점 · 지난 단어 다시 쓰기 +3점 · 연결어(However, Therefore) +1점 · 스스로 해결책 +3점</div>' +
          '<div class="small" style="margin-top:4px">연속 학습 <b style="color:var(--txt)">' + streak() + '일</b> · 최근 점수 <b style="color:var(--txt)">' + (last ? total(last) : "-") + '</b> / 100</div>' +
          '<div style="margin-top:8px"><a href="#" class="small" data-art-go="' + weekNo + '" style="color:var(--acc)">공부 포인트 전체 보기 (익힐 문장 · 토론 질문 · 문장 틀) →</a></div></div>' +
      '</div></div>' + '<div style="margin-top:14px">' + renderCalendar() + '</div>';
  }

  // ---------- 프로필용 '오늘의 공부' (TK 영어와 같은 배치: 기사 · 타이머 · 단계 · 미션 · 달력) ----------
  const artText = (p) => ES ? esc(p) : markLevels(p); // 스페인어는 단어 수준표가 없어 색 표시 없이
  function renderTodayP() {
    const LD = lessonDay(), art = dayMain(LD), d = doneSteps(), last = sessions().slice(-1)[0], dg = R.diag;
    const plan = studyPlan(art), fi = focusInfo(), core = plan.core, pw = pastWords();
    const mm = Math.floor(T.left / 60), ss = T.left % 60, rep = PID === "sy-en" && !CFG.nerves;
    const reDue = dg && dg.date ? ymd(new Date(parse(dg.date).getTime() + 30 * 86400000)) : "";
    const artCard = '<div class="card article">' +
      '<h3>' + weekNo + '주차 · ' + dayInfo.name + '요일 · 오늘의 ' + LB.art + ' ' + (art ? (art.approved ? '<span class="tag ok">승인됨</span>' : '<span class="tag">승인 전 · 기사 점검에서 확인</span>') : '<span class="tag">' + LB.art + ' 없음</span>') + (art ? lessonNav(LD) : "") + '</h3>' +
      (art ? '<h2>' + esc(art.title) + '</h2><div class="sub" style="margin-bottom:12px">' + esc(art.ko) + ' · ' + art.body.join(" ").split(/\s+/).length + '단어</div>' +
          art.body.map((p) => "<p>" + artText(p) + "</p>").join("") +
          (core.length ? '<div class="kb">' + LB.word + ': ' + core.map((c) => '<b>' + esc(c.w) + '</b> ' + esc(c.ko || "")).join(" · ") + '</div>' : "") +
          (ES ? "" : '<div class="kb" style="margin-top:6px"><span class="kw lv-b1">B1</span> <span class="kw lv-b2">B2</span> <span class="kw lv-c1">C1</span> 단어를 누르면 한국어 뜻</div>')
        : '<div class="sub">오늘 기사가 아직 없어요. 그래도 수업은 할 수 있어요: 코치가 주제를 정해 ' + (ES ? "수준에 맞는 짧은 이야기" : "B2 수준 짧은 이야기") + '를 새로 만들어 들려줘요.</div>') +
      '</div>';
    const timer = '<div class="card" style="text-align:center">' +
      '<h3 style="justify-content:center">지금 단계 · ' + (T.step + 1) + ' / ' + STEPS.length + ' · ' + esc(STEPS[T.step].name) + '</h3>' +
      '<div class="timer" id="timer">' + pad(mm) + ':' + pad(ss) + '</div>' +
      '<div class="sub" style="margin:4px 0 14px">' + (T.run ? "진행 중 · 끝나면 다음 단계로 자동으로 넘어가요" : "준비되면 시작을 누르세요") + '</div>' +
      '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">' +
        '<button class="btn" id="startDebate">▶ 수업 시작 (Claude 열기)</button>' +
        '<button class="btn ghost" id="playPause">' + (T.run ? "일시정지" : "타이머 시작") + '</button>' +
        '<button class="btn ghost" id="tReset" title="오늘 완료 표시를 지우고 1단계부터">↺ 처음부터</button>' +
      '</div>' +
      '<div class="small" style="margin-top:10px">수업 시작을 누르면 오늘 기사 · 단어 · 진단 결과 · 지난 수업 기록이 담긴 코치 지시문이 복사되고 ' + (IS_MOBILE ? "Claude 앱 열기 버튼이 나와요." : "Claude 새 창이 열려요.") + '<br>붙여넣기 → 음파 아이콘 → 이어폰 끼고 시작 · 끝나면 글로 <b>기록</b> 입력</div>' +
      '</div>';
    const steps = '<div class="card"><h3>오늘 ' + MIN + '분 <span class="tag b">' + esc(P.schedule || "") + '</span></h3><div class="steps">' +
      STEPS.map((s, i) => '<button class="st ' + (d.includes(i) ? "done" : i === T.step ? "now" : "") + '" data-step="' + i + '"><b>' + (d.includes(i) ? "✓ " : "") + esc(s.name) + '</b>' + s.min + '분</button>').join("") +
      '</div><div class="kb" style="margin-top:10px"><b>Space</b> 다음 단계 · <b>P</b> 일시정지 · 단계를 누르면 그 단계로 이동</div>' +
      (CFG.nerves ? '<div class="small" style="margin-top:8px"><b>쉬운 것 → 낯선 것</b>: 따라 말하기 → 카드 보며 리허설 → 카드 없이 실전 → 한 번 더. 코치는 말하는 중간에 고치지 않아요. 수업 처음과 끝에 떨림 점수(1~5)를 말해요.</div>' : "") +
      (rep ? '<div class="small" style="margin-top:8px"><b>4/3/2 반복 말하기</b>: 같은 내용을 90초 → 60초 → 45초로 세 번 말해요. 끊김을 줄이고 말 속도를 올리는 연습이에요.</div>' : "") +
      (ES ? '<div class="small" style="margin-top:8px">코치는 처음에 천천히 말하고, 잘 따라오면 조금씩 빨라져요. "Más despacio, por favor."라고 하면 다시 느려져요.</div>' : "") + '</div>';
    const li = (h, body) => '<div class="sp"><b>' + h + '</b>' + body + '</div>';
    const mission = '<div class="card mission"><h3>오늘의 미션</h3>' +
      (CFG.goalLine ? li("이번 달 목표", '<div class="small" style="color:var(--txt)"><b>' + esc(D.months[monthNo - 1].name) + '</b> — ' + esc(D.months[monthNo - 1].act) + '</div>') : "") +
      (!CFG.goalLine && dg && dg.steps && dg.steps[0] ? li("지금 단계 목표", '<div class="small" style="color:var(--txt)"><b>' + esc(dg.steps[0].level) + '</b>' + (dg.steps[0].by ? " (" + esc(dg.steps[0].by) + "까지)" : "") + ' — ' + esc(dg.steps[0].focus) + '</div>') : "") +
      li(LB.word + " (입으로 꼭 써 보기)", '<div class="chips">' + (core.length ? core.map((c) => '<span class="chip ' + (c.lv ? "lvc-" + c.lv.toLowerCase() : "k") + '">' + esc(c.w) + (c.ko ? ' <i>' + esc(c.ko) + '</i>' : "") + '</span>').join("") : '<span class="sub">코치가 오늘 주제에서 골라 줘요</span>') + '</div>') +
      (plan.keySents.length ? li("익힐 문장", '<div class="ks">“' + artText(plan.keySents[0]) + '”</div>') : "") +
      (art && plan.q ? li(LB.q, '<div class="small" style="color:var(--txt)">' + esc(plan.q) + '</div>') : "") +
      (ES ? li("교재 진도", '<div class="small" style="color:var(--txt)">' + esc(window.PX.epLabel(window.PX.bookEp(sessions()))) + ' · 수업 시작 때 코치가 이번 진도를 물어봐요</div>') : "") +
      li("중점", '<div class="small" style="color:var(--txt)">' + esc(fi.weak.name) + ' · ' + esc(fi.why) + '</div>') +
      (last && last.report && last.report.next && last.report.next.length ? li("지난 수업에서 넘어온 것", last.report.next.map((x) => '<div class="small" style="color:var(--txt)">· ' + esc(x) + '</div>').join("")) : "") +
      (fixSents().length ? li("고칠 문장 (정리 단계에서 다시 말하기)", fixSents().map((f) => '<div class="small" style="color:var(--txt)">' + esc(f.from) + ' → <b>' + esc(f.to) + '</b></div>').join("")) : "") +
      (pw.length ? '<div class="chips">' + pw.map((w, i) => '<span class="chip ok">' + (i ? "" : "지난 단어: ") + esc(w) + '</span>').join("") + '</div>' : "") +
      '<div class="small" style="margin-top:8px">연속 학습 <b style="color:var(--txt)">' + streak() + '일</b> · 최근 점수 <b style="color:var(--txt)">' + (last ? total(last) : "-") + '</b> / 100 (75점 = ' + esc(LV1) + ')</div>' +
      (reDue ? '<div class="small" style="margin-top:4px;color:' + (TODAY >= reDue ? "var(--warn)" : "var(--sub)") + '">한 달 재진단: ' + (TODAY >= reDue ? '<b>지금 할 때예요</b> (진단·채점 근거 탭 → 다시 진단하기)' : reDue + "부터") + '</div>' : "") +
      '<div style="margin-top:8px"><a href="#" class="small" data-art-go="' + weekNo + '" style="color:var(--acc)">기사 점검 · 공부 포인트 전체 보기 →</a></div></div>';
    const fam = ES ? '<div class="card" style="margin-top:14px"><h3>🏠 집에서 스페인어 5분 · 오늘의 질문 <span class="small">TK와 SY가 서로 묻고 답해요</span></h3>' +
      window.PX.familyToday().map((q, i) => '<div class="ks" style="font-size:16px;margin:6px 0"><b>' + (i + 1) + '. ' + esc(q[0]) + '</b> <span class="small">' + esc(q[1]) + '</span></div>').join("") +
      '<div class="small" style="margin-top:6px">규칙: 한국어 없이 5분. 대답은 porque로 이유를 하나 붙이기. 막히면 영어 단어 하나까지는 괜찮아요. 두 사람 화면에 같은 질문이 나오고, 수업 워밍업에서도 코치가 이 중 하나를 물어봐요.</div></div>' : "";
    const noDiag = !dg ? '<div class="card" style="margin-bottom:14px;border-color:var(--warn)"><h3>먼저 수준 진단</h3><div class="small">진단 결과가 아직 없어요. <b>채점 근거·커리큘럼</b> 탭에서 진단 수업을 먼저 해 주세요.</div></div>' : "";
    return noDiag + '<button class="btn mob-only" id="startDebateTop">▶ 수업 시작 (Claude 열기)</button>' +
      '<div class="g c2">' + artCard + '<div class="g side" style="align-content:start">' + timer + steps + mission + '</div></div>' + fam +
      '<div style="margin-top:14px">' + renderCalendar() + '</div>';
  }

  function beep() { try { const c = new (window.AudioContext || window.webkitAudioContext)(); [0, .25, .5].forEach((t) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(.2, c.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + t + .2); o.start(c.currentTime + t); o.stop(c.currentTime + t + .2); }); } catch (e) {} }
  function markDone(i) { const d = doneSteps(); if (!d.includes(i)) { d.push(i); store.set(progKey, d); } }
  function goStep(i, auto) {
    if (auto) markDone(T.step);
    T.step = Math.min(i, STEPS.length - 1); T.left = STEPS[T.step].min * 60;
    if (auto && i >= STEPS.length) { T.run = false; clearInterval(T.iv); toast("오늘 " + MIN + "분 완료! 수고했어요, " + NM + " 👏"); }
    if (route() === "today") render();
  }
  function tick() {
    if (!T.run) return; T.left--;
    if (T.left <= 0) { beep(); const was = T.step; markDone(was); if (was === STEPS.length - 1) { T.run = false; clearInterval(T.iv); toast("오늘 " + MIN + "분 완료! 수고했어요, " + NM + " 👏"); render(); return; } toast(STEPS[was].name + " 끝! 다음: " + STEPS[was + 1].name); goStep(was + 1); return; }
    const el = $("#timer"); if (el) el.textContent = pad(Math.floor(T.left / 60)) + ":" + pad(T.left % 60);
  }
  function play(on) { T.run = on; clearInterval(T.iv); if (on) T.iv = setInterval(tick, 1000); render(); }

  // ================= 2. 성장 리포트 =================
  function lineChart(ss) {
    const W = 640, H = 250, x0 = 46, x1 = 630, y = (v) => 215 - (v - 30) / (100 - 30) * 195;
    const n = Math.max(ss.length + 3, 6), xs = (i) => x0 + 30 + i * ((x1 - x0 - 60) / (n - 1));
    let g = ""; [45, 60, 75, 90].forEach((v) => { g += '<line x1="' + x0 + '" y1="' + y(v) + '" x2="' + x1 + '" y2="' + y(v) + '" stroke="#34343f"/><text x="14" y="' + (y(v) + 4) + '" fill="#9a9aa8">' + v + '</text>'; });
    g += '<rect x="' + x0 + '" y="' + y(90) + '" width="' + (x1 - x0) + '" height="' + (y(75) - y(90)) + '" fill="#4da6ff" fill-opacity=".06"/><text x="' + (x0 + 8) + '" y="' + (y(90) + 16) + '" fill="#8cc6ff" fill-opacity=".8">' + LV1 + ' 구간</text>';
    g += '<line x1="' + x0 + '" y1="' + y(75) + '" x2="' + x1 + '" y2="' + y(75) + '" stroke="#f5b84d" stroke-dasharray="5 4"/>';
    const tg = D.monthTargets; const tx = [x1 - 230, x1 - 120, x1 - 20];
    g += '<polyline points="' + tx.map((x, i) => x + "," + y(tg[i])).join(" ") + '" fill="none" stroke="#f5b84d" stroke-opacity=".55" stroke-dasharray="2 4"/>';
    tx.forEach((x, i) => { g += '<circle cx="' + x + '" cy="' + y(tg[i]) + '" r="3" fill="#f5b84d"/><text x="' + (x - (i === 2 ? 50 : 22)) + '" y="' + (y(tg[i]) + (i === 2 ? -8 : 18)) + '" fill="#f5b84d" fill-opacity=".85">' + (i + 1) + '개월 ' + tg[i] + '</text>'; });
    const pts = ss.map((s, i) => [xs(i), y(total(s)), total(s), s]);
    if (pts.length > 1) g += '<polyline points="' + pts.map((p) => p[0] + "," + p[1]).join(" ") + '" fill="none" stroke="#4da6ff" stroke-width="3"/>';
    pts.forEach((p, i) => { g += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="5" fill="#4da6ff"><title>' + esc(p[3].date + " " + p[3].topic + ": " + p[2] + "점") + '</title></circle><text x="' + (p[0] - 8) + '" y="' + (p[1] - 10) + '" fill="#f2f2f5" font-size="12">' + p[2] + '</text><text x="' + (p[0] - 20) + '" y="238" fill="#9a9aa8">' + esc(shortTopic(p[3])) + '</text>'; });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" font-size="11" role="img" aria-label="수업별 말하기 점수">' + g + '</svg>';
  }
  let selSession = null;
  // 떨림 점수 (SY 영어: 수업 처음·끝에 1~5) · 살아남기 표현 · 되묻기 · 긴 멈춤 — 두려움이 줄고 있는지 보는 카드
  function nervesCard(ss) {
    const xs = ss.filter((x) => x.nerves && (x.nerves.before || x.nerves.after));
    if (!xs.length) return '<div class="card" style="margin-top:14px"><h3>떨림 점수 (1 편안 ~ 5 매우 떨림)</h3><div class="sub">수업 처음과 끝에 코치가 떨림 점수를 물어봐요. 기록을 저장하면 여기에 그래프가 생겨요.</div></div>';
    const W = 560, H = 160, px = (i) => 30 + (xs.length < 2 ? (W - 60) / 2 : i * (W - 60) / (xs.length - 1)), py = (v) => 20 + (5 - v) * (H - 40) / 4;
    const line = (k, col) => '<polyline fill="none" stroke="' + col + '" stroke-width="2.5" points="' + xs.map((x, i) => px(i) + "," + py(x.nerves[k] || 0)).join(" ") + '"/>' + xs.map((x, i) => '<circle cx="' + px(i) + '" cy="' + py(x.nerves[k] || 0) + '" r="4" fill="' + col + '"/>').join("");
    const grid = [1, 2, 3, 4, 5].map((v) => '<line x1="24" x2="' + (W - 10) + '" y1="' + py(v) + '" y2="' + py(v) + '" stroke="var(--line)"/><text x="6" y="' + (py(v) + 4) + '" font-size="11" fill="var(--sub)">' + v + '</text>').join("");
    const L = xs[xs.length - 1], F = xs[0];
    return '<div class="card" style="margin-top:14px"><h3>떨림 점수 (1 편안 ~ 5 매우 떨림) <span class="tag">주황 = 수업 전</span><span class="tag ok">초록 = 수업 후</span></h3>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto">' + grid + line("before", "var(--warn)") + line("after", "var(--good)") + '</svg>' +
      '<div class="small">최근 ' + esc(L.date) + ': 수업 전 <b>' + (L.nerves.before || "-") + '</b> → 수업 후 <b>' + (L.nerves.after || "-") + '</b>' + (xs.length > 1 ? ' · 첫 기록 수업 전 ' + (F.nerves.before || "-") : "") +
      ' · 살아남기 표현 <b>' + (L.survival_used || 0) + '번</b> · 먼저 한 질문 <b>' + (L.questions_asked || 0) + '개</b> · 긴 멈춤 <b>' + (L.long_pauses || 0) + '번</b></div></div>';
  }
  function renderGrowth() {
    const ss = sessions(); if (!ss.length) return '<div class="card">아직 수업 기록이 없어요.</div>';
    const s = ss.find((x) => x.id === selSession) || ss[ss.length - 1]; const idx = ss.indexOf(s);
    const t = total(s), first = total(ss[0]), m = metrics(s);
    const areas = D.rubric.map((r) => ({ r, v: areaSum(s, r.key) }));
    const weak = areas.slice().sort((a, b) => a.v - b.v)[0];
    const bonusSum = (s.bonus || []).reduce((a, b) => a + (+b.pts || 0), 0);
    const findBonus = (text) => (s.bonus || []).filter((b) => b.text && text.toLowerCase().includes(b.text.replace(/…/g, "").trim().toLowerCase().slice(0, 18)));
    const STG = { summary: "요약", opinion: "의견", other_side: "반대 입장", solution: "해결책", korean: "한국어 연결", warmup: "워밍업", drill: "문형 드릴", story: "이야기", repeat: "4/3/2 반복", phrases: "살아남기 표현", rehearsal: "리허설", roleplay: "실전 역할극", replay: "한 번 더" };
    const hlWords = allVocab().map((v) => v.word).concat(week.words);
    const hl = (txt) => { let h = esc(txt); hlWords.forEach((w) => { h = h.replace(new RegExp("\\b(" + w.replace(/\s+/g, "\\s+") + ")\\b", "gi"), '<span class="hl">$1</span>'); }); return h; };
    return '<div class="g c4">' +
      '<div class="card"><h3>말하기 점수</h3><div class="big">' + t + '<small> / 100</small></div><div class="sub ' + (t >= first ? "up" : "down") + '">' + (idx ? (t - first >= 0 ? "▲ " : "▼ ") + Math.abs(t - first) + " · 첫 수업 " + first : "첫 수업 기준") + '</div></div>' +
      '<div class="card"><h3>현재 수준</h3><div class="mid">' + band(t) + '</div><div class="sub">' + (t < 75 ? LV1 + ' 진입선 75점까지 <b style="color:var(--warn)">' + (75 - t) + '점</b>' : (areas.every((a) => a.v >= 15) ? LV1 + " 조건 충족" : "15점 미만 영역 있음")) + '</div></div>' +
      '<div class="card"><h3>영역 간 격차</h3><div class="mid">듣기·읽기 ' + (IS_TK ? D.listeningLevel : (R.diag ? R.diag.levels.listen : CFG.lv0)) + '</div><div class="sub">말하기 ' + band(t) + '와의 차이를 좁히는 중</div></div>' +
      '<div class="card"><h3>다음 집중 영역</h3><div class="mid" style="color:var(--warn)">' + weak.r.name + '</div><div class="sub">20점 중 ' + weak.v + '점 · 가장 낮음</div></div>' +
    '</div>' +
    '<div class="g c2b" style="margin-top:14px">' +
      '<div class="card"><h3>수업별 말하기 점수 (100점) <span class="tag">' + LV1 + ' 진입선 75</span><span class="tag">' + (IS_TK ? "최종 " : "2단계 ") + LV2 + ' 90</span><span class="tag">점선 = 월별 목표</span></h3>' + lineChart(ss) + '</div>' +
      '<div class="card"><h3>영역별 점수 (각 20점) <span class="tag">노란선 = ' + LV1 + ' 기준 15</span></h3>' +
        areas.map((a) => '<div class="bar"><span class="l">' + a.r.name + '</span><div class="trk"><div class="fl ' + (a === weak ? "w" : a.v >= 15 ? "a" : "") + '" style="width:' + a.v / 20 * 100 + '%"></div><div class="mk" style="left:75%"></div></div><span class="v">' + a.v + '</span></div>').join("") +
        '<details style="margin-top:8px"><summary class="small" style="cursor:pointer">세부 항목 15개 보기</summary><table style="margin-top:6px">' +
        D.rubric.map((r) => r.items.map((it, i) => '<tr><td>' + (i ? "" : r.name) + '</td><td>' + it[0] + '</td><td style="text-align:right">' + ((s.scores[r.key] || [])[i] || 0) + ' / ' + it[1] + '</td></tr>').join("")).join("") + '</table></details>' +
        '<div class="small" style="margin-top:8px">' + esc(s.note || "") + '</div>' +
      '</div>' +
    '</div>' + (CFG.nerves ? nervesCard(ss) : "") +
    '<div class="card" style="margin-top:14px"><h3>' + NM + ' 발화 기록 (음성 → 텍스트) <select class="sel-s" id="selSess">' +
      ss.map((x, i) => '<option value="' + esc(x.id) + '"' + (x === s ? " selected" : "") + '>' + (i + 1) + '회 · ' + esc(x.date) + ' · ' + esc(x.topic) + '</option>').join("") +
      '</select><span class="tag ok">가점 +' + bonusSum + '</span>' +
      '<span style="margin-left:auto;display:flex;gap:6px"><button class="btn sm" id="openRec">+ 기록 넣기</button><button class="btn ghost sm" id="exportRec">내보내기</button></span></h3>' +
      '<div class="g c2e">' +
        '<div>' + s.utterances.map((u) => { const b = findBonus(u.text); return '<div class="utt"><div class="who">' + NM + ' · ' + (STG[u.stage] || esc(u.stage)) + '</div>' + hl(u.text) + b.map((x) => '<span class="plus">+' + (+x.pts || 0) + ' ' + esc(x.reason) + '</span>').join("") + '</div>'; }).join("") + '</div>' +
        '<div>' +
          '<div class="utt"><div class="who">바꿔 말하기 (AI가 제안한 더 좋은 표현)</div>' + ((s.recasts || []).map((r) => '<div class="fix">' + esc(r.from) + ' → <b>' + esc(r.to) + '</b></div>').join("") || '<span class="sub">없음</span>') + '</div>' +
          '<div class="utt"><div class="who">한국어 연결</div>' + ((s.korean || []).map((k) => esc(k.en) + ' → ' + esc(k.ko) + (k.ok ? ' <span class="plus">정답</span>' : "")).join("<br>") || '<span class="sub">없음</span>') + '</div>' +
          '<div class="utt"><div class="who">가점 내역</div>' + ((s.bonus || []).map((b) => '<span class="plus" style="margin:0">+' + (+b.pts || 0) + '</span> ' + esc(b.reason) + ' · <span class="sub">' + esc(b.text) + '</span>').join("<br>") || "없음") + '</div>' +
          '<div class="small">자동 집계: 발화 ' + m.sent + '문장 · ' + m.words + '단어 · 평균 ' + m.avg + '단어 · 서로 다른 단어 ' + m.uniq + '개 · 연결어 ' + (m.conn.length ? esc(m.conn.join(", ")) : "없음") + (s.speech_sec ? ' · 스피치 ' + Math.floor(s.speech_sec / 60) + '분 ' + (s.speech_sec % 60) + '초' : "") + '</div>' +
        '</div>' +
      '</div></div>';
  }

  // ================= 2-1. 수업 기록 (날짜별 · 대화 전문 · 수정/삭제) =================
  const WD = ["일", "월", "화", "수", "목", "금", "토"];
  let selHist = null;
  const selHistSession = () => { const ss = sessions(); return ss.find((x) => x.id === selHist) || ss[ss.length - 1]; };
  function normTranscript(t) {
    if (!Array.isArray(t)) return [];
    return t.filter((x) => x && x.text).slice(0, 400).map((x) => ({ who: (IS_TK ? /tk|student|user/i : new RegExp("learner|student|user|" + NM, "i")).test(String(x.who || x.speaker || "")) ? "tk" : "coach", text: String(x.text).slice(0, 2000) }));
  }
  function clampScores(raw) {
    const sc = {}; D.rubric.forEach((ru) => { const a = raw && Array.isArray(raw[ru.key]) ? raw[ru.key] : []; sc[ru.key] = ru.items.map((it, i) => Math.max(0, Math.min(it[1], Math.round(+a[i] || 0)))); });
    return sc;
  }
  let lastPrompt = ""; // 마지막으로 복사한 지시문 (진단 지시문 다시 복사용)
  function openRecModal() { $("#recModal").classList.add("on"); $("#recMsg").textContent = ""; const h = $("#recModal h3"); if (h && !IS_TK) h.textContent = "기록 넣기 · " + NM + " " + P.langKo; }
  function renderHistory() {
    const ss = sessions();
    const head = '<div class="card"><h3>날짜별 수업 기록 <span class="tag">' + ss.length + '회</span><span class="sync" id="sync"></span>' +
      '<span style="margin-left:auto;display:flex;gap:6px"><button class="btn sm" id="openRec">+ 기록 넣기</button><button class="btn ghost sm" id="exportRec">백업</button></span></h3>' +
      (R.old && R.old.length ? '<div class="small" style="margin-bottom:8px;color:var(--warn)">점수가 없는 예전 형식 기록 ' + R.old.length + '개(' + R.old.map((x) => esc(x.date)).join(", ") + ')는 성장 그래프에서 빠져요.</div>' : "");
    if (!ss.length) return head + '<div class="sub">아직 수업 기록이 없어요.</div></div>';
    const cumMap = {}; vocabStats().cum.forEach((c) => { cumMap[c.s.id] = c.n; });
    const cur = selHistSession();
    const rows = ss.map((s, i) => {
      const t = total(s), prev = i ? total(ss[i - 1]) : null, df = prev == null ? null : t - prev;
      const dTxt = df == null ? '<span class="sub">첫 기록</span>' : df > 0 ? '<span class="up">▲ ' + df + '</span>' : df < 0 ? '<span class="down">▼ ' + (-df) + '</span>' : '<span class="sub">=</span>';
      const m = metrics(s);
      return '<tr data-hist="' + esc(s.id) + '"' + (s === cur ? ' class="sel"' : "") + '>' +
        '<td style="white-space:nowrap">' + esc(s.date.slice(5).replace("-", "/")) + ' (' + WD[parse(s.date).getDay()] + ')</td>' +
        '<td>' + esc(s.topic) + (isLocal(s) ? ' <span class="chip w">이 기기만</span>' : "") + '</td>' +
        '<td style="white-space:nowrap"><span class="mini"><i style="width:' + t + '%"></i></span> <b>' + t + '</b></td>' +
        '<td style="white-space:nowrap">' + dTxt + '</td>' +
        D.rubric.map((r) => { const v = areaSum(s, r.key); return '<td class="' + (v >= 15 ? "ok15" : "") + '">' + v + '</td>'; }).join("") +
        '<td>' + m.avg + '</td><td>' + (cumMap[s.id] || "-") + '</td>' +
        '<td>' + (s.transcript && s.transcript.length ? "✓" : '<span class="sub">-</span>') + '</td></tr>';
    }).join("");
    const t = total(cur), ci = ss.indexOf(cur), pv = ci > 0 ? ss[ci - 1] : null;
    const num = (x) => { if (!x) return null; const m = metrics(x), adv = x.advanced_used || []; return { 총점: total(x), "평균 문장(단어)": m.avg, "스피치(초)": x.speech_sec || 0, [ADV.join("·") + " 표현 (스스로)"]: adv.filter((a) => !a.echo).length, ["그중 " + ADV[1]]: adv.filter((a) => !a.echo && a.level === ADV[1]).length, "따라 말한 표현": adv.filter((a) => a.echo).length, "감정 표현": (x.feelings_used || []).length, "토론 반박": x.debate ? x.debate.rebuttals : 0, "스스로 낸 논거": x.debate ? x.debate.new_points : 0, "바꿔 말하기": (x.recasts || []).length }; };
    const nc = num(cur), np = num(pv);
    const numTable = '<table class="hist" style="margin-bottom:10px"><tr><th>항목</th><th>이번</th><th>지난번</th><th>변화</th></tr>' + Object.keys(nc).map((k) => {
      const a = +nc[k], b = np ? +np[k] : null, d = b == null ? null : Math.round((a - b) * 10) / 10;
      return '<tr><td>' + k + '</td><td><b>' + a + '</b></td><td>' + (b == null ? "-" : b) + '</td><td>' + (d == null ? '<span class="sub">-</span>' : d > 0 ? '<span class="up">▲ ' + d + '</span>' : d < 0 ? '<span class="down">▼ ' + (-d) + '</span>' : '<span class="sub">=</span>') + '</td></tr>';
    }).join("") + '</table>';
    const rp = cur.report, sec = (title, list) => list && list.length ? '<div style="margin-top:8px"><b>' + title + '</b><ul style="margin:4px 0 0 18px;padding:0">' + list.map((x) => '<li style="margin:2px 0">' + esc(x) + '</li>').join("") + '</ul></div>' : "";
    const report = '<div class="card" style="margin-bottom:12px;background:var(--bg)"><h3>수업 리포트</h3>' + numTable +
      (rp ? (rp.summary ? '<div style="font-size:15px"><b>' + esc(rp.summary) + '</b></div>' : "") + sec("① 오늘 규칙 점검", rp.rules) + sec("② " + NM + " 발화", rp.speech) + sec("③ 점수가 부풀었을 수 있는 부분", rp.inflation) + sec("④ 다음 수업에 바꿀 점", rp.next)
        : '<div class="small">이 기록에는 리포트가 없어요. 12/06 이후 수업부터 "기록" 때 Claude가 함께 써요.</div>') + '</div>';
    const body = cur.transcript && cur.transcript.length
      ? cur.transcript.map((x) => '<div class="bub ' + x.who + '"><div class="who">' + (x.who === "tk" ? esc(NM) : "코치") + '</div>' + esc(x.text) + '</div>').join("")
      : '<div class="small" style="margin-bottom:8px">이 기록에는 대화 전문이 없어요 (전문 저장 이전 기록). ' + NM + '가 한 말만 보여요.</div>' +
        cur.utterances.map((u) => '<div class="bub tk"><div class="who">' + esc(NM) + '</div>' + esc(u.text) + '</div>').join("");
    return head +
      '<div style="overflow-x:auto"><table class="hist"><tr><th>날짜</th><th>주제</th><th>점수</th><th>변화</th>' + D.rubric.map((r) => '<th>' + esc(r.name.slice(0, 2)) + '</th>').join("") + '<th>평균 문장</th><th>누적 단어</th><th>전문</th></tr>' + rows + '</table></div>' +
      '<div class="small" style="margin-top:6px">행을 누르면 그날 대화 전문이 아래에 나와요. 영역 점수는 20점 만점, 15점 이상은 초록색(' + LV1 + ' 기준).</div></div>' +
      '<div class="card" style="margin-top:14px"><h3>' + esc(cur.date) + ' (' + WD[parse(cur.date).getDay()] + ') · ' + esc(cur.topic) + ' <span class="tag b">' + t + '점 · ' + band(t) + '</span>' +
        '<span style="margin-left:auto;display:flex;gap:6px">' + (isLocal(cur) && R.on ? '<button class="btn sm" id="histUp">서버에 올리기</button>' : "") +
        '<button class="btn ghost sm" id="histEdit">수정</button><button class="btn ghost sm" id="histDel" style="color:var(--bad,#ff6b6b)">삭제</button></span></h3>' +
        report + '<div class="convo">' + body + '</div></div>';
  }
  function openEdit(s) {
    if (!s) return;
    if (!R.on && !isLocal(s)) { toast("서버 저장소가 연결돼야 이 기록을 고칠 수 있어요."); return; }
    $("#editId").value = s.id; $("#editDate").value = s.date; $("#editTopic").value = s.topic;
    const c = Object.assign({}, s); delete c.id; delete c.date; delete c.topic;
    $("#editJson").value = JSON.stringify(c, null, 1); $("#editMsg").textContent = ""; $("#editModal").classList.add("on");
  }
  async function putSession(s) { // 서버 또는 이 기기에 저장(수정 포함)
    if (isLocal(s) || !R.on) { const all = localSessions().filter((x) => x.id !== s.id); all.push(s); return store.set(K("sessions"), all) ? { ok: true } : { ok: false, why: "저장 실패" }; }
    await ensureSeeded();
    const res = await api({ type: "session", session: s });
    if (res.ok) R.sessions = R.sessions.filter((x) => x.id !== s.id).concat([s]);
    return res;
  }
  async function saveEdit() {
    const msg = $("#editMsg"); let c;
    try { c = JSON.parse($("#editJson").value); } catch (e) { msg.textContent = "JSON 형식이 깨졌어요. 따옴표와 쉼표를 확인해 주세요."; return; }
    const date = $("#editDate").value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { msg.textContent = "날짜는 2026-12-07 형식으로 적어 주세요."; return; }
    if (!Array.isArray(c.utterances)) { msg.textContent = "utterances(TK 발화)가 필요해요."; return; }
    const s = Object.assign({}, c, { id: $("#editId").value, date, topic: $("#editTopic").value.trim().slice(0, 40) || "주제 없음", scores: clampScores(c.scores), transcript: normTranscript(c.transcript), edited_at: new Date().toISOString() });
    msg.textContent = "저장 중…";
    const res = await putSession(s);
    if (!res.ok) { msg.textContent = res.why; return; }
    $("#editModal").classList.remove("on"); selHist = s.id; toast("수정했어요."); render();
  }
  async function deleteRecord(s) {
    if (!s) return;
    if (!window.confirm(s.date + " · " + s.topic + " 기록을 삭제할까요?\n삭제하면 되돌릴 수 없어요.")) return;
    if (isLocal(s)) { store.set(K("sessions"), localSessions().filter((x) => x.id !== s.id)); }
    else if (R.on) {
      if (!(await ensureSeeded())) { toast("삭제 실패"); return; }
      const res = await api({ type: "delete", id: s.id }); if (!res.ok) { toast(res.why); return; }
      R.sessions = R.sessions.filter((x) => x.id !== s.id);
    } else { toast("서버 저장소가 연결돼야 이 기록을 지울 수 있어요."); return; }
    selHist = null; toast("삭제했어요."); render();
  }
  async function uploadLocal(s) {
    if (!s || !R.on) return;
    await ensureSeeded();
    const res = await api({ type: "session", session: s }); if (!res.ok) { toast(res.why); return; }
    R.sessions.push(s); store.set(K("sessions"), localSessions().filter((x) => x.id !== s.id)); toast("서버에 올렸어요."); render();
  }

  // ================= 3. 어휘 =================
  function renderVocab() {
    const v = vocabStats(); const maxN = Math.max(150, ...v.cum.map((c) => c.n));
    const W = 560, x0 = 50, y = (n) => 140 - n / maxN * 120; const bw = Math.min(50, (W - x0 - 40) / Math.max(v.cum.length, 6) - 12);
    let ch = ""; [0, Math.round(maxN / 2), maxN].forEach((t) => { ch += '<line x1="' + x0 + '" y1="' + y(t) + '" x2="' + (W - 10) + '" y2="' + y(t) + '" stroke="#34343f"/><text x="8" y="' + (y(t) + 4) + '" fill="#9a9aa8">' + t + '</text>'; });
    v.cum.forEach((c, i) => { const x = x0 + 20 + i * (bw + 14), last = i === v.cum.length - 1; ch += '<rect x="' + x + '" y="' + y(c.n) + '" width="' + bw + '" height="' + (140 - y(c.n)) + '" fill="' + (last ? "#4da6ff" : "#5a5a70") + '"><title>' + esc(c.s.date + " " + c.s.topic + ": 누적 " + c.n) + '</title></rect><text x="' + (x + 2) + '" y="' + (y(c.n) - 6) + '" fill="#f2f2f5" font-size="12">' + c.n + '</text><text x="' + (x + 6) + '" y="160" fill="#9a9aa8">' + (i + 1) + '회</text>'; });
    const tot = v.lv.basic + v.lv.b1 + v.lv.b2 || 1, pc = (n) => Math.round(n / tot * 100);
    const stg = { "정착": "ok", "사용": "ok", "자발적": "k", "노출": "w" };
    return '<div class="g c2e">' +
      '<div class="card"><h3>' + NM + '가 말로 쓴 서로 다른 단어 (누적)</h3><div class="big">' + v.uniq + '<small> 단어</small></div><div class="sub" style="margin-bottom:6px">' + v.cum.length + '회 수업 발화에서 자동 집계' + (IS_TK ? ' · 3개월 목표 400' : "") + '</div>' +
        '<svg viewBox="0 0 ' + W + ' 170" width="100%" font-size="11" role="img" aria-label="누적 단어 수">' + ch + '</svg></div>' +
      '<div class="card"><h3>단어 정착 단계 <span class="tag b">핵심 지표</span></h3><div class="funnel">' +
        '<div class="fu"><div class="n">' + v.exposed + '</div><div class="t">노출<br>AI가 알려 줌</div></div>' +
        '<div class="fu"><div class="n">' + v.used + '</div><div class="t">사용<br>' + NM + '가 1번 이상 씀</div></div>' +
        '<div class="fu"><div class="n" style="color:var(--good)">' + v.settled + '</div><div class="t">정착<br>다른 날 2번 이상</div></div>' +
        '<div class="fu"><div class="n" style="color:var(--warn)">' + v.rate + '%</div><div class="t">활용률<br>사용 ÷ 노출</div></div></div>' +
        '<div class="small" style="margin-top:12px">1단계(' + LV1 + ') 목표: 노출 단어의 50% 이상을 실제로 사용, 월 20개 이상 정착</div>' + (ES ? "</div>" : 
        '<h3 style="margin-top:16px">수준별 분포 (' + NM + '가 쓴 단어 · 참고용 추정)</h3>' +
        '<div class="lvl"><div style="width:' + pc(v.lv.basic) + '%;background:#3a3a48">기초 ' + pc(v.lv.basic) + '%</div><div style="width:' + pc(v.lv.b1) + '%;background:#4a5f80">B1 ' + pc(v.lv.b1) + '%</div><div style="width:' + Math.max(pc(v.lv.b2), 6) + '%;background:#4da6ff">B2+ ' + pc(v.lv.b2) + '%</div></div>' +
        '<div class="small" style="margin-top:6px">B2+ 단어 비율 ' + pc(v.lv.b2) + '% → 3개월 목표 15%</div></div>') +
    '</div>' +
    (function () { const a = advancedStats(), c1 = a.filter((x) => x.level === ADV[1]).length, b2 = a.length - c1, last = sessions().slice(-1)[0], lastN = last ? a.filter((x) => x.dates.includes(last.date)).length : 0;
      return '<div class="card" style="margin-top:14px"><h3>' + NM + '가 실제로 말한 ' + ADV.join("·") + ' 표현 (누적) <span class="tag b">' + (IS_TK ? "최종 목표 C1" : "2단계 목표 " + esc(LV2)) + '</span></h3>' +
        '<div class="g c4" style="margin-bottom:10px"><div class="st"><b>' + a.length + '</b>누적 표현</div><div class="st"><b>' + b2 + '</b>' + ADV[0] + '</div><div class="st"><b style="color:#dcb8ff">' + c1 + '</b>' + ADV[1] + '</div><div class="st"><b>' + lastN + '</b>지난 수업</div></div>' +
        (a.length ? '<table><tr><th>표현</th><th>수준</th><th>쓴 횟수</th><th>마지막</th><th>출처</th></tr>' + a.slice(0, 40).map((x) => '<tr><td>' + esc(x.text) + (lvKo(x.text.toLowerCase()) ? ' <span class="small">' + esc(lvKo(x.text.toLowerCase())) + '</span>' : "") + '</td><td><span class="tag lvc-' + x.level.toLowerCase() + '">' + x.level + '</span></td><td>' + x.n + '회</td><td>' + x.last.slice(5).replace("-", "/") + '</td><td class="small">' + (x.src === "기록" ? "수업 기록" : "발화 자동") + '</td></tr>').join("") + '</table>' : '<div class="sub">아직 없어요.</div>') +
        '<div class="small" style="margin-top:8px">수업 기록의 advanced_used(코치가 뽑은 ' + NM + ' 표현)' + (ES ? "를 모아요" : "와 " + NM + " 발화에서 자동으로 찾은 B2·C1 단어를 합쳐요") + '. 다음 수업 지시문에 "다시 쓰게 유도"로 자동으로 들어가요.' + (IS_TK ? ' 목표: 수업마다 C1 표현 3개.' : "") + '</div></div>'; })() +
    '<div class="card" style="margin-top:14px"><h3>어휘 메모장 (' + v.list.length + '개)</h3><table><tr><th>단어</th><th>뜻</th><th>수준</th><th>처음 만난 곳</th><th>' + NM + ' 사용</th><th>단계</th></tr>' +
      v.list.slice().sort((a, b) => ["정착", "사용", "자발적", "노출"].indexOf(a.stage) - ["정착", "사용", "자발적", "노출"].indexOf(b.stage)).map((w) => '<tr><td>' + esc(w.word) + '</td><td>' + esc(w.ko) + '</td><td>' + esc(w.level) + '</td><td>' + esc(w.first.slice(5).replace("-", "/")) + ' · ' + esc(w.src) + '</td><td>' + w.uses.length + '회</td><td><span class="chip ' + stg[w.stage] + '">' + (w.stage === "자발적" ? "자발적 고급 단어" : w.stage === "노출" ? "노출만" : w.stage) + '</span></td></tr>').join("") +
    '</table></div>';
  }

  // ================= 4. 기사 점검 =================
  let selArt = null;
  function artBlock(a, ww, label) {
    return '<div class="sub">' + label + '</div><h2 style="margin:4px 0 6px">' + esc(a.title) + '</h2><div class="sub" style="margin-bottom:10px">' + esc(a.ko) + '</div>' +
      (a.img ? '<img class="neimg" src="' + esc(a.img) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : "") +
      (a.url ? '<a class="btn ghost sm" href="' + esc(a.url) + '" target="_blank" rel="noopener" style="display:inline-block;text-decoration:none;margin-bottom:10px">NE Times에서 기사 읽기 ↗</a>' : "") +
      (a.body.length ? a.body.map((p) => "<p>" + markWords(p, ww) + "</p>").join("") : '<div class="sub">아직 본문이 없어요.</div>');
  }
  function openArtModal(key) {
    const ds = String(key).includes("-") ? String(key) : null;
    const n = ds ? Math.floor(dayDiff(D.start, ds) / 7) + 1 : +key;
    const dm = ds && dayMain(ds);
    if (dm) {
      $("#artBody").innerHTML = '<div class="sub">' + esc(ds) + ' (' + WD[parse(ds).getDay()] + ') · ' + n + '주차</div>' + artBlock(dm, [], "오늘의 기사");
      $("#artModal").classList.add("on"); $("#artModal .card").scrollTop = 0; return;
    }
    const a = curArt(n), w = D.weeks[n - 1], ww = weekWords(n);
    $("#artBody").innerHTML = '<div class="sub">' + n + '주차 기사</div>' +
      (a ? '<h2 style="margin:4px 0 6px">' + esc(a.title) + '</h2><div class="sub" style="margin-bottom:10px">' + esc(a.ko) + '</div>' +
        (a.img ? '<img class="neimg" src="' + esc(a.img) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : "") +
        (a.url ? '<a class="btn ghost sm" href="' + esc(a.url) + '" target="_blank" rel="noopener" style="display:inline-block;text-decoration:none;margin-bottom:10px">NE Times에서 기사 읽기 ↗</a>' : "") +
        (a.body.length ? a.body.map((p) => "<p>" + markWords(p, ww) + "</p>").join("") : '<div class="sub">아직 본문이 없어요. <b>기사 점검</b> 탭에서 본문을 붙여 넣으면 여기서 전문을 볼 수 있어요.</div>')
        : '<h2 style="margin:4px 0">' + esc(w.topic) + '</h2><div class="sub">' + esc(w.ko) + ' · 아직 기사를 넣지 않았어요. <b>기사 점검</b> 탭에서 NE Times 기사를 넣어 주세요.</div>');
    $("#artModal").classList.add("on");
  }
  let neWeek = null;
  function neForm() {
    const n = neWeek || weekNo, ne = neArt(n) || { title: "", url: "", edition: "", words: "", body: "" };
    return '<div class="card" style="margin-bottom:14px"><h3>NE Times 기사 넣기 <select class="sel-s" id="neWeek">' +
      D.weeks.map((w) => '<option value="' + w.n + '"' + (w.n === n ? " selected" : "") + '>' + w.n + '주차' + (neArt(w.n) ? " ✓ " + esc(neArt(w.n).title) : "") + '</option>').join("") + '</select></h3>' +
      '<div class="neform">' +
        '<label class="small">제목<input type="text" id="neTitle" value="' + esc(ne.title) + '" placeholder="White Lies"></label>' +
        '<label class="small">링크<input type="text" id="neUrl" value="' + esc(ne.url) + '" placeholder="https://www.netimes.co.kr/pages/Kids/reading.asp?seq=..."></label>' +
        '<label class="small">판·분야·레벨 (선택)<input type="text" id="neEd" value="' + esc(ne.edition || "") + '" placeholder="NE Times KIDS · Debate · LEVEL 3"></label>' +
        '<label class="small">대표 이미지 주소 (선택 · 기사 사진에서 길게 눌러 "이미지 주소 복사")<input type="text" id="neImg" value="' + esc(ne.img || "") + '" placeholder="https://…jpg"></label>' +
        '<label class="small">핵심 단어 (선택, 쉼표로 · 뜻은 =로)<input type="text" id="neWords" value="' + esc(ne.words || "") + '" placeholder="honest=정직한, hurt=상처 주다, kind=친절한"></label>' +
        '<label class="small">본문 붙여넣기 (선택 · 구독 계정에서 복사)<textarea id="neBody" style="min-height:140px">' + esc(ne.body || "") + '</textarea></label>' +
      '</div><div id="neMsg" class="small" style="margin:6px 0;color:var(--warn)"></div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn sm" id="neSave">저장</button></div>' +
      '<div class="small" style="margin-top:6px">본문이 없으면 Claude가 TK에게 먼저 기사 내용을 설명하게 하고 토론해요. 단어를 비워 두면 Claude가 기사에서 골라요.</div></div>';
  }
  async function saveNeForm() {
    const n = +$("#neWeek").value, title = $("#neTitle").value.trim(), url = $("#neUrl").value.trim();
    if (!title || !/^https?:\/\//.test(url)) { $("#neMsg").textContent = "제목과 링크(https://…)를 넣어 주세요."; return; }
    const obj = { title: title.slice(0, 120), url: url.slice(0, 400), edition: $("#neEd").value.trim().slice(0, 80), img: /^https?:\/\//.test($("#neImg").value.trim()) ? $("#neImg").value.trim().slice(0, 600) : "", words: $("#neWords").value.trim().slice(0, 400), body: $("#neBody").value.trim().slice(0, 20000), added: TODAY };
    $("#neMsg").textContent = "저장 중…";
    const res = await saveNe(n, obj);
    if (!res.ok) { $("#neMsg").textContent = res.why; return; }
    neWeek = n; toast(n + "주차 기사를 저장했어요."); render();
  }
  let selDay = null;
  const wcheck = () => store.get(K("wcheck"), {});
  function studyCard(a, ds, plan) {
    const fi = focusInfo(), isT = ds === TODAY, md = ds.slice(5).replace("-", "/");
    if (!a) return '<div class="card"><h3>' + md + ' 공부 포인트</h3><div class="sub">이날은 아직 기사를 고르기 전이에요.</div></div>';
    const li = (h, body) => '<div class="sp"><b>' + h + '</b>' + body + '</div>';
    return '<div class="card"><h3>' + (isT ? "오늘의 공부 포인트" : md + " 공부 포인트") + ' <span class="tag b">' + esc(a.title) + '</span></h3>' +
      (plan.hasBody ? "" : '<div class="small" style="margin-bottom:8px;color:var(--warn)">본문이 없어 단어·문장은 Claude가 기사에서 골라요.</div>') +
      li("① 키워드 목표", '<div>핵심 단어 <b>' + plan.core.length + '개</b>를 토론에서 TK가 직접 말하기 · 연결어 <b>2번 이상</b> · 해결책을 <b>스스로</b> 말하기</div>') +
      li("② 핵심 단어 (꼭 써 보기)", '<div class="chips">' + (plan.core.length ? plan.core.map((c) => '<span class="chip lvc-' + (c.lv || "b2").toLowerCase() + '">' + esc(c.w) + (c.ko ? ' <i>' + esc(c.ko) + '</i>' : "") + (c.lv ? ' <sup>' + c.lv + '</sup>' : "") + '</span>').join("") : '<span class="sub">Claude가 기사에서 3개 골라요</span>') + '</div>') +
      (plan.use.length ? li("③ 말할 때 써 볼 단어 (B1)", '<div class="chips">' + plan.use.map((w) => '<span class="chip lvc-b1">' + esc(w) + (lvKo(w) ? ' <i>' + esc(lvKo(w)) + '</i>' : "") + '</span>').join("") + '</div>') : "") +
      (plan.keySents.length ? li("④ 익힐 문장 (소리 내어 따라 말하기)", plan.keySents.map((x) => '<div class="ks">“' + markLevels(x) + '”</div>').join("")) : "") +
      li("⑤ 확장 · 바꿔 말하기", (plan.ups.length ? plan.ups.map(([k, v]) => '<div>' + esc(k) + ' → <b>' + esc(v.join(" / ")) + '</b></div>').join("") : "") +
        '<div class="small" style="margin-top:4px">연결어: ' + CONNECT.join(" · ") + '</div><div class="small">문장 틀: ' + FRAMES.map(esc).join(" / ") + '</div>') +
      li("⑥ 토론 질문", '<div>' + esc(plan.q) + '</div><div class="small">→ 반대 입장: Some people disagree. What would they say? → 해결책: What is a fair solution?</div>') +
      li("⑦ 이번 수업 중점", '<div>이번 달: <b>' + esc(fi.m.focus) + '</b> · 지난 수업 가장 낮은 영역: <b>' + esc(fi.weak.name) + '</b>' + (fi.score != null ? ' (최근 ' + fi.score + '점)' : "") + '</div><div class="small">' + esc(fi.why) + '</div>' +
        (pastWords().length ? '<div class="small">지난 단어 다시 쓰기: ' + pastWords().map(esc).join(", ") + '</div>' : "")) +
      li("⑧ 말하기 전환 10분 (이해 → 말하기)", '<div class="small" style="color:var(--txt)">① 리텔링 1분: 기사 안 보고 다시 말하기<br>② 섀도잉: 위 ④ 익힐 문장을 코치를 따라 바로 말하기<br>③ 업그레이드 리텔링 1분: 위 ② 핵심 단어와 B2·C1 표현을 넣어 다시 말하기</div>' +
        (advancedStats().length ? '<div class="small">지난번 쓴 B2·C1 표현 다시 쓰기: ' + advancedStats().slice(0, 6).map((x) => esc(x.text)).join(", ") + '</div>' : "")) +
      (briefOf(ds, a) ? (() => { const b = briefOf(ds, a); return li("⑨ C1 브리핑 (기사 단계에서 코치가 1~2분 들려줌)", '<div class="small" style="color:var(--txt)">질문: ' + esc(b.question) + '</div><div class="chips" style="margin-top:4px">' + b.expr.map((e) => '<span class="chip lvc-c1">' + esc(e.en) + ' <i>' + esc(e.ko) + '</i></span>').join("") + '</div>' +
        '<div class="small" style="margin-top:4px">문장 틀: ' + b.frames.map(esc).join(" / ") + '</div><div class="small">심화: ' + esc(b.deep) + '</div><div class="small">전체 브리핑은 위 기사 전문 아래에 있어요.</div>'); })() : "") +
      '<div class="small" style="margin-top:8px">이 내용은 <b>토론 시작</b>을 누르면 Claude 지시문에 함께 들어가요' + (isT ? "" : " (오늘 기사 기준)") + '.</div></div>';
  }
  // ---------- 프로필용 '기사 점검' (Claude가 수준에 맞춰 쓴 날짜별 기사 → 부모가 읽고 승인) ----------
  function renderArticlesP() {
    const pick = selArt || weekNo, days = weekDates(pick), md = (x) => x.slice(5).replace("-", "/");
    const ds = selDay && days.includes(selDay) ? selDay : days.includes(TODAY) ? TODAY : days[0];
    const a = dayMain(ds), plan = studyPlan(a), fi = focusInfo();
    const dayChips = days.map((x) => { const m = dayMain(x); return '<button class="chip daypick' + (x === ds ? " k" : "") + (m ? "" : " off") + '" data-day-pick="' + x + '">' + md(x) + ' ' + WD[parse(x).getDay()] + (x === TODAY ? " ●" : "") + (m ? (m.approved ? " ✓" : "") + ' · ' + esc(m.title.length > 22 ? m.title.slice(0, 21) + "…" : m.title) : " · 기사 없음") + '</button>'; }).join("");
    const li = (h, body) => '<div class="sp"><b>' + h + '</b>' + body + '</div>';
    const full = '<div class="card" id="artTop" style="margin-bottom:14px"><h3>' + pick + '주차 · ' + md(ds) + ' (' + WD[parse(ds).getDay()] + ') ' + LB.art + ' 전문' +
        (ES ? "" : ' <span class="lvlegend"><span class="kw lv-b1">B1</span> <span class="kw lv-b2">B2</span> <span class="kw lv-c1">C1</span></span>') + '</h3>' +
      '<div class="chips" style="margin-bottom:12px">' + dayChips + '</div>' +
      (a ? '<h2 style="margin:4px 0 6px">' + esc(a.title) + '</h2><div class="sub" style="margin-bottom:10px">' + esc(a.ko) + ' · ' + a.body.join(" ").split(/\s+/).length + '단어' + (a.ep ? ' · 교재 ' + esc(window.PX.epLabel(a.ep)) : "") + (ES ? "" : ' · B1 ' + plan.cnt.B1 + ' · B2 ' + plan.cnt.B2 + ' · C1 ' + plan.cnt.C1 + '개') + '</div>' +
          '<div class="article">' + a.body.map((p) => '<p style="font-size:15px">' + artText(p) + '</p>').join("") + '</div>' +
          (plan.core.length ? li(LB.word, '<div class="chips">' + plan.core.map((c) => '<span class="chip ' + (c.lv ? "lvc-" + c.lv.toLowerCase() : "k") + '">' + esc(c.w) + (c.ko ? ' <i>' + esc(c.ko) + '</i>' : "") + '</span>').join("") + '</div>') : "") +
          (plan.q ? li(LB.q, '<div>' + esc(plan.q) + '</div>') : "") +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center">' +
            (a.approved ? '<span class="tag ok">승인됨 · ' + esc(md(a.approved)) + '</span><button class="btn ghost sm" data-unapprove="' + ds + '">승인 취소</button>'
              : '<button class="btn g sm" data-approve="' + ds + '">✓ 이 기사 승인</button>') +
            '<button class="btn ghost sm" data-revise="' + esc(NM + " " + P.langKo + " " + md(ds)) + '">수정 요청 문구 복사</button></div>' +
          '<div class="small" style="margin-top:6px">승인 전이어도 수업은 할 수 있지만, 수업 전에 읽어 보고 승인해 주세요. 고칠 게 있으면 <b>수정 요청 문구 복사</b> → 프로젝트 채팅에 붙여 넣고 고칠 내용을 적어 주세요.</div>'
        : '<div class="sub">이날 기사는 아직 없어요. 기사는 Claude가 ' + esc((CFG.article || {}).sub || "") + ' (' + esc((CFG.article || {}).words || "") + ')로 미리 써서 넣어요. 프로젝트 채팅에서 "' + esc(NM + " " + P.langKo) + ' 다음 주 기사 써 줘"라고 요청하세요. 기사가 없는 날은 코치가 주제를 정해 짧은 이야기를 만들어 수업해요.</div>') +
      '</div>';
    const study = '<div class="card"><h3>' + (ds === TODAY ? "오늘의 공부 포인트" : md(ds) + " 공부 포인트") + '</h3>' +
      li("① 목표", '<div>' + esc(LB.goal) + '</div>') +
      (plan.keySents.length ? li("② 익힐 문장 (소리 내어 따라 말하기)", plan.keySents.map((x) => '<div class="ks">“' + artText(x) + '”</div>').join("")) : "") +
      li("③ 연결어 · 문장 틀", '<div class="small" style="color:var(--txt)">' + CONNECT.map(esc).join(" · ") + '</div><div class="small">' + FRAMES.map(esc).join(" / ") + '</div>') +
      li("④ 수업 단계", STEPS.map((s) => '<div class="small" style="color:var(--txt)"><b>' + esc(s.name) + ' ' + s.min + '분</b> · ' + esc(s.how) + '</div>').join("")) +
      li("⑤ 이번 수업 중점", '<div>이번 달: <b>' + esc(fi.m.focus) + '</b> · 지난 수업 가장 낮은 영역: <b>' + esc(fi.weak.name) + '</b>' + (fi.score != null ? ' (최근 ' + fi.score + '점)' : "") + '</div><div class="small">' + esc(fi.why) + '</div>') +
      '<div class="small" style="margin-top:8px">이 내용은 <b>수업 시작</b>을 누르면 Claude 지시문에 함께 들어가요' + (ds === TODAY ? "" : " (오늘 기사 기준)") + '.</div></div>';
    const list = '<div class="card"><h3>12주 기사 목록 (부모용)</h3><table><tr><th>주</th><th>기사</th><th>상태</th></tr>' +
      D.weeks.map((x) => {
        const dd = weekDates(x.n), arts = dd.map(dayMain).filter(Boolean), ok = arts.filter((y) => y.approved).length;
        return '<tr class="' + (x.n === pick ? "sel" : "") + '" data-art="' + x.n + '" style="cursor:pointer"><td>' + x.n + (x.n === weekNo ? " ●" : "") + '</td><td>' + (arts.length ? esc(arts[0].title) + (arts.length > 1 ? ' <span class="sub">외 ' + (arts.length - 1) + '개</span>' : "") : '<span class="sub">기사 쓰기 전</span>') + '<div class="small">' + md(dd[0]) + ' ~ ' + md(dd[6]) + '</div></td>' +
          '<td><span class="chip ' + (arts.length >= 7 ? "ok" : arts.length ? "w" : "") + '">' + arts.length + '/7일</span>' + (arts.length ? ' <span class="chip ' + (ok === arts.length ? "ok" : "w") + '">승인 ' + ok + '</span>' : "") + '</td></tr>';
      }).join("") + '</table><div class="small" style="margin-top:10px">● 이번 주 · 주를 누르면 위에 그 주 기사가 떠요. 기사는 1주 앞까지 미리 써 둬요.</div></div>';
    return full + '<div class="g c2c">' + list + study + '</div>';
  }

  function renderArticles() {
    if (!IS_TK) return renderArticlesP();
    const pick = selArt || weekNo, days = weekDates(pick);
    const ds = selDay && days.includes(selDay) ? selDay : days.includes(TODAY) ? TODAY : days[0];
    const a = dayMain(ds) || curArt(pick), plan = studyPlan(a), wc = wcheck(), md = (x) => x.slice(5).replace("-", "/");
    const dayChips = days.map((x) => { const m = dayMain(x); return '<button class="chip daypick' + (x === ds ? " k" : "") + (m ? "" : " off") + '" data-day-pick="' + x + '">' + md(x) + ' ' + WD[parse(x).getDay()] + (x === TODAY ? " ●" : "") + (m ? ' · ' + esc(m.title.length > 22 ? m.title.slice(0, 21) + "…" : m.title) + (m.body.length ? "" : " ⚠") : " · 기사 없음") + '</button>'; }).join("");
    const wordChecks = ["C1", "B2", "B1"].map((l) => { const ws = plan.order.filter((w) => plan.found[w] === l); return ws.length ? '<div class="wrow"><span class="tag lvc-' + l.toLowerCase() + '">' + l + ' ' + ws.length + '</span> ' + ws.map((w) => '<span class="chip wck' + (wc[w] ? " on" : "") + '" data-wcheck="' + esc(w) + '">' + (wc[w] ? "☑" : "☐") + ' ' + esc(w) + (lvKo(w) ? ' <i>' + esc(lvKo(w)) + '</i>' : "") + '</span>').join("") + '</div>' : ""; }).join("");
    const full = '<div class="card" id="artTop" style="margin-bottom:14px"><h3>' + pick + '주차 · ' + md(ds) + ' (' + WD[parse(ds).getDay()] + ') 기사 전문 ' +
        '<span class="lvlegend"><span class="kw lv-b1">B1</span> <span class="kw lv-b2">B2</span> <span class="kw lv-c1">C1</span></span></h3>' +
      '<div class="chips" style="margin-bottom:12px">' + dayChips + '</div>' +
      (a ? '<h2 style="margin:4px 0 6px">' + esc(a.title) + '</h2><div class="sub" style="margin-bottom:10px">' + esc(a.ko) + ' · B1 ' + plan.cnt.B1 + ' · B2 ' + plan.cnt.B2 + ' · C1 ' + plan.cnt.C1 + '개</div>' +
          (a.img ? '<img class="neimg" src="' + esc(a.img) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : "") +
          (a.url ? '<a class="btn ghost sm" href="' + esc(a.url) + '" target="_blank" rel="noopener" style="display:inline-block;text-decoration:none;margin-bottom:10px">NE Times에서 기사 읽기 ↗</a>' : "") +
          (a.body.length ? '<div class="article">' + a.body.map((p) => '<p style="font-size:15px">' + markLevels(p) + '</p>').join("") + '</div>' : '<div class="sub">아직 본문이 없어요. 아래 <b>NE Times 기사 넣기</b>에서 본문을 붙여 넣어 주세요.</div>') +
          (wordChecks ? '<h3 style="margin-top:14px">B1 · B2 단어 체크 <span class="small">(눌러서 익힌 단어 표시 · 이 기기에 저장)</span></h3>' + wordChecks : "") +
          (briefOf(ds, a) ? '<h3 style="margin-top:16px">C1 브리핑 <span class="tag lvc-c1">C1</span> <span class="small">(같은 주제를 C1 수준으로 새로 쓴 자료 · 기사 원문과 별개)</span></h3>' + briefHtml(briefOf(ds, a)) : "") +
          ""
        : '<div class="sub">이날은 아직 기사를 고르기 전이에요. 아래 <b>NE Times 기사 넣기</b>에서 넣거나 Claude에게 "' + pick + '주차 기사 골라 줘"라고 말해 주세요.</div>') +
      '<div class="small" style="margin-top:10px">단어 수준은 CEFR 기준 근사 목록(Oxford 3000/5000 · English Vocabulary Profile 참고)으로 자동 표시해요. 단어를 누르면 뜻이 보여요. 참고용이에요.</div></div>';
    const list = '<div class="card"><h3>12주 기사 목록 (부모용)</h3><table><tr><th>주</th><th>기사 (NE Times)</th><th>상태</th></tr>' +
      D.weeks.map((x) => {
        const dd = weekDates(x.n), first = dd.map(dayMain).find(Boolean), w = neArt(x.n), cnt = weekReady(x.n), l = stLabel(x.n);
        const title = first ? esc(first.title) + (cnt > 1 ? ' <span class="sub">외 ' + (cnt - 1) + '개</span>' : "") : w ? esc(w.title) : '<span class="sub">기사 고르기 전</span>';
        return '<tr class="' + (x.n === pick ? "sel" : "") + '" data-art="' + x.n + '" style="cursor:pointer"><td>' + x.n + (x.n === weekNo ? " ●" : "") + '</td><td>' + title + '<div class="small">' + md(dd[0]) + ' ~ ' + md(dd[6]) + ([4, 8, 12].includes(x.n) ? ' · <span class="tag">점검</span>' : "") + '</div></td><td><span class="chip ' + l[1] + '">' + esc(l[0]) + '</span></td></tr>';
      }).join("") +
      '</table><div class="small" style="margin-top:10px">● 이번 주 · 주를 누르면 위에 그 주 기사 전문이 떠요. 기사는 2주 앞까지 미리 골라 둬요.</div></div>';
    return full + '<div class="g c2c">' + list + studyCard(a, ds, plan) + '</div>' +
      '<details class="card" style="margin-top:14px"' + (neWeek ? " open" : "") + '><summary style="cursor:pointer"><b>NE Times 기사 넣기 · 수정</b> <span class="small">(주차별 기본 기사)</span></summary><div style="margin-top:10px">' + neForm() + '</div></details>';
  }

  // ================= 5. 채점 근거 · 커리큘럼 =================
  // ---------- 프로필용 '채점 근거·커리큘럼' (+ 진단 결과 · 한 달마다 재진단) ----------
  function renderRubricP() {
    const last = sessions().slice(-1)[0], dg = R.diag, row = (k, v) => '<tr><th style="width:110px">' + k + '</th><td>' + v + '</td></tr>';
    const lst = (t, a) => a && a.length ? '<div class="sp"><b>' + t + '</b>' + a.map((x) => '<div class="ks">· ' + esc(x) + '</div>').join("") + '</div>' : "";
    const goal = '<div class="card" style="margin-bottom:14px;border-color:var(--acc)"><h3>목표 <span class="tag b">' + esc(NM + " " + P.langKo) + '</span></h3>' +
      '<div>' + esc(NM) + (P.age ? " (" + P.age + "살)" : P.born ? " (" + P.born + "년생)" : "") + ' · ' + esc(P.note || "") + '</div>' +
      '<div style="margin-top:4px"><b>' + esc(CFG.goalText || "이해하는 만큼 입으로 말하기.") + '</b> 단계 — 지금 ' + esc(dg ? dg.levels.speak : CFG.lv0) + ' → 1단계 ' + esc(LV1) + ' (75점) → 2단계 ' + esc(LV2) + ' (90점)' +
      (dg && dg.steps && dg.steps.length ? ' · 진단에서 정한 단계: ' + dg.steps.map((s) => esc(s.level) + (s.by ? " (" + esc(s.by) + ")" : "")).join(" → ") : "") + '</div>' +
      '<div class="small" style="margin-top:4px">' + esc(P.schedule || "") + ' · 시작 ' + esc(D.start) + ' · ' + (CFG.areas ? '채점은 5영역 × 20점이고, 영역 이름과 기준은 이 프로필 목표(' + esc(D.rubric.map((x) => x.name).join(" · ")) + ')에 맞췄어요.' : '채점 구조(5영역 × 20점)는 TK 영어와 같고, 기준 문구와 점수 구간만 이 프로필 목표에 맞췄어요.') + '</div></div>';
    const prof = '<div class="card"><h3>진단 결과' + (dg ? ' · ' + esc(dg.date) : "") + '</h3>' + (dg ? '<table>' +
        row("현재 수준", "듣기 " + esc(dg.levels.listen) + " · 읽기 " + esc(dg.levels.read) + " · 말하기 <b>" + esc(dg.levels.speak) + "</b>") +
        row("말하기 세부", "어휘 " + esc(dg.speak_detail.range) + " · 정확성 " + esc(dg.speak_detail.accuracy) + " · 유창성 " + esc(dg.speak_detail.fluency) + " · 논리 " + esc(dg.speak_detail.coherence) + " · 상호작용 " + esc(dg.speak_detail.interaction)) + '</table>' +
        (dg.report.summary ? '<div style="font-size:15px;margin:8px 0"><b>' + esc(dg.report.summary) + '</b></div>' : "") +
        (dg.steps.length ? '<div class="sp"><b>단계별 목표' + (CFG.goalLine ? ' (진단 당시 기준 · 참고)' : '') + '</b>' + dg.steps.map((s) => '<div class="ks">· ' + esc(s.level) + (s.by ? " (" + esc(s.by) + "까지)" : "") + (s.focus ? ": " + esc(s.focus) : "") + '</div>').join("") + '</div>' : "") +
        lst("잘한 점", dg.report.strengths) + lst("부족한 점", dg.report.weaknesses) +
        '<details><summary class="small" style="cursor:pointer">판단 근거 · 발화 보기</summary>' + lst("판단 근거", dg.evidence) + lst("발화 (그대로)", dg.utterances) + '</details>'
      : '<div class="sub">아직 진단 전이에요. 오른쪽에서 진단 수업을 먼저 해 주세요.</div>') + '</div>';
    const re = dg ? ymd(new Date(parse(dg.date).getTime() + 30 * 86400000)) : "";
    const diagCard = '<div class="card"><h3>' + (dg ? "다시 진단하기 (한 달마다)" : "첫 수업 · 수준 진단 (" + MIN + "분)") + '</h3>' +
      '<div style="font-size:15px;line-height:1.7">진단 15분 → 그 수준에 맞춘 맛보기 수업 ' + (MIN - 20) + '분 → 마무리 5분이에요. ' + (ES ? "코치는 스페인어로 말하고, 막힐 때만 짧은 영어 설명을 써요." : "코치는 영어로만 말해요.") + '</div>' +
      (dg ? '<div class="small" style="margin-top:6px;color:' + (TODAY >= re ? "var(--warn)" : "var(--sub)") + '">' + (TODAY >= re ? "지금 다시 진단할 때예요." : re + "부터 다시 진단해요.") + ' 결과가 바뀌면 단계 목표와 지시문이 새 결과로 바뀌어요.</div>' : "") +
      '<button class="btn' + (dg ? " ghost" : "") + '" id="dgStart" style="margin-top:14px;width:100%">▶ 진단 수업 시작 (지시문 복사 → Claude)</button>' +
      '<button class="btn ghost" id="openRec" style="margin-top:8px;width:100%">📋 진단 끝: 기록 붙여넣고 저장</button></div>';
    return goal + '<div class="g c2e" style="margin-bottom:14px">' + prof + diagCard + '</div>' +
      '<div class="card"><h3>100점 채점표 — 5개 영역 × 20점 <span class="tag b">1단계 ' + esc(LV1) + ' = 75점 이상 · 모든 영역 15점 이상</span> <span class="tag">2단계 ' + esc(LV2) + ' = 90점 이상</span></h3>' +
      '<div style="overflow-x:auto"><table><tr><th style="width:110px">영역 (20점)</th><th>1단계 ' + esc(LV1) + ' 기준</th><th>세부 항목과 배점</th><th style="width:170px">측정 목표</th><th style="width:220px">2단계 ' + esc(LV2) + ' 기준</th><th style="width:60px">' + esc(NM) + ' 현재</th></tr>' +
      D.rubric.map((r) => { const v = last ? areaSum(last, r.key) : "-"; return '<tr><td><b>' + r.name + '</b></td><td>' + esc(r.b2) + '</td><td>' + r.items.map((i) => esc(i[0]) + " " + i[1]).join(" · ") + (r.bonus ? ' <span class="tag ok">가점 영역</span>' : "") + '</td><td>' + esc(r.target) + '</td><td>' + esc(r.c1 || "") + '</td><td style="' + (v < 15 ? "color:var(--warn)" : "") + '">' + v + '</td></tr>'; }).join("") +
      '</table></div><div class="small" style="margin-top:8px">기준은 진단 결과(약점·단계별 목표)에서 정했어요. 점수 구간: ' + D.bands.map((b, i) => b[0] + (D.bands[i + 1] ? "~" + (D.bands[i + 1][0] - 1) : "+") + " " + b[1]).join(" · ") + '. 4주 점검 때 실제 기록을 보고 조정해요.</div></div>' +
      '<div class="card" style="margin-top:14px"><h3>커리큘럼 편성 (약한 영역부터) · 지금 ' + weekNo + '주차</h3><table><tr><th>기간</th><th>집중 영역</th><th>핵심 활동</th><th>목표 점수</th></tr>' +
        D.months.map((m, i) => '<tr class="' + (i + 1 === monthNo ? "sel" : "") + '"><td>' + esc(m.name) + '</td><td>' + esc(m.focus) + '</td><td>' + esc(m.act) + '</td><td>' + m.target + (i === 2 ? " (" + esc(LV1) + ")" : "") + '</td></tr>').join("") +
        '</table><h3 style="margin-top:14px">매일 ' + MIN + '분 수업 단계</h3>' + STEPS.map((s) => '<div class="small" style="color:var(--txt);margin:3px 0"><b>' + esc(s.name) + ' ' + s.min + '분</b> · ' + esc(s.how) + '</div>').join("") + '</div>';
  }

  function renderRubric() {
    if (!IS_TK) return renderRubricP();
    const last = sessions().slice(-1)[0];
    return '<div class="card" style="margin-bottom:14px;border-color:var(--acc)"><h3>프로젝트 목표 <span class="tag b">최종: 말하기 C1</span></h3>' +
        '<div>TK(10살)는 독해·읽기·듣기가 <b>C1</b>, 말하기는 <b>B1</b>이에요. 부모가 한국인이라 집에서 영어로 말할 기회가 적어 말하기가 뒤처져 있어요.</div>' +
        '<div style="margin-top:4px"><b>목표: 이해하는 C1 영어를 말하기도 C1까지.</b> 단계 — 지금 B1 → 1단계 B2 (75점, 이번 3개월) → 최종 C1 (90점)</div></div>' +
      '<div class="card"><h3>100점 채점표 — 근거: CEFR 말하기 질적 기준 5개 영역 <span class="tag b">B2 진입 = 75점 이상 · 모든 영역 15점 이상</span> <span class="tag">최종 C1 = 90점 이상</span></h3>' +
      '<div style="overflow-x:auto"><table><tr><th style="width:110px">영역 (20점)</th><th>CEFR B2 기준 (요약)</th><th>세부 항목과 배점</th><th style="width:170px">B2 측정 목표</th><th style="width:220px">C1 기준 (최종 목표)</th><th style="width:60px">TK 현재</th></tr>' +
      D.rubric.map((r) => { const v = last ? areaSum(last, r.key) : "-"; return '<tr><td><b>' + r.name + '</b></td><td>' + r.b2 + '</td><td>' + r.items.map((i) => i[0] + " " + i[1]).join(" · ") + (r.bonus ? ' <span class="tag ok">가점 영역</span>' : "") + '</td><td>' + r.target + '</td><td>' + esc(r.c1 || "") + '</td><td style="' + (v < 15 ? "color:var(--warn)" : "") + '">' + v + '</td></tr>'; }).join("") +
      '</table></div><div class="small" style="margin-top:8px">B2 기준 문구는 CEFR(유럽 공통 참조 기준) 말하기 질적 기준을 요약한 것이고, 측정 목표의 숫자는 그 기준을 수업에서 잴 수 있게 정한 운영 기준이에요. 4주 점검 때 TK의 실제 기록을 보고 조정해요. 점수 구간: ~59 B1 · 60~74 B1 상단 · 75~89 B2 · 90+ C1.</div></div>' +
    '<div class="g c2d" style="margin-top:14px">' +
      '<div class="card"><h3>근거에 맞춘 커리큘럼 편성 (약한 영역부터) · 지금 ' + weekNo + '주차</h3><table><tr><th>기간</th><th>집중 영역</th><th>핵심 활동</th><th>목표 점수</th></tr>' +
        D.months.map((m, i) => '<tr class="' + (i + 1 === monthNo ? "sel" : "") + '"><td>' + m.name + '</td><td>' + m.focus + '</td><td>' + m.act + '</td><td>' + m.target + (i === 2 ? " (B2)" : "") + '</td></tr>').join("") +
        '</table><h3 style="margin-top:14px">12주 기사 (NE Times)</h3><div class="chips">' + D.weeks.map((w) => { const f = weekDates(w.n).map(dayMain).find(Boolean), c = weekReady(w.n), ne = neArt(w.n); return '<span class="chip ' + (w.n === weekNo ? "k" : "") + '" data-art-go="' + w.n + '" style="cursor:pointer" title="' + w.n + '주차 기사 보기">' + w.n + '. ' + (f ? esc(f.title) + (c > 1 ? " 외 " + (c - 1) + "개" : "") : ne ? esc(ne.title) : "기사 고르기 전") + '</span>'; }).join("") + '</div></div>' +
      '<div class="card"><h3>점검 → 재반영 순환</h3>' +
        '<svg viewBox="0 0 440 190" width="100%" font-size="12" role="img" aria-label="점검 재반영 순환"><defs><marker id="ar" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8z" fill="#9a9aa8"/></marker></defs>' +
        '<g fill="#2c2c36" stroke="#34343f"><rect x="10" y="20" width="120" height="44" rx="10"/><rect x="160" y="20" width="120" height="44" rx="10"/><rect x="310" y="20" width="120" height="44" rx="10"/><rect x="310" y="120" width="120" height="44" rx="10"/><rect x="160" y="120" width="120" height="44" rx="10" fill="rgba(77,166,255,.18)" stroke="#4da6ff"/></g>' +
        '<g fill="#f2f2f5" text-anchor="middle"><text x="70" y="47">① 수업 · 녹음</text><text x="220" y="47">② 텍스트화</text><text x="370" y="47">③ 100점 채점</text><text x="370" y="147">④ 주간 · 4주 점검</text><text x="220" y="140">⑤ 다음 주 편성</text><text x="220" y="156" fill="#8cc6ff" font-size="11">약한 영역 +5분</text></g>' +
        '<g stroke="#9a9aa8" marker-end="url(#ar)"><line x1="130" y1="42" x2="156" y2="42"/><line x1="280" y1="42" x2="306" y2="42"/><line x1="370" y1="64" x2="370" y2="116"/><line x1="310" y1="142" x2="284" y2="142"/><path d="M160,142 H70 V68" fill="none"/></g></svg>' +
        '<div class="small">4주 점검(4·8·12주차)에서 목표에 못 미친 영역은 다음 달에도 집중 영역으로 남겨요. 매 수업 뒤에는 가장 낮은 영역이 다음 토론 지시문에 자동으로 들어가요.</div></div>' +
    '</div>';
  }

  // ================= 라우팅 · 이벤트 =================
  const route = () => (location.hash.slice(1) || "today");
  function render() {
    const r = route(); document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === r));
    if (r === "save") { location.replace("#history"); openRecModal(); return; }
    $("#view").innerHTML = ({ today: IS_TK ? renderToday : renderTodayP, growth: renderGrowth, history: renderHistory, vocab: renderVocab, articles: renderArticles, rubric: renderRubric }[r] || (IS_TK ? renderToday : renderTodayP))();
    const sync = $("#sync"); if (sync) { sync.textContent = R.msg; sync.className = "sync" + (R.on ? " on" : ""); }
  }
  $("#tabs").addEventListener("click", (e) => { const b = e.target.closest(".tab"); if (b) location.hash = b.dataset.tab; });
  window.addEventListener("hashchange", render);

  document.addEventListener("click", async (e) => {
    const t = e.target;
    const kw = t.closest(".kw"); if (kw) { document.querySelectorAll(".kw[data-show]").forEach((x) => x !== kw && x.removeAttribute("data-show")); kw.toggleAttribute("data-show"); return; }
    if (t.closest("#startDebate") || t.closest("#startDebateTop")) {
      lastPrompt = buildPrompt(); const ok = await copy(lastPrompt);
      if (IS_MOBILE) {
        // 폰: 새 창(window.open) 대신 직접 누르는 링크로 Claude 앱을 열어야 앱으로 바로 넘어감
        $("#goModal").classList.add("on");
        if (!ok) toast("복사가 안 됐어요. '다시 복사'를 눌러 주세요.");
      } else {
        window.open("https://claude.ai/new", "_blank", "noopener");
        toast(ok ? "지시문을 복사했어요. Claude 창에 붙여 넣고(Ctrl+V) 음파 아이콘을 누르세요." : "복사가 안 됐어요. 다시 눌러 주세요.");
      }
      if (T.step === 0) { markDone(0); T.step = 1; T.left = STEPS[1].min * 60; }
      play(true);
      return;
    }
    if (t.closest("#dgStart")) { lastPrompt = window.PX.buildDiag(); const ok = await copy(lastPrompt); if (IS_MOBILE) { $("#goModal").classList.add("on"); if (!ok) toast("복사가 안 됐어요. '다시 복사'를 눌러 주세요."); } else { window.open("https://claude.ai/new", "_blank", "noopener"); toast(ok ? "진단 지시문을 복사했어요. Claude 창에 붙여 넣고(Ctrl+V) 음파 아이콘을 누르세요." : "복사가 안 됐어요. 다시 눌러 주세요."); } return; }
    if (t.closest("#goCopy")) { const ok = await copy(lastPrompt || buildPrompt()); toast(ok ? "다시 복사했어요." : "복사 실패"); return; }
    if (t.closest("#goClose") || t.closest("#goClaude")) { $("#goModal").classList.remove("on"); return; }
    if (t.closest("#playPause")) { play(!T.run); return; }
    if (t.closest("#tReset")) { if (!confirm("처음부터 다시 할까요? 오늘 완료 표시가 지워지고 1단계로 돌아가요.")) return; T.run = false; clearInterval(T.iv); store.set(progKey, []); T.step = 0; T.left = STEPS[0].min * 60; render(); toast("1단계부터 다시 시작해요."); return; }
    const st = t.closest("[data-step]"); if (st) { goStep(+st.dataset.step); return; }
    if (t.closest("#openRec")) { openRecModal(); return; }
    if (t.closest("#recPaste")) {
      try { $("#recText").value = await navigator.clipboard.readText(); } catch (e) { $("#recMsg").textContent = "붙여넣기 권한이 없어요. 입력칸을 길게 눌러 직접 붙여 넣어 주세요."; return; }
      saveRecord(); return;
    }
    if (t.closest("#neSave")) { saveNeForm(); return; }
    const cn = t.closest("[data-cal-nav]"); if (cn) { const k = +cn.dataset.calNav; if (!k) calYM = TODAY.slice(0, 7); else { const [y, m] = calYM.split("-").map(Number); const d = new Date(y, m - 1 + k, 1); calYM = d.getFullYear() + "-" + pad(d.getMonth() + 1); } render(); return; }
    const ca = t.closest("[data-cal-art]"); if (ca) { e.preventDefault(); openArtModal(ca.dataset.calArt); return; }
    if (t.closest("#artClose")) { $("#artModal").classList.remove("on"); return; }
    const cd = t.closest("[data-cal-day]"); if (cd) { selHist = cd.dataset.calDay; location.hash = "history"; return; }
    const hs = t.closest("[data-hist]"); if (hs) { selHist = hs.dataset.hist; render(); return; }
    if (t.closest("#histEdit")) { openEdit(selHistSession()); return; }
    if (t.closest("#editCancel")) { $("#editModal").classList.remove("on"); return; }
    if (t.closest("#editSave")) { saveEdit(); return; }
    if (t.closest("#histDel")) { deleteRecord(selHistSession()); return; }
    if (t.closest("#histUp")) { uploadLocal(selHistSession()); return; }
    if (t.closest("#recCancel")) { $("#recModal").classList.remove("on"); return; }
    if (t.closest("#recSave")) { saveRecord(); return; }
    if (t.closest("#exportRec")) { const ok = await copy(JSON.stringify(sessions(), null, 1)); toast(ok ? "전체 기록 " + sessions().length + "개를 JSON으로 복사했어요. (백업용)" : "복사 실패"); return; }
    const ar = t.closest("[data-art]"); if (ar) { selArt = +ar.dataset.art; selDay = null; render(); const top = $("#artTop"); if (top) top.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    const dp = t.closest("[data-day-pick]"); if (dp) { selDay = dp.dataset.dayPick; render(); return; }
    const wk = t.closest("[data-wcheck]"); if (wk) { const m = wcheck(), w = wk.dataset.wcheck; if (m[w]) delete m[w]; else m[w] = TODAY; store.set(K("wcheck"), m); render(); return; }
    const ag = t.closest("[data-art-go]"); if (ag) { e.preventDefault(); selArt = +ag.dataset.artGo; selDay = null; if (location.hash === "#articles") render(); else location.hash = "articles"; return; }
    const ldb = t.closest("[data-ld]"); if (ldb) { shiftLesson(+ldb.dataset.ld); render(); return; }
    const ap = t.closest("[data-approve]"); if (ap) { if (await setApproval(ap.dataset.approve, TODAY)) toast(ap.dataset.approve + (IS_TK ? "주차" : "") + " 기사를 승인했어요."); render(); return; }
    const un = t.closest("[data-unapprove]"); if (un) { await setApproval(un.dataset.unapprove, null); render(); return; }
    const rv = t.closest("[data-revise]"); if (rv) { const ok = await copy(rv.dataset.revise + (IS_TK ? "주차" : "") + " 기사 수정 요청: (고칠 내용을 적어 주세요)"); toast(ok ? "문구를 복사했어요. Claude에게 붙여 넣고 고칠 내용을 적어 주세요." : "복사 실패"); return; }
  });
  document.addEventListener("change", (e) => { if (e.target.id === "selSess") { selSession = e.target.value; render(); } if (e.target.id === "neWeek") { neWeek = +e.target.value; render(); } });
  document.addEventListener("keydown", (e) => {
    if (route() !== "today" || /input|textarea|select/i.test(e.target.tagName) || $("#recModal").classList.contains("on")) return;
    if (e.code === "Space") { e.preventDefault(); markDone(T.step); goStep(Math.min(T.step + 1, STEPS.length - 1)); }
    if (e.key === "p" || e.key === "P") play(!T.run);
  });

  function normAdvanced(list) { // 기록의 advanced_used 정리: level 대소문자 무시, 글자만 나열·미정(B2|C1) 값은 levels.js로 판정, 목록에 없으면 B2로 보존
    const guess = (text) => (String(text).match(/[A-Za-z][A-Za-z'’-]*/g) || []).reduce((best, t) => { const L = levelOf(t); return L && L.lv === "C1" ? "C1" : best; }, "B2");
    return (Array.isArray(list) ? list : []).map((x) => typeof x === "string" ? { text: x } : x).filter((x) => x && typeof x === "object" && String(x.text || "").trim()).slice(0, 30).map((x) => {
      const text = String(x.text).trim().slice(0, 120), lv = String(x.level || "").trim().toUpperCase();
      const o = { text, level: lv === "C1" || lv === "B2" ? lv : guess(text) }; if (x.echo === true || x.echo === "true") o.echo = true; return o; });
  }
  function normReport(r) { // 수업 리포트: Claude가 '기록' 때 함께 쓴 한국어 분석
    if (!r || typeof r !== "object") return null;
    const arr = (x) => (Array.isArray(x) ? x : x ? [x] : []).map((v) => String(v).trim()).filter(Boolean).slice(0, 8).map((v) => v.slice(0, 600));
    const o = { summary: String(r.summary || "").slice(0, 400), rules: arr(r.rules), speech: arr(r.speech), inflation: arr(r.inflation), next: arr(r.next) };
    return o.summary || o.rules.length || o.speech.length || o.next.length ? o : null;
  }
  let saving = false;
  async function saveRecord() { // 연결을 기다리는 동안 두 번 눌러도 한 번만 저장
    if (saving) return;
    saving = true; try { await saveRecordOnce(); } finally { saving = false; }
  }
  async function saveRecordOnce() {
    const raw = $("#recText").value; const msg = $("#recMsg");
    let m = raw.match(/```(?:json)?\s*([\s\S]*?)```/), txt = m ? m[1] : raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
    let r; try { r = JSON.parse(txt); } catch (e) { msg.textContent = "JSON을 읽지 못했어요. Claude가 출력한 ```json 블록을 통째로 붙여 넣어 주세요."; return; }
    if (r && r.profile && r.profile !== PID) { msg.textContent = "이 기록은 " + r.profile + " 프로필 거예요. 위 메뉴에서 맞는 프로필을 골라 저장해 주세요."; return; }
    if (!IS_TK && r && r.tkdiag) { // 진단(재진단) 기록: tklab_psessions + tklab_profiles/{프로필}
      msg.textContent = "저장 중…"; const res = await window.PX.saveDiag(r);
      if (!res.ok) { msg.textContent = res.why; return; }
      R.diag = res.d; $("#recModal").classList.remove("on"); $("#recText").value = "";
      toast("진단 결과를 저장했어요. 말하기 " + res.d.levels.speak); location.hash = "rubric"; render(); return;
    }
    if (!IS_TK && r && r.tkplab && !r.scores) { msg.textContent = "예전 형식(점수 없음) 기록이에요. '수업 시작' 버튼으로 새 지시문을 받아 수업한 뒤 저장해 주세요."; return; }
    if (!r || !Array.isArray(r.utterances) || !r.scores) { msg.textContent = "utterances와 scores가 있는 기록이 아니에요."; return; }
    if (!R.on) { msg.textContent = "서버에 연결하는 중… 잠시만 기다려 주세요."; await Promise.race([connect(), new Promise((ok) => setTimeout(ok, 15000))]); }
    const sc = clampScores(r.scores);
    const s = { id: (IS_TK ? "" : PID + "__lesson-") + (r.date || TODAY) + "-" + Date.now(), date: /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : TODAY, topic: String(r.topic || week.ko || "주제 없음").slice(0, 40),
      utterances: r.utterances.filter((u) => u && u.text).map((u) => ({ stage: String(u.stage || "opinion"), text: String(u.text).slice(0, 600) })),
      scores: sc, bonus: (r.bonus || []).slice(0, 20), recasts: (r.recasts || []).slice(0, 20), korean: (r.korean || []).slice(0, 10), new_words: (r.new_words || []).slice(0, 30), speech_sec: +r.speech_sec || 0,
      advanced_used: normAdvanced(r.advanced_used),
      feelings_used: (Array.isArray(r.feelings_used) ? r.feelings_used : []).map((x) => String(x && x.text || x).trim()).filter(Boolean).slice(0, 30),
      report: normReport(r.report),
      debate: r.debate && typeof r.debate === "object" ? { rebuttals: Math.max(0, Math.min(50, +r.debate.rebuttals || 0)), new_points: Math.max(0, Math.min(50, +r.debate.new_points || 0)), switched: !!r.debate.switched } : null,
      transcript: normTranscript(r.transcript), saved_at: new Date().toISOString(), note: "", art_date: artByTopic(r.topic) || lessonDay() };
    if (!IS_TK) Object.assign(s, { type: "lesson", profile: PID, speak_today: String(r.speak_today || "").trim().slice(0, 20),
      book_ep: Math.max(0, Math.min(200, +r.book_ep || 0)), repeat: (Array.isArray(r.repeat) ? r.repeat : []).slice(0, 3).map((x) => ({ sec: +(x && x.sec) || 0, words: +(x && x.words) || 0 })) });
    if (CFG.nerves) { const n5 = (v) => Math.max(0, Math.min(5, Math.round(+v || 0))), c = (v) => Math.max(0, Math.min(99, Math.round(+v || 0)));
      Object.assign(s, { nerves: { before: n5(r.nerves && r.nerves.before), after: n5(r.nerves && r.nerves.after) }, survival_used: c(r.survival_used), questions_asked: c(r.questions_asked), long_pauses: c(r.long_pauses) }); }
    msg.textContent = "저장 중…";
    let where = "서버";
    if (R.on) {
      await ensureSeeded();
      const res = await api({ type: "session", session: s });
      if (res.ok) R.sessions.push(s); else { where = "이 기기"; msg.textContent = res.why; }
    } else where = "이 기기";
    if (where === "이 기기") { const all = localSessions(); all.push(s); if (!store.set(K("sessions"), all)) { msg.textContent = "저장하지 못했어요. 내용을 복사해 두세요."; return; } }
    $("#recModal").classList.remove("on"); $("#recText").value = ""; selSession = s.id; selHist = s.id; markDone(1);
    toast(where === "서버" ? "서버에 저장했어요: " + total(s) + "점 (" + band(total(s)) + ")" : "⚠️ 서버에 연결되지 않아 이 기기에만 저장했어요. 다시 연결되면 자동으로 올릴게요."); location.hash = "history"; render();
    if (where !== "서버") setTimeout(connect, 5000);
  }

  if (!IS_TK) { const rb = document.querySelector('.tab[data-tab="rubric"]'); if (rb) rb.textContent = "진단·채점 근거"; const tb = document.querySelector('.tab[data-tab="today"]'); if (tb) tb.textContent = "오늘의 수업"; }
  render();
  connect();
  window.addEventListener("online", connect);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && (!R.on || localSessions().length)) connect(); });
})();
