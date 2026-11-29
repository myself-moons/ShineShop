/**
 * 1-click sample inventory presets for instant evaluation and merchant onboarding.
 */
import type { TriageRequest } from './api';

export interface StorePreset {
  id: string;
  label: string;
  data: TriageRequest;
}

export const STORE_PRESETS: StorePreset[] = [
  {
    id: 'bakery',
    label: 'Artisanal Bakery',
    data: {
      store_name: 'Bakehouse Corner',
      store_type: 'bakery',
      target_audience: 'Neighborhood families & evening commuters',
      promo_tone: 'urgent_clearance',
      items: [
        {
          name: 'Artisan Sourdough Loaf',
          quantity: 7,
          days_until_expiry: 1,
          original_price: 160,
          is_fast_moving: false,
          days_idle: 1,
        },
        {
          name: 'Belgian Chocolate Croissant',
          quantity: 10,
          days_until_expiry: 2,
          original_price: 95,
          is_fast_moving: false,
          days_idle: 1,
        },
        {
          name: 'Whole Wheat Sandwich Bread',
          quantity: 3,
          days_until_expiry: 4,
          original_price: 65,
          is_fast_moving: true,
          days_idle: 0,
        },
        {
          name: 'Gourmet Almond Biscotti Jar',
          quantity: 11,
          days_until_expiry: 45,
          original_price: 280,
          is_fast_moving: false,
          days_idle: 28,
        },
      ],
    },
  },
  {
    id: 'grocery',
    label: 'Neighborhood Kirana',
    data: {
      store_name: 'Sharma Fresh Mart',
      store_type: 'grocery',
      target_audience: 'Local apartment residents and morning shoppers',
      promo_tone: 'friendly_neighborhood',
      items: [
        {
          name: 'Greek Yogurt Cups (Pack of 4)',
          quantity: 12,
          days_until_expiry: 2,
          original_price: 180,
          is_fast_moving: false,
          days_idle: 3,
        },
        {
          name: 'Organic Whole Milk 1L',
          quantity: 2,
          days_until_expiry: 5,
          original_price: 75,
          is_fast_moving: true,
          days_idle: 0,
        },
        {
          name: 'Cold-Pressed Olive Oil 500ml',
          quantity: 8,
          days_until_expiry: 180,
          original_price: 650,
          is_fast_moving: false,
          days_idle: 35,
        },
        {
          name: 'Basmati Rice 5kg',
          quantity: 18,
          days_until_expiry: 300,
          original_price: 540,
          is_fast_moving: false,
          days_idle: 2,
        },
      ],
    },
  },
  {
    id: 'pharmacy',
    label: 'Community Pharmacy',
    data: {
      store_name: 'Arogya Medicos',
      store_type: 'pharmacy',
      target_audience: 'Senior citizens and local families',
      promo_tone: 'festive_flash',
      items: [
        {
          name: 'Probiotic Gut Health Drink (6-Pack)',
          quantity: 9,
          days_until_expiry: 3,
          original_price: 240,
          is_fast_moving: false,
          days_idle: 4,
        },
        {
          name: 'Electrolyte Hydration Powder',
          quantity: 4,
          days_until_expiry: 120,
          original_price: 45,
          is_fast_moving: true,
          days_idle: 0,
        },
        {
          name: 'Herbal Winter Relief Balm',
          quantity: 14,
          days_until_expiry: 240,
          original_price: 150,
          is_fast_moving: false,
          days_idle: 48,
        },
      ],
    },
  },
];
