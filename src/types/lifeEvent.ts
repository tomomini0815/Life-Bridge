export type LifeEventType = 'marriage' | 'birth' | 'job' | 'startup' | 'moving' | 'care' | 'divorce' | 'exam' | 'finance' | 'inheritance' | 'homePurchase';

export interface LifeEvent {
  id: LifeEventType;
  title: string;
  description: string;
  icon: string;
  color: string;
  tasks: Task[];
  group?: 'family' | 'career' | 'life' | 'money'; // For sidebar grouping
  taskGroups?: { id: string; title: string }[]; // For tabbed views (e.g. Purchase vs Sale)
}

export interface Task {
  id: string;
  title: string;
  description: string;
  category: 'government' | 'benefit' | 'private';
  deadline?: string;
  estimatedTime: string;
  /** Available channels, e.g. オンライン / 郵送 / 窓口 / 勤務先経由 / 電話 / 対面 / 自分で実施 */
  methods?: string[];
  /** Hands-on work time range (目安), e.g. 約10〜20分 */
  workTime?: string;
  /** Time until completion/payment incl. waiting (目安), e.g. 約1〜2週間 */
  leadTime?: string;
  /** Caveat for method/time, e.g. 自治体により異なる */
  methodNote?: string;
  requiredDocs: string[];
  submitTo: string;
  isOnline: boolean;
  benefitAmount?: number;
  benefitId?: string;
  completed: boolean;
  priority: 'high' | 'medium' | 'low';
  officialUrl?: string;
  urgencyScore?: number; // 1-5: AI diagnosis urgency level
  riskFlags?: string[]; // Overlooked warnings (法的・財務・手続き上のリスク)
  groupId?: string; // To which task group this task belongs
}

export interface UserProgress {
  eventId: LifeEventType;
  completedTasks: string[];
  totalBenefitsClaimed: number;
  startDate: string;
}
