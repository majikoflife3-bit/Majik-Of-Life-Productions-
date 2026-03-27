// Theme colors matching Majik Of Life website
export const theme = {
  colors: {
    primary: '#7C3AED', // Purple
    primaryDark: '#5B21B6',
    primaryLight: '#A78BFA',
    secondary: '#EC4899', // Pink accent
    background: '#0F0A1A', // Dark background
    backgroundLight: '#1A1425',
    card: '#1E1730',
    cardHover: '#2A2040',
    text: '#FFFFFF',
    textSecondary: '#A0A0B0',
    textMuted: '#6B7280',
    success: '#10B981',
    warning: '#F59E0B',
    error: '#EF4444',
    border: '#3730A3',
    gold: '#FFD700',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  borderRadius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999,
  },
  fontSize: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 24,
    xxl: 32,
    hero: 48,
  },
};

export const SUBSCRIPTION_TIERS = {
  free: {
    name: 'FREE',
    price: 0,
    color: '#6B7280',
  },
  basic: {
    name: 'BASIC',
    price: 4.99,
    color: '#3B82F6',
  },
  premium: {
    name: 'PREMIUM',
    price: 9.99,
    color: '#FFD700',
  },
};

export const CHARACTERS = {
  zack: {
    name: 'DJ Zack',
    role: 'Radio DJ & Mixer',
    image: 'https://d2xsxph8kpxj0f.cloudfront.net/310519663457876168/hf8FUVoSxbPtb7JxMh7PmM/dj-zack_67fa09e4.png',
    description: 'Runs the radio station, mixers, and playlists. Can give you contest codes!',
  },
  becky: {
    name: 'Becky',
    role: 'Store Clerk',
    image: 'https://d2xsxph8kpxj0f.cloudfront.net/310519663457876168/hf8FUVoSxbPtb7JxMh7PmM/dj-zack_67fa09e4.png', // Using same image as placeholder
    description: 'Runs the store. Ask her about products and get exclusive discount codes!',
  },
  angela: {
    name: 'Angela Seals',
    role: 'Community Guide',
    image: 'https://d2xsxph8kpxj0f.cloudfront.net/310519663457876168/hf8FUVoSxbPtb7JxMh7PmM/dj-zack_67fa09e4.png', // Using same image as placeholder
    description: 'Hidden guide for premium members. Helps with community and exclusive codes!',
    premium: true,
  },
};
