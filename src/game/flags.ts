export type FlagReason = 'wrong' | 'unclear';
export interface Flag {
  reason: FlagReason;
  at: string; // ISO time
}
