// Phase 1 + 2 new tables
export const phase1Schema: Record<string, string> = {
  // Page Templates
  page_templates: `
    CREATE TABLE IF NOT EXISTS page_templates (
      id TEXT PRIMARY KEY,
      space_id TEXT,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      icon TEXT DEFAULT '📋',
      content TEXT NOT NULL,
      created_by TEXT NOT NULL,
      is_system INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    )
  `,

  // Page Comments
  page_comments: `
    CREATE TABLE IF NOT EXISTS page_comments (
      id TEXT PRIMARY KEY,
      page_id TEXT NOT NULL,
      parent_id TEXT,
      content TEXT NOT NULL,
      mentions TEXT DEFAULT '[]',
      created_by TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      deleted_at DATETIME,
      FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_id) REFERENCES page_comments(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    )
  `,

  // Notifications
  notifications: `
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('comment', 'mention', 'page_update', 'space_invite', 'system')),
      title TEXT NOT NULL,
      body TEXT DEFAULT '',
      link TEXT DEFAULT '',
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `,

  // Page Views (raw log)
  page_views: `
    CREATE TABLE IF NOT EXISTS page_views (
      id TEXT PRIMARY KEY,
      page_id TEXT NOT NULL,
      user_id TEXT,
      duration_seconds INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `,

  // Page Stats (aggregated)
  page_stats: `
    CREATE TABLE IF NOT EXISTS page_stats (
      page_id TEXT PRIMARY KEY,
      view_count INTEGER DEFAULT 0,
      unique_viewers INTEGER DEFAULT 0,
      last_viewed_at DATETIME,
      FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE
    )
  `,

  // Space Webhooks (Feishu / DingTalk)
  space_webhooks: `
    CREATE TABLE IF NOT EXISTS space_webhooks (
      id TEXT PRIMARY KEY,
      space_id TEXT NOT NULL,
      provider TEXT NOT NULL CHECK(provider IN ('feishu', 'dingtalk')),
      webhook_url TEXT NOT NULL,
      secret TEXT,
      enabled INTEGER DEFAULT 1,
      events TEXT DEFAULT '["comment","mention","page_update"]',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE
    )
  `,

  // Webhook delivery logs
  webhook_logs: `
    CREATE TABLE IF NOT EXISTS webhook_logs (
      id TEXT PRIMARY KEY,
      webhook_id TEXT NOT NULL,
      event TEXT NOT NULL,
      payload TEXT DEFAULT '{}',
      success INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (webhook_id) REFERENCES space_webhooks(id) ON DELETE CASCADE
    )
  `
};

// Seed default system templates
export const systemTemplates = [
  {
    id: 'tpl-blank',
    name: '空白页',
    description: '从一个空白页面开始',
    icon: '📄',
    content: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] }),
    is_system: 1
  },
  {
    id: 'tpl-daily',
    name: '日报模板',
    description: '每日工作记录与总结',
    icon: '📅',
    content: JSON.stringify({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: '📌 今日工作概览' }] },
        { type: 'paragraph', content: [{ type: 'text', text: '描述今日主要工作内容...' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '✅ 完成事项' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: '事项1' }] }] }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '📋 进行中事项' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: '事项1' }] }] }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '🚧 明日计划' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: '事项1' }] }] }] }
      ]
    }),
    is_system: 1
  },
  {
    id: 'tpl-meeting',
    name: '会议记录',
    description: '记录会议内容、决策和待办',
    icon: '📝',
    content: JSON.stringify({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: '会议记录' }] },
        { type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'bold' }], text: '时间：' }, { type: 'text', text: 'YYYY-MM-DD HH:MM' }] },
        { type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'bold' }], text: '参会人员：' }, { type: 'text', text: '' }] },
        { type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'bold' }], text: '会议议题：' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '讨论内容' }] },
        { type: 'paragraph', content: [{ type: 'text', text: '' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '决策' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: '' }] }] }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '待办事项' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: '[ ] 待办1' }] }] }] }
      ]
    }),
    is_system: 1
  },
  {
    id: 'tpl-prd',
    name: '需求文档',
    description: '产品需求文档模板',
    icon: '🎯',
    content: JSON.stringify({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: '需求文档' }] },
        { type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'bold' }], text: '需求名称：' }, { type: 'text', text: '' }] },
        { type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'bold' }], text: '提出人：' }, { type: 'text', text: '' }] },
        { type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'bold' }], text: '提出时间：' }, { type: 'text', text: '' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '背景与目标' }] },
        { type: 'paragraph', content: [{ type: 'text', text: '描述需求的背景和要解决的问题...' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '功能需求' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: '功能点1' }] }] }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '非功能需求' }] },
        { type: 'paragraph', content: [{ type: 'text', text: '性能、安全、兼容性要求...' }] },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '验收标准' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: '标准1' }] }] }] }
      ]
    }),
    is_system: 1
  }
];
