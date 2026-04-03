import { aiClient, currentModel } from '@/lib/ai-client'
import type { Stream } from 'openai/streaming'
import type { ChatCompletionChunk } from 'openai/resources'

export const runtime = 'nodejs'

const THINK_OPEN_RE = /<think(?:ing)?>/
const THINK_CLOSE_RE = /<\/think(?:ing)?>/

/** Returns how many trailing chars of `s` could be a partial think-open tag prefix */
function trailingTagPrefix(s: string): number {
  for (const tag of ['<thinking>', '<think>']) {
    for (let len = Math.min(tag.length - 1, s.length); len >= 1; len--) {
      if (s.endsWith(tag.slice(0, len))) return len
    }
  }
  return 0
}

export async function POST(req: Request) {
  try {
    const { messages, systemPrompt } = await req.json()

    if (!Array.isArray(messages) || typeof systemPrompt !== 'string') {
      return new Response('Bad Request', { status: 400 })
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const params: any = {
      model: currentModel,
      max_tokens: 500,
      stream: true,
      enable_thinking: false,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
      ],
    }
    const stream = await aiClient.chat.completions.create(params) as unknown as Stream<ChatCompletionChunk>

    let buffer = ''
    let inThinking = false

    const encoder = new TextEncoder()
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const text = chunk.choices[0]?.delta?.content ?? ''
            if (!text) continue

            buffer += text

            let output = ''
            // eslint-disable-next-line no-constant-condition
            while (true) {
              if (!inThinking) {
                const match = THINK_OPEN_RE.exec(buffer)
                if (!match) {
                  // No complete opening tag — hold back any partial tag at end
                  const holdLen = trailingTagPrefix(buffer)
                  output += buffer.slice(0, buffer.length - holdLen)
                  buffer = holdLen > 0 ? buffer.slice(buffer.length - holdLen) : ''
                  break
                }
                output += buffer.slice(0, match.index)
                buffer = buffer.slice(match.index + match[0].length)
                inThinking = true
              } else {
                const match = THINK_CLOSE_RE.exec(buffer)
                if (!match) {
                  // Thinking block not yet closed — keep buffering
                  break
                }
                buffer = buffer.slice(match.index + match[0].length)
                inThinking = false
              }
            }

            if (output) controller.enqueue(encoder.encode(output))
          }

          // Flush any remaining content
          if (buffer && !inThinking) {
            controller.enqueue(encoder.encode(buffer))
          }
          controller.close()
        } catch (err) {
          controller.error(err)
        }
      },
    })

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Transfer-Encoding': 'chunked',
      },
    })
  } catch (err) {
    console.error('[chat] error:', err)
    return new Response('Internal Server Error', { status: 500 })
  }
}
