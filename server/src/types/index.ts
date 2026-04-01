// User types
export interface User {
  id: string;
  username: string;
  email: string;
  password_hash?: string;
  role: 'admin' | 'editor' | 'viewer';
  created_at: string;
  updated_at: string;
}

export interface UserPublic {
  id: string;
  username: string;
  email: string;
  role: 'admin' | 'editor' | 'viewer';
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
  created_at: string;
  updated_at: string;
}

export interface SpaceMember {
  id: string;
  space_id: string;
  user_id: string;
  username?: string;
  email?: string;
  role: 'admin' | 'editor' | 'viewer';
  created_at: string;
}

// Page types
export interface Page {
  id: string;
  space_id: string;
  parent_id: string | null;
  title: string;
  content: string;
  slug: string;
  sort_order: number;
  created_by: string;
  author_name?: string;
  space_name?: string;
  owner_id?: string;
  my_role?: string;
  created_at: string;
  updated_at: string;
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
  role: 'admin' | 'editor' | 'viewer';
}
