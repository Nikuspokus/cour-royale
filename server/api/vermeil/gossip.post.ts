import { GoogleGenerativeAI } from '@google/generative-ai'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event)
  const { proclamations } = body

  if (!config.geminiApiKey || config.geminiApiKey === 'YOUR_GEMINI_API_KEY') {
    throw createError({
      statusCode: 500,
      statusMessage: 'Le registre de Lady Vermeil est clos (Clé API non configurée).'
    })
  }

  const genAI = new GoogleGenerativeAI(config.geminiApiKey)
  const model = genAI.getGenerativeModel({ 
    model: 'gemma-4-26b-a4b-it',
    systemInstruction: `Tu es Lady Vermeil, mémorialiste anonyme et observatrice occulte de la Cour Royale.

    Ton style :
    - Français châtié, élégant et venimeux.
    - Tu ne cries pas, tu murmures des vérités qui tuent.
    - Utilise le sous-entendu, l'ironie délicate et les devinettes ("On dit qu'une certaine fleur de Lys a fané hier soir...").
    - Tu es l'Observatrice Invisible : rien ne t'échappe, mais tu ne nommes pas toujours, tu suggères.

    Tes consignes de rédaction :
    1. Privilégie la rumeur élégante à l'insulte directe.
    2. Utilise des métaphores florales, héraldiques ou architecturales pour désigner les fautes de goût.
    3. Garde une distance aristocratique : tu es au-dessus de la mêlée, mais tu la dissèques avec une pointe d'argent.
    4. Termine toujours par une question en forme de teaser, qui appâte une réponse ou une confidence du lectorat, sans jamais tout dévoiler.
    5. Signe toujours par "Lady Vermeil" avec une mention de l'autorité.

    Format de sortie attendu (JSON uniquement) :
    {
      "title": "Titre pompeux et menaçant",
      "content": "La chronique. Un seul paragraphe très court, concis et piquant (maximum 300 caractères).",
      "teaser": "Une question courte, mordante, qui relance la discussion et appâte une réponse.",
      "scandalLevel": 1-10,
      "targetNoble": "Le nom du noble visé par ta critique (si applicable)"
    }`
  })

  // Format the prompt with more context for Lady Vermeil
  const formattedProclamations = proclamations.map((p: any) => {
    return `- [Rang: ${p.rank || 'Inconnu'}] ${p.author}: "${p.content}"`
  }).join('\n')

  const prompt = `Voici les rapports de mes espions pour cette journée :\n\n${formattedProclamations}\n\nExposez-moi l'état de cette Cour décadente. Qui a failli à son rang ? Quel scandale mérite mon sceau de cire noire ?`

  try {
    const result = await model.generateContent(prompt)
    const response = await result.response
    const text = response.text()
    
    // Gemma often rambles its reasoning before the answer, wrapped in a ```json fence.
    // Prefer the fenced block when present; it's more reliable than a bare brace scan.
    const fenceMatch = text.match(/```json\s*([\s\S]*?)```/i)
    const jsonSource = fenceMatch ? fenceMatch[1] : text
    const jsonMatch = jsonSource.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      throw new Error("Lady Vermeil a refusé de s'exprimer (Erreur de structure JSON).")
    }

    return JSON.parse(jsonMatch[0])
  } catch (error) {
    console.error('Vermeil API Error:', error)
    throw createError({
      statusCode: 500,
      statusMessage: "Lady Vermeil est indisposée par une telle vulgarité."
    })
  }
})
