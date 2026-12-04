// TK LAB 공유 저장소 API — 수업 기록·기사 승인을 한곳(Upstash Redis, Vercel Marketplace)에 저장
//
// GET  /api/data                                   → { sessions: [...], approvals: {"1":"2026-12-05"}, seeded: true }
// POST /api/data  { type: "session", session }     → 기록 저장 (같은 id면 수정)
// POST /api/data  { type: "delete", id }           → 기록 삭제
// POST /api/data  { type: "seed", sessions: [...] } → 처음 한 번만: data.js의 기존 기록을 옮김
// POST /api/data  { type: "approve", week, date }  → 기사 승인 (date가 null이면 취소)
//
// 환경 변수 (Vercel에서 저장소를 연결하면 자동으로 생김)
//   KV_REST_API_URL / KV_REST_API_TOKEN   (또는 UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN)
//   TK_WRITE_KEY  (직접 추가, 선택) — 설정하면 저장·수정·삭제할 때 이 비밀번호가 필요함
"use strict";

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const WRITE_KEY = process.env.TK_WRITE_KEY || "";
const K_SESS = "tk:sessions", K_APPR = "tk:approvals", K_SEED = "tk:seeded";
const MAX_JSON = 200000; // 기록 하나 최대 크기 (대화 전문 포함)

async function redis(cmds) {
  const r = await fetch(URL_.replace(/\/$/, "") + "/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(cmds)
  });
  if (!r.ok) throw new Error("redis " + r.status);
  const out = await r.json();
  out.forEach((x) => { if (x && x.error) throw new Error(x.error); });
  return out.map((x) => x.result);
}

const pairs = (arr) => {
  if (arr && !Array.isArray(arr) && typeof arr === "object") return arr;
  const o = {}; for (let i = 0; i + 1 < (arr || []).length; i += 2) o[arr[i]] = arr[i + 1]; return o;
};
const validSession = (s) => s && typeof s === "object" && typeof s.id === "string" && s.id.length > 0 && s.id.length <= 80 &&
  /^\d{4}-\d{2}-\d{2}$/.test(s.date || "") && Array.isArray(s.utterances) && s.scores && typeof s.scores === "object";

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!URL_ || !TOKEN) return res.status(503).json({ error: "storage-not-configured" });
  try {
    if (req.method === "GET") {
      const [s, a, seeded] = await redis([["HGETALL", K_SESS], ["HGETALL", K_APPR], ["GET", K_SEED]]);
      const sessions = [];
      Object.values(pairs(s)).forEach((v) => { try { sessions.push(typeof v === "string" ? JSON.parse(v) : v); } catch (e) {} });
      return res.status(200).json({ sessions, approvals: pairs(a), seeded: !!seeded, locked: !!WRITE_KEY });
    }
    if (req.method !== "POST") { res.setHeader("Allow", "GET, POST"); return res.status(405).json({ error: "method" }); }

    if (WRITE_KEY && req.headers["x-tk-key"] !== WRITE_KEY) return res.status(401).json({ error: "bad-key" });
    let b = req.body;
    if (typeof b === "string") { try { b = JSON.parse(b); } catch (e) { b = null; } }
    if (!b || typeof b !== "object") return res.status(400).json({ error: "bad-body" });

    if (b.type === "session") {
      if (!validSession(b.session)) return res.status(400).json({ error: "bad-session" });
      const json = JSON.stringify(b.session);
      if (json.length > MAX_JSON) return res.status(413).json({ error: "too-large" });
      await redis([["HSET", K_SESS, b.session.id, json]]);
      return res.status(200).json({ ok: true });
    }
    if (b.type === "delete") {
      if (typeof b.id !== "string" || !b.id) return res.status(400).json({ error: "bad-id" });
      await redis([["HDEL", K_SESS, b.id]]);
      return res.status(200).json({ ok: true });
    }
    if (b.type === "seed") {
      const list = Array.isArray(b.sessions) ? b.sessions.filter(validSession).slice(0, 50) : [];
      const [first] = await redis([["SET", K_SEED, new Date().toISOString(), "NX"]]);
      if (first !== "OK") return res.status(200).json({ ok: true, skipped: true }); // 이미 옮김
      if (list.length) await redis([["HSET", K_SESS].concat(...list.map((s) => [s.id, JSON.stringify(s)]))]);
      return res.status(200).json({ ok: true, count: list.length });
    }
    if (b.type === "approve") {
      const w = String(b.week || "");
      if (!/^\d{1,2}$/.test(w)) return res.status(400).json({ error: "bad-week" });
      if (b.date && /^\d{4}-\d{2}-\d{2}$/.test(b.date)) await redis([["HSET", K_APPR, w, b.date]]);
      else await redis([["HDEL", K_APPR, w]]);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: "bad-type" });
  } catch (e) {
    return res.status(502).json({ error: "storage-error" });
  }
};
