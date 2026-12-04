// TK LAB 공유 저장소 API — 수업 기록·기사 승인을 기존 Firebase 프로젝트의 Firestore에 저장
//
// GET  /api/data                                   → { sessions: [...], approvals: {"1":"2026-12-05"}, seeded: true }
// POST /api/data  { type: "session", session }     → 기록 저장 (같은 id면 수정)
// POST /api/data  { type: "delete", id }           → 기록 삭제
// POST /api/data  { type: "seed", sessions: [...] } → 처음 한 번만: data.js의 기존 기록을 옮김
// POST /api/data  { type: "approve", week, date }  → 기사 승인 (date가 null이면 취소)
//
// Firestore 위치: tklab_sessions/{기록 id}  ·  tklab_meta/approvals  ·  tklab_meta/seeded
// 서버(관리자 권한)에서만 접근하므로 Firestore 보안 규칙은 바꿀 필요 없음. 외부 패키지 없이 REST로 호출.
//
// Vercel 환경 변수
//   FIREBASE_SERVICE_ACCOUNT  Firebase 콘솔 > 프로젝트 설정 > 서비스 계정 > 새 비공개 키 생성 → JSON 파일 내용 전체
//   TK_WRITE_KEY              (선택) 저장·수정·삭제 비밀번호
"use strict";
const crypto = require("crypto");

const WRITE_KEY = process.env.TK_WRITE_KEY || "";
const COL = "tklab_sessions", META = "tklab_meta";
const MAX_JSON = 200000;

function account() {
  try {
    const a = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "");
    if (a.project_id && a.client_email && a.private_key) return a;
  } catch (e) {}
  return null;
}

// ---------- Google 액세스 토큰 (서비스 계정 JWT → OAuth) ----------
let tok = { v: "", exp: 0 };
const b64u = (x) => Buffer.from(x).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
async function token(a) {
  const now = Math.floor(Date.now() / 1000);
  if (tok.v && tok.exp - 60 > now) return tok.v;
  const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64u(JSON.stringify({ iss: a.client_email, scope: "https://www.googleapis.com/auth/datastore", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const sig = crypto.createSign("RSA-SHA256").update(head + "." + claim).sign(a.private_key.replace(/\\n/g, "\n"));
  const jwt = head + "." + claim + "." + b64u(sig);
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + jwt
  });
  if (!r.ok) throw new Error("token " + r.status);
  const d = await r.json();
  tok = { v: d.access_token, exp: now + (d.expires_in || 3600) };
  return tok.v;
}

// ---------- Firestore REST ----------
async function fs(a, method, path, body) {
  const url = "https://firestore.googleapis.com/v1/projects/" + a.project_id + "/databases/(default)/documents/" + path;
  const r = await fetch(url, { method, headers: { Authorization: "Bearer " + (await token(a)), "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 404 && method === "GET") return null;
  if (r.status === 409) return { conflict: true };
  if (!r.ok) throw new Error("firestore " + r.status);
  return r.status === 204 ? {} : r.json();
}
const str = (v) => ({ stringValue: String(v == null ? "" : v) });
const getStr = (doc, k) => (doc && doc.fields && doc.fields[k] && doc.fields[k].stringValue) || "";

async function listSessions(a) {
  const out = []; let page = "";
  for (let i = 0; i < 20; i++) {
    const d = await fs(a, "GET", COL + "?pageSize=300" + (page ? "&pageToken=" + encodeURIComponent(page) : ""));
    ((d && d.documents) || []).forEach((doc) => { try { out.push(JSON.parse(getStr(doc, "json"))); } catch (e) {} });
    page = d && d.nextPageToken; if (!page) break;
  }
  return out;
}
const sessionDoc = (s) => ({ fields: { json: str(JSON.stringify(s)), date: str(s.date), topic: str(s.topic), updated: str(new Date().toISOString()) } });
const validSession = (s) => s && typeof s === "object" && typeof s.id === "string" && /^[\w.-]{1,80}$/.test(s.id) &&
  /^\d{4}-\d{2}-\d{2}$/.test(s.date || "") && Array.isArray(s.utterances) && s.scores && typeof s.scores === "object";

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const a = account();
  if (!a) return res.status(503).json({ error: "storage-not-configured" });
  try {
    if (req.method === "GET") {
      const [sessions, appr, seeded] = await Promise.all([listSessions(a), fs(a, "GET", META + "/approvals"), fs(a, "GET", META + "/seeded")]);
      let approvals = {}; try { approvals = JSON.parse(getStr(appr, "json") || "{}"); } catch (e) {}
      return res.status(200).json({ sessions, approvals, seeded: !!seeded, locked: !!WRITE_KEY });
    }
    if (req.method !== "POST") { res.setHeader("Allow", "GET, POST"); return res.status(405).json({ error: "method" }); }

    if (WRITE_KEY && req.headers["x-tk-key"] !== WRITE_KEY) return res.status(401).json({ error: "bad-key" });
    let b = req.body;
    if (typeof b === "string") { try { b = JSON.parse(b); } catch (e) { b = null; } }
    if (!b || typeof b !== "object") return res.status(400).json({ error: "bad-body" });

    if (b.type === "session") {
      if (!validSession(b.session)) return res.status(400).json({ error: "bad-session" });
      if (JSON.stringify(b.session).length > MAX_JSON) return res.status(413).json({ error: "too-large" });
      await fs(a, "PATCH", COL + "/" + b.session.id, sessionDoc(b.session));
      return res.status(200).json({ ok: true });
    }
    if (b.type === "delete") {
      if (typeof b.id !== "string" || !/^[\w.-]{1,80}$/.test(b.id)) return res.status(400).json({ error: "bad-id" });
      await fs(a, "DELETE", COL + "/" + b.id);
      return res.status(200).json({ ok: true });
    }
    if (b.type === "seed") {
      const first = await fs(a, "POST", META + "?documentId=seeded", { fields: { at: str(new Date().toISOString()) } });
      if (first && first.conflict) return res.status(200).json({ ok: true, skipped: true }); // 이미 옮김
      const list = Array.isArray(b.sessions) ? b.sessions.filter(validSession).slice(0, 50) : [];
      for (const s of list) await fs(a, "PATCH", COL + "/" + s.id, sessionDoc(s));
      return res.status(200).json({ ok: true, count: list.length });
    }
    if (b.type === "approve") {
      const w = String(b.week || "");
      if (!/^\d{1,2}$/.test(w)) return res.status(400).json({ error: "bad-week" });
      let m = {}; try { m = JSON.parse(getStr(await fs(a, "GET", META + "/approvals"), "json") || "{}"); } catch (e) {}
      if (b.date && /^\d{4}-\d{2}-\d{2}$/.test(b.date)) m[w] = b.date; else delete m[w];
      await fs(a, "PATCH", META + "/approvals", { fields: { json: str(JSON.stringify(m)) } });
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: "bad-type" });
  } catch (e) {
    return res.status(502).json({ error: "storage-error" });
  }
};
