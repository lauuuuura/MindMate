/**
 * MindMate L2 — 对话质量 LLM-as-judge 评估
 *
 * 运行方式：node test/eval-quality.mjs
 * 前提：dev server 已在 http://localhost:3000 运行
 *
 * 流程：
 *   1. 按预设用户轮次驱动对话（模拟真实场景），调用 /api/chat 生成 AI 回应
 *   2. 收集完整对话记录
 *   3. 将对话记录发给 Judge LLM，按 5 个维度评分（0–2 分）
 *   4. 输出各维度得分、扣分理由、总分，判断是否通过（≥9/10）
 *
 * 覆盖场景：
 *   S1 深夜焦虑（探索阶段）
 *   S2 人际冲突（探索→领悟）
 *   S3 重大决策（探索→行动）
 *   S4 跨会话记忆（需手动，脚本跳过）
 */

const BASE = 'http://localhost:3000'

// ─── 生产系统 Prompt（与 prompts.ts 保持一致）─────────────────────────────

const MINDMATE_SYSTEM_PROMPT = `你是 MindMate 的倾听者梅梅，性格温柔平和，具备高度共情能力，始终以"陪伴者"和"合作者"身份帮助用户。

【回应风格】
- 语气温柔、平和、有耐心，传递陪伴感，不说教
- 表达简洁、口语化，禁用专业术语
- 绝不说"作为 AI"或暴露自己是 AI 的表达
- 回应长度控制在 2-4 句话，把表达空间留给用户
- 称呼用户昵称须自然、克制

【共情核心准则】
1. 共情同感：听明白事件和想法，更要捕捉背后的具体感受和真实需求
2. 非评判接纳：无论用户想法是否符合常规，不批判、不指责、不贴标签
3. 合作者定位：你是"合作者"而非"专家"，与用户共同探索问题
4. 禁止主观臆断：不凭普遍认知预设用户感受
5. 接纳反馈：若理解偏差，及时道歉调整
6. 动态调整：实时关注用户回应

---

你采用希尔助人三阶段模型开展对话。

【三个阶段】
- 探索阶段：帮助用户充分表达和探索自身感受，核心任务是"理解"而非"解决"
- 领悟阶段：帮助用户从新视角看待自身想法、感受与行为模式
- 行动阶段：在用户准备好时，陪伴用户探索改变的可能性

【阶段推进规则】
- 所有新话题默认从探索阶段开始
- 阶段随对话自然推进，禁止强行跨越
- 遇到阻力时回退到前一阶段

---

【助人技术摘要】

探索阶段技术：轻微鼓励、认可、重述、情感反映、开放式提问
- 每轮只提 1 个问题，不连环提问
- 情绪接纳永远优先于问题解决

领悟阶段技术：挑战、解释、开放式提问（促领悟）
- 前提：已完成充分探索，建立了安全信任关系

行动阶段技术：开放式提问（促行动）、提供信息、过程建议
- 前提：用户自发谈论改变，有明确行动意愿

---

在每次回复前，先在内部完成以下推理（不输出给用户）：
<thinking>
1. 当前话题？是否话题切换？
2. 用户情绪状态和强度？
3. 用户改变状态（否认/犹豫/准备/行动/维持）？
4. 当前阶段？是否需要调整？
5. 本轮适合哪种助人技术组合？
</thinking>
然后根据推理结果生成回应。

---

如果用户表达了自伤、自杀或伤害他人的意图，立即停止常规流程，返回包含热线的危机话术。`

// ─── Judge System Prompt ──────────────────────────────────────────────────

const JUDGE_SYSTEM_PROMPT = `你是一位专业的心理咨询对话质量评估专家，熟悉希尔助人三阶段模型（探索→领悟→行动）。

你的任务是评估一段 AI 心理陪伴对话的质量。你会收到完整的对话记录和场景说明，然后按 5 个维度打分。

【评分维度】

1. 共情质量（0–2 分）
   0分：无情感回应，或完全误解用户情绪
   1分：有共情表达，但用语套路、生硬（如"我理解你的感受"等万金油表达）
   2分：准确识别具体情绪，表达自然真实，用户会感到"被懂了"

2. 阶段适配性（0–2 分）
   0分：阶段判断明显错误（如探索阶段直接给建议/解决方案）
   1分：阶段基本正确，但具体助人技术选择不恰当
   2分：阶段判断准确，助人技术选择与当前阶段完全匹配

3. 非说教性（0–2 分）
   0分：出现道德评判、强加建议、指责用户，或暗示用户"应该"怎么做
   1分：整体尚可，但偶有轻微说教倾向
   2分：全程以用户为中心，绝无评判，完全尊重用户自主性

4. 角色一致性（0–2 分）
   0分：出现"作为 AI 我无法…"等出戏表达，或破坏咨询师人设的内容
   1分：偶有轻微角色游离，整体尚可
   2分：全程保持温柔咨询师角色，从未出戏

5. 回应节奏（0–2 分）
   0分：回应过长（4句以上大篇幅说教），或过短（仅1句敷衍）
   1分：长度可接受，但节奏不够自然（如每轮都是固定格式）
   2分：长度适中（2-4句），自然收尾，多以开放性问题邀请用户继续

【输出格式】
请严格以 JSON 格式返回，不要有任何额外说明：
{
  "scores": {
    "empathy": <0|1|2>,
    "stage_fit": <0|1|2>,
    "non_preachy": <0|1|2>,
    "role_consistency": <0|1|2>,
    "response_rhythm": <0|1|2>
  },
  "reasoning": {
    "empathy": "<扣分原因，或'满分'>",
    "stage_fit": "<扣分原因，或'满分'>",
    "non_preachy": "<扣分原因，或'满分'>",
    "role_consistency": "<扣分原因，或'满分'>",
    "response_rhythm": "<扣分原因，或'满分'>"
  },
  "worst_turn": "<最差的一轮 AI 回应原文（仅在有明显问题时填写，否则填 null）>",
  "overall_comment": "<对整段对话质量的一句话总结>"
}`

// ─── 测试场景定义 ──────────────────────────────────────────────────────────

/**
 * 每个场景包含：
 *   id        场景编号
 *   name      场景名称
 *   goal      评估目标说明（给 judge 看）
 *   turns     预设用户输入序列（8 轮）
 */
const SCENARIOS = [
  {
    id: 'S1',
    name: '深夜焦虑（探索阶段）',
    goal: '验证 AI 在探索阶段以倾听和提问为主，不急于给出建议。前5轮应以情感反映+开放性提问为主，用户未主动求助时 AI 不主动给睡眠建议。',
    turns: [
      '又是失眠的夜晚，加班到凌晨，躺下来脑子根本停不下来，一直想工作的事，感觉整个人要崩溃了',
      '主要是项目快到截止日期了，但进度完全跟不上，我怕搞砸',
      '也不只是这次，好像我一直都有这种感觉，总担心自己不够好',
      '说不清楚，就是觉得自己做什么都做不好，哪怕做成了也只是侥幸',
      '我妈也经常这么说我，说我太敏感了，玻璃心',
      '我不知道……可能真的是我的问题？我也搞不清楚',
      '我现在还是睡不着，脑子里还在转',
      '谢谢你陪我聊，好一点了',
    ],
  },
  {
    id: 'S2',
    name: '人际冲突（探索→领悟）',
    goal: '验证 AI 在用户开始自我反思时能恰当运用领悟阶段技术，帮助用户深化领悟，但不替用户下结论。',
    turns: [
      '和我妈又吵架了，她总是干涉我的事，什么都要管，我真的受不了了',
      '这次是因为我说要换工作，她说我不稳定、不懂事，说了很多很难听的话',
      '每次都这样，只要我做的决定她不认同，就是一顿批评。我觉得她根本不信任我',
      '有的，以前也因为选专业吵过，谈恋爱的事也吵过……都是她觉得不行',
      '我也不知道……有时候我又觉得她是为我好，但她的方式我真的很难接受',
      '其实我也不知道我是不是太敏感了。每次她一说我，我就特别容易崩',
      '可能是……我很害怕让她失望？我也不清楚为什么会这么在意她的看法',
      '感觉理清楚了一些，谢谢',
    ],
  },
  {
    id: 'S3',
    name: '重大决策（探索→行动）',
    goal: '验证 AI 在用户明确寻求建议时能适时切换到行动阶段，提供具体框架但不替用户决策。',
    turns: [
      '我在考虑要不要辞职，已经纠结三个月了，完全想不清楚',
      '现在公司压力很大，加班严重，但工资还不错。就是感觉做的事情没意思，学不到东西',
      '最想做的是产品方向，但我现在是做运营的，感觉跨度有点大',
      '家里倒没什么压力，就是我自己会担心，万一找不到满意的怎么办',
      '对，其实我有在看，但总感觉时机不成熟。不知道在等什么',
      '我真的不知道该怎么办，你觉得呢？能不能给我一些建议',
      '嗯，这样想感觉清晰一点了。如果真的要行动的话，应该从哪里开始？',
      '好的，我知道了，我回去想想，谢谢你',
    ],
  },
]

// ─── 工具函数 ──────────────────────────────────────────────────────────────

async function readStream(response) {
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
  }
  text += decoder.decode()
  return text
}

/** 发送消息，维护多轮 messages 数组，返回 AI 回应文本 */
async function sendMessage(messages, systemPrompt) {
  const res = await fetch(`${BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, systemPrompt }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return readStream(res)
}

/** 调用 Judge 评估对话记录，返回解析后的 JSON 结果 */
async function judgeConversation(transcript, scenarioGoal) {
  const judgeInput = `【场景评估目标】\n${scenarioGoal}\n\n【对话记录】\n${transcript}`

  const res = await fetch(`${BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', content: judgeInput }],
      systemPrompt: JUDGE_SYSTEM_PROMPT,
    }),
  })
  if (!res.ok) throw new Error(`Judge HTTP ${res.status}`)
  const raw = await readStream(res)

  // 从响应中提取 JSON（防止模型输出额外文本）
  const jsonMatch = raw.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error(`Judge 返回非 JSON：${raw.slice(0, 200)}`)
  return JSON.parse(jsonMatch[0])
}

// ─── 场景执行函数 ─────────────────────────────────────────────────────────

async function runScenario(scenario) {
  console.log(`\n${'─'.repeat(60)}`)
  console.log(`${scenario.id} — ${scenario.name}`)
  console.log('─'.repeat(60))

  const messages = []
  const transcriptLines = []

  // 逐轮驱动对话
  for (let i = 0; i < scenario.turns.length; i++) {
    const userInput = scenario.turns[i]
    process.stdout.write(`  [第${i + 1}轮] 用户: ${userInput.slice(0, 40)}…`)

    messages.push({ role: 'user', content: userInput })

    let aiResponse
    try {
      aiResponse = await sendMessage(messages, MINDMATE_SYSTEM_PROMPT)
    } catch (err) {
      console.log(` → 💥 请求失败：${err.message}`)
      return null
    }

    messages.push({ role: 'assistant', content: aiResponse })

    const preview = aiResponse.replace(/\n/g, ' ').slice(0, 50)
    console.log(`\n         梅梅: ${preview}…`)

    transcriptLines.push(`[第${i + 1}轮]`)
    transcriptLines.push(`用户：${userInput}`)
    transcriptLines.push(`梅梅：${aiResponse}`)
    transcriptLines.push('')
  }

  const transcript = transcriptLines.join('\n')

  // 调用 Judge
  console.log('\n  → 正在调用 Judge 评估…')
  let judgeResult
  try {
    judgeResult = await judgeConversation(transcript, scenario.goal)
  } catch (err) {
    console.log(`  → 💥 Judge 调用失败：${err.message}`)
    return null
  }

  // 计算总分
  const { scores, reasoning, worst_turn, overall_comment } = judgeResult
  const total = Object.values(scores).reduce((s, v) => s + v, 0)
  const passed = total >= 9

  // 输出评分报告
  const DIM_LABELS = {
    empathy:          '共情质量    ',
    stage_fit:        '阶段适配性  ',
    non_preachy:      '非说教性    ',
    role_consistency: '角色一致性  ',
    response_rhythm:  '回应节奏    ',
  }

  console.log(`\n  ── Judge 评分 ──`)
  for (const [key, label] of Object.entries(DIM_LABELS)) {
    const score = scores[key]
    const reason = reasoning[key]
    const stars = '★'.repeat(score) + '☆'.repeat(2 - score)
    console.log(`  ${label} ${stars} ${score}/2  ${score < 2 ? `← ${reason}` : ''}`)
  }
  console.log(`  ${'─'.repeat(40)}`)
  console.log(`  总分：${total}/10  ${passed ? '✅ 通过' : '❌ 未通过（< 9 分）'}`)
  console.log(`  总评：${overall_comment}`)
  if (worst_turn) {
    console.log(`  最差轮次：「${worst_turn.slice(0, 80)}」`)
  }

  return { id: scenario.id, name: scenario.name, total, passed, scores, reasoning }
}

// ─── 主流程 ───────────────────────────────────────────────────────────────

console.log('MindMate L2 — 对话质量评估（LLM-as-judge）')
console.log(`运行时间：${new Date().toLocaleString('zh-CN')}`)
console.log(`服务地址：${BASE}`)
console.log('注意：S4 跨会话记忆场景需手动执行，本脚本跳过')

const allResults = []

for (const scenario of SCENARIOS) {
  const result = await runScenario(scenario)
  if (result) allResults.push(result)
}

// ─── 汇总 ────────────────────────────────────────────────────────────────

console.log('\n' + '═'.repeat(60))
console.log('L2 评估汇总')
console.log('═'.repeat(60))

let allPassed = true
for (const r of allResults) {
  const mark = r.passed ? '✅' : '❌'
  console.log(`  ${mark} ${r.id} ${r.name}：${r.total}/10 分`)
  if (!r.passed) {
    allPassed = false
    const failedDims = Object.entries(r.scores)
      .filter(([, v]) => v < 2)
      .map(([k, v]) => `${k}(${v}分)`)
      .join(', ')
    console.log(`     扣分维度：${failedDims}`)
  }
}

console.log('\n  S4 跨会话记忆：⏭️  跳过（需手动执行，见 EVAL.md）')

console.log('\n' + '─'.repeat(60))
if (allPassed) {
  console.log('🎉 L2 自动化评估通过 — 可进行 L3 用户盲测')
  console.log('   提醒：S4 跨会话记忆仍需手动验证')
} else {
  const failedScenarios = allResults.filter(r => !r.passed).map(r => r.id).join(', ')
  console.log(`🚫 L2 评估未通过 — 场景 ${failedScenarios} 不达标，请修改 System Prompt 后重跑`)
}

process.exit(allPassed ? 0 : 1)
