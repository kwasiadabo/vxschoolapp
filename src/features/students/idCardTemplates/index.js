import { ClassicIdCard } from './ClassicIdCard';
import { BadgeIdCard } from './BadgeIdCard';
import { BannerIdCard } from './BannerIdCard';
import { CrestIdCard } from './CrestIdCard';

// Kept in sync with backend's schoolSettings/validators.js ID_CARD_TEMPLATES.
export const ID_CARD_TEMPLATES = [
  {
    value: 'classic',
    label: 'Classic',
    description: 'A single-color header band, centered photo, and a QR + RFID footer.',
  },
  {
    value: 'badge',
    label: 'Badge',
    description: 'A ring-bordered circular photo and a two-tone stripe along the bottom.',
  },
  {
    value: 'banner',
    label: 'Banner',
    description: 'A colored header and footer band, with the photo and QR code side by side.',
  },
  {
    value: 'crest',
    label: 'Crest',
    description: 'An angled banner header, a bordered photo, and a rotated year label.',
  },
];

export const ID_CARD_TEMPLATE_COMPONENTS = {
  classic: ClassicIdCard,
  badge: BadgeIdCard,
  banner: BannerIdCard,
  crest: CrestIdCard,
};

export { DEFAULT_BRAND_COLOR, DEFAULT_BRAND_COLOR_SECONDARY } from './shared';
