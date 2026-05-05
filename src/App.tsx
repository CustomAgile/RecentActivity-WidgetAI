/**
 * Copyright (c) 2026 Custom Agile LLC. All rights reserved.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import '@customagile/widget-ai/styles/rally-app-tokens.css';

import type { RallyContext } from '@customagile/widget-ai/types/rally-context';
import { AppHeader } from '@customagile/widget-ai/components/AppHeader';
import { EditModePanel, SettingRow } from '@customagile/widget-ai/components/EditModePanel';
import { useWidgetSettings, defineWidgetSettings } from '@customagile/widget-ai/components/settings';

import type { ActivityEntry, RecentActivityDataProvider, RecentActivitySettings } from './types';

// ── Constants ──────────────────────────────────────────────────────────

const SETTINGS_DEFAULTS = defineWidgetSettings<RecentActivitySettings>({
  maxItems: 20,
  artifactTypes: '',
  showArtifactDetail: true,
});

const ARTIFACT_TYPE_OPTIONS: { label: string; value: string }[] = [
  { label: 'User Stories', value: 'hierarchicalrequirement' },
  { label: 'Defects', value: 'defect' },
  { label: 'Tasks', value: 'task' },
  { label: 'Test Cases', value: 'testcase' },
  { label: 'Features', value: 'portfolioitem/feature' },
  { label: 'Epics', value: 'portfolioitem/epic' },
];

/** Colorblind-safe icon for each artifact type (symbol + label) */
const TYPE_ICON: Record<string, string> = {
  hierarchicalrequirement: 'US',
  defect: 'DE',
  task: 'TA',
  testcase: 'TC',
  'portfolioitem/feature': 'FT',
  'portfolioitem/epic': 'EP',
  'portfolioitem/initiative': 'IN',
};

// ── Relative-time formatting ────────────────────────────────────────────

function relativeTime(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return new Date(isoDate).toLocaleDateString();
}

/** Generate initials from a display name (up to 2 chars). */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// ── Sub-components ─────────────────────────────────────────────────────

interface AvatarProps {
  name: string;
  size?: number;
}

function Avatar({ name, size = 32 }: AvatarProps) {
  return (
    <div
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        backgroundColor: 'var(--ca-surface-raised)',
        border: '1px solid var(--ca-border-default)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        fontSize: size < 28 ? '0.6rem' : '0.75rem',
        fontWeight: 600,
        color: 'var(--ca-text-secondary)',
        userSelect: 'none',
      }}
    >
      {initials(name)}
    </div>
  );
}

interface TypeBadgeProps {
  typePath: string;
  typeLabel: string;
}

function TypeBadge({ typePath, typeLabel }: TypeBadgeProps) {
  const abbr = TYPE_ICON[typePath] ?? typeLabel.slice(0, 2).toUpperCase();
  return (
    <span
      title={typeLabel}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '1px 6px',
        borderRadius: 'var(--ca-radius-xs)',
        fontSize: '0.65rem',
        fontWeight: 700,
        letterSpacing: '0.04em',
        backgroundColor: 'var(--ca-surface-raised)',
        border: '1px solid var(--ca-border-default)',
        color: 'var(--ca-text-secondary)',
        userSelect: 'none',
      }}
    >
      {abbr}
    </span>
  );
}

interface ActivityCardProps {
  entry: ActivityEntry;
  showArtifactDetail: boolean;
  rallyBaseUrl: string;
}

function ActivityCard({ entry, showArtifactDetail, rallyBaseUrl }: ActivityCardProps) {
  const artifactUrl = entry.ArtifactRef && entry.ArtifactObjectID
    ? `${rallyBaseUrl}/#/${entry.ArtifactTypePath}/${entry.ArtifactObjectID}/detail`
    : null;

  return (
    <li
      style={{
        display: 'flex',
        gap: 'var(--ca-space-2)',
        padding: 'var(--ca-space-3)',
        borderBottom: '1px solid var(--ca-border-subtle)',
      }}
    >
      {/* Avatar */}
      <Avatar name={entry.AuthorName} />

      {/* Body */}
      <div style={{ flex: 1, minWidth: 0 }}>
        {/* Header: author + type badge + time */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--ca-space-1)',
            flexWrap: 'wrap',
            marginBottom: 'var(--ca-space-1)',
          }}
        >
          <span
            style={{
              fontWeight: 600,
              fontSize: 'var(--ca-font-size-sm)',
              color: 'var(--ca-text-primary)',
            }}
          >
            {entry.AuthorName}
          </span>

          <TypeBadge typePath={entry.ArtifactTypePath} typeLabel={entry.ArtifactType} />

          <time
            dateTime={entry.CreationDate}
            title={new Date(entry.CreationDate).toLocaleString()}
            style={{
              marginLeft: 'auto',
              fontSize: 'var(--ca-font-size-xs)',
              color: 'var(--ca-text-muted)',
              whiteSpace: 'nowrap',
            }}
          >
            {relativeTime(entry.CreationDate)}
          </time>
        </div>

        {/* Artifact link */}
        {showArtifactDetail && entry.ArtifactFormattedID && (
          <div
            style={{
              marginBottom: 'var(--ca-space-1)',
              fontSize: 'var(--ca-font-size-sm)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {artifactUrl ? (
              <a
                href={artifactUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: 'var(--ca-color-link)',
                  textDecoration: 'none',
                  fontWeight: 500,
                }}
              >
                {entry.ArtifactFormattedID}
                {entry.ArtifactName ? ` — ${entry.ArtifactName}` : ''}
              </a>
            ) : (
              <span style={{ color: 'var(--ca-text-secondary)', fontWeight: 500 }}>
                {entry.ArtifactFormattedID}
                {entry.ArtifactName ? ` — ${entry.ArtifactName}` : ''}
              </span>
            )}
          </div>
        )}

        {/* Comment text */}
        <p
          style={{
            margin: 0,
            fontSize: 'var(--ca-font-size-sm)',
            color: 'var(--ca-text-primary)',
            lineHeight: 1.5,
            wordBreak: 'break-word',
          }}
          // ConversationPost.Text may contain HTML from Rally's rich-text editor.
          // dangerouslySetInnerHTML is intentional here — same as the legacy app.
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: entry.Text }}
        />
      </div>
    </li>
  );
}

// ── Main App ───────────────────────────────────────────────────────────

interface AppProps {
  rallyContext: RallyContext;
  data: RecentActivityDataProvider;
  /** True when running in mock mode — used for empty-state messaging. */
  isMock?: boolean;
}

export default function App({ rallyContext, data, isMock = false }: AppProps) {
  // ── Settings ───────────────────────────────────────────────────────
  const { settings, updateSetting, updateSettings } =
    useWidgetSettings<RecentActivitySettings>(rallyContext, SETTINGS_DEFAULTS);

  const maxItems = (settings.maxItems as number) ?? 20;
  const artifactTypes = (settings.artifactTypes as string) ?? '';
  const showArtifactDetail = (settings.showArtifactDetail as boolean) ?? true;

  // ── Data fetch ──────────────────────────────────────────────────────
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const results = await data.fetchActivity(maxItems, artifactTypes);
      setEntries(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity');
    } finally {
      setLoading(false);
    }
  }, [data, maxItems, artifactTypes]);

  useEffect(() => {
    if (!rallyContext.isEditMode) {
      load();
    }
  }, [load, rallyContext.isEditMode]);

  // ── Artifact type filter chips (for display) ──────────────────────
  const activeTypeLabels = useMemo(() => {
    const types = artifactTypes.split(',').map((t) => t.trim()).filter(Boolean);
    if (types.length === 0) return 'All types';
    return types
      .map((t) => ARTIFACT_TYPE_OPTIONS.find((o) => o.value === t)?.label ?? t)
      .join(', ');
  }, [artifactTypes]);

  const rallyBaseUrl = rallyContext.Url?.origin ?? '';

  // ── EditMode ───────────────────────────────────────────────────────
  if (rallyContext.isEditMode) {
    const currentTypes = artifactTypes
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    function toggleType(value: string, checked: boolean) {
      const next = checked
        ? [...new Set([...currentTypes, value])]
        : currentTypes.filter((t) => t !== value);
      updateSetting('artifactTypes', next.join(','));
    }

    return (
      <EditModePanel
        appName="Recent Activity"
        version="0.1.0"
        appSlug="recent-activity"
        settings={settings as unknown as Record<string, unknown>}
        onSave={(dirty: Partial<RecentActivitySettings>) => updateSettings(dirty)}
        onClose={() => { /* Rally controls EditMode exit */ }}
      >
        <SettingRow label="Max Items" settingKey="maxItems">
          <input
            type="number"
            min={5}
            max={100}
            value={maxItems}
            onChange={(e) => updateSetting('maxItems', Number(e.target.value))}
            style={{
              width: 80,
              padding: '4px 8px',
              fontSize: 'var(--ca-font-size-sm)',
              color: 'var(--ca-text-primary)',
              backgroundColor: 'var(--ca-surface-raised)',
              border: '1px solid var(--ca-border-default)',
              borderRadius: 'var(--ca-radius-xs)',
            }}
          />
        </SettingRow>

        <SettingRow label="Artifact Types" settingKey="artifactTypes">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--ca-space-1)' }}>
            {ARTIFACT_TYPE_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--ca-space-1)',
                  fontSize: 'var(--ca-font-size-sm)',
                  color: 'var(--ca-text-primary)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={currentTypes.length === 0 || currentTypes.includes(opt.value)}
                  onChange={(e) => {
                    // If all types are currently selected (empty filter), and user unchecks one,
                    // we switch to an explicit list excluding that type.
                    if (currentTypes.length === 0 && !e.target.checked) {
                      const allExcept = ARTIFACT_TYPE_OPTIONS
                        .map((o) => o.value)
                        .filter((v) => v !== opt.value);
                      updateSetting('artifactTypes', allExcept.join(','));
                    } else {
                      toggleType(opt.value, e.target.checked);
                    }
                  }}
                />
                {opt.label}
              </label>
            ))}
            {currentTypes.length > 0 && currentTypes.length < ARTIFACT_TYPE_OPTIONS.length && (
              <button
                type="button"
                onClick={() => updateSetting('artifactTypes', '')}
                style={{
                  marginTop: 'var(--ca-space-1)',
                  alignSelf: 'flex-start',
                  padding: '2px 8px',
                  fontSize: 'var(--ca-font-size-xs)',
                  background: 'none',
                  border: '1px solid var(--ca-border-default)',
                  borderRadius: 'var(--ca-radius-xs)',
                  color: 'var(--ca-color-link)',
                  cursor: 'pointer',
                }}
              >
                Show all types
              </button>
            )}
          </div>
        </SettingRow>

        <SettingRow label="Show Artifact Detail" settingKey="showArtifactDetail">
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--ca-space-1)',
              fontSize: 'var(--ca-font-size-sm)',
              color: 'var(--ca-text-primary)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={showArtifactDetail}
              onChange={(e) => updateSetting('showArtifactDetail', e.target.checked)}
            />
            Show artifact ID and name above each post
          </label>
        </SettingRow>
      </EditModePanel>
    );
  }

  // ── View mode ──────────────────────────────────────────────────────
  const subtitle = `${activeTypeLabels} · last ${maxItems} items`;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        fontFamily: 'var(--ca-font-family)',
        backgroundColor: 'var(--ca-surface-page)',
        color: 'var(--ca-text-primary)',
        overflow: 'hidden',
      }}
    >
      <AppHeader
        title="Recent Activity"
        subtitle={subtitle}
        help={{
          content: (
            <>
              <p>
                Recent Activity shows the latest discussion posts from your team across
                all Rally artifacts in the current project context.
              </p>
              <p>
                Posts are sorted newest-first. Use Edit Mode to control how many posts
                to display and which artifact types to include.
              </p>
              {isMock && (
                <p style={{ color: 'var(--ca-text-secondary)', fontStyle: 'italic' }}>
                  Running in mock mode — data is simulated.
                </p>
              )}
            </>
          ),
        }}
      />

      {error && (
        <div
          role="alert"
          style={{
            margin: 'var(--ca-space-2)',
            padding: 'var(--ca-space-2)',
            backgroundColor: 'var(--ca-status-red-bg)',
            color: 'var(--ca-status-red)',
            borderRadius: 'var(--ca-radius-sm)',
            fontSize: 'var(--ca-font-size-sm)',
          }}
        >
          &#9888; Error loading activity: {error}
        </div>
      )}

      {loading ? (
        <div
          aria-live="polite"
          aria-busy="true"
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--ca-text-secondary)',
            fontSize: 'var(--ca-font-size-sm)',
          }}
        >
          Loading activity&hellip;
        </div>
      ) : entries.length === 0 ? (
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'var(--ca-space-6)',
            textAlign: 'center',
            color: 'var(--ca-text-secondary)',
            fontSize: 'var(--ca-font-size-sm)',
          }}
        >
          <div>
            <div style={{ fontSize: '2rem', marginBottom: 'var(--ca-space-2)' }}>&#128172;</div>
            <p style={{ margin: 0, fontWeight: 500 }}>No recent activity</p>
            <p style={{ margin: 'var(--ca-space-1) 0 0' }}>
              Once your team starts discussing work items, their posts will appear here.
            </p>
          </div>
        </div>
      ) : (
        <ul
          aria-label="Recent activity feed"
          style={{
            flex: 1,
            overflowY: 'auto',
            margin: 0,
            padding: 0,
            listStyle: 'none',
          }}
        >
          {entries.map((entry) => (
            <ActivityCard
              key={entry.ObjectID}
              entry={entry}
              showArtifactDetail={showArtifactDetail}
              rallyBaseUrl={rallyBaseUrl}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
