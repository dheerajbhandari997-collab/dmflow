import { Inngest } from "inngest";

export type CommentEventData = {
  igUserId: string;
  commentId: string;
  text: string;
  fromId: string;
  fromUsername: string | null;
  mediaId: string;
};

export type PostbackEventData = {
  igUserId: string;
  senderId: string;
  payload: string;
};

export const inngest = new Inngest({ id: "dmflow" });
