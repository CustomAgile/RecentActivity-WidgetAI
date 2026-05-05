/**
 * Copyright (c) 2026 Custom Agile LLC. All rights reserved.
 */

import type { WidgetSettings } from '@customagile/widget-ai/components/settings';

// ── Activity entry shape ───────────────────────────────────────────────

/**
 * A single recent-activity entry representing one conversation post on a
 * Rally artifact.  This is a normalised view derived from the WSAPI
 * ConversationPost response.
 */
export interface ActivityEntry {
  /** Unique ConversationPost ObjectID */
  ObjectID: number;
  /** ISO-8601 UTC timestamp when the post was created */
  CreationDate: string;
  /** Plain-text (or HTML) body of the post */
  Text: string;
  /** Display name of the user who posted */
  AuthorName: string;
  /** Email address of the author (used for Gravatar fallback initials) */
  AuthorEmail: string;
  /** Author ObjectID (used to construct profile-image URLs) */
  AuthorObjectID: number | null;
  /** Human-readable artifact type label (e.g. "User Story", "Defect") */
  ArtifactType: string;
  /** WSAPI type path of the parent artifact (e.g. "hierarchicalrequirement") */
  ArtifactTypePath: string;
  /** FormattedID of the parent artifact (e.g. "US1234") */
  ArtifactFormattedID: string;
  /** Display name of the parent artifact */
  ArtifactName: string;
  /** ObjectID of the parent artifact (used to build Rally deep-link) */
  ArtifactObjectID: number | null;
  /** Rally _ref of the parent artifact (for deep-linking) */
  ArtifactRef: string | null;
}

// ── Settings ────────────────────────────────────────────────────────────

/** Settings persisted per widget instance via Rally's updateSettings(). */
export interface RecentActivitySettings extends WidgetSettings {
  /**
   * Maximum number of activity entries to display.
   * Range 5–100, default 20.
   */
  maxItems: number;
  /**
   * Comma-separated Rally artifact type paths to include.
   * Empty string means "all types".
   * e.g. "hierarchicalrequirement,defect"
   */
  artifactTypes: string;
  /**
   * Show the artifact FormattedID + Name header above each post.
   * Default true.
   */
  showArtifactDetail: boolean;
}

// ── DataProvider interface ─────────────────────────────────────────────

export interface RecentActivityDataProvider {
  /**
   * Fetch recent conversation posts for the current project context.
   *
   * @param maxItems  Number of posts to return (pagesize hint).
   * @param artifactTypes  Optional comma-separated type-path filter
   *                       (empty string = all types).
   */
  fetchActivity(
    maxItems: number,
    artifactTypes: string,
  ): Promise<ActivityEntry[]>;
}
