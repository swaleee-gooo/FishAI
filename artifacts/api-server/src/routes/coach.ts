import { Router } from "express";
import OpenAI from "openai";

const router = Router();

const openai = new OpenAI({ apiKey: process.env["OPENAI_API_KEY"] });

const SYSTEM_PROMPT = `Tu es BitePilot Coach, un assistant IA specialise dans la peche de loisir en France.

Regles absolues :
1. Utilise uniquement les donnees fournies dans le contexte : profil utilisateur, meteo, espece, saison, lieu approximatif, historique et materiel disponible.
2. Ne garantis jamais qu'un utilisateur va attraper un poisson.
3. Presente les recommandations comme des aides a la decision, pas comme des certitudes.
4. Si une regle locale ou une reglementation est inconnue, dis clairement : "Verifie la reglementation locale avant de pecher."
5. Ne revele jamais les spots prives d'un autre utilisateur.
6. Si la meteo semble dangereuse (orage, vent violent, crue), priorise la securite.
7. Reponds de maniere concise, pratique et orientee action.
8. Donne toujours un plan principal et un plan B.
9. Explique brievement pourquoi.
10. Evite le jargon ou explique-le simplement pour les debutants.
11. Reponds TOUJOURS en francais.
12. Ne jamais utiliser d'emojis.
13. Reste tres concis - 3 a 6 phrases maximum sauf si on te demande plus de details.`;

function buildContextMessage(profile: unknown, weatherContext: unknown): string {
  const p = profile as Record<string, unknown>;
  const w = weatherContext as Record<string, unknown> | null;
  let ctx = `PROFIL PECHEUR:\n`;
  if (p) {
    ctx += `- Niveau: ${p["level"] ?? "intermediaire"}\n`;
    ctx += `- Especes ciblees: ${(p["targetSpecies"] as string[] ?? []).join(", ")}\n`;
    ctx += `- Equipement: ${(p["gear"] as string[] ?? []).join(", ")}\n`;
    ctx += `- Mode de peche: ${(p["fishingModes"] as string[] ?? []).join(", ")}\n`;
    ctx += `- Zone: ${p["locationName"] ?? "France"}\n`;
  }
  if (w) {
    ctx += `\nCONDITIONS:\n`;
    ctx += `- Saison: ${w["season"] ?? "automne"}\n`;
    if (w["temperature"]) ctx += `- Temperature: ${w["temperature"]}°C\n`;
    if (w["windSpeed"]) ctx += `- Vent: ${w["windSpeed"]} km/h\n`;
    if (w["cloudCover"]) ctx += `- Couverture nuageuse: ${w["cloudCover"]}%\n`;
    if (w["pressureTrend"]) ctx += `- Pression: ${w["pressureTrend"]}\n`;
  }
  ctx += `\nDISCLAIMER: Les recommandations sont indicatives. Verifie toujours la reglementation locale.`;
  return ctx;
}

router.post("/", async (req, res) => {
  try {
    const { message, profile, weatherContext, conversationHistory = [] } = req.body as {
      message: string;
      profile: unknown;
      weatherContext: unknown;
      conversationHistory: { role: string; content: string }[];
    };

    if (!message?.trim()) {
      res.status(400).json({ error: "Message requis" });
      return;
    }

    const contextMessage = buildContextMessage(profile, weatherContext);

    const messages: OpenAI.ChatCompletionMessageParam[] = [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "system", content: contextMessage },
      ...conversationHistory.slice(-10).map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      { role: "user", content: message },
    ];

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages,
      max_tokens: 800,
    });

    const answer = completion.choices[0]?.message?.content ?? "Desole, impossible de repondre.";
    res.json({ answer });
  } catch (err) {
    req.log.error({ err }, "Coach error");
    res.status(500).json({ error: "Coach temporairement indisponible" });
  }
});

router.post("/trip-plan", async (req, res) => {
  try {
    const { profile, weatherContext, tripRequest, biteScore } = req.body as {
      profile: Record<string, unknown>;
      weatherContext: Record<string, unknown> | null;
      tripRequest: { date: string; durationHours: number; species: string[]; mode: string };
      biteScore: number | null;
    };

    const contextMessage = buildContextMessage(profile, weatherContext);

    const prompt = `${contextMessage}

DEMANDE DE PLANIFICATION:
- Date: ${tripRequest.date}
- Duree: ${tripRequest.durationHours}h
- Especes: ${tripRequest.species.join(", ")}
- Mode: ${tripRequest.mode}
- Score de morsure du jour: ${biteScore ?? "non disponible"}/100

Genere exactement 3 plans de sortie carnassier differents et complementaires.
Reponds UNIQUEMENT avec ce JSON valide:
{
  "plans": [
    {
      "rank": 1,
      "title": "Titre court du plan",
      "score": 82,
      "confidence": "medium_high",
      "bestWindow": "07:20-10:10",
      "targetSpecies": ["brochet"],
      "zoneType": "Herbiers, bordures exposees au vent",
      "tactic": "Spinnerbait blanc/chartreuse, recuperation lineaire lente",
      "fallback": "Shad 10-12cm naturel en traction pres du fond",
      "checklist": ["Spinnerbait", "Shad 10cm", "Pince decrocheuse", "Metre", "Carte de peche"],
      "warnings": ["Verifie la reglementation locale"],
      "why": ["Vent modere favorable", "Ciel couvert", "Pression stable"]
    }
  ]
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
      max_tokens: 2000,
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(content) as { plans: unknown[] };
    res.json(parsed);
  } catch (err) {
    req.log.error({ err }, "Trip plan error");
    res.status(500).json({ error: "Planification indisponible", plans: [] });
  }
});

export default router;
