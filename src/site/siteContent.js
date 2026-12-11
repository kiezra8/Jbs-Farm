// Static content for the public website. Edit text here; videos, photos and
// activities can also be added by the admin from the Members Portal page.

export const SACCO_NAME = "JB's Team 100"
export const SACCO_FULL_NAME = "JB's Team 100 Modern Farmers SACCO"
export const SACCO_BRANCH = 'Kampala Branch'

export const CAROUSEL_SLIDES = [
  {
    src: '/site/jbs-team-100.jpg',
    logo: true,
    title: "JB's Team 100 Modern Farmers SACCO",
    text: 'Kampala Branch — farmers saving, investing and growing together.',
  },
  {
    src: 'https://i.pinimg.com/1200x/7a/78/0a/7a780a124fb51d8d8ffac7fb5876c252.jpg',
    title: 'Modern farming, shared prosperity',
    text: 'Members pool their savings to invest in mechanised, high-yield agriculture.',
  },
  {
    src: 'https://i.pinimg.com/1200x/9d/ee/19/9dee19e3c745d6a8fbc93fe39de38acb.jpg',
    title: 'Pasture and feeds we grow ourselves',
    text: 'Our fields produce quality fodder that keeps the herd healthy all year round.',
  },
  {
    src: 'https://i.pinimg.com/736x/92/ae/4b/92ae4b494da53a0e4e30367d4981caa6.jpg',
    title: 'Healthy herds, steady returns',
    text: 'Through the investment club, members own dairy cows that are cared for on the farm.',
  },
  {
    src: 'https://i.pinimg.com/1200x/eb/3b/8e/eb3b8e3fb3cb4a83fd82cda4d5457e0f.jpg',
    title: 'Clean, modern milk production',
    text: 'Hygienic milking and handling from the cow to the collection point.',
  },
  {
    src: 'https://i.pinimg.com/1200x/96/69/89/966989c495b5a1953b71c80d98a94a0c.jpg',
    title: 'From our farm to your table',
    text: 'Fresh milk and creamy yoghurt made from our own dairy.',
  },
]

export const PRODUCTS = [
  {
    key: 'milk',
    name: 'Milk',
    short: 'Fresh from the farm daily',
    description: 'Fresh, clean milk collected every morning and evening from our healthy dairy herd.',
    image: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=800&q=70',
  },
  {
    key: 'yoghurt',
    name: 'Yoghurt',
    short: 'Creamy and naturally made',
    description: 'Thick, creamy yoghurt made from our own farm milk — plain and flavoured.',
    image: 'https://images.unsplash.com/photo-1571212515416-fef01fc43637?w=800&q=70',
  },
  {
    key: 'manure',
    name: 'Manure',
    short: 'Organic soil booster',
    description: 'Well-composted cow manure that enriches gardens and boosts crop yields naturally.',
    image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=800&q=70',
  },
  {
    key: 'feeds',
    name: 'Feeds',
    short: 'Hay, silage and fodder',
    description: 'Quality hay, silage and fodder grown on our pastures for dairy and beef animals.',
    image: 'https://images.unsplash.com/photo-1594771804886-a933bb2d609b?w=800&q=70',
  },
]

// Shown under "Activities" until the admin posts their own.
export const DEFAULT_ACTIVITIES = [
  { title: 'Monthly savings', description: 'Members save every month and grow their balance and shares in the SACCO.' },
  { title: 'Investment club', description: 'Money Maker and New Farmer programmes let members invest in dairy cows on the farm.' },
  { title: 'Farmer training', description: 'Practical sessions on animal care, feeding, pasture and modern dairy farming.' },
  { title: 'Farm produce', description: 'Milk, yoghurt, manure and feeds from the farm are available to members and the public.' },
]

// Shown under "Images" until the admin posts their own.
export const DEFAULT_IMAGES = CAROUSEL_SLIDES.filter(s => !s.logo).map(s => ({ title: s.title, url: s.src }))
