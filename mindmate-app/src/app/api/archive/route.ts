import { aiClient, currentModel } from '@/lib/ai-client'
import { buildArchivePrompt } from '@/lib/prompts'
import type { UserData } from '@/lib/storage'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  try {
    const { messages, existingUserData } = await req.json() as {
      messages: Array<{ role: string; content: string }>
      existingUserData: UserData | null
    }

    if (!Array.isArray(messages)) {
      return new Response('Bad Request', { status: 400 })
    }

    if (messages.length < 2) {
      return Response.json({ hasValue: false })
    }

    const prompt = buildArchivePrompt(messages, existingUserData)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const params: any = {
      model: currentModel,
      max_tokens: 2000,
      stream: false,
      enable_thinking: false,
      messages: [{ role: 'user', content: prompt }],
    }
    const response = await aiClient.chat.completions.create(params)

    let raw = response.choices[0]?.message?.content ?? ''

    // Strip any thinking blocks that may have leaked through
    raw = raw.replace(/<think(?:ing)?[\s\S]*?<\/think(?:ing)?>/g, '').trim()

    // Strip markdown code fences if present
    const jsonStr = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim()

    const result = JSON.parse(jsonStr)
    return Response.json(result)
  } catch (err) {
    console.error('[archive] error:', err)
    return Response.json({ hasValue: false })
  }
}
