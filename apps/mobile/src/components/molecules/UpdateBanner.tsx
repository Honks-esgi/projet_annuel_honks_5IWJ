import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { HText } from '../atoms/HText';
import { HButton } from '../atoms/HButton';
import { colors, spacing } from '../../design/tokens';

type Props = {
  updateUrl: string;
  forceUpdate: boolean;
  latestVersion: string;
  onDismiss?: () => void;
};

function openUrl(url: string) {
  if (url) void Linking.openURL(url);
}

export function UpdateBanner({ updateUrl, forceUpdate, latestVersion, onDismiss }: Props) {
  if (forceUpdate) {
    return (
      <Modal visible transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <HText variant="sectionTitle" color={colors.accent}>
              Mise à jour requise
            </HText>
            <HText variant="bodySmall" color={colors.textLabel} style={styles.modalBody}>
              La version {latestVersion} est requise pour continuer. Mets à jour l&apos;application.
            </HText>
            <HButton
              variant="primary"
              label="Télécharger"
              onPress={() => openUrl(updateUrl)}
            />
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <View style={styles.banner}>
      <HText variant="label" color={colors.textOnAccent} style={styles.bannerText}>
        Version {latestVersion} disponible
      </HText>
      <Pressable onPress={() => openUrl(updateUrl)} style={styles.bannerBtn}>
        <HText variant="label" color={colors.textOnAccent}>
          Mettre à jour
        </HText>
      </Pressable>
      {onDismiss && (
        <Pressable onPress={onDismiss} hitSlop={8} style={styles.dismiss}>
          <HText variant="label" color={colors.textOnAccent}>✕</HText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection:   'row',
    alignItems:      'center',
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.lg,
    paddingVertical:   spacing.sm,
    gap: spacing.md,
  },
  bannerText: { flex: 1 },
  bannerBtn: {
    borderBottomWidth: 1,
    borderBottomColor: colors.textOnAccent,
  },
  dismiss: { paddingLeft: spacing.sm },
  overlay: {
    flex:            1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems:      'center',
    justifyContent:  'center',
    padding:         spacing.xl,
  },
  modal: {
    backgroundColor: colors.surface,
    borderRadius:    12,
    padding:         spacing.xl,
    gap:             spacing.lg,
    width:           '100%',
    maxWidth:        360,
    borderWidth:     1,
    borderColor:     colors.accent,
  },
  modalBody: { color: colors.textLabel },
});
