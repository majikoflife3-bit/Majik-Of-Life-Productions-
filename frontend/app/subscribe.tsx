import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Linking, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { theme } from '../constants/theme';
import axios from 'axios';
import Constants from 'expo-constants';

const API_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL || '';

export default function SubscribeScreen() {
  const { user, token, refreshUser } = useAuth();
  const router = useRouter();
  const [tiers, setTiers] = useState<any[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<'monthly' | 'yearly'>('monthly');

  useEffect(() => {
    loadSubscriptions();
  }, []);

  const loadSubscriptions = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/subscriptions`);
      setTiers(response.data.tiers);
    } catch (error) {
      console.error('Error loading subscriptions:', error);
    }
  };

  const handleUpgrade = async (tier: string) => {
    if (!token) {
      Alert.alert('Login Required', 'Please login to subscribe', [
        { text: 'Login', onPress: () => router.push('/auth') },
        { text: 'Cancel', style: 'cancel' }
      ]);
      return;
    }

    // For demo purposes, we'll upgrade directly
    // In production, this would redirect to Stripe checkout
    try {
      await axios.post(
        `${API_URL}/api/auth/upgrade?tier=${tier.toLowerCase()}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await refreshUser();
      Alert.alert('Success', `You are now on the ${tier} plan!`);
    } catch (error) {
      console.error('Error upgrading:', error);
      Alert.alert('Error', 'Failed to upgrade subscription');
    }
  };

  const openWebsite = () => {
    Linking.openURL('https://majikaudio-hf8fuvos.manus.space/subscribe');
  };

  const getTierColor = (name: string) => {
    switch (name) {
      case 'FREE': return theme.colors.textMuted;
      case 'BASIC': return theme.colors.primary;
      case 'PREMIUM': return theme.colors.gold;
      default: return theme.colors.text;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Choose Your Plan</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Intro */}
        <View style={styles.intro}>
          <Text style={styles.introTitle}>HELP ZACK & BECKY HEAL</Text>
          <Text style={styles.introText}>
            Every subscription helps Zack and Becky on their healing journey — and unlocks a deeper part of their world for you.
          </Text>
        </View>

        {/* Period Toggle */}
        <View style={styles.periodToggle}>
          <TouchableOpacity 
            style={[styles.periodButton, selectedPeriod === 'monthly' && styles.periodButtonActive]}
            onPress={() => setSelectedPeriod('monthly')}
          >
            <Text style={[styles.periodText, selectedPeriod === 'monthly' && styles.periodTextActive]}>Monthly</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.periodButton, selectedPeriod === 'yearly' && styles.periodButtonActive]}
            onPress={() => setSelectedPeriod('yearly')}
          >
            <Text style={[styles.periodText, selectedPeriod === 'yearly' && styles.periodTextActive]}>Yearly</Text>
            <View style={styles.saveBadge}>
              <Text style={styles.saveText}>Save 20%</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Tiers */}
        {tiers.map((tier, index) => {
          const isCurrentTier = user?.subscription_tier?.toUpperCase() === tier.name;
          const yearlyPrice = tier.price > 0 ? (tier.price * 12 * 0.8).toFixed(2) : 0;
          const displayPrice = selectedPeriod === 'yearly' ? yearlyPrice : tier.price;
          
          return (
            <View 
              key={tier.name} 
              style={[
                styles.tierCard, 
                tier.name === 'PREMIUM' && styles.premiumCard,
                isCurrentTier && styles.currentTierCard
              ]}
            >
              {tier.name === 'PREMIUM' && (
                <View style={styles.bestValueBadge}>
                  <Text style={styles.bestValueText}>BEST VALUE</Text>
                </View>
              )}
              {tier.name === 'BASIC' && (
                <View style={styles.communityBadge}>
                  <Text style={styles.communityBadgeText}>COMMUNITY</Text>
                </View>
              )}
              
              <Text style={[styles.tierName, { color: getTierColor(tier.name) }]}>{tier.name}</Text>
              
              <View style={styles.priceRow}>
                <Text style={styles.price}>${displayPrice}</Text>
                <Text style={styles.period}>/ {selectedPeriod === 'yearly' ? 'year' : tier.price > 0 ? 'month' : 'forever'}</Text>
              </View>
              
              <Text style={styles.tierDescription}>
                {tier.name === 'FREE' && 'Stream, mix, and listen. No commitment.'}
                {tier.name === 'BASIC' && 'Join the community. Help them heal.'}
                {tier.name === 'PREMIUM' && 'The full experience. All chapters. All features.'}
              </Text>
              
              <View style={styles.featuresList}>
                {tier.features.map((feature: string, i: number) => (
                  <View key={i} style={styles.featureItem}>
                    <Ionicons name="checkmark" size={16} color={getTierColor(tier.name)} />
                    <Text style={styles.featureText}>{feature}</Text>
                  </View>
                ))}
              </View>
              
              {isCurrentTier ? (
                <View style={styles.currentButton}>
                  <Ionicons name="checkmark-circle" size={20} color={theme.colors.success} />
                  <Text style={styles.currentButtonText}>Current Plan</Text>
                </View>
              ) : (
                <TouchableOpacity 
                  style={[styles.selectButton, tier.name === 'PREMIUM' && styles.selectButtonPremium]}
                  onPress={() => handleUpgrade(tier.name)}
                >
                  <Text style={styles.selectButtonText}>
                    {tier.name === 'FREE' ? 'Get Started Free' : tier.name === 'BASIC' ? 'Join Community' : 'Go Premium'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}

        {/* Website Link */}
        <TouchableOpacity style={styles.websiteLink} onPress={openWebsite}>
          <Ionicons name="globe-outline" size={20} color={theme.colors.primary} />
          <Text style={styles.websiteLinkText}>Subscribe on Website</Text>
          <Ionicons name="open-outline" size={16} color={theme.colors.primary} />
        </TouchableOpacity>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Payments processed securely by Stripe</Text>
          <Text style={styles.footerSubtext}>Test with card 4242 4242 4242 4242</Text>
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
  intro: {
    alignItems: 'center',
    paddingVertical: theme.spacing.lg,
  },
  introTitle: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.sm,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  introText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
    lineHeight: 20,
  },
  periodToggle: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.full,
    padding: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
  },
  periodButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.full,
  },
  periodButtonActive: {
    backgroundColor: theme.colors.primary,
  },
  periodText: {
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  periodTextActive: {
    color: theme.colors.text,
  },
  saveBadge: {
    backgroundColor: theme.colors.success,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
    marginLeft: theme.spacing.sm,
  },
  saveText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: 'bold',
  },
  tierCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  premiumCard: {
    borderColor: theme.colors.gold,
    borderWidth: 2,
  },
  currentTierCard: {
    borderColor: theme.colors.success,
  },
  bestValueBadge: {
    position: 'absolute',
    top: -12,
    right: theme.spacing.md,
    backgroundColor: theme.colors.gold,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  bestValueText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.xs,
    fontWeight: 'bold',
  },
  communityBadge: {
    position: 'absolute',
    top: -12,
    right: theme.spacing.md,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  communityBadgeText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: 'bold',
  },
  tierName: {
    fontSize: theme.fontSize.xl,
    fontWeight: 'bold',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: theme.spacing.sm,
  },
  price: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: 'bold',
  },
  period: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginLeft: theme.spacing.xs,
  },
  tierDescription: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.sm,
  },
  featuresList: {
    marginTop: theme.spacing.md,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  featureText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    marginLeft: theme.spacing.sm,
    flex: 1,
  },
  selectButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    marginTop: theme.spacing.md,
  },
  selectButtonPremium: {
    backgroundColor: theme.colors.gold,
  },
  selectButtonText: {
    color: theme.colors.text,
    fontWeight: 'bold',
    fontSize: theme.fontSize.md,
  },
  currentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.backgroundLight,
    borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  currentButtonText: {
    color: theme.colors.success,
    fontWeight: 'bold',
    marginLeft: theme.spacing.sm,
  },
  websiteLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  websiteLinkText: {
    color: theme.colors.primary,
    marginHorizontal: theme.spacing.sm,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
  },
  footerText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
  },
  footerSubtext: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
});
