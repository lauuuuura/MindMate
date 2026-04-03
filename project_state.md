# MindMate 项目进度

> 每次开发对话开始前先看这里，了解当前状态和下一步要做什么。

---

## 当前阶段

**阶段 1 — MVP 开发完成，待部署**

所有核心功能已实现，构建通过（无错误）。待填写真实 API Key 后可本地运行和部署。

---

## 已完成

| 内容 | 文件 | 状态 |
|------|------|------|
| 产品需求文档 | `PRD.md` v1.4 | ✅ |
| 技术设计文档 | `TECH.md` v1.2 | ✅ |
| 设计 Token（TypeScript） | `reference/theme.ts` | ✅ |
| Next.js 16 项目初始化 | `mindmate-app/` | ✅ |
| Tailwind v4 + 设计 Token | `src/app/globals.css` | ✅ |
| 数据类型 + localStorage 工具 | `src/lib/storage.ts` | ✅ |
| System Prompt 六模块拼装 | `src/lib/prompts.ts` | ✅ |
| AI 客户端（阿里云百炼） | `src/lib/ai-client.ts` | ✅ |
| Chat API Route（流式输出） | `src/app/api/chat/route.ts` | ✅ |
| Archive API Route（归档） | `src/app/api/archive/route.ts` | ✅ |
| Proxy（来源验证） | `src/proxy.ts` | ✅ |
| 引导页（Onboarding） | `src/app/onboarding/page.tsx` | ✅ |
| 对话主页 | `src/app/page.tsx` | ✅ |
| 消息气泡组件 | `src/components/MessageBubble.tsx` | ✅ |
| 数据管理面板 | `src/components/DataPanel.tsx` | ✅ |
| 字体配置（Noto Sans/Serif SC） | `src/app/layout.tsx` | ✅ |
| 环境变量模板 | `mindmate-app/.env.local` | ✅ |

---

## 下一步（待完成）

1. **填写 API Key** — 编辑 `mindmate-app/.env.local`，填入真实的 `DASHSCOPE_API_KEY`
2. **本地验证**
   ```
   cd mindmate-app
   npm run dev
   ```
   按 PRD 验收清单逐项测试
3. **部署到 Vercel**
   - 连接 GitHub 仓库
   - 在 Vercel 项目设置中添加环境变量（`DASHSCOPE_API_KEY`、`QWEN_MODEL`、`ALLOWED_ORIGIN`）
   - 触发首次部署

---

## 已知问题 / 待决策

| 编号 | 类型 | 描述 | 优先级 |
|------|------|------|--------|
| D1 | 待决策 | 速率限制当前仅做来源验证，未集成 Upstash Redis；如需上线防滥用，需补充 | P2 |
| D2 | 待观察 | `beforeunload` 归档在 iOS Safari 不可靠，属于已知限制，主路径（新对话按钮）可靠 | P3 |

---

## 关键约束（开发时随时参考）

- API Key 只存服务端环境变量，绝不出现在前端代码
- 所有档案存 `localStorage`，键名 `mindmate_user_data`
- 用户单条消息上限 500 字，AI 回应 `max_tokens = 500`
- 梅花装饰元素透明度 ≤ 8%，克制使用
- 响应式：移动端（375px）和桌面端（1440px）均需测试

---

## 项目目录结构

```
mindmate-app/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/route.ts       # 流式对话 API
│   │   │   └── archive/route.ts    # 会话归档 API
│   │   ├── onboarding/page.tsx     # 首次引导页
│   │   ├── page.tsx                # 对话主页
│   │   ├── layout.tsx              # 根布局（字体）
│   │   └── globals.css             # Tailwind v4 + 设计 Token
│   ├── components/
│   │   ├── MessageBubble.tsx       # 消息气泡 + Typing indicator
│   │   └── DataPanel.tsx           # 数据管理侧滑面板
│   ├── lib/
│   │   ├── storage.ts              # localStorage 工具 + 数据类型
│   │   ├── prompts.ts              # System Prompt 六模块 + 归档 Prompt
│   │   └── ai-client.ts            # OpenAI SDK 初始化（指向阿里云百炼）
│   └── proxy.ts                    # 来源验证 Proxy
└── .env.local                      # 环境变量（需填写真实 Key）
```

---

*最后更新：2026-04-02*
