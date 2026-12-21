import mongoose from 'mongoose';
import { env } from '../config/env';
import { Category } from '../modules/category/category.model';
import { Product } from '../modules/product/product.model';
import { User } from '../modules/user/user.model';

interface CategorySeed {
  name: string;
  slug: string;
  description: string;
}

interface ProductSeed {
  name: string;
  category: string;
  sellerId: string;
  regularPrice: number;
  discountPrice: number;
  tags: string[];
  averageRating: number;
  ratingCount: number;
  totalSales: number;
  fileType: string;
  fileSize: number;
  shortDescription: string;
  fullDescription: string;
}

const CATEGORIES: CategorySeed[] = [
  {
    name: 'Website Templates',
    slug: 'website-templates',
    description: 'Ready-to-launch website templates for portfolios, products, and agencies.',
  },
  {
    name: 'UI Kits',
    slug: 'ui-kits',
    description: 'Reusable interface components, dashboards, and design systems.',
  },
  {
    name: 'Source Code',
    slug: 'source-code',
    description: 'Production-ready starters and boilerplates for real projects.',
  },
  {
    name: 'Graphics',
    slug: 'graphics',
    description: 'Icons, illustrations, and backgrounds for creative work.',
  },
  {
    name: 'E-books',
    slug: 'e-books',
    description: 'Practical guides for designers, developers, and freelancers.',
  },
  {
    name: 'Presentation Templates',
    slug: 'presentation-templates',
    description: 'Slide decks for pitches, reports, and data storytelling.',
  },
];

const SELLERS = [
  'demo-seller-northstar',
  'demo-seller-pixellabs',
  'demo-seller-craftworks',
] as const;

const SELLER_PROFILES = [
  { id: SELLERS[0], name: 'Northstar Studio', storeName: 'Northstar Studio' },
  { id: SELLERS[1], name: 'Pixel Labs', storeName: 'Pixel Labs' },
  { id: SELLERS[2], name: 'Craft & Co.', storeName: 'Craft & Co.' },
] as const;

const PRODUCTS: ProductSeed[] = [
  {
    name: 'Aurora Portfolio Website Template',
    category: 'website-templates',
    sellerId: SELLERS[0],
    regularPrice: 49,
    discountPrice: 34,
    tags: ['portfolio', 'dark', 'photographer', 'react'],
    averageRating: 4.8,
    ratingCount: 52,
    totalSales: 214,
    fileType: 'zip',
    fileSize: 18 * 1024 * 1024,
    shortDescription: 'A moody, image-first portfolio template for photographers and creatives.',
    fullDescription:
      'Aurora is a responsive portfolio template with dark galleries, case study layouts, and a clean editorial feel. Ships with React components and ready-to-edit content.',
  },
  {
    name: 'Nova SaaS Landing Page Kit',
    category: 'website-templates',
    sellerId: SELLERS[1],
    regularPrice: 59,
    discountPrice: 39,
    tags: ['saas', 'landing-page', 'startup', 'tailwind'],
    averageRating: 4.7,
    ratingCount: 41,
    totalSales: 168,
    fileType: 'zip',
    fileSize: 12 * 1024 * 1024,
    shortDescription: 'A conversion-focused landing page kit for early-stage SaaS products.',
    fullDescription:
      'Nova includes hero variants, feature sections, pricing tables, testimonials, and FAQ blocks. Built with Tailwind CSS and fully responsive out of the box.',
  },
  {
    name: 'StudioX Creative Agency Website',
    category: 'website-templates',
    sellerId: SELLERS[2],
    regularPrice: 69,
    discountPrice: 45,
    tags: ['agency', 'creative', 'multipage', 'portfolio'],
    averageRating: 4.6,
    ratingCount: 23,
    totalSales: 97,
    fileType: 'zip',
    fileSize: 26 * 1024 * 1024,
    shortDescription: 'A bold multipage website for design studios and creative agencies.',
    fullDescription:
      'StudioX comes with home, about, services, work, and contact pages plus animated project grids and a simple CMS-ready content structure.',
  },
  {
    name: 'Lumen Dashboard UI Kit',
    category: 'ui-kits',
    sellerId: SELLERS[0],
    regularPrice: 79,
    discountPrice: 49,
    tags: ['dashboard', 'admin', 'figma', 'analytics'],
    averageRating: 4.9,
    ratingCount: 64,
    totalSales: 256,
    fileType: 'fig',
    fileSize: 34 * 1024 * 1024,
    shortDescription: 'A complete admin dashboard UI kit with charts and data tables.',
    fullDescription:
      'Lumen provides 80+ screens, reusable widgets, light and dark themes, and chart components for analytics-heavy products.',
  },
  {
    name: 'Minimal Mobile App UI Kit',
    category: 'ui-kits',
    sellerId: SELLERS[1],
    regularPrice: 45,
    discountPrice: 29,
    tags: ['mobile', 'ios', 'android', 'figma'],
    averageRating: 4.5,
    ratingCount: 35,
    totalSales: 143,
    fileType: 'fig',
    fileSize: 22 * 1024 * 1024,
    shortDescription: 'Clean mobile screens for onboarding, feeds, profiles, and checkout.',
    fullDescription:
      'A lightweight mobile kit with 40+ iOS and Android screens, auto layout components, and a restrained typography system.',
  },
  {
    name: 'Orbit Component Library',
    category: 'ui-kits',
    sellerId: SELLERS[2],
    regularPrice: 89,
    discountPrice: 59,
    tags: ['components', 'design-system', 'react', 'accessible'],
    averageRating: 4.7,
    ratingCount: 19,
    totalSales: 82,
    fileType: 'zip',
    fileSize: 15 * 1024 * 1024,
    shortDescription: 'An accessible React component library with consistent design tokens.',
    fullDescription:
      'Orbit includes buttons, forms, navigation, overlays, and feedback components with keyboard support and documented props.',
  },
  {
    name: 'Express Marketplace Starter Kit',
    category: 'source-code',
    sellerId: SELLERS[0],
    regularPrice: 99,
    discountPrice: 69,
    tags: ['express', 'typescript', 'mongodb', 'api'],
    averageRating: 4.8,
    ratingCount: 31,
    totalSales: 121,
    fileType: 'zip',
    fileSize: 8 * 1024 * 1024,
    shortDescription: 'A modular Express and TypeScript marketplace API skeleton.',
    fullDescription:
      'Includes JWT auth middleware, role guards, product and order modules, Mongo aggregations, and a documented folder structure.',
  },
  {
    name: 'Next.js E-commerce Boilerplate',
    category: 'source-code',
    sellerId: SELLERS[1],
    regularPrice: 129,
    discountPrice: 89,
    tags: ['nextjs', 'ecommerce', 'stripe', 'database'],
    averageRating: 4.6,
    ratingCount: 18,
    totalSales: 74,
    fileType: 'zip',
    fileSize: 11 * 1024 * 1024,
    shortDescription: 'A full-stack storefront with checkout and product filtering.',
    fullDescription:
      'Comes with server-rendered product pages, cart state, Stripe Checkout, search, filters, and an admin product screen.',
  },
  {
    name: 'Realtime Chat App Source',
    category: 'source-code',
    sellerId: SELLERS[2],
    regularPrice: 79,
    discountPrice: 55,
    tags: ['socket.io', 'react', 'node', 'realtime'],
    averageRating: 4.4,
    ratingCount: 15,
    totalSales: 63,
    fileType: 'zip',
    fileSize: 6 * 1024 * 1024,
    shortDescription: 'A realtime chat app with rooms, presence, and message history.',
    fullDescription:
      'Built with React and Socket.IO, this starter includes authentication, room management, typing indicators, and persisted messages.',
  },
  {
    name: 'Gradient Mesh Background Pack',
    category: 'graphics',
    sellerId: SELLERS[0],
    regularPrice: 29,
    discountPrice: 19,
    tags: ['gradient', 'background', '4k', 'abstract'],
    averageRating: 4.7,
    ratingCount: 78,
    totalSales: 312,
    fileType: 'zip',
    fileSize: 42 * 1024 * 1024,
    shortDescription: 'Soft mesh gradients for hero sections and social graphics.',
    fullDescription:
      'A set of 60 high-resolution gradient backgrounds in PNG and SVG, organized by color palette and ready for web or print.',
  },
  {
    name: 'Isometric Illustration Collection',
    category: 'graphics',
    sellerId: SELLERS[1],
    regularPrice: 39,
    discountPrice: 25,
    tags: ['isometric', 'illustration', 'svg', 'business'],
    averageRating: 4.8,
    ratingCount: 47,
    totalSales: 198,
    fileType: 'zip',
    fileSize: 28 * 1024 * 1024,
    shortDescription: 'Isometric scenes for product pages, onboarding, and blog heroes.',
    fullDescription:
      'Includes 120 editable vector illustrations covering teamwork, analytics, delivery, and finance themes.',
  },
  {
    name: 'Icon Flow: 1200 Line Icons',
    category: 'graphics',
    sellerId: SELLERS[2],
    regularPrice: 35,
    discountPrice: 22,
    tags: ['icons', 'line-icons', 'svg', 'ui'],
    averageRating: 4.6,
    ratingCount: 66,
    totalSales: 267,
    fileType: 'zip',
    fileSize: 9 * 1024 * 1024,
    shortDescription: 'A consistent line icon set with multiple stroke weights.',
    fullDescription:
      '1200 pixel-perfect icons in SVG, PNG, and icon-font formats with adjustable stroke width and rounded caps.',
  },
  {
    name: "The Freelancer's Pricing Playbook",
    category: 'e-books',
    sellerId: SELLERS[0],
    regularPrice: 24,
    discountPrice: 15,
    tags: ['freelance', 'pricing', 'business', 'guide'],
    averageRating: 4.9,
    ratingCount: 84,
    totalSales: 341,
    fileType: 'pdf',
    fileSize: 3 * 1024 * 1024,
    shortDescription: 'How to price projects confidently and defend your rates.',
    fullDescription:
      'A practical guide with pricing frameworks, scope templates, scripts for difficult clients, and a rate calculator spreadsheet.',
  },
  {
    name: 'Design Systems in Practice',
    category: 'e-books',
    sellerId: SELLERS[1],
    regularPrice: 29,
    discountPrice: 18,
    tags: ['design-systems', 'ux', 'product', 'tokens'],
    averageRating: 4.7,
    ratingCount: 39,
    totalSales: 156,
    fileType: 'pdf',
    fileSize: 5 * 1024 * 1024,
    shortDescription: 'A field guide to building and maintaining a design system.',
    fullDescription:
      'Covers tokens, component APIs, documentation, governance, and a realistic migration plan for an existing product.',
  },
  {
    name: 'Ship It: A Solo Developer Guide',
    category: 'e-books',
    sellerId: SELLERS[2],
    regularPrice: 19,
    discountPrice: 12,
    tags: ['indie-hacker', 'productivity', 'launch', 'side-project'],
    averageRating: 4.5,
    ratingCount: 28,
    totalSales: 128,
    fileType: 'pdf',
    fileSize: 2 * 1024 * 1024,
    shortDescription: 'A short playbook for taking a side project from idea to launch.',
    fullDescription:
      'Focuses on scope control, shipping cadence, feedback loops, and the small operational details that keep solo projects alive.',
  },
  {
    name: 'Pitch Deck Pro: 60 Slides',
    category: 'presentation-templates',
    sellerId: SELLERS[0],
    regularPrice: 49,
    discountPrice: 32,
    tags: ['pitch-deck', 'investor', 'startup', 'slides'],
    averageRating: 4.8,
    ratingCount: 57,
    totalSales: 229,
    fileType: 'zip',
    fileSize: 14 * 1024 * 1024,
    shortDescription: 'An investor-ready deck with problem, traction, and financial slides.',
    fullDescription:
      'Includes 60 editable slides for PowerPoint and Keynote, with charts, timelines, and a concise storytelling structure.',
  },
  {
    name: 'Minimal Presentation Template',
    category: 'presentation-templates',
    sellerId: SELLERS[1],
    regularPrice: 35,
    discountPrice: 23,
    tags: ['minimal', 'slides', 'powerpoint', 'clean'],
    averageRating: 4.6,
    ratingCount: 43,
    totalSales: 175,
    fileType: 'zip',
    fileSize: 7 * 1024 * 1024,
    shortDescription: 'A quiet, typography-led deck for talks and internal reviews.',
    fullDescription:
      'Offers 40 layouts with generous whitespace, consistent type scales, and editable master slides for fast customization.',
  },
  {
    name: 'Data Storytelling Slides',
    category: 'presentation-templates',
    sellerId: SELLERS[2],
    regularPrice: 45,
    discountPrice: 29,
    tags: ['data', 'charts', 'presentation', 'analytics'],
    averageRating: 4.7,
    ratingCount: 22,
    totalSales: 91,
    fileType: 'zip',
    fileSize: 10 * 1024 * 1024,
    shortDescription: 'Chart-heavy slides that turn reports into clear narratives.',
    fullDescription:
      'Contains annotated chart layouts, map frames, KPI boards, and before/after comparison slides for analytics teams.',
  },
];

const USERS = [
  {
    id: 'demo-admin',
    name: 'PixelMart Admin',
    email: 'admin@pixelmart.demo',
    role: 'admin' as const,
    status: 'active' as const,
    image: imageUrl('demo-admin', 200, 200),
  },
  ...SELLER_PROFILES.map((profile) => ({
    id: profile.id,
    name: profile.name,
    email: `${profile.id}@pixelmart.demo`,
    role: 'seller' as const,
    status: 'active' as const,
    image: imageUrl(profile.id, 200, 200),
    sellerApplication: {
      storeName: profile.storeName,
      storeDescription: `Digital products by ${profile.name}.`,
      status: 'approved' as const,
      appliedAt: new Date('2026-01-10T00:00:00.000Z'),
    },
  })),
  {
    id: 'demo-buyer',
    name: 'Demo Buyer',
    email: 'buyer@pixelmart.demo',
    role: 'buyer' as const,
    status: 'active' as const,
    image: imageUrl('demo-buyer', 200, 200),
  },
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function imageUrl(seed: string, width: number, height: number): string {
  return `https://picsum.photos/seed/${seed}/${width}/${height}`;
}

async function seed(): Promise<void> {
  await mongoose.connect(env.databaseUrl, { serverSelectionTimeoutMS: 10000 });

  try {
    let categoriesInserted = 0;
    for (const category of CATEGORIES) {
      const result = await Category.updateOne(
        { slug: category.slug },
        { $setOnInsert: { ...category, isActive: true } },
        { upsert: true },
      );
      categoriesInserted += result.upsertedCount ?? 0;
    }

    const categoryDocs = await Category.find({ slug: { $in: CATEGORIES.map((c) => c.slug) } });
    const categoryIds = new Map(categoryDocs.map((category) => [category.slug, category._id]));

    let productsInserted = 0;
    const productSlugs: string[] = [];

    for (const item of PRODUCTS) {
      const slug = slugify(item.name);
      const categoryId = categoryIds.get(item.category);
      if (!categoryId) {
        throw new Error(`Category not found for product slug: ${slug}`);
      }
      productSlugs.push(slug);

      const result = await Product.updateOne(
        { slug },
        {
          $setOnInsert: {
            sellerId: item.sellerId,
            name: item.name,
            slug,
            category: categoryId,
            shortDescription: item.shortDescription,
            fullDescription: item.fullDescription,
            thumbnail: imageUrl(slug, 800, 600),
            previewImages: [
              imageUrl(`${slug}-1`, 1200, 900),
              imageUrl(`${slug}-2`, 1200, 900),
              imageUrl(`${slug}-3`, 1200, 900),
            ],
            fileKey: `private/${slug}.${item.fileType}`,
            fileType: item.fileType,
            fileSize: item.fileSize,
            regularPrice: item.regularPrice,
            discountPrice: item.discountPrice,
            tags: item.tags,
            status: 'approved',
            totalSales: item.totalSales,
            averageRating: item.averageRating,
            ratingCount: item.ratingCount,
          },
        },
        { upsert: true },
      );
      productsInserted += result.upsertedCount ?? 0;
    }

    let usersInserted = 0;
    for (const user of USERS) {
      const result = await User.updateOne(
        { id: user.id },
        { $setOnInsert: { ...user, createdAt: new Date() } },
        { upsert: true },
      );
      usersInserted += result.upsertedCount ?? 0;
    }

    const totalCategories = await Category.countDocuments({
      slug: { $in: CATEGORIES.map((c) => c.slug) },
    });
    const totalProducts = await Product.countDocuments({ slug: { $in: productSlugs }, status: 'approved' });
    const totalUsers = await User.countDocuments();
    const adminCount = await User.countDocuments({ role: 'admin' });

    console.log(`Categories: ${categoriesInserted} inserted, ${totalCategories} total`);
    console.log(`Approved products: ${productsInserted} inserted, ${totalProducts} total approved products`);
    console.log(`Demo users: ${usersInserted} inserted, ${totalUsers} total users (${adminCount} admin)`);
    console.log(`Demo seller ids: ${SELLERS.join(', ')}`);
    console.log('Seed complete.');
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch((error: unknown) => {
  console.error('Seed failed:', error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
