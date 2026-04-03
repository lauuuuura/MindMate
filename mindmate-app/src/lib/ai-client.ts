import OpenAI from 'openai'

export const aiClient = new OpenAI({
  apiKey: process.env.DASHSCOPE_API_KEY,
  baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
})

export const currentModel = process.env.QWEN_MODEL ?? 'qwen-plus'
