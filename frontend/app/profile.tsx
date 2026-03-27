import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { theme, SUBSCRIPTION_TIERS } from '../constants/theme';

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', onPress: logout, style: 'destructive' }
    ]);
  };

  if (!user) {
    router.replace('/auth');
    return null;
  }

  const tierInfo = SUBSCRIPTION_TIERS[user.subscription_tier as keyof typeof SUBSCRIPTION_TIERS];

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile</Text>
        <TouchableOpacity onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={24} color={theme.colors.error} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{user.name.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={[styles.tierBadge, { backgroundColor: tierInfo?.color || theme.colors.textMuted }]}>
              <Text style={styles.tierBadgeText}>{tierInfo?.name || 'FREE'}</Text>
            </View>
          </View>
          <Text style={styles.userName}>{user.name}</Text>
          <Text style={styles.userEmail}>{user.email}</Text>
        </View>

        {/* Stats */}
        <View style={styles.statsCard}>
          <View style={styles.statItem}>
            <Ionicons name="star" size={24} color={theme.colors.gold} />
            <Text style={styles.statValue}>{user.interaction_points}</Text>
            <Text style={styles.statLabel}>Interaction Points</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Ionicons 
              name={user.unlocked_angela ? "person" : "lock-closed"} 
              size={24} 
              color={user.unlocked_angela ? theme.colors.success : theme.colors.textMuted} 
            />
            <Text style={styles.statValue}>{user.unlocked_angela ? 'Unlocked' : 'Locked'}</Text>
            <Text style={styles.statLabel}>Angela Seals</Text>
          </View>
        </View>

        {/* Subscription */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Subscription</Text>
          <TouchableOpacity style={styles.subscriptionCard} onPress={() => router.push('/subscribe')}>
            <View style={styles.subscriptionInfo}>
              <Text style={[styles.subscriptionTier, { color: tierInfo?.color }]}>{tierInfo?.name} Plan</Text>
              <Text style={styles.subscriptionPrice}>
                {tierInfo?.price === 0 ? 'Free' : `$${tierInfo?.price}/month`}
              </Text>
            </View>
            <View style={styles.upgradeButton}>
              <Text style={styles.upgradeButtonText}>
                {user.subscription_tier === 'premium' ? 'Manage' : 'Upgrade'}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={theme.colors.text} />
            </View>
          </TouchableOpacity>
        </View>

        {/* Discount Codes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your Discount Codes</Text>
          {user.discount_codes && user.discount_codes.length > 0 ? (
            user.discount_codes.map((code, index) => (
              <View key={index} style={styles.codeCard}>
                <Ionicons name="ticket" size={20} color={theme.colors.success} />
                <Text style={styles.codeText}>{code}</Text>
              </View>
            ))
          ) : (
            <View style={styles.emptyCodesCard}>
              <Ionicons name="gift-outline" size={32} color={theme.colors.textMuted} />
              <Text style={styles.emptyCodesText}>No codes yet</Text>
              <Text style={styles.emptyCodesSubtext}>Chat with Zack, Becky, or Angela to earn codes!</Text>
            </View>
          )}
        </View>

        {/* Milestones */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Milestones</Text>
          <View style={styles.milestonesCard}>
            <View style={styles.milestone}>
              <View style={[styles.milestoneIcon, user.interaction_points >= 10 && styles.milestoneComplete]}>
                {user.interaction_points >= 10 ? (
                  <Ionicons name="checkmark" size={16} color={theme.colors.text} />
                ) : (
                  <Text style={styles.milestoneNumber}>10</Text>
                )}
              </View>
              <Text style={styles.milestoneText}>5% Discount</Text>
            </View>
            <View style={styles.milestoneLine} />
            <View style={styles.milestone}>
              <View style={[styles.milestoneIcon, user.interaction_points >= 50 && styles.milestoneComplete]}>
                {user.interaction_points >= 50 ? (
                  <Ionicons name="checkmark" size={16} color={theme.colors.text} />
                ) : (
                  <Text style={styles.milestoneNumber}>50</Text>
                )}
              </View>
              <Text style={styles.milestoneText}>10% Discount</Text>
            </View>
            <View style={styles.milestoneLine} />
            <View style={styles.milestone}>
              <View style={[styles.milestoneIcon, user.interaction_points >= 100 && styles.milestoneComplete]}>
                {user.interaction_points >= 100 ? (
                  <Ionicons name="checkmark" size={16} color={theme.colors.text} />
                ) : (
                  <Text style={styles.milestoneNumber}>100</Text>
                )}
              </View>
              <Text style={styles.milestoneText}>20% Discount</Text>
            </View>
          </View>
          <Text style={styles.progressText}>
            {user.interaction_points < 10 
              ? `${10 - user.interaction_points} more interactions for 5% code`
              : user.interaction_points < 50
              ? `${50 - user.interaction_points} more interactions for 10% code`
              : user.interaction_points < 100
              ? `${100 - user.interaction_points} more interactions for 20% code`
              : 'All milestones reached! 🎉'}
          </Text>
        </View>

        {/* Menu Items */}
        <View style={styles.menuSection}>
          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/playlists')}>
            <Ionicons name="musical-notes" size={24} color={theme.colors.primary} />
            <Text style={styles.menuItemText}>My Playlists</Text>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/community')}>
            <Ionicons name="people" size={24} color={theme.colors.primary} />
            <Text style={styles.menuItemText}>Community</Text>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => Linking.openURL('https://majikaudio-hf8fuvos.manus.space')}>
            <Ionicons name="globe" size={24} color={theme.colors.primary} />
            <Text style={styles.menuItemText}>Visit Website</Text>
            <Ionicons name="open-outline" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem} onPress={() => Linking.openURL('https://www.facebook.com/MajikOfLife')}>
            <Ionicons name="logo-facebook" size={24} color="#1877F2" />
            <Text style={styles.menuItemText}>Facebook</Text>
            <Ionicons name="open-outline" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color={theme.colors.error} />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Majik Of Life Studio v1.0</Text>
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
  profileCard: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: 'bold',
  },
  tierBadge: {
    position: 'absolute',
    bottom: -5,
    right: -10,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
  },
  tierBadgeText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: 'bold',
  },
  userName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: 'bold',
    marginTop: theme.spacing.md,
  },
  userEmail: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: theme.colors.border,
  },
  statValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
    marginTop: theme.spacing.sm,
  },
  statLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
  section: {
    marginBottom: theme.spacing.lg,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginBottom: theme.spacing.sm,
  },
  subscriptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
  },
  subscriptionInfo: {},
  subscriptionTier: {
    fontSize: theme.fontSize.md,
    fontWeight: 'bold',
  },
  subscriptionPrice: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
  },
  upgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
  },
  upgradeButtonText: {
    color: theme.colors.text,
    fontWeight: '600',
    marginRight: theme.spacing.xs,
  },
  codeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  codeText: {
    color: theme.colors.success,
    fontSize: theme.fontSize.md,
    fontWeight: 'bold',
    marginLeft: theme.spacing.md,
  },
  emptyCodesCard: {
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
  },
  emptyCodesText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.sm,
  },
  emptyCodesSubtext: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    textAlign: 'center',
  },
  milestonesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
  },
  milestone: {
    alignItems: 'center',
  },
  milestoneIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.backgroundLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: theme.colors.border,
  },
  milestoneComplete: {
    backgroundColor: theme.colors.success,
    borderColor: theme.colors.success,
  },
  milestoneNumber: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: 'bold',
  },
  milestoneText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
  milestoneLine: {
    flex: 1,
    height: 2,
    backgroundColor: theme.colors.border,
    marginHorizontal: theme.spacing.sm,
  },
  progressText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    textAlign: 'center',
    marginTop: theme.spacing.md,
  },
  menuSection: {
    marginBottom: theme.spacing.lg,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  menuItemText: {
    flex: 1,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    marginLeft: theme.spacing.md,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.error,
  },
  logoutText: {
    color: theme.colors.error,
    fontWeight: '600',
    marginLeft: theme.spacing.sm,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
  },
  footerText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
  },
});
