import { Router } from "express";
import OpenAI from "openai";

const router = Router();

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

function createOpenAiClient(): OpenAI | null {
  const apiKey = process.env["OPENAI_API_KEY"];
  return apiKey ? new OpenAI({ apiKey }) : null;
}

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

    const openai = createOpenAiClient();
    if (!openai) {
      res.status(503).json({ error: "Coach indisponible: OPENAI_API_KEY manquante" });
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

    const openai = createOpenAiClient();
    if (!openai) {
      res.status(503).json({ error: "Planification indisponible: OPENAI_API_KEY manquante", plans: [] });
      return;
    }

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

const SCAN_FISH_PROMPT = `Tu es un expert ichtyologue specialise dans les poissons d'eau douce de France.
Analyse cette photo et identifie le poisson.

Especes prioritaires (carnassiers France): brochet, perche, sandre, truite, black-bass, ombre, breme, carpe, gardon, tanche, chevesne, barbeau.

Reponds UNIQUEMENT avec ce JSON valide:
{
  "species": "Nom francais complet du poisson",
  "speciesId": "brochet|perche|sandre|truite|carpe|black-bass|autre",
  "estimatedLengthCm": 65,
  "estimatedWeightKg": 2.8,
  "confidence": "high|medium|low",
  "description": "2-3 phrases sur les caracteristiques physiques observees et l'etat du poisson",
  "legalNote": "Taille minimum legale en France et regle applicable (ex: brochet 50 cm). Null si inconnue."
}

Si ce n'est pas un poisson, image trop floue ou impossible a identifier:
{
  "species": null,
  "speciesId": null,
  "estimatedLengthCm": null,
  "estimatedWeightKg": null,
  "confidence": "low",
  "description": null,
  "legalNote": null
}`;

router.post("/scan-fish", async (req, res) => {
  try {
    const { imageBase64 } = req.body as { imageBase64: string };

    if (!imageBase64) {
      res.status(400).json({ error: "imageBase64 requis" });
      return;
    }

    const openai = createOpenAiClient();
    if (!openai) {
      res.status(503).json({
        species: null,
        speciesId: null,
        estimatedLengthCm: null,
        estimatedWeightKg: null,
        confidence: "low",
        description: null,
        legalNote: null,
        error: "Scan indisponible: OPENAI_API_KEY manquante",
      });
      return;
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: SCAN_FISH_PROMPT },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${imageBase64}`,
                detail: "low",
              },
            },
          ],
        },
      ],
      max_tokens: 600,
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(content);
    res.json(parsed);
  } catch (err) {
    req.log.error({ err }, "Scan fish error");
    res.status(500).json({
      species: null,
      speciesId: null,
      estimatedLengthCm: null,
      estimatedWeightKg: null,
      confidence: "low",
      description: null,
      legalNote: null,
    });
  }
});

export default router;
