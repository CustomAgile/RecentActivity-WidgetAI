/**
 * Copyright (c) 2026 Custom Agile LLC. All rights reserved.
 */

import type { RallyContext } from '@customagile/widget-ai/types/rally-context';
import type { ActivityEntry, RecentActivityDataProvider } from './types';

// ── WSAPI constants ────────────────────────────────────────────────────

const BASE = '/slm/webservice/v2.0';

/** Fields requested on every ConversationPost query. */
const FETCH_FIELDS =
  'ObjectID,CreationDate,Text,User,Artifact';

// ── Helpers ────────────────────────────────────────────────────────────

/** Derive a human-readable type label from a WSAPI _type or _refObjectName. */
function labelFromType(typePath: string): string {
  const map: Record<string, string> = {
    hierarchicalrequirement: 'User Story',
    defect: 'Defect',
    task: 'Task',
    testcase: 'Test Case',
    testset: 'Test Set',
    'portfolioitem/feature': 'Feature',
    'portfolioitem/epic': 'Epic',
    'portfolioitem/initiative': 'Initiative',
    defectsuite: 'Defect Suite',
  };
  return map[typePath.toLowerCase()] ?? typePath;
}

/** Extract a lowercase type path from a WSAPI _ref string. */
function typePathFromRef(ref: string): string {
  // e.g. "https://rally1.rallydev.com/slm/webservice/v2.0/hierarchicalrequirement/12345"
  const parts = ref.replace(/^https?:\/\/[^/]+/, '').split('/');
  // parts: ['', 'slm', 'webservice', 'v2.0', 'hierarchicalrequirement', '12345']
  // For portfolio items: ['', ..., 'portfolioitem', 'feature', '12345']
  const wsapiIdx = parts.indexOf('v2.0');
  if (wsapiIdx === -1) return 'artifact';
  const typeParts = parts.slice(wsapiIdx + 1, -1);
  return typeParts.join('/').toLowerCase();
}

/**
 * Map a raw WSAPI ConversationPost record to an ActivityEntry.
 */
function mapPost(raw: Record<string, unknown>): ActivityEntry {
  const user = (raw.User ?? {}) as Record<string, unknown>;
  const artifact = (raw.Artifact ?? {}) as Record<string, unknown>;

  const artifactRef = (artifact._ref as string) ?? null;
  const artifactTypePath = artifactRef ? typePathFromRef(artifactRef) : 'artifact';

  // ObjectID from the _ref: last segment of the URL
  let artifactObjectID: number | null = null;
  if (artifactRef) {
    const lastSegment = artifactRef.split('/').pop();
    if (lastSegment) {
      const n = parseInt(lastSegment, 10);
      if (!isNaN(n)) artifactObjectID = n;
    }
  }

  return {
    ObjectID: raw.ObjectID as number,
    CreationDate: (raw.CreationDate as string) ?? '',
    Text: (raw.Text as string) ?? '',
    AuthorName: (user._refObjectName as string) ?? (user.DisplayName as string) ?? 'Unknown',
    AuthorEmail: (user.EmailAddress as string) ?? '',
    AuthorObjectID: (user.ObjectID as number) ?? null,
    ArtifactType: labelFromType(artifactTypePath),
    ArtifactTypePath: artifactTypePath,
    ArtifactFormattedID: (artifact.FormattedID as string) ?? '',
    ArtifactName: (artifact._refObjectName as string) ?? (artifact.Name as string) ?? '',
    ArtifactObjectID: artifactObjectID,
    ArtifactRef: artifactRef,
  };
}

// ── Provider factory ───────────────────────────────────────────────────

export function createRallyProvider(ctx: RallyContext): RecentActivityDataProvider {
  return {
    async fetchActivity(maxItems, artifactTypes) {
      const projectRef =
        typeof ctx.GlobalScope.Project === 'string'
          ? ctx.GlobalScope.Project
          : ctx.GlobalScope.Project._ref;

      const params: Record<string, string | number | boolean> = {
        fetch: FETCH_FIELDS,
        pagesize: maxItems,
        order: 'CreationDate DESC',
      };

      // Scope to current project if available
      if (projectRef) {
        params.project = projectRef;
        params.projectScopeDown = ctx.GlobalScope.ProjectScopeDown;
      }

      // Artifact type filter
      const types = artifactTypes
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      if (types.length === 1) {
        params.query = `(Artifact.TypePath = "${types[0]}")`;
      } else if (types.length > 1) {
        // Build binary OR chain: ((A) OR ((B) OR (C)))
        const orClause = types
          .map((t) => `(Artifact.TypePath = "${t}")`)
          .reduce((acc, clause) => `((${acc}) OR (${clause}))`);
        params.query = orClause;
      }

      const qs = Object.entries(params)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(
          ([k, v]) =>
            encodeURIComponent(k) + '=' + encodeURIComponent(String(v)),
        )
        .join('&');

      const url = BASE + '/conversationpost' + (qs ? '?' + qs : '');

      const res = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });

      if (!res.ok) {
        throw new Error(`Rally API error ${res.status}: ${res.statusText}`);
      }

      const data = (await res.json()) as {
        QueryResult: {
          Results: Record<string, unknown>[];
          Errors?: string[];
        };
      };

      const result = data.QueryResult;
      if (result.Errors && result.Errors.length > 0) {
        throw new Error('WSAPI error: ' + result.Errors.join('; '));
      }

      return (result.Results ?? []).map(mapPost);
    },
  };
}
