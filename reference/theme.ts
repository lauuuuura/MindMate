/**
 * MindMate Design Tokens — TypeScript 版本
 *
 * 此文件是前端代码的唯一设计来源。
 * - Tailwind 配置从此文件导入
 * - 当 Figma 变量更新后，由 Claude 通过 Figma MCP 读取并同步覆盖此文件
 *
 */

// ─── 颜色 ────────────────────────────────────────────────────────────────────

export const colors = {
  // 基础色板
  base: {
    ivory:      '#FAF7F4', // 页面底色，暖白象牙
    plumLight:  '#C8A0A8', // 主色，灰调梅粉，不艳
    plumDeep:   '#8B5E6A', // 深色点缀，暗梅红
    ink:        '#3D2A30', // 正文颜色，暖棕黑
    muted:      '#A08890', // 辅助文字，浅灰粉
    bubble:     '#FFF0F3', // AI 对话气泡背景，极淡梅粉
  },

  // 语义化别名（组件直接使用这一层）
  semantic: {
    background:    '#FAF7F4',
    textPrimary:   '#3D2A30',
    textSecondary: '#A08890',
    accent:        '#C8A0A8',
    accentStrong:  '#8B5E6A',
    aiBubble:      '#FFF0F3',
    userBubble:    '#FFFFFF',
  },
} as const

// ─── 字体 ────────────────────────────────────────────────────────────────────

export const typography = {
  fontFamily: {
    serif: "'Noto Serif SC', serif",     // 正文、AI 回复——书卷气，温柔
    sans:  "'Noto Sans SC', sans-serif", // UI 元素、按钮——清晰易读
  },
  lineHeight: {
    body: 1.8,  // 正文行距，呼吸感强
    ui:   1.5,
  },
  fontSize: {
    xs:   '12px',
    sm:   '14px',
    base: '16px',
    lg:   '18px',
    xl:   '24px',
    '2xl': '32px',
  },
} as const

// ─── 间距 ────────────────────────────────────────────────────────────────────

export const spacing = {
  1:  '4px',
  2:  '8px',
  3:  '12px',
  4:  '16px',
  6:  '24px',
  8:  '32px',
  12: '48px',
  16: '64px',
} as const

// ─── 圆角 ────────────────────────────────────────────────────────────────────

export const borderRadius = {
  sm:   '8px',
  md:   '16px',  // 统一圆角，柔和不幼稚
  lg:   '24px',
  full: '9999px',
} as const

// ─── 阴影 ────────────────────────────────────────────────────────────────────

export const shadow = {
  soft: '0 2px 16px rgba(139, 94, 106, 0.08)', // 漫射阴影，带梅色调
  card: '0 4px 32px rgba(139, 94, 106, 0.12)',
} as const

// ─── 动效 ────────────────────────────────────────────────────────────────────

export const motion = {
  duration: {
    fast:   '150ms',
    normal: '300ms',
    slow:   '500ms',
  },
  easing: {
    default: 'cubic-bezier(0.4, 0, 0.2, 1)',
  },
} as const

// ─── 梅花装饰规则 ──────────────────────────────────────────────────────────────

export const plumMotif = {
  backgroundOpacity: 0.06, // 背景枝条剪影透明度，若隐若现
  petalCount: 5,
  /**
   * 使用规则：克制为美
   * ✅ 允许：AI 头像、loading 动画、分割线
   * ❌ 禁止：满屏堆砌、强调色区域重复出现
   */
} as const

// ─── Tailwind 扩展配置（复制到 tailwind.config.ts 的 theme.extend） ──────────

export const tailwindExtend = {
  colors: {
    background:   colors.semantic.background,
    'text-base':  colors.semantic.textPrimary,
    'text-muted': colors.semantic.textSecondary,
    accent:       colors.semantic.accent,
    'accent-strong': colors.semantic.accentStrong,
    'ai-bubble':  colors.semantic.aiBubble,
    'user-bubble': colors.semantic.userBubble,
    plum: {
      light: colors.base.plumLight,
      deep:  colors.base.plumDeep,
    },
  },
  fontFamily: {
    serif: [typography.fontFamily.serif],
    sans:  [typography.fontFamily.sans],
  },
  borderRadius: {
    sm:   borderRadius.sm,
    md:   borderRadius.md,
    lg:   borderRadius.lg,
  },
  boxShadow: {
    soft: shadow.soft,
    card: shadow.card,
  },
} as const
