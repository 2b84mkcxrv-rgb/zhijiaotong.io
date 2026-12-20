/* 职教通 · 全局类型定义
 * 公共数据结构（JSON 文件）与本地数据结构（IndexedDB）分离
 */

export type QuestionType = 'single' | 'multiple' | 'judge' | 'indefinite' | 'blank';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type Importance = 'low' | 'medium' | 'high';

/** 公共题目：每条必须有全局唯一 ID */
export interface Question {
  id: string;
  category: string;
  subject: string;
  type: QuestionType;
  question: string;
  options: Record<string, string>;
  answer: string[];
  explanation: string;
  knowledgePoints: string[];
  difficulty: Difficulty;
  importance: Importance;
  source: string;
  sourceUrl: string;
  publishDate: string;
  verified: boolean;
  updatedAt: string;
  /** 可选：年份、政策名称、章节、扩展题型标记 */
  year?: number;
  policyName?: string;
  chapter?: string;
  status?: 'current' | 'amended' | 'abolished' | 'unverified';

  /* ---- 题目标准结构（需求第十二节）---- */
  /** 所属政策目录 ID；分类题为空串 */
  policyId?: string;
  catalogId?: string;
  attributionConfirmed?: boolean;
  subCategory?: string;
  sourceDocument?: string;
  sourceArticle?: string;
  /** 来源类型：本站一律为原创/原文推导，仅核实的公开原题可标 classic */
  questionOrigin?: string;
  classicQuestion?: boolean;
  /** 常考星级 1—5 */
  examFrequency?: number;
  examFrequencyLabel?: string;
  frequencyEvidence?: string[];
  starReason?: string;
  star?: number;
}

/** 九大分类与二级分类 */
export interface CategoryNode {
  id: string;
  name: string;
  icon: string;
  order: number;
  description: string;
  subCategories: string[];
}

/** 政策目录 / 题量对照条目 */
export interface PolicyCatalogEntry {
  id: string;
  no: number;
  name: string;
  date: string;
  minQuestions: number;
  quotaSource: 'screenshot' | 'autonomous' | 'additional';
  quotaConfirmed: boolean;
  linkedPolicyId: string;
  category: string;
  subCategory: string;
  issuingDepartment: string;
  documentNumber: string;
  sourceUrl: string;
  originalFile: string;
  originalHtml: string;
  originalStatus: string;
  verified: boolean;
  status: 'current' | 'amended' | 'abolished' | 'unverified';
  summary: string;
  keyPoints: string[];
  importantNumbers: string[];
  confusable: string[];
  note: string;
  bankPath: string;
  detailPath: string;
  questionCount: number;
  effectiveQuestionCount: number;
  classicCount: number;
  starCounts: Record<string, number>;
  knowledgeCoverage: string[];
  hasIndependentBank: boolean;
  lastChecked: string;
  isAdditional?: boolean;
}

/** 政策文件 */
export interface Policy {
  id: string;
  title: string;
  category: string;
  issuingDepartment: string;
  documentNumber: string;
  publishDate: string;
  effectiveDate: string;
  summary: string;
  keyPoints: string[];
  keywords: string[];
  sourceUrl: string;
  /** 本地原文文件（HTML 或 PDF），相对 public/documents/ */
  originalFile: string;
  /** 可选的网页原文备份路径（相对 public/） */
  originalHtml?: string;
  /** 原文是否已收录在本地；false 时明确标记"待核实/仅官方链接" */
  originalAvailable: boolean;
  relatedQuestionIds: string[];
  verified: boolean;
  status: 'current' | 'amended' | 'abolished' | 'unverified';
  updatedAt: string;
  /** 网页原文（可选）：分段章节，用于网页内阅读 */
  sections?: { title: string; paragraphs: string[] }[];
}

/** 教育理论 / 知识点资料 */
export interface Article {
  id: string;
  title: string;
  category: string;
  tags: string[];
  summary: string;
  content: { title: string; paragraphs: string[] }[];
  source: string;
  sourceUrl: string;
  publishDate: string;
  verified: boolean;
  updatedAt: string;
  relatedQuestionIds?: string[];
}

/** 人物资料 */
export interface Person {
  id: string;
  name: string;
  category: string;
  era: string;
  title: string;
  bio: string;
  theories: string[];
  works: string[];
  coreViews: string[];
  examPoints: string[];
  relatedQuestionIds: string[];
  source: string;
  verified: boolean;
  updatedAt: string;
}

/** 时政 / 领导人讲话 / 考点条目 */
export interface InfoItem {
  id: string;
  title: string;
  category: string;
  date: string;
  source: string;
  sourceUrl: string;
  tags: string[];
  summary: string;
  points: string[];
  verified: boolean;
  updatedAt: string;
  relatedQuestionIds?: string[];
}

export interface Announcement {
  id: string;
  title: string;
  category: string;
  date: string;
  content: string;
  tag: string;
}

export interface MockExamTemplate {
  id: string;
  title: string;
  category: string;
  description: string;
  questionCount: number;
  durationMinutes: number;
  questionIds: string[];
}

export type SourceKind =
  | 'questions'
  | 'policies'
  | 'theory'
  | 'people'
  | 'current_affairs'
  | 'speeches'
  | 'knowledge'
  | 'exams'
  | 'news'
  | 'categories'
  | 'catalog';

export interface ManifestSource {
  id: string;
  kind: SourceKind;
  /** 一级分类名 */
  category: string;
  /** 题库/资料集名称 */
  name: string;
  /** 相对 public/data/ 的路径 */
  path: string;
  count: number;
  updatedAt: string;
  description: string;
  enabled: boolean;
}

export interface Manifest {
  app: string;
  dataVersion: string;
  generatedAt: string;
  /** 一级分类定义（用于题库页分类树） */
  categories: { id: string; name: string; icon: string; description: string }[];
  sources: ManifestSource[];
  /** 九大分类树 */
  categoryTree?: { id: string; name: string; subCategories: string[] }[];
  /** 题量统计摘要（由构建脚本生成） */
  quotaSummary?: {
    policyTotal: number;
    quotaConfirmedCount: number;
    quotaPendingCount: number;
    minQuestionsTotal: number;
    autonomousQuestionsTotal: number;
    effectiveQuestionsTotal: number;
  };
}

export type DataBundle = {
  questions: Question[];
  policies: Policy[];
  theory: Article[];
  people: Person[];
  current_affairs: InfoItem[];
  speeches: InfoItem[];
  knowledge: InfoItem[];
  exams: MockExamTemplate[];
  news: Announcement[];
  categories: CategoryNode[];
  catalog: PolicyCatalogEntry[];
};

/* ---------------- 本地数据（IndexedDB） ---------------- */

/** 题目快照：题库更新/删除后历史记录仍可回看 */
export interface QuestionSnapshot {
  id: string;
  question: string;
  options: Record<string, string>;
  answer: string[];
  type: QuestionType;
  explanation: string;
  knowledgePoints: string[];
  source: string;
  category: string;
  subject: string;
}

export interface AnswerRecord {
  id: string;
  questionId: string;
  snapshot: QuestionSnapshot;
  selected: string[];
  correct: boolean;
  mode: 'practice' | 'exam' | 'wrong' | 'random' | 'chapter';
  examId?: string;
  at: string;
  durationMs: number;
}

export interface WrongRecord {
  questionId: string;
  snapshot: QuestionSnapshot;
  wrongCount: number;
  lastWrongAt: string;
  resolved: boolean;
}

export interface FavoriteRecord {
  key: string; // q:ID / p:ID / a:ID
  type: 'question' | 'policy' | 'article';
  refId: string;
  title: string;
  at: string;
  snapshot?: QuestionSnapshot;
}

export interface ExamRecord {
  id: string;
  title: string;
  kind: 'mock' | 'special' | 'wrong';
  category: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  limitMs: number;
  total: number;
  correctCount: number;
  score: number;
  answers: { questionId: string; selected: string[]; correct: boolean; snapshot: QuestionSnapshot }[];
}

export interface ProgressRecord {
  key: string; // q:<sourceId> / read:<policyId>
  doneIds: string[];
  cursor: number;
  percent: number;
  updatedAt: string;
}

export type NoteKind = 'note' | 'thought' | 'point';
export interface NoteRecord {
  id: string;
  kind: NoteKind;
  title: string;
  content: string;
  category: string;
  tags: string[];
  linkedId: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PlanTask {
  id: string;
  text: string;
  done: boolean;
  date: string;
}
export interface PlanRecord {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  goal: string;
  dailyTasks: PlanTask[];
  createdAt: string;
  updatedAt: string;
}

export interface AnnotationRecord {
  id: string;
  policyId: string;
  section: string;
  quote: string;
  comment: string;
  highlight: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DailyRecord {
  date: string;
  answered: number;
  correct: number;
  exams: number;
  minutes: number;
  updatedAt: string;
}

export interface SearchHistoryRecord {
  id: string;
  keyword: string;
  at: string;
}
