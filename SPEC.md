# KB Pang - 知识库管理系统

## 1. Concept & Vision

一款类似 Confluence/Notion 的团队知识库系统，强调**结构化知识组织**和**流畅的协作体验**。界面简洁专业，带有淡淡的极客风格，让团队成员愿意在这里沉淀知识。

## 2. Design Language

**Aesthetic Direction:** 专业、高效、清晰。参考 Linear/Notion 的设计语言 —— 大量留白、精确的间距、微妙的阴影层次。

**Color Palette:**
- Primary: `#0052CC` (Confluence 蓝)
- Secondary: `#6B778C` (中性灰)
- Accent: `#00B8D9` (亮青)
- Background: `#F4F5F7` (浅灰背景)
- Surface: `#FFFFFF` (卡片/面板)
- Text Primary: `#172B4D`
- Text Secondary: `#6B778C`
- Border: `#DFE1E6`
- Success: `#36B37E`
- Warning: `#FFAB00`
- Error: `#DE350B`

**Typography:**
- 标题: Inter, -apple-system, sans-serif
- 正文: Inter, -apple-system, sans-serif
- 代码: JetBrains Mono, monospace

**Spatial System:**
- 基础单位: 4px
- 常用间距: 8px, 12px, 16px, 24px, 32px, 48px
- 圆角: 3px (小元素), 6px (卡片), 8px (面板)

**Motion:**
- 过渡时长: 150ms (微交互), 250ms (展开/收起), 350ms (页面切换)
- 缓动: cubic-bezier(0.4, 0, 0.2, 1)

## 3. Layout & Structure

```
┌─────────────────────────────────────────────────────────┐
│  TopBar: Logo | 搜索框 | 用户菜单                        │
├────────────┬────────────────────────────────────────────┤
│            │                                            │
│  Sidebar   │  Content Area                              │
│  --------  │  ┌──────────────────────────────────────┐  │
│  空间列表   │  │ Page Header: 页面标题 + 操作按钮      │  │
│  + 新建空间 │  ├──────────────────────────────────────┤  │
│            │  │                                      │  │
│  ───────── │  │ 富文本编辑器区域                       │  │
│  页面树     │  │                                      │  │
│  - 页面A    │  │                                      │  │
│    - 子页面 │  │                                      │  │
│  - 页面B    │  │                                      │  │
│            │  │                                      │  │
│            │  └──────────────────────────────────────┘  │
│            │                                            │
└────────────┴────────────────────────────────────────────┘
```

**响应式策略:**
- Desktop (>1200px): 侧边栏固定展开
- Tablet (768-1200px): 侧边栏可折叠
- Mobile (<768px): 侧边栏抽屉模式

## 4. Features & Interactions

### 4.1 空间 (Space) 管理
- 创建空间：填写名称、描述、图标（emoji 选择器）
- 空间列表展示：卡片形式，包含名称、描述、页面数
- 删除空间：二次确认，提示将删除所有子页面

### 4.2 页面 (Page) 管理
- 创建页面：顶级页面或子页面（支持嵌套无限层级）
- 页面标题：inline editing，点击即编辑
- 页面操作：复制链接、移动到、设为首页、删除
- 版本历史：记录每次保存的快照，可预览和恢复
- 拖拽排序：页面树支持拖拽调整顺序

### 4.3 富文本编辑器
- 基础格式：粗体、斜体、下划线、删除线
- 标题：H1、H2、H3
- 列表：无序列表、有序列表、任务列表（checkbox）
- 代码块：行内代码、代码块（语法高亮）
- 引用块
- 分割线
- 链接和图片（支持粘贴/拖拽上传）
- 提及用户 @username

### 4.4 全文搜索
- 顶部搜索框，支持快捷键 ⌘K / Ctrl+K 唤起
- 搜索结果高亮匹配词
- 按空间/页面分类筛选

### 4.5 权限管理
- 用户系统：注册、登录（JWT 认证）
- 角色：管理员、编辑者、阅读者
- 空间级权限：每个空间可单独设置访问级别
- 页面级权限：覆盖空间默认设置

### 4.6 评论与通知
- 页面评论：支持嵌套回复、@提及、软删除
- 通知中心：评论通知、@提及通知、空间邀请通知、页面更新通知
- 未读计数：通知铃铛实时显示未读数量

### 4.7 模板系统
- 系统模板：空白页、日报、会议记录、需求文档
- 空间级模板：管理员可创建自定义模板
- 创建页面时可选模板，快速填充内容

### 4.8 页面统计与访问分析
- 页面浏览量、唯一访客数
- 页面最近访问时间
- 访客列表（含浏览次数）

### 4.9 Webhook 集成
- 支持飞书、钉钉 Webhook
- 事件类型：评论、@提及、页面更新
- 触发日志记录

### 4.10 实时协作（规划中）
- 多人同时编辑：Socket.IO 实时同步
- 在线用户展示：协作者头像/颜色标识
- 协同光标：显示他人编辑位置

### 4.11 审计日志
- 记录关键操作（登录、页面创建/更新/删除、成员变更）
- 支持按空间/时间筛选

### 4.12 其他
- 暗黑模式切换
- 导出 PDF/Markdown

## 5. Component Inventory

### TopBar
- Logo + 产品名
- 全局搜索框 (Command palette style)
- 用户头像下拉菜单（设置、登出）

### Sidebar
- 空间切换下拉
- 空间内页面树（可展开/折叠）
- 新建页面按钮
- 底部：设置、帮助

### PageTree
- 展开/折叠箭头
- 页面图标（emoji 或默认 📄）
- 页面标题（超长截断）
- 操作菜单（悬停显示）
- 拖拽手柄

### Editor
- Toolbar: 格式按钮组
- 内容区： contenteditable
- 悬浮工具条：选中文字时出现格式选项

### SpaceCard
- 空间图标/emoji
- 空间名称
- 描述文字
- 页面数量统计
- 编辑/删除操作

### Modal
- 半透明遮罩
- 居中卡片
- 标题 + 内容 + 操作按钮

## 6. Technical Approach

### Frontend
- **Framework:** React 18 + Vite
- **路由:** React Router v6
- **状态管理:** Zustand
- **样式:** Tailwind CSS
- **编辑器:** TipTap (基于 ProseMirror)
- **HTTP:** Axios
- **实时通信:** Socket.IO

### Backend
- **Runtime:** Node.js 18+
- **Framework:** Express.js
- **Database:** SQLite (better-sqlite3)
- **ORM:** Knex.js (查询构建器)
- **认证:** JWT (jsonwebtoken)
- **密码加密:** bcrypt
- **实时通信:** Socket.IO
- **PDF生成:** pdfkit

### Data Model

```
Users
- id (PK)
- username (unique)
- email (unique)
- password_hash
- role (admin/editor/viewer)
- created_at
- updated_at

Spaces
- id (PK)
- name
- description
- icon (emoji)
- owner_id (FK -> users)
- created_at
- updated_at

Pages
- id (PK)
- space_id (FK -> spaces)
- parent_id (FK -> pages, nullable)
- title
- content (JSON - TipTap文档)
- slug
- sort_order
- created_by (FK -> users)
- created_at
- updated_at

PageVersions
- id (PK)
- page_id (FK -> pages)
- content (JSON快照)
- created_by (FK -> users)
- created_at

SpaceMembers
- id (PK)
- space_id (FK -> spaces)
- user_id (FK -> users)
- role (admin/editor/viewer)
- created_at

PageTemplates
- id (PK)
- space_id (FK -> spaces, nullable for system templates)
- name
- description
- icon (emoji)
- content (JSON - TipTap文档)
- created_by (FK -> users)
- is_system (boolean)
- created_at
- updated_at

PageComments
- id (PK)
- page_id (FK -> pages)
- parent_id (FK -> page_comments, nullable for root comments)
- content
- mentions (JSON array of user IDs)
- created_by (FK -> users)
- created_at
- updated_at
- deleted_at (soft delete)

Notifications
- id (PK)
- user_id (FK -> users)
- type (comment/mention/page_update/space_invite/system)
- title
- body
- link
- is_read (boolean)
- created_at

PageViews
- id (PK)
- page_id (FK -> pages)
- user_id (FK -> users, nullable for anonymous)
- duration_seconds
- created_at

PageStats
- page_id (PK, FK -> pages)
- view_count
- unique_viewers
- last_viewed_at

SpaceWebhooks
- id (PK)
- space_id (FK -> spaces)
- provider (feishu/dingtalk)
- webhook_url
- secret
- enabled (boolean)
- events (JSON array)
- created_at

WebhookLogs
- id (PK)
- webhook_id (FK -> space_webhooks)
- event
- payload (JSON)
- success (boolean)
- created_at
```

### API Endpoints

**Auth**
- POST /api/auth/register
- POST /api/auth/login
- GET  /api/auth/me

**Spaces**
- GET    /api/spaces
- POST   /api/spaces
- GET    /api/spaces/:id
- PUT    /api/spaces/:id
- DELETE /api/spaces/:id
- GET    /api/spaces/:id/members
- POST   /api/spaces/:id/members

**Pages**
- GET    /api/spaces/:spaceId/pages
- POST   /api/spaces/:spaceId/pages
- GET    /api/pages/:id
- PUT    /api/pages/:id
- DELETE /api/pages/:id
- GET    /api/pages/:id/versions
- POST   /api/pages/:id/versions/restore/:versionId

**Search**
- GET    /api/search?q=keyword

**Templates**
- GET    /api/templates
- GET    /api/templates/:id
- POST   /api/templates
- PUT    /api/templates/:id
- DELETE /api/templates/:id

**Comments**
- GET    /api/pages/:pageId/comments
- POST   /api/pages/:pageId/comments
- GET    /api/pages/:pageId/comments/count
- PUT    /api/comments/:id
- DELETE /api/comments/:id

**Notifications**
- GET    /api/notifications
- GET    /api/notifications/count
- PUT    /api/notifications/:id/read
- PUT    /api/notifications/read-all
- DELETE /api/notifications/:id

**Analytics**
- POST   /api/pages/:pageId/record-view
- GET    /api/pages/:pageId/stats
- GET    /api/pages/:pageId/viewers

**Webhooks**
- GET    /api/spaces/:spaceId/webhooks
- POST   /api/spaces/:spaceId/webhooks
- PUT    /api/webhooks/:id
- DELETE /api/webhooks/:id
- POST   /api/webhooks/:id/test

**Audit Logs**
- GET    /api/audit_logs
