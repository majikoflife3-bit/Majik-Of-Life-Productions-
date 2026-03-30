import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { theme, CHARACTERS } from '../constants/theme';

export default function HomeScreen() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading Majik...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.nowStreaming}>Now Streaming</Text>
            <Text style={styles.title}>MAJIK OF LIFE</Text>
            <Text style={styles.subtitle}>Mix YouTube music with your own audio.</Text>
          </View>
          {user ? (
            <TouchableOpacity style={styles.profileButton} onPress={() => router.push('/profile')}>
              <Ionicons name="person-circle" size={40} color={theme.colors.primary} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.loginButton} onPress={() => router.push('/auth')}>
              <Text style={styles.loginText}>Login</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* DJ Zack Image */}
        <View style={styles.djContainer}>
          <Image
            source={{ uri: CHARACTERS.zack.image }}
            style={styles.djImage}
            resizeMode="contain"
          />
          <View style={styles.djBadge}>
            <Text style={styles.djBadgeText}>DJ Zack on the decks</Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsGrid}>
          <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/radio')}>
            <Ionicons name="radio" size={32} color={theme.colors.primary} />
            <Text style={styles.actionTitle}>Radio</Text>
            <Text style={styles.actionSubtitle}>Stream & Mix</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/playlists')}>
            <Ionicons name="musical-notes" size={32} color={theme.colors.secondary} />
            <Text style={styles.actionTitle}>Playlists</Text>
            <Text style={styles.actionSubtitle}>Your Mixes</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/store')}>
            <Ionicons name="storefront" size={32} color={theme.colors.success} />
            <Text style={styles.actionTitle}>Store</Text>
            <Text style={styles.actionSubtitle}>Shop with Becky</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/chat')}>
            <Ionicons name="chatbubbles" size={32} color={theme.colors.gold} />
            <Text style={styles.actionTitle}>Chat</Text>
            <Text style={styles.actionSubtitle}>Talk to Zack</Text>
          </TouchableOpacity>
        </View>

        {/* Admin Dashboard (for admin/owner/moderator) */}
        {user && ['admin', 'owner', 'moderator'].includes(user.role) && (
          <TouchableOpacity style={styles.adminBanner} onPress={() => router.push('/admin')}>
            <View style={styles.bannerContent}>
              <Ionicons name="settings" size={24} color={theme.colors.text} />
              <View style={styles.bannerText}>
                <Text style={styles.adminBannerTitle}>Admin Dashboard</Text>
                <Text style={styles.adminBannerSubtitle}>Manage characters, codes & content</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={24} color={theme.colors.text} />
          </TouchableOpacity>
        )}

        {/* Subscription Banner */}
        {!user || user.subscription_tier === 'free' ? (
          <TouchableOpacity style={styles.subscriptionBanner} onPress={() => router.push('/subscribe')}>
            <View style={styles.bannerContent}>
              <Ionicons name="star" size={24} color={theme.colors.gold} />
              <View style={styles.bannerText}>
                <Text style={styles.bannerTitle}>Upgrade to Premium</Text>
                <Text style={styles.bannerSubtitle}>Unlock Angela Seals & unlimited features</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={24} color={theme.colors.gold} />
          </TouchableOpacity>
        ) : null}

        {/* Community Section */}
        <TouchableOpacity style={styles.communityCard} onPress={() => router.push('/community')}>
          <Text style={styles.sectionTitle}>JOIN THE COMMUNITY</Text>
          <Text style={styles.communityText}>
            The Majik Of Life Community is a private group for subscribers. Connect with other members and be part of Zack and Becky's journey.
          </Text>
          <View style={styles.communityButton}>
            <Ionicons name="people" size={20} color={theme.colors.text} />
            <Text style={styles.communityButtonText}>View Community</Text>
          </View>
        </TouchableOpacity>

        {/* User Stats (if logged in) */}
        {user && (
          <View style={styles.statsCard}>
            <Text style={styles.sectionTitle}>YOUR JOURNEY</Text>
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{user.interaction_points}</Text>
                <Text style={styles.statLabel}>Interactions</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: theme.colors.gold }]}>
                  {user.subscription_tier.toUpperCase()}
                </Text>
                <Text style={styles.statLabel}>Tier</Text>
              </View>
              <View style={styles.statItem}>
                <Ionicons 
                  name={user.unlocked_angela ? "checkmark-circle" : "lock-closed"} 
                  size={24} 
                  color={user.unlocked_angela ? theme.colors.success : theme.colors.textMuted} 
                />
                <Text style={styles.statLabel}>Angela</Text>
              </View>
            </View>
          </View>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerText}>Help Zack & Becky Heal</Text>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  loadingText: {
    color: theme.colors.text,
    marginTop: theme.spacing.md,
    fontSize: theme.fontSize.md,
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
  },
  nowStreaming: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    letterSpacing: 2,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
  },
  profileButton: {
    padding: theme.spacing.xs,
  },
  loginButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.full,
  },
  loginText: {
    color: theme.colors.text,
    fontWeight: '600',
  },
  djContainer: {
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  djImage: {
    width: 200,
    height: 200,
    borderRadius: theme.borderRadius.lg,
  },
  djBadge: {
    backgroundColor: theme.colors.card,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.full,
    marginTop: -theme.spacing.md,
    borderWidth: 2,
    borderColor: theme.colors.primary,
  },
  djBadgeText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
  },
  actionCard: {
    width: '48%',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    alignItems: 'center',
  },
  actionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginTop: theme.spacing.sm,
  },
  actionSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
  subscriptionBanner: {
    backgroundColor: theme.colors.primaryDark,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.gold,
  },
  bannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  bannerText: {
    marginLeft: theme.spacing.md,
  },
  bannerTitle: {
    color: theme.colors.gold,
    fontSize: theme.fontSize.md,
    fontWeight: 'bold',
  },
  bannerSubtitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
  },
  adminBanner: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  adminBannerTitle: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.md,
    fontWeight: 'bold',
  },
  adminBannerSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
  },
  communityCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
    marginBottom: theme.spacing.sm,
  },
  communityText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginBottom: theme.spacing.md,
  },
  communityButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    alignSelf: 'flex-start',
  },
  communityButtonText: {
    color: theme.colors.text,
    marginLeft: theme.spacing.sm,
    fontWeight: '600',
  },
  statsCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.xl,
    fontWeight: 'bold',
  },
  statLabel: {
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
});
