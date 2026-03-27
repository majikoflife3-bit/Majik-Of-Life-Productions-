import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Linking, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useAuth } from '../contexts/AuthContext';
import { theme, CHARACTERS } from '../constants/theme';
import axios from 'axios';
import Constants from 'expo-constants';

const API_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL || '';

export default function CommunityScreen() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [communityStatus, setCommunityStatus] = useState<any>(null);

  useEffect(() => {
    loadCommunityStatus();
  }, []);

  const loadCommunityStatus = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.get(`${API_URL}/api/community/status`, { headers });
      setCommunityStatus(response.data);
    } catch (error) {
      console.error('Error loading community status:', error);
    }
  };

  const openFacebook = () => {
    Linking.openURL('https://www.facebook.com/MajikOfLife');
  };

  const hasAccess = communityStatus?.has_access;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Community</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Hero Section */}
        <View style={styles.heroSection}>
          <View style={styles.heroIcons}>
            <Image source={{ uri: CHARACTERS.zack.image }} style={styles.heroAvatar} contentFit="cover" />
            <Image source={{ uri: CHARACTERS.becky.image }} style={[styles.heroAvatar, styles.heroAvatarOverlap]} contentFit="cover" />
            {user?.unlocked_angela && (
              <Image source={{ uri: CHARACTERS.angela.image }} style={[styles.heroAvatar, styles.heroAvatarOverlap]} contentFit="cover" />
            )}
          </View>
          <Text style={styles.heroTitle}>MAJIK OF LIFE COMMUNITY</Text>
          <Text style={styles.heroSubtitle}>
            Connect with other members, follow Zack and Becky's journey, and be part of something real.
          </Text>
        </View>

        {/* Access Status */}
        {hasAccess ? (
          <View style={styles.accessCard}>
            <View style={styles.accessHeader}>
              <Ionicons name="checkmark-circle" size={32} color={theme.colors.success} />
              <View style={styles.accessInfo}>
                <Text style={styles.accessTitle}>You have access!</Text>
                <Text style={styles.accessTier}>{communityStatus.tier?.toUpperCase()} Member</Text>
              </View>
            </View>
            
            <TouchableOpacity style={styles.facebookButton} onPress={openFacebook}>
              <Ionicons name="logo-facebook" size={24} color="#FFFFFF" />
              <Text style={styles.facebookButtonText}>Join Facebook Group</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.lockedCard}>
            <Ionicons name="lock-closed" size={48} color={theme.colors.textMuted} />
            <Text style={styles.lockedTitle}>Community Access Locked</Text>
            <Text style={styles.lockedText}>
              {communityStatus?.message || 'Upgrade to Basic or Premium to join the community'}
            </Text>
            <TouchableOpacity style={styles.upgradeButton} onPress={() => router.push('/subscribe')}>
              <Text style={styles.upgradeButtonText}>View Subscription Plans</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Characters Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Meet the Team</Text>
          
          {/* Zack */}
          <View style={styles.characterCard}>
            <Image source={{ uri: CHARACTERS.zack.image }} style={styles.characterImage} contentFit="cover" />
            <View style={styles.characterInfo}>
              <Text style={styles.characterName}>{CHARACTERS.zack.name}</Text>
              <Text style={styles.characterRole}>{CHARACTERS.zack.role}</Text>
              <Text style={styles.characterDescription}>{CHARACTERS.zack.description}</Text>
            </View>
            <TouchableOpacity style={styles.chatButton} onPress={() => router.push('/chat')}>
              <Ionicons name="chatbubble" size={20} color={theme.colors.text} />
            </TouchableOpacity>
          </View>

          {/* Becky */}
          <View style={styles.characterCard}>
            <Image source={{ uri: CHARACTERS.becky.image }} style={styles.characterImage} contentFit="cover" />
            <View style={styles.characterInfo}>
              <Text style={styles.characterName}>{CHARACTERS.becky.name}</Text>
              <Text style={styles.characterRole}>{CHARACTERS.becky.role}</Text>
              <Text style={styles.characterDescription}>{CHARACTERS.becky.description}</Text>
            </View>
            <TouchableOpacity style={styles.chatButton} onPress={() => router.push('/chat')}>
              <Ionicons name="chatbubble" size={20} color={theme.colors.text} />
            </TouchableOpacity>
          </View>

          {/* Angela (Premium Only) */}
          <View style={[styles.characterCard, !user?.unlocked_angela && styles.characterLocked]}>
            <View style={styles.characterImageContainer}>
              <Image source={{ uri: CHARACTERS.angela.image }} style={styles.characterImage} contentFit="cover" />
              {!user?.unlocked_angela && (
                <View style={styles.lockOverlay}>
                  <Ionicons name="lock-closed" size={24} color={theme.colors.gold} />
                </View>
              )}
            </View>
            <View style={styles.characterInfo}>
              <View style={styles.characterNameRow}>
                <Text style={styles.characterName}>{CHARACTERS.angela.name}</Text>
                {!user?.unlocked_angela && (
                  <View style={styles.premiumBadge}>
                    <Text style={styles.premiumBadgeText}>PREMIUM</Text>
                  </View>
                )}
              </View>
              <Text style={styles.characterRole}>{CHARACTERS.angela.role}</Text>
              <Text style={styles.characterDescription}>
                {user?.unlocked_angela 
                  ? CHARACTERS.angela.description 
                  : 'A hidden guide awaits premium members...'}
              </Text>
            </View>
            {user?.unlocked_angela ? (
              <TouchableOpacity style={styles.chatButton} onPress={() => router.push('/chat')}>
                <Ionicons name="chatbubble" size={20} color={theme.colors.text} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.unlockButton} onPress={() => router.push('/subscribe')}>
                <Ionicons name="key" size={20} color={theme.colors.gold} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Community Features */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Community Features</Text>
          
          <View style={styles.featureCard}>
            <View style={styles.featureIcon}>
              <Ionicons name="people" size={24} color={theme.colors.primary} />
            </View>
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>Private Facebook Group</Text>
              <Text style={styles.featureDescription}>Connect with fellow members and share your journey</Text>
            </View>
          </View>

          <View style={styles.featureCard}>
            <View style={styles.featureIcon}>
              <Ionicons name="gift" size={24} color={theme.colors.success} />
            </View>
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>Exclusive Discount Codes</Text>
              <Text style={styles.featureDescription}>Earn codes through interactions with Zack, Becky & Angela</Text>
            </View>
          </View>

          <View style={styles.featureCard}>
            <View style={styles.featureIcon}>
              <Ionicons name="book" size={24} color={theme.colors.secondary} />
            </View>
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>Story Chapters</Text>
              <Text style={styles.featureDescription}>Unlock the complete Zack & Becky healing story</Text>
            </View>
          </View>

          <View style={styles.featureCard}>
            <View style={styles.featureIcon}>
              <Ionicons name="trophy" size={24} color={theme.colors.gold} />
            </View>
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>Radio Contests</Text>
              <Text style={styles.featureDescription}>Participate in contests hosted by DJ Zack</Text>
            </View>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Every member helps Zack and Becky heal</Text>
          <TouchableOpacity style={styles.websiteLink} onPress={() => Linking.openURL('https://majikaudio-hf8fuvos.manus.space/community')}>
            <Ionicons name="globe-outline" size={16} color={theme.colors.primary} />
            <Text style={styles.websiteLinkText}>View on Website</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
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
  headerTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,
  },
  heroSection: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
  },
  heroIcons: {
    flexDirection: 'row',
    marginBottom: theme.spacing.md,
  },
  heroAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 3,
    borderColor: theme.colors.background,
  },
  heroAvatarOverlap: {
    marginLeft: -20,
  },
  heroTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  heroSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
    lineHeight: 20,
  },
  accessCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.success,
  },
  accessHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  accessInfo: {
    marginLeft: theme.spacing.md,
  },
  accessTitle: {
    color: theme.colors.success,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
  },
  accessTier: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  facebookButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1877F2',
    borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing.md,
  },
  facebookButtonText: {
    color: theme.colors.text,
    fontWeight: 'bold',
    marginLeft: theme.spacing.sm,
  },
  lockedCard: {
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.xl,
    marginBottom: theme.spacing.lg,
  },
  lockedTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
    marginTop: theme.spacing.md,
  },
  lockedText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
  },
  upgradeButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.borderRadius.md,
    marginTop: theme.spacing.md,
  },
  upgradeButtonText: {
    color: theme.colors.text,
    fontWeight: 'bold',
  },
  section: {
    marginBottom: theme.spacing.lg,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
    marginBottom: theme.spacing.md,
  },
  characterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  characterLocked: {
    opacity: 0.8,
    borderWidth: 1,
    borderColor: theme.colors.gold,
  },
  characterImageContainer: {
    position: 'relative',
  },
  characterImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  lockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 30,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  characterInfo: {
    flex: 1,
    marginLeft: theme.spacing.md,
  },
  characterNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  characterName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: 'bold',
  },
  premiumBadge: {
    backgroundColor: theme.colors.gold,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
    marginLeft: theme.spacing.sm,
  },
  premiumBadgeText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.xs,
    fontWeight: 'bold',
  },
  characterRole: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.sm,
  },
  characterDescription: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
  chatButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.backgroundLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.gold,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.backgroundLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureContent: {
    flex: 1,
    marginLeft: theme.spacing.md,
  },
  featureTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  featureDescription: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
  },
  footerText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    fontStyle: 'italic',
  },
  websiteLink: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.md,
  },
  websiteLinkText: {
    color: theme.colors.primary,
    marginLeft: theme.spacing.sm,
  },
});
