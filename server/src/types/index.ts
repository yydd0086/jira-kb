// User types - system-level roles
export interface User {
  id: string;
  username: string;
  email: string;
  password_hash?: string;
  role: 'admin' | 'member';  // System-level roles
  invite_code?: string;
  created_at: string;
  updated_at: string;
}

export interface UserPublic {
  id: string;
  username: string;
  email: string;
  role: 'admin' | 'member';
  current_space_id?: string | null;
  created_at?: string;
}

// Space types
export interface Space {
  id: string;
  name: string;
  description: string;
  icon: string;
  owner_id: string;
  owner_name?: string;
  page_count?: number;
  my_role?: string;
  is_invite_required?: number;
  created_at: string;
  updated_at: string;
}

// Space membership roles (editor/viewer are for space-level permissions)
export type SpaceRole = 'admin' | 'editor' | 'viewer';

export interface SpaceMember {
  id: string;
  space_id: string;
  user_id: string;
  username?: string;
  email?: string;
  role: SpaceRole;
  created_at: string;
}

// Page types
export type Visibility = 'private' | 'team' | 'public';

export interface Page {
  id: string;
  space_id: string;
  parent_id: string | null;
  title: string;
  content: string;
  slug: string;
  sort_order: number;
  visibility: Visibility;
  created_by: string;
  author_name?: string;
  space_name?: string;
  owner_id?: string;
  my_role?: string;
  created_at: string;
  updated_at: string;
}

export type AuditAction = 'create' | 'update' | 'delete' | 'view' | 'export';

export interface AuditLog {
  id: string;
  user_id: string;
  action: AuditAction;
  resource_type: string;
  resource_id: string | null;
  details: string;
  created_at: string;
  username?: string;
}

export interface PageVersion {
  id: string;
  page_id: string;
  content: string;
  created_by: string;
  author_name?: string;
  created_at: string;
}

// API Response types
export interface ApiError {
  error: string;
}

export interface AuthResponse {
  token: string;
  user: UserPublic;
}

export interface PaginatedUsers {
  users: UserPublic[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface SpaceMembersResponse {
  owner: UserPublic;
  members: SpaceMember[];
}

// JWT Payload
export interface JwtPayload {
  id: string;
  username: string;
  email: string;
  role: 'admin' | 'member';
  current_space_id?: string;
}

// ============ Phase 1 Types ============

export interface PageTemplate {
  id: string;
  space_id: string | null;
  name: string;
  description: string;
  icon: string;
  content: string;
  created_by: string;
  author_name?: string;
  is_system: number;
  created_at: string;
  updated_at: string;
}

export interface PageComment {
  id: string;
  page_id: string;
  parent_id: string | null;
  content: string;
  mentions: string;
  created_by: string;
  author_name?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  replies?: PageComment[];
}

export interface Notification {
  id: string;
  user_id: string;
  type: 'comment' | 'mention' | 'page_update' | 'space_invite' | 'system';
  title: string;
  body: string;
  link: string;
  is_read: number;
  created_at: string;
}

export interface PageViewStats {
  page_id: string;
  view_count: number;
  unique_viewers: number;
  last_viewed_at: string | null;
}

export interface PageViewer {
  user_id: string;
  username: string;
  view_count: number;
  last_viewed_at: string;
}
