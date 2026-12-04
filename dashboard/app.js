(function () {
  "use strict";
  const D = window.TK, A = window.ARTICLES || {};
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
  const localSessions = () => store.get("tk-sessions", []);
  function sessions() {
    const ids = new Set(D.sessions.map((s) => s.id));
    return D.sessions.concat(localSessions().filter((s) => !ids.has(s.id))).sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id));
  }
  const areaSum = (s, k) => (s.scores[k] || []).reduce((a, b) => a + (+b || 0), 0);
  const total = (s) => D.rubric.reduce((a, r) => a + areaSum(s, r.key), 0);
  const band = (t) => { let b = D.bands[0][1]; D.bands.forEach(([min, n]) => { if (t >= min) b = n; }); return b; };
  const words = (t) => (t.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || []);
  const CONN = ["because", "but", "however", "therefore", "first", "second", "also", "so", "for example", "on the other hand", "although", "instead", "finally", "or"];
  function metrics(s) {
    const ut = s.utterances.filter((u) => u.stage !== "korean");
    const ws = ut.flatMap((u) => words(u.text));
    const txt = " " + ut.map((u) => u.text.toLowerCase()).join(" ") + " ";
    const conn = CONN.filter((c) => new RegExp("\\b" + c + "\\b").test(txt));
    return { sent: ut.length, words: ws.length, uniq: new Set(ws).size, avg: ut.length ? +(ws.length / ut.length).toFixed(1) : 0, conn };
  }
  const shortTopic = (s) => s.topic.length > 8 ? s.topic.slice(0, 8) + "…" : s.topic;

  // ---------- 어휘 집계 ----------
  const B1 = "emergency interrupt argue worried reach reduce waste ban banning protect safe opinion locker noisy spaces care solution environment instead problem kept fed".split(" ");
  const B2 = "accurate enclosures habitat instincts inconvenient balanced".split(" ");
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
    localSessions().forEach((s) => (s.new_words || []).forEach((w) => { if (w && w.word && !have.has(w.word)) { have.add(w.word); extra.push({ word: w.word, ko: w.ko || "", level: w.level || "B1", first: s.date, src: s.topic }); } }));
    return D.vocab.concat(extra);
  }

  // ---------- 기사 상태 ----------
  const approvals = () => store.get("tk-approvals", {});
  const artStatus = (n) => { const a = A[n]; if (!a) return "planned"; return approvals()[n] ? "approved" : a.status; };
  const ST = { approved: ["승인", "ok"], pending: ["검수 대기", "w"], planned: ["작성 예정", ""] };

  // ---------- 폰에서 Claude 앱 열기 ----------
  const UA = navigator.userAgent || "";
  const IS_ANDROID = /Android/i.test(UA);
  const IS_MOBILE = IS_ANDROID || /iPhone|iPad|iPod/i.test(UA) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(UA));
  // 안드로이드: intent 링크로 Claude 앱을 바로 지정 (앱 선택 창 없이). 앱이 없으면 claude.ai로 이동
  const CLAUDE_ANDROID = "intent://claude.ai/new#Intent;scheme=https;package=com.anthropic.claude;S.browser_fallback_url=" + encodeURIComponent("https://claude.ai/new") + ";end";
  if (IS_ANDROID && $("#goClaude")) $("#goClaude").href = CLAUDE_ANDROID;

  // ---------- 공통 ----------
  function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2600); }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch (e2) {} ta.remove(); return ok;
    }
  }
  const markWords = (p, ws) => { let h = esc(p); ws.forEach((w) => { h = h.replace(new RegExp("\\b(" + w.replace(/\s+/g, "\\s+") + ")\\b", "gi"), (m) => '<span class="kw" data-ko="' + esc(KO[w] || "") + '">' + m + "</span>"); }); return h; };

  // ================= 1. 오늘의 공부 =================
  const STEPS = [{ name: "기사 읽기", min: 5 }, { name: "AI 토론", min: 15 }, { name: "쉬기", min: 10 }, { name: "단어 · 스피치", min: 20 }];
  const T = { step: 0, left: STEPS[0].min * 60, run: false, iv: null };
  const progKey = "tk-progress-" + TODAY;
  const doneSteps = () => store.get(progKey, []);
  (function initTimer() { const d = doneSteps(); const nxt = STEPS.findIndex((_, i) => !d.includes(i)); T.step = nxt < 0 ? STEPS.length - 1 : nxt; T.left = STEPS[T.step].min * 60; })();

  function streak() {
    const studied = new Set(sessions().map((s) => s.date));
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith("tk-progress-") && (store.get(k, []).includes(1))) studied.add(k.slice(12)); } } catch (e) {}
    let n = 0; const d = new Date(today);
    for (let i = 0; i < 120; i++) {
      const s = ymd(d), wd = d.getDay();
      if (studied.has(s)) n++; else if (!(wd === 0 || wd === 6 || i === 0)) break;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }

  function pastWords() {
    const vs = vocabStats().list.filter((v) => v.stage !== "정착");
    return vs.sort((a, b) => (b.uses.length - a.uses.length)).slice(0, 4).map((v) => v.word);
  }

  function buildPrompt() {
    const art = A[weekNo]; const m = D.months[monthNo - 1]; const last = sessions().slice(-1)[0];
    const weakest = last ? D.rubric.slice().sort((a, b) => areaSum(last, a.key) / 20 - areaSum(last, b.key) / 20)[0].name : "유창성";
    return [
      "너는 10살 TK의 영어 토론 코치야. TK는 듣기·읽기는 C1 수준이지만 말할 때는 쉬운 단어와 짧은 문장을 써. 목표는 말하기 B2야.",
      "",
      "오늘: " + TODAY + " (" + dayInfo.name + ") · " + weekNo + "주차 · " + m.name,
      "오늘 활동: " + (dayInfo.rest ? "자유 토론" : dayInfo.debate),
      "주제: " + week.topic + " (" + week.ko + ")",
      "핵심 단어: " + week.words.join(", "),
      "지난 단어 (TK가 다시 쓰도록 유도): " + pastWords().join(", "),
      "이번 달 집중 영역: " + m.focus + " · 지난 수업에서 가장 낮은 영역: " + weakest,
      "",
      art ? "[TK가 화면에서 보고 있는 기사]\n" + art.title + "\n\n" + art.body.join("\n\n") : "[기사 없음: 주제만으로 토론]",
      "",
      "진행 순서: 기사 내용을 한두 문장으로 상기 → TK가 한 문장으로 요약 → 의견과 이유 → 반대 입장 → 해결책 → 핵심 단어 하나를 한국어로 옮기기 → 점수.",
      "규칙:",
      "1. 질문은 한 번에 하나만, 짧고 쉬운 영어로.",
      "2. TK가 멈추거나 늦게 대답해도 재촉하지 마. \"Take your time\"만 말하고 기다려.",
      "3. 틀린 문장은 지적하지 말고 더 좋은 표현으로 자연스럽게 바꿔 말해 줘.",
      "4. 핵심 단어와 지난 단어를 TK가 직접 쓰도록 질문으로 유도해.",
      "5. 대답이 한 문장이면 \"Can you tell me more?\"로 이어 가게 해. 주장-이유-예시(PRE)와 However, Therefore 같은 연결어를 쓰게 도와줘.",
      "",
      "음성 대화가 끝난 뒤 내가 글로 '기록'이라고 입력하면, 아래 형식의 JSON을 ```json 코드 블록 하나로만 출력해. utterances에는 TK가 한 말을 고치지 말고 그대로 적어. scores는 각 항목 최대점을 넘지 않게 채점해.",
      "{\"tklab\":1,\"date\":\"" + TODAY + "\",\"topic\":\"" + week.ko + "\",",
      " \"utterances\":[{\"stage\":\"summary|opinion|other_side|solution|korean\",\"text\":\"TK가 한 말 그대로\"}],",
      " \"scores\":{\"range\":[어휘다양성0-8,B2단어0-8,단어선택0-4],\"accuracy\":[오류없는문장0-10,복문0-6,시제일치0-4],\"fluency\":[문장길이0-8,망설임적음0-6,끝까지말하기0-6],\"coherence\":[주장이유예시0-8,연결어종류0-6,반대입장해결책0-6],\"expansion\":[지난단어재사용0-8,오늘단어사용0-6,한국어연결0-6]},",
      " \"bonus\":[{\"text\":\"TK 문장 일부\",\"pts\":3,\"reason\":\"지난 단어 재사용|고급 단어|연결어|스스로 해결책\"}],",
      " \"recasts\":[{\"from\":\"TK 표현\",\"to\":\"더 좋은 표현\"}],",
      " \"new_words\":[{\"word\":\"알려 준 단어\",\"ko\":\"뜻\",\"level\":\"B1|B2|C1\"}],",
      " \"korean\":[{\"en\":\"단어\",\"ko\":\"TK 답\",\"ok\":true}],",
      " \"speech_sec\":0}"
    ].join("\n");
  }

  function renderToday() {
    const art = A[weekNo]; const st = artStatus(weekNo); const d = doneSteps(); const last = sessions().slice(-1)[0];
    const pw = pastWords();
    const mm = Math.floor(T.left / 60), ss = T.left % 60;
    return '<div class="g c2">' +
      '<div class="card article">' +
        '<h3>' + weekNo + '주차 · ' + dayInfo.name + '요일 · 오늘의 기사 <span class="tag ' + (st === "approved" ? "ok" : "") + '">' + ST[st][0] + '</span></h3>' +
        (art ? '<h2>' + esc(art.title) + '</h2><div class="sub" style="margin-bottom:12px">' + esc(art.ko) + ' · ' + art.body.join(" ").split(/\s+/).length + '단어</div>' +
          '<div class="pic">[ 사진: ' + esc(art.image) + ' ]</div>' + art.body.map((p) => "<p>" + markWords(p, week.words) + "</p>").join("") +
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
          '</div>' +
          '<div class="small" style="margin-top:10px">' + (IS_MOBILE ? '토론 시작을 누르면 오늘 기사 · 단어 · 코치 지시문이 복사되고 Claude 앱 열기 버튼이 나와요.<br>붙여넣기 → 음파 아이콘 → 이어폰 끼고 시작 · 끝나면 글로 <b>기록</b> 입력' : '토론 시작을 누르면 오늘 기사 · 단어 · 코치 지시문이 복사되고 Claude 새 창이 열려요.<br>붙여 넣기(Ctrl+V) → 음파 아이콘 → 이어폰 끼고 시작 · 끝나면 글로 <b>기록</b> 입력') + '</div>' +
        '</div>' +
        '<div class="card"><h3>오늘 50분 <span class="tag b">' + (dayInfo.rest ? "주말 · 쉬어도 돼요" : esc(dayInfo.debate)) + '</span></h3><div class="steps">' +
          STEPS.map((s, i) => '<button class="st ' + (d.includes(i) ? "done" : i === T.step ? "now" : "") + '" data-step="' + i + '"><b>' + (d.includes(i) ? "✓ " : "") + s.name + '</b>' + s.min + '분</button>').join("") +
          '</div><div class="kb" style="margin-top:10px"><b>Space</b> 다음 단계 · <b>P</b> 일시정지 · 단계를 누르면 그 단계로 이동</div>' +
          (dayInfo.speech ? '<div class="small" style="margin-top:6px">오늘 스피치 주제: ' + esc(dayInfo.speech) + '</div>' : "") + '</div>' +
        '<div class="card"><h3>오늘의 미션 <span class="tag ok">가점</span></h3>' +
          '<div class="chips" style="margin-bottom:8px">' + week.words.map((w) => '<span class="chip k">' + esc(w) + '</span>').join("") + '</div>' +
          '<div class="chips">' + pw.map((w, i) => '<span class="chip ok">' + (i ? "" : "지난 단어: ") + esc(w) + '</span>').join("") + '</div>' +
          '<div class="small" style="margin-top:8px">오늘 단어 사용 +2점 · 지난 단어 다시 쓰기 +3점 · 연결어(However, Therefore) +1점</div>' +
          '<div class="small" style="margin-top:4px">연속 학습 <b style="color:var(--txt)">' + streak() + '일</b> · 최근 점수 <b style="color:var(--txt)">' + (last ? total(last) : "-") + '</b> / 100</div></div>' +
      '</div></div>';
  }

  function beep() { try { const c = new (window.AudioContext || window.webkitAudioContext)(); [0, .25, .5].forEach((t) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(.2, c.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + t + .2); o.start(c.currentTime + t); o.stop(c.currentTime + t + .2); }); } catch (e) {} }
  function markDone(i) { const d = doneSteps(); if (!d.includes(i)) { d.push(i); store.set(progKey, d); } }
  function goStep(i, auto) {
    if (auto) markDone(T.step);
    T.step = Math.min(i, STEPS.length - 1); T.left = STEPS[T.step].min * 60;
    if (auto && i >= STEPS.length) { T.run = false; clearInterval(T.iv); toast("오늘 50분 완료! 수고했어요, TK 👏"); }
    if (route() === "today") render();
  }
  function tick() {
    if (!T.run) return; T.left--;
    if (T.left <= 0) { beep(); const was = T.step; markDone(was); if (was === STEPS.length - 1) { T.run = false; clearInterval(T.iv); toast("오늘 50분 완료! 수고했어요, TK 👏"); render(); return; } toast(STEPS[was].name + " 끝! 다음: " + STEPS[was + 1].name); goStep(was + 1); return; }
    const el = $("#timer"); if (el) el.textContent = pad(Math.floor(T.left / 60)) + ":" + pad(T.left % 60);
  }
  function play(on) { T.run = on; clearInterval(T.iv); if (on) T.iv = setInterval(tick, 1000); render(); }

  // ================= 2. 성장 리포트 =================
  function lineChart(ss) {
    const W = 640, H = 250, x0 = 46, x1 = 630, y = (v) => 215 - (v - 30) / (100 - 30) * 195;
    const n = Math.max(ss.length + 3, 6), xs = (i) => x0 + 30 + i * ((x1 - x0 - 60) / (n - 1));
    let g = ""; [45, 60, 75, 90].forEach((v) => { g += '<line x1="' + x0 + '" y1="' + y(v) + '" x2="' + x1 + '" y2="' + y(v) + '" stroke="#34343f"/><text x="14" y="' + (y(v) + 4) + '" fill="#9a9aa8">' + v + '</text>'; });
    g += '<rect x="' + x0 + '" y="' + y(90) + '" width="' + (x1 - x0) + '" height="' + (y(75) - y(90)) + '" fill="#4da6ff" fill-opacity=".06"/><text x="' + (x0 + 8) + '" y="' + (y(90) + 16) + '" fill="#8cc6ff" fill-opacity=".8">B2 구간</text>';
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
  function renderGrowth() {
    const ss = sessions(); if (!ss.length) return '<div class="card">아직 수업 기록이 없어요.</div>';
    const s = ss.find((x) => x.id === selSession) || ss[ss.length - 1]; const idx = ss.indexOf(s);
    const t = total(s), first = total(ss[0]), m = metrics(s);
    const areas = D.rubric.map((r) => ({ r, v: areaSum(s, r.key) }));
    const weak = areas.slice().sort((a, b) => a.v - b.v)[0];
    const bonusSum = (s.bonus || []).reduce((a, b) => a + (+b.pts || 0), 0);
    const findBonus = (text) => (s.bonus || []).filter((b) => b.text && text.toLowerCase().includes(b.text.replace(/…/g, "").trim().toLowerCase().slice(0, 18)));
    const STG = { summary: "요약", opinion: "의견", other_side: "반대 입장", solution: "해결책", korean: "한국어 연결" };
    const hlWords = allVocab().map((v) => v.word).concat(week.words);
    const hl = (txt) => { let h = esc(txt); hlWords.forEach((w) => { h = h.replace(new RegExp("\\b(" + w.replace(/\s+/g, "\\s+") + ")\\b", "gi"), '<span class="hl">$1</span>'); }); return h; };
    return '<div class="g c4">' +
      '<div class="card"><h3>말하기 점수</h3><div class="big">' + t + '<small> / 100</small></div><div class="sub ' + (t >= first ? "up" : "down") + '">' + (idx ? (t - first >= 0 ? "▲ " : "▼ ") + Math.abs(t - first) + " · 첫 수업 " + first : "첫 수업 기준") + '</div></div>' +
      '<div class="card"><h3>현재 수준</h3><div class="mid">' + band(t) + '</div><div class="sub">' + (t < 75 ? 'B2 진입선 75점까지 <b style="color:var(--warn)">' + (75 - t) + '점</b>' : (areas.every((a) => a.v >= 15) ? "B2 조건 충족" : "15점 미만 영역 있음")) + '</div></div>' +
      '<div class="card"><h3>영역 간 격차</h3><div class="mid">듣기·읽기 ' + D.listeningLevel + '</div><div class="sub">말하기 ' + band(t) + '와의 차이를 좁히는 중</div></div>' +
      '<div class="card"><h3>다음 집중 영역</h3><div class="mid" style="color:var(--warn)">' + weak.r.name + '</div><div class="sub">20점 중 ' + weak.v + '점 · 가장 낮음</div></div>' +
    '</div>' +
    '<div class="g c2b" style="margin-top:14px">' +
      '<div class="card"><h3>수업별 말하기 점수 (100점) <span class="tag">B2 진입선 75</span><span class="tag">점선 = 월별 목표</span></h3>' + lineChart(ss) + '</div>' +
      '<div class="card"><h3>영역별 점수 (각 20점) <span class="tag">노란선 = B2 기준 15</span></h3>' +
        areas.map((a) => '<div class="bar"><span class="l">' + a.r.name + '</span><div class="trk"><div class="fl ' + (a === weak ? "w" : a.v >= 15 ? "a" : "") + '" style="width:' + a.v / 20 * 100 + '%"></div><div class="mk" style="left:75%"></div></div><span class="v">' + a.v + '</span></div>').join("") +
        '<details style="margin-top:8px"><summary class="small" style="cursor:pointer">세부 항목 15개 보기</summary><table style="margin-top:6px">' +
        D.rubric.map((r) => r.items.map((it, i) => '<tr><td>' + (i ? "" : r.name) + '</td><td>' + it[0] + '</td><td style="text-align:right">' + ((s.scores[r.key] || [])[i] || 0) + ' / ' + it[1] + '</td></tr>').join("")).join("") + '</table></details>' +
        '<div class="small" style="margin-top:8px">' + esc(s.note || "") + '</div>' +
      '</div>' +
    '</div>' +
    '<div class="card" style="margin-top:14px"><h3>TK 발화 기록 (음성 → 텍스트) <select class="sel-s" id="selSess">' +
      ss.map((x, i) => '<option value="' + esc(x.id) + '"' + (x === s ? " selected" : "") + '>' + (i + 1) + '회 · ' + esc(x.date) + ' · ' + esc(x.topic) + '</option>').join("") +
      '</select><span class="tag ok">가점 +' + bonusSum + '</span>' +
      '<span style="margin-left:auto;display:flex;gap:6px"><button class="btn sm" id="openRec">+ 기록 넣기</button><button class="btn ghost sm" id="exportRec">내보내기</button></span></h3>' +
      '<div class="g c2e">' +
        '<div>' + s.utterances.map((u) => { const b = findBonus(u.text); return '<div class="utt"><div class="who">TK · ' + (STG[u.stage] || esc(u.stage)) + '</div>' + hl(u.text) + b.map((x) => '<span class="plus">+' + (+x.pts || 0) + ' ' + esc(x.reason) + '</span>').join("") + '</div>'; }).join("") + '</div>' +
        '<div>' +
          '<div class="utt"><div class="who">바꿔 말하기 (AI가 제안한 더 좋은 표현)</div>' + ((s.recasts || []).map((r) => '<div class="fix">' + esc(r.from) + ' → <b>' + esc(r.to) + '</b></div>').join("") || '<span class="sub">없음</span>') + '</div>' +
          '<div class="utt"><div class="who">한국어 연결</div>' + ((s.korean || []).map((k) => esc(k.en) + ' → ' + esc(k.ko) + (k.ok ? ' <span class="plus">정답</span>' : "")).join("<br>") || '<span class="sub">없음</span>') + '</div>' +
          '<div class="utt"><div class="who">가점 내역</div>' + ((s.bonus || []).map((b) => '<span class="plus" style="margin:0">+' + (+b.pts || 0) + '</span> ' + esc(b.reason) + ' · <span class="sub">' + esc(b.text) + '</span>').join("<br>") || "없음") + '</div>' +
          '<div class="small">자동 집계: 발화 ' + m.sent + '문장 · ' + m.words + '단어 · 평균 ' + m.avg + '단어 · 서로 다른 단어 ' + m.uniq + '개 · 연결어 ' + (m.conn.length ? esc(m.conn.join(", ")) : "없음") + (s.speech_sec ? ' · 스피치 ' + Math.floor(s.speech_sec / 60) + '분 ' + (s.speech_sec % 60) + '초' : "") + '</div>' +
        '</div>' +
      '</div></div>';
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
      '<div class="card"><h3>TK가 말로 쓴 서로 다른 단어 (누적)</h3><div class="big">' + v.uniq + '<small> 단어</small></div><div class="sub" style="margin-bottom:6px">' + v.cum.length + '회 수업 발화에서 자동 집계 · 3개월 목표 400</div>' +
        '<svg viewBox="0 0 ' + W + ' 170" width="100%" font-size="11" role="img" aria-label="누적 단어 수">' + ch + '</svg></div>' +
      '<div class="card"><h3>단어 정착 단계 <span class="tag b">핵심 지표</span></h3><div class="funnel">' +
        '<div class="fu"><div class="n">' + v.exposed + '</div><div class="t">노출<br>AI가 알려 줌</div></div>' +
        '<div class="fu"><div class="n">' + v.used + '</div><div class="t">사용<br>TK가 1번 이상 씀</div></div>' +
        '<div class="fu"><div class="n" style="color:var(--good)">' + v.settled + '</div><div class="t">정착<br>다른 날 2번 이상</div></div>' +
        '<div class="fu"><div class="n" style="color:var(--warn)">' + v.rate + '%</div><div class="t">활용률<br>사용 ÷ 노출</div></div></div>' +
        '<div class="small" style="margin-top:12px">B2 목표: 노출 단어의 50% 이상을 실제로 사용, 월 20개 이상 정착</div>' +
        '<h3 style="margin-top:16px">수준별 분포 (TK가 쓴 단어 · 참고용 추정)</h3>' +
        '<div class="lvl"><div style="width:' + pc(v.lv.basic) + '%;background:#3a3a48">기초 ' + pc(v.lv.basic) + '%</div><div style="width:' + pc(v.lv.b1) + '%;background:#4a5f80">B1 ' + pc(v.lv.b1) + '%</div><div style="width:' + Math.max(pc(v.lv.b2), 6) + '%;background:#4da6ff">B2+ ' + pc(v.lv.b2) + '%</div></div>' +
        '<div class="small" style="margin-top:6px">B2+ 단어 비율 ' + pc(v.lv.b2) + '% → 3개월 목표 15%</div></div>' +
    '</div>' +
    '<div class="card" style="margin-top:14px"><h3>어휘 메모장 (' + v.list.length + '개)</h3><table><tr><th>단어</th><th>뜻</th><th>수준</th><th>처음 만난 곳</th><th>TK 사용</th><th>단계</th></tr>' +
      v.list.slice().sort((a, b) => ["정착", "사용", "자발적", "노출"].indexOf(a.stage) - ["정착", "사용", "자발적", "노출"].indexOf(b.stage)).map((w) => '<tr><td>' + esc(w.word) + '</td><td>' + esc(w.ko) + '</td><td>' + esc(w.level) + '</td><td>' + esc(w.first.slice(5).replace("-", "/")) + ' · ' + esc(w.src) + '</td><td>' + w.uses.length + '회</td><td><span class="chip ' + stg[w.stage] + '">' + (w.stage === "자발적" ? "자발적 고급 단어" : w.stage === "노출" ? "노출만" : w.stage) + '</span></td></tr>').join("") +
    '</table></div>';
  }

  // ================= 4. 기사 점검 =================
  let selArt = null;
  function renderArticles() {
    const pick = selArt || (Object.keys(A).map(Number).find((n) => artStatus(n) === "pending") || 1);
    const a = A[pick], w = D.weeks[pick - 1];
    let prev = '<div class="card"><h3>' + pick + '주차 기사</h3><div class="sub">아직 작성하지 않았어요. Claude에게 "' + pick + '주차 기사 써 줘"라고 말하면 준비돼요.</div></div>';
    if (a) {
      const text = a.body.join(" "), wc = text.split(/\s+/).length, has = w.words.filter((k) => new RegExp("\\b" + k.replace(/\s+/g, "\\s+"), "i").test(text));
      const st = artStatus(pick);
      prev = '<div class="card"><h3>' + pick + '주차 기사 미리보기 <span class="tag ' + ST[st][1] + '">' + ST[st][0] + '</span></h3><h2 style="font-size:19px">' + esc(a.title) + '</h2>' +
        '<div class="g c4" style="margin:12px 0">' +
          '<div class="st"><b>' + wc + '단어</b>목표 150~250 ' + (wc >= 150 && wc <= 250 ? "✓" : "⚠") + '</div>' +
          '<div class="st"><b>약 B1+</b>예상 수준</div>' +
          '<div class="st"><b>' + has.length + ' / ' + w.words.length + '</b>핵심 단어 포함 ' + (has.length === w.words.length ? "✓" : "⚠") + '</div>' +
          '<div class="st"><b>' + esc(a.sides) + '</b>찬반 균형</div></div>' +
        '<div class="article">' + a.body.map((p) => '<p style="font-size:14.5px">' + markWords(p, w.words) + '</p>').join("") + '</div>' +
        (a.checks.length ? '<div class="utt" style="background:rgba(245,184,77,.1)"><div class="who" style="color:var(--warn)">확인 필요 ' + a.checks.length + '건</div>' + a.checks.map(esc).join("<br>") + '</div>' : '<div class="small" style="margin-bottom:8px">확인 필요한 문장 없음</div>') +
        '<div class="small" style="margin-bottom:10px">사진: ' + esc(a.image) + ' (저작권 문제 없는 이미지로 교체 예정) · 외부 기사 원문은 쓰지 않음</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' + (st === "approved" ? '<button class="btn ghost sm" data-unapprove="' + pick + '">승인 취소</button>' : '<button class="btn g sm" data-approve="' + pick + '">✓ 승인</button>') + '<button class="btn ghost sm" data-revise="' + pick + '">수정 요청 문구 복사</button></div>' +
        '<div class="small" style="margin-top:8px">승인은 이 기기에 저장돼요. 다른 기기에도 반영하려면 Claude에게 "' + pick + '주차 기사 승인"이라고 알려 주세요.</div></div>';
    }
    return '<div class="g c2c"><div class="card"><h3>12주 기사 목록 (부모용)</h3><table><tr><th>주</th><th>주제</th><th>상태</th></tr>' +
      D.weeks.map((x) => { const s = artStatus(x.n); return '<tr class="' + (x.n === pick ? "sel" : "") + '" data-art="' + x.n + '" style="cursor:pointer"><td>' + x.n + (x.n === weekNo ? " ●" : "") + '</td><td>' + esc(x.ko) + ([4, 8, 12].includes(x.n) ? ' <span class="tag">점검</span>' : "") + '</td><td><span class="chip ' + ST[s][1] + '">' + ST[s][0] + '</span></td></tr>'; }).join("") +
      '</table><div class="small" style="margin-top:10px">● 이번 주 · 기사는 2주 앞까지 미리 준비해요.</div></div>' + prev + '</div>';
  }

  // ================= 5. 채점 근거 · 커리큘럼 =================
  function renderRubric() {
    const last = sessions().slice(-1)[0];
    return '<div class="card"><h3>100점 채점표 — 근거: CEFR 말하기 질적 기준 5개 영역 <span class="tag b">B2 진입 = 75점 이상 · 모든 영역 15점 이상</span></h3>' +
      '<div style="overflow-x:auto"><table><tr><th style="width:110px">영역 (20점)</th><th>CEFR B2 기준 (요약)</th><th>세부 항목과 배점</th><th style="width:170px">B2 측정 목표</th><th style="width:60px">TK 현재</th></tr>' +
      D.rubric.map((r) => { const v = last ? areaSum(last, r.key) : "-"; return '<tr><td><b>' + r.name + '</b></td><td>' + r.b2 + '</td><td>' + r.items.map((i) => i[0] + " " + i[1]).join(" · ") + (r.bonus ? ' <span class="tag ok">가점 영역</span>' : "") + '</td><td>' + r.target + '</td><td style="' + (v < 15 ? "color:var(--warn)" : "") + '">' + v + '</td></tr>'; }).join("") +
      '</table></div><div class="small" style="margin-top:8px">B2 기준 문구는 CEFR(유럽 공통 참조 기준) 말하기 질적 기준을 요약한 것이고, 측정 목표의 숫자는 그 기준을 수업에서 잴 수 있게 정한 운영 기준이에요. 4주 점검 때 TK의 실제 기록을 보고 조정해요. 점수 구간: ~59 B1 · 60~74 B1 상단 · 75~89 B2 · 90+ C1.</div></div>' +
    '<div class="g c2d" style="margin-top:14px">' +
      '<div class="card"><h3>근거에 맞춘 커리큘럼 편성 (약한 영역부터) · 지금 ' + weekNo + '주차</h3><table><tr><th>기간</th><th>집중 영역</th><th>핵심 활동</th><th>목표 점수</th></tr>' +
        D.months.map((m, i) => '<tr class="' + (i + 1 === monthNo ? "sel" : "") + '"><td>' + m.name + '</td><td>' + m.focus + '</td><td>' + m.act + '</td><td>' + m.target + (i === 2 ? " (B2)" : "") + '</td></tr>').join("") +
        '</table><h3 style="margin-top:14px">12주 주제</h3><div class="chips">' + D.weeks.map((w) => '<span class="chip ' + (w.n === weekNo ? "k" : "") + '">' + w.n + '. ' + esc(w.ko) + '</span>').join("") + '</div></div>' +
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
    $("#view").innerHTML = ({ today: renderToday, growth: renderGrowth, vocab: renderVocab, articles: renderArticles, rubric: renderRubric }[r] || renderToday)();
  }
  $("#tabs").addEventListener("click", (e) => { const b = e.target.closest(".tab"); if (b) location.hash = b.dataset.tab; });
  window.addEventListener("hashchange", render);

  document.addEventListener("click", async (e) => {
    const t = e.target;
    const kw = t.closest(".kw"); if (kw) { document.querySelectorAll(".kw[data-show]").forEach((x) => x !== kw && x.removeAttribute("data-show")); kw.toggleAttribute("data-show"); return; }
    if (t.closest("#startDebate")) {
      const ok = await copy(buildPrompt());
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
    if (t.closest("#goCopy")) { const ok = await copy(buildPrompt()); toast(ok ? "다시 복사했어요." : "복사 실패"); return; }
    if (t.closest("#goClose") || t.closest("#goClaude")) { $("#goModal").classList.remove("on"); return; }
    if (t.closest("#playPause")) { play(!T.run); return; }
    const st = t.closest("[data-step]"); if (st) { goStep(+st.dataset.step); return; }
    if (t.closest("#openRec")) { $("#recModal").classList.add("on"); $("#recMsg").textContent = ""; return; }
    if (t.closest("#recCancel")) { $("#recModal").classList.remove("on"); return; }
    if (t.closest("#recSave")) { saveRecord(); return; }
    if (t.closest("#exportRec")) { const ok = await copy(JSON.stringify(localSessions(), null, 1)); toast(localSessions().length ? (ok ? "이 기기에서 넣은 기록 " + localSessions().length + "개를 복사했어요. Claude에게 붙여 주면 모든 기기에 반영돼요." : "복사 실패") : "이 기기에서 넣은 기록이 없어요."); return; }
    const ar = t.closest("[data-art]"); if (ar) { selArt = +ar.dataset.art; render(); return; }
    const ap = t.closest("[data-approve]"); if (ap) { const m = approvals(); m[ap.dataset.approve] = TODAY; store.set("tk-approvals", m); toast(ap.dataset.approve + "주차 기사를 승인했어요."); render(); return; }
    const un = t.closest("[data-unapprove]"); if (un) { const m = approvals(); delete m[un.dataset.unapprove]; store.set("tk-approvals", m); render(); return; }
    const rv = t.closest("[data-revise]"); if (rv) { const ok = await copy(rv.dataset.revise + "주차 기사 수정 요청: (고칠 내용을 적어 주세요)"); toast(ok ? "문구를 복사했어요. Claude에게 붙여 넣고 고칠 내용을 적어 주세요." : "복사 실패"); return; }
  });
  document.addEventListener("change", (e) => { if (e.target.id === "selSess") { selSession = e.target.value; render(); } });
  document.addEventListener("keydown", (e) => {
    if (route() !== "today" || /input|textarea|select/i.test(e.target.tagName) || $("#recModal").classList.contains("on")) return;
    if (e.code === "Space") { e.preventDefault(); markDone(T.step); goStep(Math.min(T.step + 1, STEPS.length - 1)); }
    if (e.key === "p" || e.key === "P") play(!T.run);
  });

  function saveRecord() {
    const raw = $("#recText").value; const msg = $("#recMsg");
    let m = raw.match(/```(?:json)?\s*([\s\S]*?)```/), txt = m ? m[1] : raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
    let r; try { r = JSON.parse(txt); } catch (e) { msg.textContent = "JSON을 읽지 못했어요. Claude가 출력한 ```json 블록을 통째로 붙여 넣어 주세요."; return; }
    if (!r || !Array.isArray(r.utterances) || !r.scores) { msg.textContent = "utterances와 scores가 있는 기록이 아니에요."; return; }
    const sc = {}; D.rubric.forEach((ru) => { const a = Array.isArray(r.scores[ru.key]) ? r.scores[ru.key] : []; sc[ru.key] = ru.items.map((it, i) => Math.max(0, Math.min(it[1], Math.round(+a[i] || 0)))); });
    const s = { id: (r.date || TODAY) + "-" + Date.now(), date: /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : TODAY, topic: String(r.topic || week.ko).slice(0, 40),
      utterances: r.utterances.filter((u) => u && u.text).map((u) => ({ stage: String(u.stage || "opinion"), text: String(u.text).slice(0, 600) })),
      scores: sc, bonus: (r.bonus || []).slice(0, 20), recasts: (r.recasts || []).slice(0, 20), korean: (r.korean || []).slice(0, 10), new_words: (r.new_words || []).slice(0, 30), speech_sec: +r.speech_sec || 0, note: "이 기기에서 넣은 기록" };
    const all = localSessions(); all.push(s);
    if (!store.set("tk-sessions", all)) { msg.textContent = "이 브라우저에 저장할 수 없어요. '내보내기' 대신 내용을 Claude에게 직접 보내 주세요."; return; }
    $("#recModal").classList.remove("on"); $("#recText").value = ""; selSession = s.id; markDone(1);
    toast("저장했어요: " + total(s) + "점 (" + band(total(s)) + ")"); location.hash = "growth"; render();
  }

  render();
})();
