import { View, Text, Image, StyleSheet } from 'react-native';
import {
  Gamepad2,
  Swords,
  Crown,
  Flame,
  Rocket,
  Ghost,
  Zap,
  Shield,
  Sparkles,
  Trophy,
  Target,
  Skull,
  Star,
  Gem,
  type LucideIcon,
} from 'lucide-react-native';

export type AvatarIconEntry = {
  key: string;
  label: string;
  Icon: LucideIcon;
};

export const AVATAR_ICONS: AvatarIconEntry[] = [
  { key: 'gamepad', label: 'Gamer', Icon: Gamepad2 },
  { key: 'swords', label: 'Knight', Icon: Swords },
  { key: 'crown', label: 'Royal', Icon: Crown },
  { key: 'flame', label: 'Blaze', Icon: Flame },
  { key: 'rocket', label: 'Rocket', Icon: Rocket },
  { key: 'ghost', label: 'Ghost', Icon: Ghost },
  { key: 'zap', label: 'Bolt', Icon: Zap },
  { key: 'shield', label: 'Guard', Icon: Shield },
  { key: 'sparkles', label: 'Magic', Icon: Sparkles },
  { key: 'trophy', label: 'Champ', Icon: Trophy },
  { key: 'target', label: 'Sniper', Icon: Target },
  { key: 'skull', label: 'Rogue', Icon: Skull },
  { key: 'star', label: 'Star', Icon: Star },
  { key: 'gem', label: 'Gem', Icon: Gem },
];

const ICON_LOOKUP = new Map(AVATAR_ICONS.map((entry) => [entry.key, entry.Icon]));

export function encodeIconAvatar(iconKey: string, bgColor: string): string {
  return `icon:${iconKey}:${bgColor}`;
}

export function parseAvatarValue(photoUrl: string | null | undefined, fallbackColor = '#007AFF'): {
  kind: 'image' | 'icon' | 'initials';
  imageUri?: string;
  iconKey?: string;
  bgColor: string;
} {
  if (!photoUrl) {
    return { kind: 'initials', bgColor: fallbackColor };
  }
  if (photoUrl.startsWith('icon:')) {
    const parts = photoUrl.split(':');
    const iconKey = parts[1] || 'gamepad';
    const bgColor = parts[2] || fallbackColor;
    return { kind: 'icon', iconKey, bgColor };
  }
  if (photoUrl.startsWith('#')) {
    return { kind: 'initials', bgColor: photoUrl };
  }
  if (
    photoUrl.startsWith('http://') ||
    photoUrl.startsWith('https://') ||
    photoUrl.startsWith('data:image/') ||
    photoUrl.startsWith('file://') ||
    photoUrl.startsWith('content://')
  ) {
    return { kind: 'image', imageUri: photoUrl, bgColor: fallbackColor };
  }
  return { kind: 'initials', bgColor: fallbackColor };
}

type AvatarProps = {
  photoUrl?: string | null;
  name?: string | null;
  size?: number;
  fallbackColor?: string;
};

export function Avatar({ photoUrl, name, size = 40, fallbackColor = '#007AFF' }: AvatarProps) {
  const parsed = parseAvatarValue(photoUrl, fallbackColor);
  const initials = (name || 'U')
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .filter(Boolean)
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const radius = size / 2;

  if (parsed.kind === 'image' && parsed.imageUri) {
    return (
      <Image
        source={{ uri: parsed.imageUri }}
        style={[styles.base, { width: size, height: size, borderRadius: radius }]}
        resizeMode="cover"
      />
    );
  }

  if (parsed.kind === 'icon' && parsed.iconKey) {
    const IconComp = ICON_LOOKUP.get(parsed.iconKey) ?? Gamepad2;
    return (
      <View
        style={[
          styles.base,
          { width: size, height: size, borderRadius: radius, backgroundColor: parsed.bgColor },
        ]}
      >
        <IconComp size={Math.round(size * 0.52)} color="#FFFFFF" strokeWidth={2.2} />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.base,
        { width: size, height: size, borderRadius: radius, backgroundColor: parsed.bgColor },
      ]}
    >
      <Text style={[styles.initials, { fontSize: size >= 64 ? 20 : size >= 48 ? 15 : 12 }]}>
        {initials || 'U'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
