// 프로필(사람 × 언어) 설정. 메뉴바 4버튼이 이 목록으로 만들어져요.
// 주소 ?p=<id> 로 프로필을 고름. ?p가 없으면 tk-en(기존 TK 영어 화면)이에요.
// 수준(levels)·목표(goal)가 null이면 첫 수업 수준 진단 뒤에 채워요.
(function () {
  "use strict";
  const PROFILES = [
    { id: "tk-en", person: "TK", lang: "en", langKo: "영어", age: 10,
      levels: { read: "C1", listen: "C1", speak: "B1" }, goal: "말하기 B1 → B2(75점) → C1(90점)",
      schedule: "매일 45분", start: "2026-12-03", ready: true,
      note: "부모가 한국인이라 집에서 영어로 말할 기회가 적어 말하기만 뒤처져 있음" },
    { id: "tk-es", person: "TK", lang: "es", langKo: "스페인어", age: 10,
      levels: null, levelHint: "초보", goal: null,
      schedule: "매일 45분", start: null, ready: false,
      note: "영어 C1 이해력이 있어 막힐 때 영어 설명을 쓸 수 있음" },
    { id: "sy-en", person: "SY", lang: "en", langKo: "영어", age: null, born: 1980,
      levels: null, levelHint: "독해·듣기 높음(2027학년도 수능 듣기 만점, 전체 7문제 정도 틀림), 말하기 B1 정도", goal: null,
      schedule: "매일 45분", start: null, ready: false,
      note: "이해하는 영어에 비해 말하기가 뒤처져 있음" },
    { id: "sy-es", person: "SY", lang: "es", langKo: "스페인어", age: null, born: 1980,
      levels: null, levelHint: "초보", goal: null,
      schedule: "매일 45분", start: null, ready: false,
      note: "영어 이해력이 높아 막힐 때 영어 설명을 쓸 수 있음" }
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
    el.innerHTML = PROFILES.map((p) => '<a class="pb' + (p.id === id ? " on" : "") + (p.ready ? "" : " soon") + '" href="' + urlFor(p.id) + '">' +
      esc(p.person) + ' <span>' + esc(p.langKo) + '</span>' + (p.ready ? "" : ' <i>진단 전</i>') + '</a>').join("");
    document.title = P.person + " LAB " + P.langKo;
    const logo = document.querySelector(".logo");
    if (logo && id !== DEFAULT) logo.innerHTML = '<span>' + esc(P.person) + ' LAB</span> · ' + esc(P.langKo) + ' 말하기';
  }

  // 아직 수업 화면이 없는 프로필: 프로필 정보 + 첫 수업(수준 진단) 안내
  function home() {
    const tabs = document.getElementById("tabs"); if (tabs) tabs.style.display = "none";
    const lv = P.levels ? "읽기 " + P.levels.read + " · 듣기 " + P.levels.listen + " · 말하기 " + P.levels.speak : (P.levelHint || "미정") + " (진단 전)";
    const row = (k, v) => '<tr><th style="width:110px">' + k + '</th><td>' + v + '</td></tr>';
    document.getElementById("view").innerHTML =
      '<div class="g c2e">' +
        '<div class="card"><h3>프로필</h3><table>' +
          row("이름", esc(P.person) + (P.age ? " (" + P.age + "살)" : P.born ? " (" + P.born + "년생)" : "")) +
          row("배우는 언어", esc(P.langKo)) +
          row("현재 수준", esc(lv)) +
          row("목표", P.goal ? esc(P.goal) : "첫 수업 진단 뒤 단계별로 정해요") +
          row("수업", esc(P.schedule)) +
          row("시작일", P.start ? esc(P.start) : "첫 수업(진단) 날") +
          row("메모", esc(P.note || "")) +
        '</table></div>' +
        '<div class="card"><h3>첫 수업 · 수준 진단 (15분)</h3>' +
          '<div style="font-size:15px;line-height:1.7">첫 수업은 CEFR 기준 <b>수준 진단</b>이에요. 읽기·듣기·말하기 수준을 재고, 그 결과로 시작 수준과 단계별 목표를 정해요.</div>' +
          '<div class="small" style="margin-top:10px">진단 지시문과 진단 기록 저장은 다음 단계에서 열려요. 지금은 프로필과 메뉴만 준비된 상태예요.</div>' +
          '<button class="btn" style="margin-top:14px;width:100%;opacity:.5" disabled>진단 시작 (준비 중)</button>' +
        '</div>' +
      '</div>';
  }

  function init() { bar(); if (id !== DEFAULT) home(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
