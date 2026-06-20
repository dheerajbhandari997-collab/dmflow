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

export type ReminderEventData = {
  igUserId: string;
  senderId: string;
  automationId: string;
};

// Explicit mode: dev locally (INNGEST_DEV=1 + inngest-cli), cloud in production.
export const inngest = new Inngest({ id: "dmflow", isDev: !!process.env.INNGEST_DEV });
