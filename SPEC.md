# Jira KB - 知识库管理系统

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

### 4.6 其他
- 暗黑模式切换
- 页面评论（TODO）
- 导出 PDF/Markdown（TODO）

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

### Backend
- **Runtime:** Node.js 18+
- **Framework:** Express.js
- **Database:** SQLite (better-sqlite3)
- **ORM:** Knex.js (查询构建器)
- **认证:** JWT (jsonwebtoken)
- **密码加密:** bcrypt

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
