import React from 'react';
import {Pressable, Text, View} from 'react-native';
import {bookingEntryStyles as styles} from './bookingEntryStyles';

export function BookingHeader({title, onClose, onBack}: {title: string; onClose(): void; onBack?: () => void}) {
  return <View style={styles.header}>
    {onBack ? <Pressable accessibilityRole="button" accessibilityLabel="이전" onPress={onBack} style={styles.link}><Text style={styles.linkText}>‹ 이전</Text></Pressable> : null}
    <Text accessibilityRole="header" style={styles.title}>{title}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable></View>;
}
