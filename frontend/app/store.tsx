import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, FlatList, TextInput, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useAuth } from '../contexts/AuthContext';
import { theme, CHARACTERS } from '../constants/theme';
import axios from 'axios';
import Constants from 'expo-constants';

const API_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  tier_required: string;
  accessible: boolean;
}

export default function StoreScreen() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [discountCode, setDiscountCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = ['All', 'songs', 'stories', 'video_books', 'bundles'];

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.get(`${API_URL}/api/store/products`, { headers });
      setProducts(response.data.products);
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setLoading(false);
    }
  };

  const validateCode = async () => {
    if (!token) {
      Alert.alert('Login Required', 'Please login to use discount codes');
      return;
    }
    if (!discountCode.trim()) {
      Alert.alert('Error', 'Please enter a discount code');
      return;
    }
    try {
      const response = await axios.post(
        `${API_URL}/api/store/validate-code?code=${discountCode}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.valid) {
        setAppliedDiscount(response.data.discount_percent);
        Alert.alert('Success', `${response.data.discount_percent}% discount applied!`);
      } else {
        Alert.alert('Invalid Code', response.data.message);
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Invalid code');
    }
  };

  const filteredProducts = selectedCategory === 'All' 
    ? products 
    : products.filter(p => p.category === selectedCategory);

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'songs': return 'musical-note';
      case 'stories': return 'book';
      case 'video_books': return 'videocam';
      case 'bundles': return 'gift';
      default: return 'cube';
    }
  };

  const renderProduct = ({ item }: { item: Product }) => {
    const finalPrice = appliedDiscount 
      ? (item.price * (100 - appliedDiscount) / 100).toFixed(2)
      : item.price.toFixed(2);

    return (
      <TouchableOpacity 
        style={[styles.productCard, !item.accessible && styles.productLocked]}
        disabled={!item.accessible}
      >
        <View style={styles.productHeader}>
          <View style={styles.categoryIcon}>
            <Ionicons name={getCategoryIcon(item.category) as any} size={24} color={theme.colors.primary} />
          </View>
          {!item.accessible && (
            <View style={styles.lockBadge}>
              <Ionicons name="lock-closed" size={12} color={theme.colors.text} />
              <Text style={styles.lockText}>{item.tier_required.toUpperCase()}</Text>
            </View>
          )}
        </View>
        <Text style={styles.productName}>{item.name}</Text>
        <Text style={styles.productDescription} numberOfLines={2}>{item.description}</Text>
        <View style={styles.productFooter}>
          <View style={styles.priceContainer}>
            {appliedDiscount && (
              <Text style={styles.originalPrice}>${item.price.toFixed(2)}</Text>
            )}
            <Text style={styles.price}>${finalPrice}</Text>
          </View>
          {item.accessible && (
            <TouchableOpacity style={styles.buyButton}>
              <Text style={styles.buyButtonText}>Buy</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Becky's Store</Text>
        <TouchableOpacity onPress={() => router.push('/chat')}>
          <Ionicons name="chatbubble-ellipses" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Becky Header */}
        <View style={styles.beckyCard}>
          <Image
            source={{ uri: CHARACTERS.becky.image }}
            style={styles.beckyImage}
            contentFit="cover"
          />
          <View style={styles.beckyInfo}>
            <Text style={styles.beckyName}>Becky</Text>
            <Text style={styles.beckyRole}>Store Clerk</Text>
            <Text style={styles.beckyQuote}>"Ask me about products or discount codes!"</Text>
          </View>
        </View>

        {/* Discount Code */}
        <View style={styles.discountSection}>
          <Text style={styles.sectionTitle}>Have a Discount Code?</Text>
          <View style={styles.discountInput}>
            <TextInput
              style={styles.codeInput}
              placeholder="Enter code..."
              placeholderTextColor={theme.colors.textMuted}
              value={discountCode}
              onChangeText={setDiscountCode}
              autoCapitalize="characters"
            />
            <TouchableOpacity style={styles.applyButton} onPress={validateCode}>
              <Text style={styles.applyButtonText}>Apply</Text>
            </TouchableOpacity>
          </View>
          {appliedDiscount && (
            <View style={styles.discountApplied}>
              <Ionicons name="checkmark-circle" size={16} color={theme.colors.success} />
              <Text style={styles.discountAppliedText}>{appliedDiscount}% discount applied!</Text>
            </View>
          )}
        </View>

        {/* Category Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categories}>
          {categories.map((category) => (
            <TouchableOpacity
              key={category}
              style={[styles.categoryTab, selectedCategory === category && styles.categoryTabActive]}
              onPress={() => setSelectedCategory(category)}
            >
              <Text style={[styles.categoryTabText, selectedCategory === category && styles.categoryTabTextActive]}>
                {category === 'All' ? 'All' : category.replace('_', ' ').toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Products */}
        {loading ? (
          <ActivityIndicator size="large" color={theme.colors.primary} style={styles.loader} />
        ) : (
          <FlatList
            data={filteredProducts}
            renderItem={renderProduct}
            keyExtractor={(item) => item.id}
            numColumns={2}
            columnWrapperStyle={styles.productRow}
            scrollEnabled={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Ionicons name="storefront-outline" size={48} color={theme.colors.textMuted} />
                <Text style={styles.emptyText}>No products in this category</Text>
              </View>
            }
          />
        )}

        {/* Unlock More */}
        {user?.subscription_tier !== 'premium' && (
          <View style={styles.unlockCard}>
            <Ionicons name="star" size={24} color={theme.colors.gold} />
            <Text style={styles.unlockTitle}>Unlock More Products</Text>
            <Text style={styles.unlockText}>Upgrade your subscription to access all items</Text>
            <TouchableOpacity style={styles.upgradeButton} onPress={() => router.push('/subscribe')}>
              <Text style={styles.upgradeButtonText}>View Plans</Text>
            </TouchableOpacity>
          </View>
        )}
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
  beckyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  beckyImage: {
    width: 70,
    height: 70,
    borderRadius: theme.borderRadius.full,
    borderWidth: 2,
    borderColor: theme.colors.success,
  },
  beckyInfo: {
    flex: 1,
    marginLeft: theme.spacing.md,
  },
  beckyName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
  },
  beckyRole: {
    color: theme.colors.success,
    fontSize: theme.fontSize.sm,
  },
  beckyQuote: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontStyle: 'italic',
    marginTop: theme.spacing.xs,
  },
  discountSection: {
    marginTop: theme.spacing.lg,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginBottom: theme.spacing.sm,
  },
  discountInput: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  codeInput: {
    flex: 1,
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    marginRight: theme.spacing.sm,
  },
  applyButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
  applyButtonText: {
    color: theme.colors.text,
    fontWeight: '600',
  },
  discountApplied: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.sm,
  },
  discountAppliedText: {
    color: theme.colors.success,
    fontSize: theme.fontSize.sm,
    marginLeft: theme.spacing.xs,
  },
  categories: {
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  categoryTab: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.card,
    marginRight: theme.spacing.sm,
  },
  categoryTabActive: {
    backgroundColor: theme.colors.primary,
  },
  categoryTabText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
  },
  categoryTabTextActive: {
    color: theme.colors.text,
  },
  loader: {
    marginTop: theme.spacing.xl,
  },
  productRow: {
    justifyContent: 'space-between',
  },
  productCard: {
    width: '48%',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  productLocked: {
    opacity: 0.6,
  },
  productHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.sm,
  },
  categoryIcon: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.backgroundLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.gold,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
  },
  lockText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.xs,
    fontWeight: 'bold',
    marginLeft: 2,
  },
  productName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  productDescription: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
  productFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: theme.spacing.md,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  originalPrice: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    textDecorationLine: 'line-through',
    marginRight: theme.spacing.xs,
  },
  price: {
    color: theme.colors.success,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
  },
  buyButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
  },
  buyButtonText: {
    color: theme.colors.text,
    fontWeight: '600',
    fontSize: theme.fontSize.sm,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xxl,
  },
  emptyText: {
    color: theme.colors.textMuted,
    marginTop: theme.spacing.md,
  },
  unlockCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    alignItems: 'center',
    marginVertical: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.gold,
  },
  unlockTitle: {
    color: theme.colors.gold,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
    marginTop: theme.spacing.sm,
  },
  unlockText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
    textAlign: 'center',
  },
  upgradeButton: {
    backgroundColor: theme.colors.gold,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    marginTop: theme.spacing.md,
  },
  upgradeButtonText: {
    color: theme.colors.background,
    fontWeight: 'bold',
  },
});
