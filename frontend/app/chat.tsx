import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useAuth } from '../contexts/AuthContext';
import { theme, CHARACTERS } from '../constants/theme';
import axios from 'axios';
import Constants from 'expo-constants';

const API_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export default function ChatScreen() {
  const { user, token, refreshUser } = useAuth();
  const router = useRouter();
  const [selectedCharacter, setSelectedCharacter] = useState<'zack' | 'becky' | 'angela'>('zack');
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  const availableCharacters = user?.unlocked_angela 
    ? ['zack', 'becky', 'angela'] as const
    : ['zack', 'becky'] as const;

  useEffect(() => {
    if (token) {
      loadChatHistory();
    }
  }, [token, selectedCharacter]);

  const loadChatHistory = async () => {
    if (!token) return;
    setLoadingHistory(true);
    try {
      const response = await axios.get(
        `${API_URL}/api/chat/history/${selectedCharacter}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessages(response.data.messages);
    } catch (error) {
      console.error('Error loading chat history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim()) return;
    if (!token) {
      Alert.alert('Login Required', 'Please login to chat');
      router.push('/auth');
      return;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputText,
      timestamp: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setLoading(true);

    try {
      const response = await axios.post(
        `${API_URL}/api/chat`,
        { character: selectedCharacter, message: inputText },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.data.response,
        timestamp: new Date().toISOString(),
      };
      setMessages(prev => [...prev, assistantMessage]);
      
      // Refresh user to update interaction points
      refreshUser();
    } catch (error: any) {
      console.error('Error sending message:', error);
      Alert.alert('Error', error.response?.data?.detail || 'Failed to send message');
    } finally {
      setLoading(false);
    }
  };

  const character = CHARACTERS[selectedCharacter];

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Image
              source={{ uri: character.image }}
              style={styles.headerAvatar}
              contentFit="cover"
            />
            <View>
              <Text style={styles.headerName}>{character.name}</Text>
              <Text style={styles.headerRole}>{character.role}</Text>
            </View>
          </View>
          <View style={styles.headerRight}>
            {user && (
              <View style={styles.pointsBadge}>
                <Ionicons name="star" size={12} color={theme.colors.gold} />
                <Text style={styles.pointsText}>{user.interaction_points}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Character Selector */}
        <View style={styles.characterSelector}>
          {availableCharacters.map((char) => (
            <TouchableOpacity
              key={char}
              style={[styles.characterTab, selectedCharacter === char && styles.characterTabActive]}
              onPress={() => setSelectedCharacter(char)}
            >
              <Image
                source={{ uri: CHARACTERS[char].image }}
                style={styles.characterTabImage}
                contentFit="cover"
              />
              <Text style={[styles.characterTabName, selectedCharacter === char && styles.characterTabNameActive]}>
                {CHARACTERS[char].name.split(' ')[0]}
              </Text>
            </TouchableOpacity>
          ))}
          {!user?.unlocked_angela && (
            <TouchableOpacity
              style={[styles.characterTab, styles.characterTabLocked]}
              onPress={() => {
                Alert.alert('Premium Only', 'Angela Seals is only available to premium subscribers', [
                  { text: 'Upgrade', onPress: () => router.push('/subscribe') },
                  { text: 'Cancel', style: 'cancel' }
                ]);
              }}
            >
              <View style={styles.lockedAvatar}>
                <Ionicons name="lock-closed" size={20} color={theme.colors.textMuted} />
              </View>
              <Text style={styles.characterTabNameLocked}>Angela</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Messages */}
        <ScrollView 
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd()}
        >
          {loadingHistory ? (
            <ActivityIndicator size="large" color={theme.colors.primary} style={styles.loader} />
          ) : messages.length === 0 ? (
            <View style={styles.welcomeMessage}>
              <Image
                source={{ uri: character.image }}
                style={styles.welcomeAvatar}
                contentFit="cover"
              />
              <Text style={styles.welcomeTitle}>Chat with {character.name}</Text>
              <Text style={styles.welcomeText}>{character.description}</Text>
              <View style={styles.tipCard}>
                <Ionicons name="bulb" size={16} color={theme.colors.gold} />
                <Text style={styles.tipText}>Earn interaction points by chatting! Unlock discount codes at milestones.</Text>
              </View>
            </View>
          ) : (
            messages.map((message) => (
              <View
                key={message.id}
                style={[styles.messageBubble, message.role === 'user' ? styles.userBubble : styles.assistantBubble]}
              >
                {message.role === 'assistant' && (
                  <Image
                    source={{ uri: character.image }}
                    style={styles.messageAvatar}
                    contentFit="cover"
                  />
                )}
                <View style={[styles.messageContent, message.role === 'user' ? styles.userContent : styles.assistantContent]}>
                  <Text style={styles.messageText}>{message.content}</Text>
                </View>
              </View>
            ))
          )}
          {loading && (
            <View style={[styles.messageBubble, styles.assistantBubble]}>
              <Image
                source={{ uri: character.image }}
                style={styles.messageAvatar}
                contentFit="cover"
              />
              <View style={[styles.messageContent, styles.assistantContent]}>
                <ActivityIndicator size="small" color={theme.colors.primary} />
              </View>
            </View>
          )}
        </ScrollView>

        {/* Input */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder={`Message ${character.name}...`}
            placeholderTextColor={theme.colors.textMuted}
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={500}
          />
          <TouchableOpacity 
            style={[styles.sendButton, !inputText.trim() && styles.sendButtonDisabled]}
            onPress={sendMessage}
            disabled={!inputText.trim() || loading}
          >
            <Ionicons name="send" size={20} color={theme.colors.text} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: theme.spacing.sm,
  },
  headerName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: 'bold',
  },
  headerRole: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
  },
  headerRight: {
    width: 60,
    alignItems: 'flex-end',
  },
  pointsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.full,
  },
  pointsText: {
    color: theme.colors.gold,
    fontSize: theme.fontSize.sm,
    fontWeight: 'bold',
    marginLeft: theme.spacing.xs,
  },
  characterSelector: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  characterTab: {
    alignItems: 'center',
    marginRight: theme.spacing.lg,
    opacity: 0.6,
  },
  characterTabActive: {
    opacity: 1,
  },
  characterTabLocked: {
    opacity: 0.4,
  },
  characterTabImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  lockedAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  characterTabName: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
  characterTabNameActive: {
    color: theme.colors.primary,
    fontWeight: 'bold',
  },
  characterTabNameLocked: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: theme.spacing.md,
  },
  loader: {
    marginTop: theme.spacing.xl,
  },
  welcomeMessage: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
  },
  welcomeAvatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: theme.colors.primary,
  },
  welcomeTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: 'bold',
    marginTop: theme.spacing.md,
  },
  welcomeText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    marginTop: theme.spacing.lg,
  },
  tipText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginLeft: theme.spacing.sm,
    flex: 1,
  },
  messageBubble: {
    flexDirection: 'row',
    marginBottom: theme.spacing.md,
  },
  userBubble: {
    justifyContent: 'flex-end',
  },
  assistantBubble: {
    justifyContent: 'flex-start',
  },
  messageAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: theme.spacing.sm,
  },
  messageContent: {
    maxWidth: '75%',
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
  },
  userContent: {
    backgroundColor: theme.colors.primary,
    borderBottomRightRadius: theme.spacing.xs,
  },
  assistantContent: {
    backgroundColor: theme.colors.card,
    borderBottomLeftRadius: theme.spacing.xs,
  },
  messageText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    lineHeight: 22,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  input: {
    flex: 1,
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    maxHeight: 100,
    marginRight: theme.spacing.sm,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
});
