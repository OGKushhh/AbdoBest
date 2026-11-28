import React from 'react';
import {
  View, Modal, TouchableOpacity, Text, StyleSheet,
  ScrollView, Dimensions, Image,
} from 'react-native';
import {Colors} from '../theme/colors';
import {Typography} from '../theme/typography';
import {useTranslation} from 'react-i18next';
import {ReleaseInfo, DownloadProgress} from '../services/updateService';

interface UpdateModalProps {
  visible: boolean;
  release: ReleaseInfo | null;
  currentVersion: string;
  downloading?: boolean;
  progress?: DownloadProgress | null;
  onDownload: (url: string) => void;
  onSkip: (version: string) => void;
  onDismiss: () => void;
}

const {width: SCREEN_WIDTH, height: SCREEN_HEIGHT} = Dimensions.get('window');

// Small-screen detection — Samsung A5 (2015) is 720×1280, anything under
// 700px height is considered "small" and gets tighter spacing.
const IS_SMALL_SCREEN = SCREEN_HEIGHT < 700;
const MODAL_PADDING = IS_SMALL_SCREEN ? 16 : 20;

// ── Lightweight markdown parser for GitHub release changelogs ────────────────
interface ChangelogBlock {
  type: 'header' | 'subheader' | 'bullet' | 'paragraph';
  content: string;
  items?: string[];
}

function parseChangelog(markdown: string): ChangelogBlock[] {
  if (!markdown) return [];
  const lines = markdown.split('\n');
  const blocks: ChangelogBlock[] = [];
  let currentBullets: string[] = [];
  let inCodeFence = false;

  const flushBullets = () => {
    if (currentBullets.length > 0) {
      blocks.push({ type: 'bullet', content: '', items: [...currentBullets] });
      currentBullets = [];
    }
  };

  const stripInline = (text: string): string =>
    text
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/\*(.+?)\*/g, '$1')
      .replace(/`(.+?)`/g, '$1')
      .replace(/\[(.+?)\]\(.+?\)/g, '$1')
      .trim();

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      inCodeFence = !inCodeFence;
      flushBullets();
      continue;
    }
    if (inCodeFence) continue;

    if (!trimmed) {
      flushBullets();
      continue;
    }

    if (trimmed.startsWith('## ')) {
      flushBullets();
      blocks.push({ type: 'header', content: stripInline(trimmed.slice(3)) });
    } else if (trimmed.startsWith('### ')) {
      flushBullets();
      blocks.push({ type: 'subheader', content: stripInline(trimmed.slice(4)) });
    } else if (trimmed.startsWith('# ')) {
      flushBullets();
      blocks.push({ type: 'header', content: stripInline(trimmed.slice(2)) });
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      currentBullets.push(stripInline(trimmed.slice(2)));
    } else {
      flushBullets();
      blocks.push({ type: 'paragraph', content: stripInline(trimmed) });
    }
  }
  flushBullets();
  return blocks;
}

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const UpdateModal: React.FC<UpdateModalProps> = ({
  visible, release, currentVersion, downloading, progress, onDownload, onSkip, onDismiss,
}) => {
  const {t} = useTranslation();

  if (!release) return null;

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString();
    } catch {
      return dateStr;
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.modal}>

          {/* ── Scrollable body: header + version + changelog + date ── */}
          {/* Everything above the buttons is in a ScrollView. On tall screens
              it doesn't scroll. On small screens the user scrolls the content
              but the buttons below are always visible — they're OUTSIDE the
              ScrollView, pinned at the bottom of the modal. */}
          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.iconContainer}>
                <Image source={require('../../assets/icons/sync.png')} style={{width: 28, height: 28, tintColor: Colors.dark.primary}} />
              </View>
              <Text style={styles.title}>{t('update_available')}</Text>
              <Text style={styles.subtitle}>{t('update_description')}</Text>
            </View>

            {/* Version info */}
            <View style={styles.versionRow}>
              <View style={styles.versionBox}>
                <Text style={styles.versionLabel}>{t('current_version')}</Text>
                <Text style={styles.versionValue}>v{currentVersion}</Text>
              </View>
              <Image source={require('../../assets/icons/arrow.png')} style={{width: 18, height: 18, tintColor: Colors.dark.textMuted}} />
              <View style={[styles.versionBox, styles.versionBoxNew]}>
                <Text style={styles.versionLabel}>{t('latest_version')}</Text>
                <Text style={[styles.versionValue, {color: Colors.dark.primary}]}>v{release.version}</Text>
              </View>
            </View>

            {/* Changelog — inline, no separate ScrollView (the body ScrollView handles scrolling) */}
            {release.changelog && (
              <View style={styles.changelogContainer}>
                <Text style={styles.changelogTitle}>{t('update_changelog')}</Text>
                {parseChangelog(release.changelog).map((block, i) => {
                  switch (block.type) {
                    case 'header':
                      return <Text key={i} style={styles.clHeader}>{block.content}</Text>;
                    case 'subheader':
                      return <Text key={i} style={styles.clSubheader}>{block.content}</Text>;
                    case 'bullet':
                      return (
                        <View key={i} style={styles.clBulletGroup}>
                          {(block.items || []).map((item, j) => (
                            <View key={j} style={styles.clBulletRow}>
                              <Text style={styles.clBulletDot}>{'\u2022'}</Text>
                              <Text style={styles.clBulletText}>{item}</Text>
                            </View>
                          ))}
                        </View>
                      );
                    case 'paragraph':
                    default:
                      return <Text key={i} style={styles.clParagraph}>{block.content}</Text>;
                  }
                })}
              </View>
            )}

            {/* Date */}
            <Text style={styles.dateText}>
              {formatDate(release.publishedAt)}
            </Text>
          </ScrollView>

          {/* ── Fixed actions — always visible, OUTSIDE the ScrollView ── */}
          <View style={styles.actionsContainer}>
            {downloading ? (
              <View style={styles.progressContainer}>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, {width: `${progress?.percent ?? 0}%`}]} />
                </View>
                <View style={styles.progressLabelRow}>
                  <Text style={styles.progressPercent}>{progress?.percent ?? 0}%</Text>
                  {!!progress?.bytesPerSecond && (
                    <Text style={styles.progressSpeed}>{formatBytes(progress.bytesPerSecond)}/s</Text>
                  )}
                </View>
              </View>
            ) : (
              <>
                <TouchableOpacity
                  style={styles.downloadButton}
                  onPress={() => onDownload(release.downloadUrl)}
                >
                  <Image source={require('../../assets/icons/download-to-storage-drive.png')} style={{width: 20, height: 20, tintColor: '#fff'}} />
                  <Text style={styles.downloadButtonText}>{t('download_update')}</Text>
                </TouchableOpacity>

                <View style={styles.bottomRow}>
                  <TouchableOpacity style={styles.skipButton} onPress={() => onSkip(release.version)}>
                    <Text style={styles.skipText}>{t('skip_version')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.laterButton} onPress={onDismiss}>
                    <Text style={styles.laterText}>{t('later')}</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>

        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  // Modal: no padding — padding is on the body + actions individually
  modal: {
    width: SCREEN_WIDTH - 48,
    backgroundColor: Colors.dark.surface,
    borderRadius: 20,
    maxHeight: SCREEN_HEIGHT * 0.82,
    overflow: 'hidden',
  },
  // Scrollable body — takes all space above the actions
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: MODAL_PADDING,
    paddingBottom: 8,
  },
  header: {
    alignItems: 'center',
    marginBottom: 16,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: `${Colors.dark.primary}20`,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    color: Colors.dark.text,
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
  },
  subtitle: {
    color: Colors.dark.textSecondary,
    fontSize: Typography.sizes.sm,
    marginTop: 4,
    textAlign: 'center',
  },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  versionBox: {
    backgroundColor: Colors.dark.background,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    flex: 1,
  },
  versionBoxNew: {
    borderColor: Colors.dark.primary,
    borderWidth: 1,
  },
  versionLabel: {
    color: Colors.dark.textMuted,
    fontSize: Typography.sizes.xs,
    marginBottom: 4,
  },
  versionValue: {
    color: Colors.dark.text,
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
  },
  // Changelog — no flex, no maxHeight, no inner ScrollView
  // The body ScrollView handles scrolling. This container just styles the box.
  changelogContainer: {
    backgroundColor: Colors.dark.background,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  changelogTitle: {
    color: Colors.dark.textSecondary,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    marginBottom: 8,
  },
  clHeader: {
    color: Colors.dark.text,
    fontSize: 15,
    fontWeight: '700',
    fontFamily: 'Rubik-Bold',
    marginTop: 12,
    marginBottom: 4,
  },
  clSubheader: {
    color: Colors.dark.text,
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Rubik',
    marginTop: 8,
    marginBottom: 4,
  },
  clBulletGroup: {
    marginBottom: 4,
  },
  clBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 3,
    paddingLeft: 4,
  },
  clBulletDot: {
    color: Colors.dark.primary,
    fontSize: 13,
    lineHeight: 18,
    marginRight: 8,
    flexShrink: 0,
  },
  clBulletText: {
    color: Colors.dark.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
    fontFamily: 'Rubik',
  },
  clParagraph: {
    color: Colors.dark.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 4,
    fontFamily: 'Rubik',
  },
  dateText: {
    color: Colors.dark.textMuted,
    fontSize: Typography.sizes.xs,
    textAlign: 'center',
    marginBottom: 4,
  },
  // Actions container — pinned at bottom, outside ScrollView
  actionsContainer: {
    padding: MODAL_PADDING,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
  },
  downloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.dark.primary,
    borderRadius: 14,
    paddingVertical: IS_SMALL_SCREEN ? 11 : 14,
    marginBottom: 10,
  },
  downloadButtonText: {
    color: '#fff',
    fontSize: IS_SMALL_SCREEN ? 14 : Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    marginLeft: 8,
  },
  progressContainer: {
    marginBottom: 10,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.dark.background,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: Colors.dark.primary,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  progressPercent: {
    color: Colors.dark.text,
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
  },
  progressSpeed: {
    color: Colors.dark.textMuted,
    fontSize: Typography.sizes.sm,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  skipButton: {
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  skipText: {
    color: Colors.dark.textSecondary,
    fontSize: Typography.sizes.md,
  },
  laterButton: {
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  laterText: {
    color: Colors.dark.primary,
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
  },
});
