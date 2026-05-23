/**
 * TabletDialog — Story 10.3 AC5: Responsive modal/dialog behavior
 *
 * On tablet landscape (width ≥ 600dp): renders children as a centered dialog
 * with a max width of ~560dp and a dark backdrop overlay.
 *
 * On phone (width < 600dp): renders as a standard full-screen / bottom-sheet
 * modal, delegating entirely to the child content without constraints.
 *
 * Usage:
 *   <TabletDialog visible={open} onDismiss={() => setOpen(false)}>
 *     <MySheetContent />
 *   </TabletDialog>
 */

import React from 'react'
import {
  Modal,
  View,
  TouchableWithoutFeedback,
  StyleSheet,
  type ViewStyle,
} from 'react-native'
import { useTablet } from '../hooks/useTablet'

export const TABLET_DIALOG_MAX_WIDTH = 560

interface TabletDialogProps {
  /** Controls modal visibility. */
  visible: boolean
  /** Called when user taps the backdrop (tablet) or back button (phone). */
  onDismiss: () => void
  children: React.ReactNode
  /** Extra style applied to the dialog container (tablet only). */
  dialogStyle?: ViewStyle
}

/**
 * Responsive wrapper for modals / bottom sheets.
 * Tablet: centered dialog, max 560dp wide.
 * Phone: passes through as a transparent full-screen modal (children handle layout).
 */
export function TabletDialog({
  visible,
  onDismiss,
  children,
  dialogStyle,
}: TabletDialogProps) {
  const isTablet = useTablet()

  if (!isTablet) {
    // Phone: render as transparent Modal, child controls its own sheet layout
    return (
      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={onDismiss}
      >
        {children}
      </Modal>
    )
  }

  // Tablet: centered dialog with backdrop
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <TouchableWithoutFeedback onPress={onDismiss} accessibilityLabel="إغلاق">
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>

      <View style={styles.centered} pointerEvents="box-none">
        <View style={[styles.dialog, dialogStyle]}>{children}</View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  centered: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialog: {
    width: '100%',
    maxWidth: TABLET_DIALOG_MAX_WIDTH,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
  },
})
