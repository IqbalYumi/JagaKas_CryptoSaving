import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface JagaKasLogoProps {
  isDarkMode?: boolean;
  subtitle?: string;
}

export const JagaKasLogo: React.FC<JagaKasLogoProps> = ({
  isDarkMode = true,
  subtitle,
}) => {
  const textPrimary = isDarkMode ? '#F8FAFC' : '#0F172A';
  const textSecondary = isDarkMode ? '#94A3B8' : '#64748B';

  return (
    <View style={styles.container}>
      <View style={styles.markBox}>
        <View style={[styles.bar, styles.barShort]} />
        <View style={[styles.bar, styles.barMid]} />
        <View style={[styles.bar, styles.barTall]} />
      </View>

      <View style={styles.textWrap}>
        <Text style={[styles.wordmark, { color: textPrimary }]}>
          Jaga<Text style={styles.wordmarkAccent}>Kas</Text>
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  markBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#10B981',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2.5,
    paddingBottom: 7,
  },
  bar: {
    width: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  barShort: {
    height: 7,
    opacity: 0.72,
  },
  barMid: {
    height: 12,
    opacity: 0.88,
  },
  barTall: {
    height: 17,
  },
  textWrap: {
    justifyContent: 'center',
  },
  wordmark: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.4,
    lineHeight: 20,
  },
  wordmarkAccent: {
    color: '#10B981',
  },
  subtitle: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
});