export interface Comment {
  id: number;
  created_at: Date;
  payload: string;
  user: {
    avatar: string | null;
    username: string;
  };
}

export interface User {
  username: string;
  avatar: string | null;
}

export type AddCommentResult =
  | { ok: true; comment: Comment }
  | { ok: false; error: string };
