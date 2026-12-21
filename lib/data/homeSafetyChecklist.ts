export type SafetyItem = { id: string; category: string; title: string; priority: 'high' | 'medium' | 'low' }

// Fixed list. A member's progress is stored by item id, so keep ids stable.
export const HOME_SAFETY_ITEMS: SafetyItem[] = [
  { id: 'fall-clear-paths', category: 'fall_prevention', title: 'Clear walkways of cords, clutter and loose items', priority: 'high' },
  { id: 'fall-rugs', category: 'fall_prevention', title: 'Remove or secure loose rugs with non-slip backing', priority: 'high' },
  { id: 'fall-grab-bars', category: 'fall_prevention', title: 'Install grab bars by the toilet and in the shower or tub', priority: 'high' },
  { id: 'fall-night-lights', category: 'fall_prevention', title: 'Put night lights in the bedroom, hallway and bathroom', priority: 'medium' },
  { id: 'fall-handrails', category: 'fall_prevention', title: 'Check that stairs have sturdy handrails on both sides', priority: 'medium' },
  { id: 'fire-smoke-alarms', category: 'fire_safety', title: 'Have working smoke alarms on every floor and near bedrooms; test them monthly', priority: 'high' },
  { id: 'fire-co-alarm', category: 'fire_safety', title: 'Install a carbon monoxide alarm near sleeping areas', priority: 'high' },
  { id: 'fire-extinguisher', category: 'fire_safety', title: 'Keep a fire extinguisher in the kitchen and know how to use it', priority: 'medium' },
  { id: 'fire-escape-plan', category: 'fire_safety', title: 'Plan two ways out of each room and agree on a meeting spot', priority: 'medium' },
  { id: 'eq-secure-furniture', category: 'earthquake', title: 'Anchor tall furniture and heavy items so they cannot fall', priority: 'high' },
  { id: 'eq-bed-safe', category: 'earthquake', title: 'Move heavy pictures and shelves away from where you sleep', priority: 'medium' },
  { id: 'eq-drop-cover', category: 'earthquake', title: 'Practice Drop, Cover and Hold On with someone you trust', priority: 'medium' },
  { id: 'eq-gas-shutoff', category: 'earthquake', title: 'Learn where the gas, water and power shut-offs are', priority: 'medium' },
  { id: 'eq-shoes-light', category: 'earthquake', title: 'Keep sturdy shoes and a flashlight next to your bed', priority: 'medium' },
  { id: 'prep-water-food', category: 'emergency_prep', title: 'Store water and non-perishable food for at least 3 days', priority: 'high' },
  { id: 'prep-kit', category: 'emergency_prep', title: 'Pack an emergency kit: flashlight, batteries, first aid, radio, chargers', priority: 'medium' },
  { id: 'prep-contacts', category: 'emergency_prep', title: 'Write down emergency contacts and keep a copy by the phone', priority: 'high' },
  { id: 'prep-documents', category: 'emergency_prep', title: 'Keep copies of ID, insurance and key papers in one safe place', priority: 'low' },
  { id: 'med-list', category: 'medical', title: 'Keep a current list of medications, allergies and doctors where it is easy to find', priority: 'high' },
  { id: 'med-refills', category: 'medical', title: 'Ask your pharmacy how to get an emergency refill if you cannot leave home', priority: 'medium' },
  { id: 'med-alert', category: 'medical', title: 'Make sure you can reach help from every room, by phone or alert button', priority: 'medium' },
]
