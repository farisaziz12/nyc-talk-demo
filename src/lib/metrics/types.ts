// Type definitions for metrics and performance measurements

export interface User {
  id: string;
  name: string;
  email: string;
  dateOfBirth: string;
  // Bloat fields (only present when bloat is enabled)
  profile?: {
    bio: string;
    avatar: string;
    preferences: Record<string, unknown>;
    metadata: Record<string, unknown>;
  };
  settings?: {
    theme: string;
    notifications: Record<string, boolean>;
    privacy: Record<string, unknown>;
  };
  permissions?: string[];
  auditTrail?: string[];
  blobs?: string[];
}

export interface Distribution {
  byMonth: number[]; // length 12
  byDay: number[]; // length 31
}

export interface BffResponse {
  meta: {
    totalUsers: number;
    pages: number;
    upstreamBytes: number;
    upstreamTimeMs: number;
  };
  distribution: Distribution;
}

export interface UpstreamResponse {
  users: User[];
}

export interface Timings {
  ttfbMs: number;
  fetchMs: number;
  parseMs: number;
  cacheWriteMs: number;
  cacheReadMs: number;
}

export interface Bytes {
  transferSize?: number;
  encodedBodySize?: number;
  decodedBodySize?: number;
  jsonLength?: number;
}

export interface NetworkInfo {
  rttEstimateMs: number;
  assumedICWSegments: number;
  mssBytes: number;
  fitsInICW: boolean;
  excessBytes: number;
}

export interface Metrics {
  scenario: 'raw' | 'bff';
  timings: Timings;
  bytes: Bytes;
  network: NetworkInfo;
  timestamp: number;
}

export interface PingResponse {
  ok: boolean;
  ts: number;
}

export interface MetricsResponse {
  recent: Metrics[];
}

export interface ICWCheckParams {
  transferSize: number;
  assumedICWSegments: number;
  mssBytes: number;
}

export interface ICWCheckResult {
  fits: boolean;
  excessBytes: number;
}

export interface GenerateUsersParams {
  page: number;
  limit: number;
  bloat: boolean;
  seedBase: string;
}
