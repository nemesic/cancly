import { Component, type ReactNode } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { FONT } from '@/lib/theme';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.warn('[cancly] crashed:', error);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <View style={{ flex: 1, backgroundColor: '#0a0d0e', alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: 20,
            backgroundColor: 'rgba(255,178,122,0.14)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="alert-circle-outline" size={34} color="#E0A86B" />
        </View>
        <Text
          style={{
            fontFamily: FONT.display700,
            fontSize: 22,
            color: '#f2f5f4',
            textAlign: 'center',
            marginTop: 22,
          }}
        >
          Щось пішло не так
        </Text>
        <Text
          style={{
            fontFamily: FONT.text500,
            fontSize: 13.5,
            color: '#8b938f',
            textAlign: 'center',
            marginTop: 10,
            lineHeight: 21,
          }}
        >
          Дані в безпеці. Спробуй ще раз — якщо не допоможе, перезапусти застосунок.
        </Text>
        <Pressable
          onPress={() => this.setState({ error: null })}
          style={({ pressed }) => ({
            marginTop: 26,
            paddingVertical: 14,
            paddingHorizontal: 36,
            borderRadius: 12,
            backgroundColor: '#A78BFA',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.16)',
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Text style={{ fontFamily: FONT.display700, fontSize: 15, color: '#1A1023' }}>Спробувати ще раз</Text>
        </Pressable>
      </View>
    );
  }
}
