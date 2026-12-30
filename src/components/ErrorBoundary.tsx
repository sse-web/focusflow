import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface Props {
  children: React.ReactNode;
  bg?: string;
  text?: string;
  muted?: string;
  primary?: string;
  onReset?: () => void;
}

interface State {
  error: Error | null;
}

/** Catches unexpected render errors so a broken screen or plugin slot never white-screens the app. */
export default class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('FocusFlow render error:', error, info.componentStack);
  }

  private reset = () => {
    this.setState({ error: null });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.error) return this.props.children;
    const { bg = '#0F111A', text = '#F8FAFC', muted = '#94A3B8', primary = '#4F46E5' } = this.props;
    return (
      <View style={[styles.wrap, { backgroundColor: bg }]}>
        <Text style={[styles.title, { color: text }]}>Something went wrong</Text>
        <Text style={[styles.msg, { color: muted }]} numberOfLines={4}>
          {this.state.error.message || 'An unexpected interface error occurred.'}
        </Text>
        <Pressable onPress={this.reset} style={[styles.btn, { backgroundColor: primary }]} accessibilityRole="button">
          <Text style={styles.btnText}>Reload interface</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  title: { fontSize: 20, fontWeight: '800', marginBottom: 8, textAlign: 'center' },
  msg: { fontSize: 13, lineHeight: 19, textAlign: 'center', marginBottom: 22, maxWidth: 320 },
  btn: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12 },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
