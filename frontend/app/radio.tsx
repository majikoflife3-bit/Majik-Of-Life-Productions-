import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Alert, FlatList, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useAuth } from '../contexts/AuthContext';
import { theme, CHARACTERS } from '../constants/theme';
import axios from 'axios';
import Constants from 'expo-constants';

const API_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Track {
  id: string;
  title: string;
  artist: string;
  source: string;
  url: string;
  thumbnail?: string;
  tier_required?: string;
}

export default function RadioScreen() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [majikTracks, setMajikTracks] = useState<Track[]>([]);
  const [youtubeResults, setYoutubeResults] = useState<Track[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [dailyTheme, setDailyTheme] = useState<any>(null);
  const [selectedTracks, setSelectedTracks] = useState<Track[]>([]);
  const [activeTab, setActiveTab] = useState<'majik' | 'youtube'>('majik');

  useEffect(() => {
    loadMajikTracks();
    loadDailyTheme();
  }, []);

  const loadMajikTracks = async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.get(`${API_URL}/api/tracks/majik`, { headers });
      setMajikTracks(response.data.tracks);
    } catch (error) {
      console.error('Error loading tracks:', error);
    }
  };

  const loadDailyTheme = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/daily-theme`);
      setDailyTheme(response.data);
    } catch (error) {
      console.error('Error loading daily theme:', error);
    }
  };

  const searchYouTube = async () => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    try {
      const response = await axios.post(`${API_URL}/api/youtube/search`, { query: searchQuery });
      setYoutubeResults(response.data.results);
      setActiveTab('youtube');
    } catch (error) {
      console.error('Error searching YouTube:', error);
      Alert.alert('Error', 'Failed to search YouTube');
    } finally {
      setLoading(false);
    }
  };

  const toggleTrackSelection = (track: Track) => {
    const isSelected = selectedTracks.some(t => t.id === track.id);
    if (isSelected) {
      setSelectedTracks(selectedTracks.filter(t => t.id !== track.id));
    } else {
      setSelectedTracks([...selectedTracks, track]);
    }
  };

  const oneClickAddAll = async () => {
    if (!token) {
      Alert.alert('Login Required', 'Please login to create playlists');
      router.push('/auth');
      return;
    }
    setLoading(true);
    try {
      const response = await axios.post(
        `${API_URL}/api/playlists/one-click-add`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      Alert.alert('Success', `Created playlist with ${response.data.tracks_added} tracks!`);
    } catch (error) {
      console.error('Error creating playlist:', error);
      Alert.alert('Error', 'Failed to create playlist');
    } finally {
      setLoading(false);
    }
  };

  const combineAndShuffle = async () => {
    if (!token) {
      Alert.alert('Login Required', 'Please login to create playlists');
      router.push('/auth');
      return;
    }
    if (selectedTracks.length === 0) {
      Alert.alert('No Tracks', 'Please select some tracks first');
      return;
    }
    setLoading(true);
    try {
      const majikSelected = selectedTracks.filter(t => t.source === 'majik');
      const youtubeSelected = selectedTracks.filter(t => t.source === 'youtube');
      
      const response = await axios.post(
        `${API_URL}/api/playlists/combine`,
        {
          majik_tracks: majikSelected,
          youtube_tracks: youtubeSelected,
          name: `Mix - ${new Date().toLocaleDateString()}`
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      Alert.alert('Success', `Created shuffled playlist with ${response.data.total_tracks} tracks!`);
      setSelectedTracks([]);
    } catch (error) {
      console.error('Error combining playlists:', error);
      Alert.alert('Error', 'Failed to create combined playlist');
    } finally {
      setLoading(false);
    }
  };

  const openYouTubeSearch = () => {
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(searchQuery)}`;
    Linking.openURL(searchUrl);
  };

  const renderTrack = ({ item }: { item: Track }) => {
    const isSelected = selectedTracks.some(t => t.id === item.id);
    return (
      <TouchableOpacity 
        style={[styles.trackCard, isSelected && styles.trackCardSelected]}
        onPress={() => toggleTrackSelection(item)}
      >
        <Image
          source={{ uri: item.thumbnail || CHARACTERS.zack.image }}
          style={styles.trackImage}
          contentFit="cover"
        />
        <View style={styles.trackInfo}>
          <Text style={styles.trackTitle} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.trackArtist}>{item.artist}</Text>
          <View style={styles.trackBadges}>
            <View style={[styles.sourceBadge, item.source === 'youtube' ? styles.youtubeBadge : styles.majikBadge]}>
              <Text style={styles.sourceBadgeText}>{item.source === 'youtube' ? 'YouTube' : 'Majik'}</Text>
            </View>
            {item.tier_required && item.tier_required !== 'free' && (
              <View style={styles.tierBadge}>
                <Text style={styles.tierBadgeText}>{item.tier_required.toUpperCase()}</Text>
              </View>
            )}
          </View>
        </View>
        <Ionicons 
          name={isSelected ? "checkmark-circle" : "add-circle-outline"} 
          size={28} 
          color={isSelected ? theme.colors.success : theme.colors.primary} 
        />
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
        <Text style={styles.headerTitle}>Radio Station</Text>
        <TouchableOpacity onPress={() => router.push('/playlists')}>
          <Ionicons name="list" size={24} color={theme.colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Daily Theme */}
        {dailyTheme && (
          <View style={styles.themeCard}>
            <Ionicons name="sunny" size={24} color={theme.colors.gold} />
            <View style={styles.themeContent}>
              <Text style={styles.themeTitle}>{dailyTheme.theme}</Text>
              <Text style={styles.themeMessage}>{dailyTheme.message}</Text>
            </View>
          </View>
        )}

        {/* YouTube Search */}
        <View style={styles.searchSection}>
          <Text style={styles.sectionTitle}>Search YouTube Music</Text>
          <View style={styles.searchBar}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search for music..."
              placeholderTextColor={theme.colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={searchYouTube}
            />
            <TouchableOpacity style={styles.searchButton} onPress={searchYouTube}>
              <Ionicons name="search" size={20} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
          {searchQuery.length > 0 && (
            <TouchableOpacity style={styles.openYoutubeButton} onPress={openYouTubeSearch}>
              <Ionicons name="logo-youtube" size={20} color="#FF0000" />
              <Text style={styles.openYoutubeText}>Open in YouTube</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickActionButton} onPress={oneClickAddAll}>
            <Ionicons name="flash" size={20} color={theme.colors.text} />
            <Text style={styles.quickActionText}>One-Click Add All</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.quickActionButton, styles.combineButton]} 
            onPress={combineAndShuffle}
            disabled={selectedTracks.length === 0}
          >
            <Ionicons name="shuffle" size={20} color={theme.colors.text} />
            <Text style={styles.quickActionText}>Combine & Shuffle ({selectedTracks.length})</Text>
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={styles.tabs}>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'majik' && styles.tabActive]}
            onPress={() => setActiveTab('majik')}
          >
            <Text style={[styles.tabText, activeTab === 'majik' && styles.tabTextActive]}>Majik Of Life</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'youtube' && styles.tabActive]}
            onPress={() => setActiveTab('youtube')}
          >
            <Text style={[styles.tabText, activeTab === 'youtube' && styles.tabTextActive]}>YouTube Results</Text>
          </TouchableOpacity>
        </View>

        {/* Track List */}
        {loading ? (
          <ActivityIndicator size="large" color={theme.colors.primary} style={styles.loader} />
        ) : (
          <FlatList
            data={activeTab === 'majik' ? majikTracks : youtubeResults}
            renderItem={renderTrack}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Ionicons name="musical-notes-outline" size={48} color={theme.colors.textMuted} />
                <Text style={styles.emptyText}>
                  {activeTab === 'youtube' ? 'Search for YouTube music above' : 'No tracks available'}
                </Text>
              </View>
            }
          />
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
  themeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginTop: theme.spacing.md,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.gold,
  },
  themeContent: {
    marginLeft: theme.spacing.md,
    flex: 1,
  },
  themeTitle: {
    color: theme.colors.gold,
    fontSize: theme.fontSize.md,
    fontWeight: 'bold',
  },
  themeMessage: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
  },
  searchSection: {
    marginTop: theme.spacing.lg,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginBottom: theme.spacing.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
  },
  searchInput: {
    flex: 1,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    paddingVertical: theme.spacing.md,
  },
  searchButton: {
    padding: theme.spacing.sm,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.sm,
  },
  openYoutubeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: theme.spacing.sm,
    padding: theme.spacing.sm,
  },
  openYoutubeText: {
    color: theme.colors.text,
    marginLeft: theme.spacing.sm,
    fontSize: theme.fontSize.sm,
  },
  quickActions: {
    flexDirection: 'row',
    marginTop: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  quickActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.sm,
  },
  combineButton: {
    backgroundColor: theme.colors.secondary,
  },
  quickActionText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    marginLeft: theme.spacing.sm,
  },
  tabs: {
    flexDirection: 'row',
    marginTop: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  tab: {
    flex: 1,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: theme.colors.primary,
  },
  tabText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
  },
  tabTextActive: {
    color: theme.colors.primary,
  },
  loader: {
    marginTop: theme.spacing.xl,
  },
  trackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  trackCardSelected: {
    borderWidth: 2,
    borderColor: theme.colors.success,
  },
  trackImage: {
    width: 50,
    height: 50,
    borderRadius: theme.borderRadius.sm,
  },
  trackInfo: {
    flex: 1,
    marginLeft: theme.spacing.md,
  },
  trackTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  trackArtist: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  trackBadges: {
    flexDirection: 'row',
    marginTop: theme.spacing.xs,
    gap: theme.spacing.xs,
  },
  sourceBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
  },
  majikBadge: {
    backgroundColor: theme.colors.primary,
  },
  youtubeBadge: {
    backgroundColor: '#FF0000',
  },
  sourceBadgeText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
  },
  tierBadge: {
    backgroundColor: theme.colors.gold,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
  },
  tierBadgeText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.xs,
    fontWeight: 'bold',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xxl,
  },
  emptyText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.md,
  },
});
