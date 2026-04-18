# KB Pang - 商业化开发路线图

## Phase 1: 补齐核心体验

### 1. 模板系统 (Templates)
**数据库:**
```sql
CREATE TABLE page_templates (
  id TEXT PRIMARY KEY,
  space_id TEXT,                          -- null = 全局模板
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  icon TEXT DEFAULT '📋',
  content TEXT NOT NULL,                  -- TipTap JSON
  created_by TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
);
```

**API:**
- `GET /api/templates` - 列出全局 + 当前 space 的模板
- `GET /api/spaces/:spaceId/templates` - 仅当前 space 模板
- `POST /api/templates` - 创建模板（admin）
- `PUT /api/templates/:id` - 更新模板（admin）
- `DELETE /api/templates/:id` - 删除模板（admin）
- `POST /api/spaces/:spaceId/pages` - 支持 `template_id` 参数

**前端:**
- 创建页面弹窗 → 增加"从模板创建"标签页
- 模板卡片展示（图标+名称+描述）
- 默认模板：空白页、日报模板、会议记录、需求文档

---

### 2. 评论系统 (Comments)
**数据库:**
```sql
CREATE TABLE page_comments (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL,
  parent_id TEXT,                         -- 回复嵌套
  content TEXT NOT NULL,
  mentions TEXT DEFAULT '[]',            -- ["userId1", "userId2"]
  created_by TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE,
  FOREIGN KEY (parent_id) REFERENCES page_comments(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
);
```

**API:**
- `GET /api/pages/:pageId/comments` - 列表（含嵌套）
- `POST /api/pages/:pageId/comments` - 创建（含 mentions）
- `PUT /api/comments/:id` - 编辑（仅作者）
- `DELETE /api/comments/:id` - 删除（作者或 admin）
- `POST /api/comments/:id/mentions` - 更新提及

**前端:**
- 页面编辑器底部评论区（折叠展开）
- 评论气泡显示（头像+用户名+时间+内容）
- 支持@提及用户（下拉搜索）
- 评论数 badge 显示在页面

---

### 3. 站内通知 (Notifications)
**数据库:**
```sql
CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,                 -- 通知接收者
  type TEXT NOT NULL,                    -- comment|mention|page_update|space_invite
  title TEXT NOT NULL,
  body TEXT DEFAULT '',
  link TEXT DEFAULT '',                  -- 点击跳转链接
  is_read INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

**API:**
- `GET /api/notifications` - 列表（分页，默认未读优先）
- `PUT /api/notifications/:id/read` - 标记单条已读
- `PUT /api/notifications/read-all` - 全部已读
- `GET /api/notifications/count` - 未读数（badge 用）

**触发时机:**
- 评论创建 → 通知页面作者
- @提及 → 通知被提及用户
- 页面被更新 → 通知所有协作者

**前端:**
- TopBar 通知铃铛图标 + 未读数红点
- 点击下拉通知列表
- 通知项：图标+标题+时间+已读/未读状态

---

### 4. 页面访问统计 (Page Analytics)
**数据库:**
```sql
CREATE TABLE page_views (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL,
  user_id TEXT,                          -- null = 匿名
  duration_seconds INTEGER DEFAULT 0,     -- 阅读时长
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE page_stats (
  page_id TEXT PRIMARY KEY,
  view_count INTEGER DEFAULT 0,
  unique_viewers INTEGER DEFAULT 0,
  last_viewed_at DATETIME,
  FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE
);
```

**API:**
- `POST /api/pages/:pageId/views` - 记录访问（页面打开时）
- `GET /api/pages/:pageId/stats` - 获取统计（view_count, unique_viewers, recent_viewers）
- `GET /api/pages/:pageId/viewers` - 谁看过（列表）

**前端:**
- 页面顶部面包屑旁显示 👁️ view_count
- 管理员可见：谁看过、阅读热力图

---

## Phase 2: 实时协作

### 5. WebSocket 实时协作
- 使用 `socket.io` 实现
- Room: `space:${spaceId}` | `page:${pageId}`
- Events: `page:update`, `cursor:move`, `user:join`, `user:leave`

### 6. 协作光标
- 多人同时编辑时，显示其他人的光标位置和用户名
- 使用 yjs 或 quill-cursors

### 7. 飞书/钉钉通知
- Webhook 推送配置（Space 设置页）
- 支持飞书自定义机器人 Webhook
- 支持钉钉自定义机器人 Webhook

---

## 技术债务 & 优化
- [ ] vite.config.js 添加 `historyApiFallback`（SPA 路由支持）
- [ ] `import.meta.env.VITE_API_URL` 替换硬编码的 localhost
- [ ] error boundary 添加到 React app
- [ ] API 请求统一错误处理（401 拦截器改为 react-router 跳转而非 location.href）
