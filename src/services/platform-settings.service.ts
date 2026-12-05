import { ApiClient, getApiBaseUrl } from "./api-client";
import { getAuthSession } from "./auth.service";
import { type PlatformSettings } from "../features/platform/PlatformProvider";
import type { CardEvaluation } from './membership-cards.service';
import { type PlatformGroup } from "../features/platform/platform.defaults";

const client = new ApiClient({
  getAccessToken: () => getAuthSession()?.accessToken,
});
export interface PolicyRevision {
  id: string;
  group: PlatformGroup;
  version: number;
  status: "draft" | "approved" | "scheduled" | "cancelled";
  content: unknown;
  createdAt: string;
  createdById: string;
  approvedById: string | null;
  effectiveAt: string | null;
}
export interface PolicyState {
  settings: PlatformSettings;
  revisions: PolicyRevision[];
  versions: Partial<Record<PlatformGroup, string>>;
  groups: PlatformGroup[];
  cardServiceCapabilities?: CardServiceCapabilities;
  pointCapabilities?: { supportedEvents: string[]; historicalAwardsPreserved: boolean;
    reprocessesHistoricalEvents: boolean; impactWindowDays: number;
    activationReady?: boolean; activationBlocker?: string | null };
}
export interface CardServiceDefinition {
  id: string; code: string; displayName: string; description?: string | null;
  valueType: string; resetPeriod: string; unitLabel: string | null; executable: boolean;
}
export interface CardServiceCapabilities {
  supportedOperations: string[]; definitions: CardServiceDefinition[];
  schemaReady?: boolean; schemaBlocker?: string | null;
  activationReady: boolean; activationBlocker?: string | null;
}
export interface PolicyPreview {
  revisionId: string;
  group: string;
  version: number;
  changed: boolean;
  before: unknown;
  after: unknown;
  canSchedule: boolean;
  blockers: string[];
  preservesPurchasedAccess: boolean;
  membershipImpact: MembershipImpact | null;
  cardServiceBindings?: { ready: boolean; issues: Array<{ definitionId: string; reason: string }> } | null;
  pointsImpact?: PointImpact | null;
  rankingImpact?: RankingImpact | null;
}
export interface RankingImpact {
  beforeRevisionId: string | null; afterRevisionId: string; asOf: string; timeZone: 'UTC';
  examinedParticipants: number | null; newlyRanked: number | null; removedParticipants: number | null;
  changedRanks: number | null; unchangedRanks: number | null;
  complete: boolean; comparable: boolean;
  exceptions: Array<{ side: 'before' | 'after'; reason: string; count: number }>;
  activationReady: boolean; activationBlockers: string[];
}
interface PointImpactFacts {
  simulationOnly: true;
  historicalAwardsPreserved: true;
  reprocessesHistoricalEvents: false;
  windowStart: string;
  windowEnd: string;
  sampleLimit: number;
  beforeRevisionId: string | null;
  afterRevisionId: string;
}
export type PointImpact = PointImpactFacts & ({ status: 'evaluated'; sampledEvents: number; sampledLearners: number;
  affectedLearners: number; changedEvents: number; beforePoints: number; afterPoints: number }
  | { status: 'limit_exceeded'; sampledEvents: null; sampledLearners: null; affectedLearners: null;
    changedEvents: null; beforePoints: null; afterPoints: null });
export interface MembershipImpact {
  status: string;
  reason: string | null;
  policyRevisionId: string;
  evaluatedUsers?: number;
  comparedUsersOnPage?: number;
  incomparableUsersOnPage?: number;
  totalUsers?: number;
  projectedChangesOnPage?: number;
  projectedBenefitChangesOnPage?: number;
  projectedServiceLimitChangesOnPage?: number;
  projectedServiceRemainingChangesOnPage?: number;
  serviceLimitImpactScope?: 'configuration_only' | 'consumption_included';
  serviceConsumptionProjected?: boolean;
  serviceConsumptionProjectionIssues?: Array<{ definitionId?: string; reason: string }>;
  evaluatedAt?: string;
  nextCursor: string | null;
  complete: boolean;
  items: Array<{ userId: string; previousTierCode: string | null; evaluation: CardEvaluation;
    previousEvaluation?: CardEvaluation | null;
    projectedBenefitsChanged?: boolean | null; previousBenefits?: Array<{ vi: string; en: string }> | null;
    previousServiceQuota?: ServiceQuotaProjection[] | null; projectedServiceQuota?: ServiceQuotaProjection[] | null;
    projectedServiceRemainingChanged?: boolean | null }>;
}
export interface ServiceQuotaProjection {
  definitionId: string; code: string; resetPeriod: string; quota: string; consumed: string; remaining: string;
  overLimit: boolean; periodStartsAt: string | null; periodEndsAt: string | null;
}
export const platformSettingsService = {
  async uploadBrandAsset(file: File): Promise<{ url: string }> {
    const body = new FormData(); body.set("file", file);
    const result = await client.post<{ url: string }>("/admin/platform/brand-assets", body);
    const base = getApiBaseUrl();
    return { url: /^https:\/\//i.test(base) && result.url.startsWith("/api/") ? new URL(result.url, base).href : result.url };
  },
  createCardServiceDefinition: (input: { code: string; displayName: string; resetPeriod: 'NONE' | 'CALENDAR_MONTH' | 'MEMBERSHIP_TERM' }) =>
    client.post<Omit<CardServiceDefinition, 'executable'>>('/admin/membership/service-entitlements', {
      ...input, valueType: 'METERED', unitLabel: 'request',
    }),
  membershipImpact: (revisionId: string, after: string) => client.get<MembershipImpact>(
    `/admin/membership-cards/revisions/${revisionId}/impact?after=${encodeURIComponent(after)}`),
  state: () => client.get<PolicyState>("/admin/platform/settings"),
  create: (group: PlatformGroup, content: unknown) =>
    client.post<PolicyRevision>("/admin/platform/revisions", {
      group,
      content,
    }),
  preview: (id: string) =>
    client.get<PolicyPreview>(`/admin/platform/revisions/${id}/preview`),
  approve: (id: string) =>
    client.post<PolicyRevision>(`/admin/platform/revisions/${id}/approve`),
  schedule: (id: string, effectiveAt: string) =>
    client.post<PolicyRevision>(`/admin/platform/revisions/${id}/schedule`, {
      effectiveAt,
    }),
  cancel: (id: string) => client.post(`/admin/platform/revisions/${id}/cancel`),
};
