import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Toast, { BaseToast, ErrorToast, type ToastConfig } from 'react-native-toast-message';

type ToastParams = {
  title: string;
  message?: string;
};

export const toastTopOffset = 56;

export const toastConfig: ToastConfig = {
  success: ({ text1, text2, ...rest }) => (
    <BaseToast
      {...rest}
      style={[styles.toastCard, styles.successCard]}
      contentContainerStyle={styles.content}
      text1={text1}
      text2={text2}
      text1Style={styles.title}
      text2Style={styles.message}
      text2NumberOfLines={2}
      renderLeadingIcon={() => (
        <View style={styles.iconWrap}>
          <MaterialIcons name="check-circle" size={20} color="#16A34A" />
        </View>
      )}
    />
  ),
  error: ({ text1, text2, ...rest }) => (
    <ErrorToast
      {...rest}
      style={[styles.toastCard, styles.errorCard]}
      contentContainerStyle={styles.content}
      text1={text1}
      text2={text2}
      text1Style={styles.title}
      text2Style={styles.message}
      text2NumberOfLines={3}
      renderLeadingIcon={() => (
        <View style={styles.iconWrap}>
          <MaterialIcons name="error" size={20} color="#DC2626" />
        </View>
      )}
    />
  ),
};

export function showSuccessToast({ title, message }: ToastParams) {
  Toast.show({
    type: 'success',
    position: 'top',
    text1: title,
    text2: message,
    topOffset: toastTopOffset,
    visibilityTime: 2800,
  });
}

export function showErrorToast({ title, message }: ToastParams) {
  Toast.show({
    type: 'error',
    position: 'top',
    text1: title,
    text2: message,
    topOffset: toastTopOffset,
    visibilityTime: 3200,
  });
}

const styles = StyleSheet.create({
  toastCard: {
    width: '92%',
    borderLeftWidth: 0,
    borderRadius: 14,
    minHeight: 62,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  successCard: {
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  errorCard: {
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  content: {
    paddingRight: 16,
  },
  iconWrap: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  message: {
    fontSize: 13,
    fontWeight: '500',
    color: '#475569',
  },
});
