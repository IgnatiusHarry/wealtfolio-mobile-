// @ts-nocheck
// Modern assistant routes mounted directly (not via the auto-generated legacy
// router). Currently: voice expense entry. Reuses the legacy auth middleware
// and the shared assistant core so saved transactions are identical to text.
import { Router, type IRouter, json } from "express";
import { withAuth } from "../legacy/lib/authMiddleware";
import { processParsed } from "../legacy/lib/assistantCore";
import { transcribeAndParse } from "../legacy/lib/voiceTranscribe";
import { safeString } from "../legacy/lib/inputValidator";

const assistantRouter: IRouter = Router();

// Audio arrives base64-encoded in JSON; the global json parser caps at 100kb,
// so use a larger limit just for this route.
const audioJson = json({ limit: "25mb" });

async function voiceHandler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const audio = typeof req.body?.audio === "string" ? req.body.audio : "";
  const format = safeString(req.body?.format || "wav", 10).toLowerCase();
  if (!audio) return res.status(400).json({ error: "audio is required" });

  let transcript = "";
  let parsed = null;
  let modelReply = null;
  try {
    const out = await transcribeAndParse(audio, format);
    transcript = out.transcript;
    parsed = out.parsed;
    modelReply = out.reply;
  } catch (e) {
    return res
      .status(502)
      .json({ error: `Transkripsi gagal: ${e?.message || "unknown error"}` });
  }

  const result = await processParsed({
    db: req.db,
    userId: String(req.user?.id || ""),
    isDemo: Boolean(req.isDemo),
    parsed,
    sourceText: transcript,
  });

  if (result && result.kind === "error") {
    return res.status(500).json({ transcript, error: result.error || result.reply });
  }

  if (result) {
    return res.json({
      transcript,
      kind: result.kind,
      reply: result.reply,
      ...(result.transaction ? { transaction: result.transaction } : {}),
    });
  }

  // Not a transaction → echo the model's friendly reply (or guidance).
  return res.json({
    transcript,
    kind: "answer",
    reply:
      modelReply ||
      'Aku belum menangkap transaksinya. Coba sebut nominalnya, mis. "keluar lima puluh ribu untuk makan siang".',
  });
}

const guardedVoice = withAuth(voiceHandler, {
  requireAuth: true,
  allowedMethods: ["POST"],
  // Allow the demo (no-Supabase) flow: transcribe + reply without persisting.
  allowDemo: true,
});

assistantRouter.post("/assistant/voice", audioJson, (req, res, next) =>
  Promise.resolve(guardedVoice(req, res)).catch(next),
);

export default assistantRouter;
