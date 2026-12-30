export type ChannelType =
  | 'whatsapp'
  | 'whatsapp_api'
  | 'instagram'
  | 'facebook'
  | 'webchat'
  | 'linkchat'
  | 'telegram'
  | 'gmail';

export type ConversationStatus = 'open' | 'pending' | 'resolved';
export type LeadStatus = 'open' | 'won' | 'lost';

export type MenuKey =
  | 'inbox'
  | 'pipeline'
  | 'chatbot'
  | 'contacts'
  | 'campaigns'
  | 'whatsapp_api'
  | 'reports'
  | 'integrations'
  | 'settings';

export interface WorkspaceProfile {
  name: string;
  phone: string;
  email: string;
  brandSubtitle: string;
}

export interface Agent {
  id: string;
  name: string;
  role: string;
  email: string;
  avatar: string;
  online: boolean;
}

export interface Label {
  id: string;
  name: string;
  color: string;
}

export interface Channel {
  id: string;
  type: ChannelType;
  name: string;
  identifier: string;
  status: 'connected' | 'disconnected' | 'qr' | 'connecting';
}

export interface WaSession {
  id: string;
  name: string;
  phone: string;
  status: 'disconnected' | 'connecting' | 'qr' | 'connected';
  qrDataUrl?: string | null;
  lastError?: string | null;
  lastDisconnectAt?: string | null;
  lastDisconnectCode?: number | null;
  needsRescan?: boolean;
  updatedAt: string;
  profileName?: string;
  profilePicUrl?: string | null;
  connectedSince?: string | null;
  online?: boolean;
  workerPort?: number;
}

export interface Contact {
  id: string;
  name: string;
  phone: string;
  email: string;
  channelId: string;
  channelType: ChannelType;
  labelIds: string[];
  notes: string;
  alamat: string;
  tanggalLahir: string;
  perusahaan: string;
  jabatan: string;
  lastActiveAt: string;
  createdAt: string;
  lid?: string;
  waJid?: string;
}

export interface MediaAttachment {
  kind: 'image' | 'document' | 'audio';
  filename: string;
  sizeLabel: string;
  url: string;
}

export interface InteractiveButton {
  id: string;
  label: string;
}

export interface InteractiveListRow {
  id: string;
  title: string;
  description: string;
}

export interface InteractiveListSection {
  title: string;
  rows: InteractiveListRow[];
}

export interface InteractivePayload {
  id?: string;
  name?: string;
  kind: 'button' | 'list';
  title: string;
  body: string;
  footer: string;
  buttons?: InteractiveButton[];
  buttonText?: string;
  sections?: InteractiveListSection[];
}

export interface ChatMessage {
  id: string;
  senderType: 'customer' | 'agent';
  senderName: string;
  type: 'text' | 'media' | 'interactive' | 'template';
  text: string;
  media?: MediaAttachment;
  interactive?: InteractivePayload;
  templateName?: string;
  status: 'pending' | 'failed' | 'sent' | 'delivered' | 'read';
  /** ID dari klien agar pengiriman ulang permintaan tidak membuat pesan ganda. */
  clientMessageId?: string;
  /** Hanya di browser: pesan belum diterima worker. */
  localOnly?: boolean;
  isInternal: boolean;
  createdAt: string;
  waMessageId?: string;
  deliveredViaBaileys?: boolean;
  deliveryError?: string;
}

export interface Conversation {
  id: string;
  contactId: string;
  channelId: string;
  channelType: ChannelType;
  status: ConversationStatus;
  assignedAgentId: string | null;
  waitingRoom: boolean;
  unreadCount: number;
  labelIds: string[];
  lastMessageAt: string;
  firstResponseSeconds?: number;
  messages: ChatMessage[];
  waSessionId?: string | null;
  remoteJid?: string;
}

export interface PipelineStage {
  id: string;
  name: string;
  color: string;
}

export interface Pipeline {
  id: string;
  name: string;
  description: string;
  stages: PipelineStage[];
}

export interface Lead {
  id: string;
  pipelineId: string;
  stageId: string;
  contactId: string;
  conversationId: string | null;
  title: string;
  value: number;
  status: LeadStatus;
  assignedAgentId: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Campaign {
  id: string;
  title: string;
  channelId: string;
  templateId: string;
  message: string;
  labelIds: string[];
  excludeLabelIds: string[];
  broadcastTime: string;
  delaySeconds: number;
  dryRun: boolean;
  status: 'draft' | 'pending' | 'sent' | 'simulated';
  stats: {
    totalTarget: number;
    sentCount: number;
    deliveredCount: number;
    readCount: number;
  };
  createdAt: string;
}

export interface DaySchedule {
  day: number; // 0=Minggu .. 6=Sabtu
  enabled: boolean;
  start: string;
  end: string;
}

export interface AutoResponseMode {
  enabled: boolean;
  message: string;
  schedule: DaySchedule[];
}

export interface AutoResponseConfig {
  timezone: string;
  online: AutoResponseMode;
  offline: AutoResponseMode;
}

export interface ChatAutomationMessage {
  id: string;
  delaySeconds: number;
  text: string;
}

export interface ChatAutomation {
  id: string;
  name: string;
  channelIds: string[];
  triggerType: string;
  keywords: string[];
  isActive: boolean;
  messages: ChatAutomationMessage[];
}

export type ChatbotTriggerType =
  | 'chat-in'
  | 'label'
  | 'pipelead'
  | 'last-message'
  | 'last-message-customer'
  | 'recurring'
  | 'interactive-message';

export type ChatbotActionType =
  | 'send-text'
  | 'send-template'
  | 'send-interactive'
  | 'add-label'
  | 'assign-agent'
  | 'move-pipeline'
  | 'ai-copilot';

export interface ChatbotTrigger {
  id: string;
  type: ChatbotTriggerType;
  matchMode: 'contains' | 'exact';
  keywords: string[];
  labelIds: string[];
}

export interface ChatbotAction {
  id: string;
  type: ChatbotActionType;
  value: string;
  label: string;
}

export interface ChatbotFlow {
  id: string;
  name: string;
  channelIds: string[];
  isActive: boolean;
  createdBy?: string;
  updatedAt?: string;
  triggers: ChatbotTrigger[];
  actions: ChatbotAction[];
}

export interface QuickReply {
  id: string;
  alias: string;
  title: string;
  text: string;
}

export interface WaTemplate {
  id: string;
  name: string;
  category: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
  language: string;
  status: 'APPROVED' | 'PENDING' | 'REJECTED';
  header: string;
  body: string;
  footer: string;
  insights: {
    sent: number;
    delivered: number;
    read: number;
    clicked: number;
  };
  createdAt: string;
}

export interface InteractiveTemplate extends InteractivePayload {
  id: string;
  name: string;
}

export interface ChannelCredentialsMap {
  whatsappCloud: {
    enabled: boolean;
    phoneNumberId: string;
    wabaId: string;
    accessToken: string;
    verifyToken: string;
    appSecret: string;
    displayNumber: string;
    hasSecret?: boolean;
  };
  instagramDm: {
    enabled: boolean;
    accountId: string;
    username: string;
    accessToken: string;
    verifyToken: string;
    hasSecret?: boolean;
  };
  facebookMessenger: {
    enabled: boolean;
    pageId: string;
    pageName: string;
    pageAccessToken: string;
    verifyToken: string;
    hasSecret?: boolean;
  };
  webchat: {
    enabled: boolean;
    widgetTitle: string;
    allowedOrigins: string;
    webhookSecret: string;
    apiKey: string;
    hasSecret?: boolean;
  };
  linkchat?: {
    enabled: boolean;
    slug: string;
    greeting: string;
    apiKey: string;
    hasSecret?: boolean;
  };
  telegram?: {
    enabled: boolean;
    botUsername: string;
    accessToken: string;
    hasSecret?: boolean;
  };
  gmail?: {
    enabled: boolean;
    email: string;
    appSecret: string;
    hasSecret?: boolean;
  };
}

export interface AiSettings {
  enabled: boolean;
  primaryModel: string;
  fallbackModel: string;
  businessName: string;
  persona: string;
  tone: string;
  autoSuggest: boolean;
}

export interface ReportsData {
  kpi: {
    totalConversations: number;
    incomingMessages: number;
    outgoingMessages: number;
    avgResponseSeconds: number;
    resolvedTickets: number;
    pipelineConversionRate: number;
    wonDealValue: number;
  };
  channelPerformance: Array<{
    channelId: string;
    channelName: string;
    channelType: ChannelType;
    conversations: number;
    resolved: number;
    messages: number;
  }>;
  agentPerformance: Array<{
    agentId: string;
    agentName: string;
    role: string;
    assigned: number;
    resolved: number;
    avgResponseSeconds: number;
    wonValue: number;
  }>;
  pipelineBreakdown: Array<{
    pipelineId: string;
    pipelineName: string;
    total: number;
    open: number;
    won: number;
    lost: number;
    totalValue: number;
    wonValue: number;
  }>;
  waTemplateInsights: Array<{
    id: string;
    name: string;
    status: WaTemplate['status'];
    category: string;
    insights: WaTemplate['insights'];
  }>;
}

export interface AppDataState {
  agents: Agent[];
  labels: Label[];
  channels: Channel[];
  waSessions: WaSession[];
  contacts: Contact[];
  conversations: Conversation[];
  pipelines: Pipeline[];
  leads: Lead[];
  campaigns: Campaign[];
  autoResponse: AutoResponseConfig;
  chatAutomations: ChatAutomation[];
  chatbots: ChatbotFlow[];
  quickReplies: QuickReply[];
  waTemplates: WaTemplate[];
  interactiveMessages: InteractiveTemplate[];
  channelCredentials: ChannelCredentialsMap;
  aiSettings: AiSettings;
  geminiConfigured: boolean;
}

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger';
  onConfirm: () => void | Promise<void>;
}
