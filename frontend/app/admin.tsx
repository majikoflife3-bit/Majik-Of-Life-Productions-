import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Alert, ActivityIndicator, Modal, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Video, ResizeMode } from 'expo-av';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../contexts/AuthContext';
import { theme } from '../constants/theme';
import axios from 'axios';
import Constants from 'expo-constants';

const API_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL || '';

type AdminTab = 'characters' | 'codes' | 'content' | 'users' | 'settings';

interface Character {
  id: string;
  name: string;
  display_name: string;
  role: string;
  description: string;
  image_url?: string;
  image_base64?: string;
  intro_video?: string;
  video_filename?: string;
  is_hidden: boolean;
  unlock_condition: string;
  can_give_codes: boolean;
  is_active: boolean;
}

interface DiscountCode {
  id: string;
  code: string;
  name: string;
  discount_type: string;
  discount_value: number;
  max_uses: number;
  used_count: number;
  is_active: boolean;
  tier_required: string;
}

interface UserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  subscription_tier: string;
}

export default function AdminScreen() {
  const { user, token } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>('characters');
  const [loading, setLoading] = useState(false);
  
  // Data states
  const [characters, setCharacters] = useState<Character[]>([]);
  const [codes, setCodes] = useState<DiscountCode[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [settings, setSettings] = useState<any>({});
  
  // Modal states
  const [showCharacterModal, setShowCharacterModal] = useState(false);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState<Character | null>(null);
  const [editingCode, setEditingCode] = useState<DiscountCode | null>(null);
  
  // Form states
  const [charForm, setCharForm] = useState({
    name: '',
    display_name: '',
    role: '',
    description: '',
    personality: '',
    unlock_condition: 'none',
    can_give_codes: false,
    greeting: 'Hi!',
  });
  
  const [codeForm, setCodeForm] = useState({
    code: '',
    name: '',
    discount_type: 'percent',
    discount_value: '',
    max_uses: '100',
    tier_required: 'free',
  });
  
  const [apiKeyForm, setApiKeyForm] = useState({
    elevenlabs_api_key: '',
    did_api_key: '',
  });

  useEffect(() => {
    if (user && ['admin', 'owner', 'moderator'].includes(user.role)) {
      loadData();
    }
  }, [activeTab, user]);

  const loadData = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      
      if (activeTab === 'characters') {
        const res = await axios.get(`${API_URL}/api/admin/characters`, { headers });
        setCharacters(res.data.characters || []);
      } else if (activeTab === 'codes') {
        const res = await axios.get(`${API_URL}/api/admin/codes`, { headers });
        setCodes(res.data.codes || []);
      } else if (activeTab === 'users') {
        const res = await axios.get(`${API_URL}/api/admin/users`, { headers });
        setUsers(res.data.users || []);
      } else if (activeTab === 'settings') {
        const res = await axios.get(`${API_URL}/api/admin/settings`, { headers });
        setSettings(res.data || {});
      }
    } catch (error: any) {
      console.error('Error loading data:', error);
      if (error.response?.status === 403) {
        Alert.alert('Access Denied', 'You do not have permission to access this section');
      }
    } finally {
      setLoading(false);
    }
  };

  const saveCharacter = async () => {
    if (!charForm.name || !charForm.display_name) {
      Alert.alert('Error', 'Name and display name are required');
      return;
    }
    
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      
      if (editingCharacter) {
        await axios.put(
          `${API_URL}/api/admin/characters/${editingCharacter.id}`,
          charForm,
          { headers }
        );
        Alert.alert('Success', 'Character updated!');
      } else {
        await axios.post(`${API_URL}/api/admin/characters`, charForm, { headers });
        Alert.alert('Success', 'Character created!');
      }
      
      setShowCharacterModal(false);
      setEditingCharacter(null);
      resetCharForm();
      loadData();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to save character');
    } finally {
      setLoading(false);
    }
  };

  const saveCode = async () => {
    if (!codeForm.code || !codeForm.name || !codeForm.discount_value) {
      Alert.alert('Error', 'Code, name, and discount value are required');
      return;
    }
    
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const payload = {
        ...codeForm,
        discount_value: parseFloat(codeForm.discount_value),
        max_uses: parseInt(codeForm.max_uses),
      };
      
      if (editingCode) {
        await axios.put(
          `${API_URL}/api/admin/codes/${editingCode.id}`,
          payload,
          { headers }
        );
        Alert.alert('Success', 'Code updated!');
      } else {
        await axios.post(`${API_URL}/api/admin/codes`, payload, { headers });
        Alert.alert('Success', 'Code created!');
      }
      
      setShowCodeModal(false);
      setEditingCode(null);
      resetCodeForm();
      loadData();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to save code');
    } finally {
      setLoading(false);
    }
  };

  const saveApiSettings = async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      await axios.post(`${API_URL}/api/admin/settings`, null, {
        headers,
        params: {
          elevenlabs_api_key: apiKeyForm.elevenlabs_api_key || undefined,
          did_api_key: apiKeyForm.did_api_key || undefined,
        }
      });
      Alert.alert('Success', 'API settings saved!');
      loadData();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to save settings');
    } finally {
      setLoading(false);
    }
  };

  const updateUserRole = async (userId: string, newRole: string) => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      await axios.post(`${API_URL}/api/admin/users/role`, {
        user_id: userId,
        new_role: newRole,
        permissions: []
      }, { headers });
      Alert.alert('Success', 'User role updated!');
      loadData();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to update role');
    }
  };

  const deleteCharacter = async (id: string) => {
    Alert.alert('Delete Character', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await axios.delete(`${API_URL}/api/admin/characters/${id}`, {
              headers: { Authorization: `Bearer ${token}` }
            });
            loadData();
          } catch (error) {
            Alert.alert('Error', 'Failed to delete');
          }
        }
      }
    ]);
  };

  const deleteCode = async (id: string) => {
    Alert.alert('Delete Code', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await axios.delete(`${API_URL}/api/admin/codes/${id}`, {
              headers: { Authorization: `Bearer ${token}` }
            });
            loadData();
          } catch (error) {
            Alert.alert('Error', 'Failed to delete');
          }
        }
      }
    ]);
  };

  const resetCharForm = () => {
    setCharForm({
      name: '',
      display_name: '',
      role: '',
      description: '',
      personality: '',
      unlock_condition: 'none',
      can_give_codes: false,
      greeting: 'Hi!',
    });
  };

  const resetCodeForm = () => {
    setCodeForm({
      code: '',
      name: '',
      discount_type: 'percent',
      discount_value: '',
      max_uses: '100',
      tier_required: 'free',
    });
  };

  const editCharacter = (char: Character) => {
    setEditingCharacter(char);
    setCharForm({
      name: char.name,
      display_name: char.display_name,
      role: char.role,
      description: char.description,
      personality: '',
      unlock_condition: char.unlock_condition,
      can_give_codes: char.can_give_codes,
      greeting: 'Hi!',
    });
    setShowCharacterModal(true);
  };

  const editCode = (code: DiscountCode) => {
    setEditingCode(code);
    setCodeForm({
      code: code.code,
      name: code.name,
      discount_type: code.discount_type,
      discount_value: code.discount_value.toString(),
      max_uses: code.max_uses.toString(),
      tier_required: code.tier_required,
    });
    setShowCodeModal(true);
  };

  // Upload video for character
  const uploadCharacterVideo = async (characterId: string) => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'video/*',
        copyToCacheDirectory: true,
      });
      
      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }
      
      const file = result.assets[0];
      
      // Check file size (50MB limit)
      if (file.size && file.size > 50 * 1024 * 1024) {
        Alert.alert('Error', 'Video must be under 50MB');
        return;
      }
      
      setLoading(true);
      
      // Create form data
      const formData = new FormData();
      formData.append('file', {
        uri: file.uri,
        name: file.name || 'video.mp4',
        type: file.mimeType || 'video/mp4',
      } as any);
      
      const response = await axios.post(
        `${API_URL}/api/admin/characters/${characterId}/video`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      
      Alert.alert('Success', `Video uploaded! (${response.data.size_mb}MB)`);
      loadData();
    } catch (error: any) {
      console.error('Video upload error:', error);
      Alert.alert('Error', error.response?.data?.detail || 'Failed to upload video');
    } finally {
      setLoading(false);
    }
  };

  // Upload image for character
  const uploadCharacterImage = async (characterId: string) => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });
      
      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }
      
      const asset = result.assets[0];
      
      setLoading(true);
      
      // Upload as base64
      const imageData = `data:image/jpeg;base64,${asset.base64}`;
      
      await axios.put(
        `${API_URL}/api/admin/characters/${characterId}`,
        { image_base64: imageData },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      Alert.alert('Success', 'Image uploaded!');
      loadData();
    } catch (error: any) {
      console.error('Image upload error:', error);
      Alert.alert('Error', error.response?.data?.detail || 'Failed to upload image');
    } finally {
      setLoading(false);
    }
  };

  // Delete character video
  const deleteCharacterVideo = async (characterId: string) => {
    Alert.alert('Delete Video', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await axios.delete(
              `${API_URL}/api/admin/characters/${characterId}/video`,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            loadData();
          } catch (error) {
            Alert.alert('Error', 'Failed to delete video');
          }
        }
      }
    ]);
  };

  // Check admin access
  if (!user || !['admin', 'owner', 'moderator'].includes(user.role)) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Admin Dashboard</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.accessDenied}>
          <Ionicons name="lock-closed" size={64} color={theme.colors.error} />
          <Text style={styles.accessDeniedTitle}>Access Denied</Text>
          <Text style={styles.accessDeniedText}>
            You need admin or moderator privileges to access this dashboard.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Admin Dashboard</Text>
        <View style={styles.roleBadge}>
          <Text style={styles.roleBadgeText}>{user.role.toUpperCase()}</Text>
        </View>
      </View>

      {/* Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs}>
        {(['characters', 'codes', 'content', 'users', 'settings'] as AdminTab[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Ionicons
              name={
                tab === 'characters' ? 'people' :
                tab === 'codes' ? 'ticket' :
                tab === 'content' ? 'albums' :
                tab === 'users' ? 'person' : 'settings'
              }
              size={20}
              color={activeTab === tab ? theme.colors.primary : theme.colors.textMuted}
            />
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {loading ? (
          <ActivityIndicator size="large" color={theme.colors.primary} style={styles.loader} />
        ) : (
          <>
            {/* Characters Tab */}
            {activeTab === 'characters' && (
              <View>
                <TouchableOpacity
                  style={styles.addButton}
                  onPress={() => {
                    resetCharForm();
                    setEditingCharacter(null);
                    setShowCharacterModal(true);
                  }}
                >
                  <Ionicons name="add" size={24} color={theme.colors.text} />
                  <Text style={styles.addButtonText}>Add Character</Text>
                </TouchableOpacity>

                {characters.map((char) => (
                  <View key={char.id} style={styles.characterCard}>
                    <View style={styles.itemHeader}>
                      {char.image_base64 || char.image_url ? (
                        <Image
                          source={{ uri: char.image_base64 || char.image_url }}
                          style={styles.itemImage}
                          contentFit="cover"
                        />
                      ) : (
                        <View style={styles.itemImagePlaceholder}>
                          <Ionicons name="person" size={24} color={theme.colors.textMuted} />
                        </View>
                      )}
                      <View style={styles.itemInfo}>
                        <Text style={styles.itemTitle}>{char.display_name}</Text>
                        <Text style={styles.itemSubtitle}>{char.role}</Text>
                        <View style={styles.badges}>
                          {char.is_hidden && (
                            <View style={styles.badge}>
                              <Text style={styles.badgeText}>Hidden</Text>
                            </View>
                          )}
                          {char.unlock_condition !== 'none' && (
                            <View style={[styles.badge, styles.badgeTier]}>
                              <Text style={styles.badgeText}>{char.unlock_condition}</Text>
                            </View>
                          )}
                          {char.intro_video && (
                            <View style={[styles.badge, { backgroundColor: theme.colors.success }]}>
                              <Ionicons name="videocam" size={10} color={theme.colors.text} />
                              <Text style={[styles.badgeText, { marginLeft: 2 }]}>Video</Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                    
                    {/* Upload Buttons */}
                    <View style={styles.uploadRow}>
                      <TouchableOpacity
                        style={styles.uploadButton}
                        onPress={() => uploadCharacterImage(char.id)}
                      >
                        <Ionicons name="image" size={16} color={theme.colors.text} />
                        <Text style={styles.uploadButtonText}>Image</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.uploadButton, { backgroundColor: theme.colors.secondary }]}
                        onPress={() => uploadCharacterVideo(char.id)}
                      >
                        <Ionicons name="videocam" size={16} color={theme.colors.text} />
                        <Text style={styles.uploadButtonText}>Video</Text>
                      </TouchableOpacity>
                      {char.intro_video && (
                        <TouchableOpacity
                          style={[styles.uploadButton, { backgroundColor: theme.colors.error }]}
                          onPress={() => deleteCharacterVideo(char.id)}
                        >
                          <Ionicons name="trash" size={16} color={theme.colors.text} />
                        </TouchableOpacity>
                      )}
                    </View>
                    
                    <View style={styles.itemActions}>
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => editCharacter(char)}
                      >
                        <Ionicons name="pencil" size={20} color={theme.colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => deleteCharacter(char.id)}
                      >
                        <Ionicons name="trash" size={20} color={theme.colors.error} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}

                {characters.length === 0 && (
                  <Text style={styles.emptyText}>No characters yet. Add your first one!</Text>
                )}
              </View>
            )}

            {/* Codes Tab */}
            {activeTab === 'codes' && (
              <View>
                <TouchableOpacity
                  style={styles.addButton}
                  onPress={() => {
                    resetCodeForm();
                    setEditingCode(null);
                    setShowCodeModal(true);
                  }}
                >
                  <Ionicons name="add" size={24} color={theme.colors.text} />
                  <Text style={styles.addButtonText}>Add Discount Code</Text>
                </TouchableOpacity>

                {codes.map((code) => (
                  <View key={code.id} style={styles.itemCard}>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemTitle}>{code.code}</Text>
                      <Text style={styles.itemSubtitle}>{code.name}</Text>
                      <Text style={styles.codeValue}>
                        {code.discount_type === 'percent' ? `${code.discount_value}% off` : `$${code.discount_value} off`}
                      </Text>
                      <Text style={styles.codeUsage}>
                        Used: {code.used_count}/{code.max_uses} • Tier: {code.tier_required}
                      </Text>
                    </View>
                    <View style={styles.itemActions}>
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => editCode(code)}
                      >
                        <Ionicons name="pencil" size={20} color={theme.colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => deleteCode(code.id)}
                      >
                        <Ionicons name="trash" size={20} color={theme.colors.error} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}

                {codes.length === 0 && (
                  <Text style={styles.emptyText}>No codes yet. Create your first discount code!</Text>
                )}
              </View>
            )}

            {/* Users Tab */}
            {activeTab === 'users' && (
              <View>
                {users.map((u) => (
                  <View key={u.id} style={styles.itemCard}>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemTitle}>{u.name}</Text>
                      <Text style={styles.itemSubtitle}>{u.email}</Text>
                      <View style={styles.badges}>
                        <View style={[styles.badge, { backgroundColor: theme.colors.primary }]}>
                          <Text style={styles.badgeText}>{u.role}</Text>
                        </View>
                        <View style={[styles.badge, { backgroundColor: theme.colors.gold }]}>
                          <Text style={[styles.badgeText, { color: theme.colors.background }]}>{u.subscription_tier}</Text>
                        </View>
                      </View>
                    </View>
                    {user.role === 'owner' && u.id !== user.id && (
                      <View style={styles.roleButtons}>
                        <TouchableOpacity
                          style={[styles.roleButton, u.role === 'user' && styles.roleButtonActive]}
                          onPress={() => updateUserRole(u.id, 'user')}
                        >
                          <Text style={styles.roleButtonText}>User</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.roleButton, u.role === 'moderator' && styles.roleButtonActive]}
                          onPress={() => updateUserRole(u.id, 'moderator')}
                        >
                          <Text style={styles.roleButtonText}>Mod</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.roleButton, u.role === 'admin' && styles.roleButtonActive]}
                          onPress={() => updateUserRole(u.id, 'admin')}
                        >
                          <Text style={styles.roleButtonText}>Admin</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            )}

            {/* Settings Tab */}
            {activeTab === 'settings' && (
              <View>
                <Text style={styles.sectionTitle}>API Keys</Text>
                <Text style={styles.sectionSubtitle}>
                  Enter your API keys to enable video generation and premium voices.
                </Text>
                
                <View style={styles.settingCard}>
                  <Text style={styles.settingLabel}>ElevenLabs API Key</Text>
                  <Text style={styles.settingHelp}>Get it from elevenlabs.io → Profile → API Key</Text>
                  <TextInput
                    style={styles.settingInput}
                    placeholder={settings.elevenlabs_api_key || "Enter ElevenLabs API key..."}
                    placeholderTextColor={theme.colors.textMuted}
                    value={apiKeyForm.elevenlabs_api_key}
                    onChangeText={(text) => setApiKeyForm({...apiKeyForm, elevenlabs_api_key: text})}
                    secureTextEntry
                  />
                </View>

                <View style={styles.settingCard}>
                  <Text style={styles.settingLabel}>D-ID API Key</Text>
                  <Text style={styles.settingHelp}>Get it from d-id.com → Settings → API Key</Text>
                  <TextInput
                    style={styles.settingInput}
                    placeholder={settings.did_api_key || "Enter D-ID API key..."}
                    placeholderTextColor={theme.colors.textMuted}
                    value={apiKeyForm.did_api_key}
                    onChangeText={(text) => setApiKeyForm({...apiKeyForm, did_api_key: text})}
                    secureTextEntry
                  />
                </View>

                <TouchableOpacity style={styles.saveButton} onPress={saveApiSettings}>
                  <Ionicons name="save" size={20} color={theme.colors.text} />
                  <Text style={styles.saveButtonText}>Save API Settings</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Content Tab Placeholder */}
            {activeTab === 'content' && (
              <View style={styles.comingSoon}>
                <Ionicons name="albums-outline" size={64} color={theme.colors.textMuted} />
                <Text style={styles.comingSoonText}>Content Management</Text>
                <Text style={styles.comingSoonSubtext}>
                  Upload storybooks, audiobooks, images, and videos here.
                  Coming in next update!
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Character Modal */}
      <Modal visible={showCharacterModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingCharacter ? 'Edit Character' : 'New Character'}
              </Text>
              <TouchableOpacity onPress={() => setShowCharacterModal(false)}>
                <Ionicons name="close" size={24} color={theme.colors.text} />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.modalBody}>
              <Text style={styles.inputLabel}>Name (internal)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., zack"
                placeholderTextColor={theme.colors.textMuted}
                value={charForm.name}
                onChangeText={(text) => setCharForm({...charForm, name: text})}
              />

              <Text style={styles.inputLabel}>Display Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., DJ Zack"
                placeholderTextColor={theme.colors.textMuted}
                value={charForm.display_name}
                onChangeText={(text) => setCharForm({...charForm, display_name: text})}
              />

              <Text style={styles.inputLabel}>Role</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Radio DJ"
                placeholderTextColor={theme.colors.textMuted}
                value={charForm.role}
                onChangeText={(text) => setCharForm({...charForm, role: text})}
              />

              <Text style={styles.inputLabel}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Describe this character..."
                placeholderTextColor={theme.colors.textMuted}
                value={charForm.description}
                onChangeText={(text) => setCharForm({...charForm, description: text})}
                multiline
                numberOfLines={3}
              />

              <Text style={styles.inputLabel}>Personality (AI Prompt)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="How should this character behave in chat..."
                placeholderTextColor={theme.colors.textMuted}
                value={charForm.personality}
                onChangeText={(text) => setCharForm({...charForm, personality: text})}
                multiline
                numberOfLines={4}
              />

              <Text style={styles.inputLabel}>Unlock Condition</Text>
              <View style={styles.optionRow}>
                {['none', 'basic', 'premium', 'special'].map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.optionButton, charForm.unlock_condition === opt && styles.optionButtonActive]}
                    onPress={() => setCharForm({...charForm, unlock_condition: opt})}
                  >
                    <Text style={[styles.optionText, charForm.unlock_condition === opt && styles.optionTextActive]}>
                      {opt.charAt(0).toUpperCase() + opt.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => setCharForm({...charForm, can_give_codes: !charForm.can_give_codes})}
              >
                <Ionicons
                  name={charForm.can_give_codes ? "checkbox" : "square-outline"}
                  size={24}
                  color={theme.colors.primary}
                />
                <Text style={styles.checkboxLabel}>Can give discount codes</Text>
              </TouchableOpacity>
            </ScrollView>

            <TouchableOpacity style={styles.modalSaveButton} onPress={saveCharacter}>
              <Text style={styles.modalSaveButtonText}>
                {editingCharacter ? 'Update Character' : 'Create Character'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Code Modal */}
      <Modal visible={showCodeModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingCode ? 'Edit Code' : 'New Discount Code'}
              </Text>
              <TouchableOpacity onPress={() => setShowCodeModal(false)}>
                <Ionicons name="close" size={24} color={theme.colors.text} />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.modalBody}>
              <Text style={styles.inputLabel}>Code</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., SUMMER25"
                placeholderTextColor={theme.colors.textMuted}
                value={codeForm.code}
                onChangeText={(text) => setCodeForm({...codeForm, code: text.toUpperCase()})}
                autoCapitalize="characters"
              />

              <Text style={styles.inputLabel}>Display Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Summer Sale 25% Off"
                placeholderTextColor={theme.colors.textMuted}
                value={codeForm.name}
                onChangeText={(text) => setCodeForm({...codeForm, name: text})}
              />

              <Text style={styles.inputLabel}>Discount Type</Text>
              <View style={styles.optionRow}>
                <TouchableOpacity
                  style={[styles.optionButton, codeForm.discount_type === 'percent' && styles.optionButtonActive]}
                  onPress={() => setCodeForm({...codeForm, discount_type: 'percent'})}
                >
                  <Text style={[styles.optionText, codeForm.discount_type === 'percent' && styles.optionTextActive]}>
                    Percent %
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.optionButton, codeForm.discount_type === 'fixed' && styles.optionButtonActive]}
                  onPress={() => setCodeForm({...codeForm, discount_type: 'fixed'})}
                >
                  <Text style={[styles.optionText, codeForm.discount_type === 'fixed' && styles.optionTextActive]}>
                    Fixed $
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.inputLabel}>
                Discount Value ({codeForm.discount_type === 'percent' ? '%' : '$'})
              </Text>
              <TextInput
                style={styles.input}
                placeholder={codeForm.discount_type === 'percent' ? "e.g., 25" : "e.g., 5.00"}
                placeholderTextColor={theme.colors.textMuted}
                value={codeForm.discount_value}
                onChangeText={(text) => setCodeForm({...codeForm, discount_value: text})}
                keyboardType="numeric"
              />

              <Text style={styles.inputLabel}>Max Uses</Text>
              <TextInput
                style={styles.input}
                placeholder="100"
                placeholderTextColor={theme.colors.textMuted}
                value={codeForm.max_uses}
                onChangeText={(text) => setCodeForm({...codeForm, max_uses: text})}
                keyboardType="numeric"
              />

              <Text style={styles.inputLabel}>Required Tier</Text>
              <View style={styles.optionRow}>
                {['free', 'basic', 'premium'].map((tier) => (
                  <TouchableOpacity
                    key={tier}
                    style={[styles.optionButton, codeForm.tier_required === tier && styles.optionButtonActive]}
                    onPress={() => setCodeForm({...codeForm, tier_required: tier})}
                  >
                    <Text style={[styles.optionText, codeForm.tier_required === tier && styles.optionTextActive]}>
                      {tier.charAt(0).toUpperCase() + tier.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <TouchableOpacity style={styles.modalSaveButton} onPress={saveCode}>
              <Text style={styles.modalSaveButtonText}>
                {editingCode ? 'Update Code' : 'Create Code'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  roleBadge: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  roleBadgeText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: 'bold',
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginRight: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.card,
  },
  tabActive: {
    backgroundColor: theme.colors.primaryDark,
  },
  tabText: {
    color: theme.colors.textMuted,
    marginLeft: theme.spacing.xs,
    fontSize: theme.fontSize.sm,
  },
  tabTextActive: {
    color: theme.colors.text,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: theme.spacing.md,
  },
  loader: {
    marginTop: theme.spacing.xl,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  addButtonText: {
    color: theme.colors.text,
    fontWeight: 'bold',
    marginLeft: theme.spacing.sm,
  },
  itemCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  characterCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  uploadRow: {
    flexDirection: 'row',
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
  },
  uploadButtonText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    marginLeft: theme.spacing.xs,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  itemImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  itemImagePlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: theme.colors.backgroundLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemInfo: {
    flex: 1,
    marginLeft: theme.spacing.md,
  },
  itemTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: 'bold',
  },
  itemSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  badges: {
    flexDirection: 'row',
    marginTop: theme.spacing.xs,
  },
  badge: {
    backgroundColor: theme.colors.backgroundLight,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
    marginRight: theme.spacing.xs,
  },
  badgeTier: {
    backgroundColor: theme.colors.gold,
  },
  badgeText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
  },
  codeValue: {
    color: theme.colors.success,
    fontSize: theme.fontSize.md,
    fontWeight: 'bold',
    marginTop: theme.spacing.xs,
  },
  codeUsage: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
  itemActions: {
    flexDirection: 'row',
  },
  actionButton: {
    padding: theme.spacing.sm,
    marginLeft: theme.spacing.xs,
  },
  roleButtons: {
    flexDirection: 'row',
  },
  roleButton: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.backgroundLight,
    marginLeft: theme.spacing.xs,
  },
  roleButtonActive: {
    backgroundColor: theme.colors.primary,
  },
  roleButtonText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
  },
  emptyText: {
    color: theme.colors.textMuted,
    textAlign: 'center',
    marginTop: theme.spacing.xl,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
    marginBottom: theme.spacing.xs,
  },
  sectionSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.md,
  },
  settingCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  settingLabel: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  settingHelp: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.sm,
  },
  settingInput: {
    backgroundColor: theme.colors.backgroundLight,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    color: theme.colors.text,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.success,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  saveButtonText: {
    color: theme.colors.text,
    fontWeight: 'bold',
    marginLeft: theme.spacing.sm,
  },
  comingSoon: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xxl,
  },
  comingSoonText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
    marginTop: theme.spacing.md,
  },
  comingSoonSubtext: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
  },
  accessDenied: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.lg,
  },
  accessDeniedTitle: {
    color: theme.colors.error,
    fontSize: theme.fontSize.xl,
    fontWeight: 'bold',
    marginTop: theme.spacing.md,
  },
  accessDeniedText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: theme.colors.background,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  modalTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
  },
  modalBody: {
    padding: theme.spacing.md,
    maxHeight: 400,
  },
  inputLabel: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    marginBottom: theme.spacing.xs,
    marginTop: theme.spacing.sm,
  },
  input: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    color: theme.colors.text,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: theme.spacing.xs,
  },
  optionButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.card,
    marginRight: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  optionButtonActive: {
    backgroundColor: theme.colors.primary,
  },
  optionText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  optionTextActive: {
    color: theme.colors.text,
    fontWeight: '600',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.md,
  },
  checkboxLabel: {
    color: theme.colors.text,
    marginLeft: theme.spacing.sm,
  },
  modalSaveButton: {
    backgroundColor: theme.colors.primary,
    margin: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  modalSaveButtonText: {
    color: theme.colors.text,
    fontWeight: 'bold',
    fontSize: theme.fontSize.md,
  },
});
