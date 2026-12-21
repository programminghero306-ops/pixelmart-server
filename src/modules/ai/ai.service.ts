import { Types } from 'mongoose';
import { env } from '../../config/env';
import { Product } from '../product/product.model';

interface ProductCandidate {
  productId: string;
  name: string;
  category: string;
  shortDescription: string;
  tags: string[];
  price: number;
  averageRating: number;
}

interface GeminiRecommendation {
  productId: string;
  reason: string;
}

interface ParsedGeminiResult {
  recommendations: GeminiRecommendation[];
  message: string;
}

export interface RecommendationResult {
  recommendations: Record<string, unknown>[];
  message: string;
  source: 'ai' | 'fallback';
}

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
}

const MAX_PRODUCTS = 6;
const FALLBACK_MESSAGE =
  'AI recommendations are unavailable right now. Here are our best-selling products instead.';

function toPlainObject(doc: unknown): Record<string, unknown> {
  const maybeDocument = doc as { toObject?: () => Record<string, unknown> } | null;
  return (maybeDocument?.toObject ? maybeDocument.toObject() : doc ?? {}) as Record<string, unknown>;
}

function categoryValue(raw: unknown): { id: string; name: string; slug: string } | null {
  if (!raw || typeof raw !== 'object') return null;
  const category = raw as Record<string, unknown>;
  if (typeof category.name !== 'string') return null;
  return {
    id: String(category._id ?? ''),
    name: category.name,
    slug: typeof category.slug === 'string' ? category.slug : '',
  };
}

// Builds the public product card shape. fileKey is never copied here.
function toProductCard(doc: unknown, reason?: string): Record<string, unknown> {
  const product = toPlainObject(doc);
  const regularPrice = typeof product.regularPrice === 'number' ? product.regularPrice : 0;
  const discountPrice = typeof product.discountPrice === 'number' ? product.discountPrice : null;

  const card: Record<string, unknown> = {
    productId: String(product._id ?? product.id ?? ''),
    name: product.name ?? '',
    slug: product.slug ?? '',
    category: categoryValue(product.category),
    thumbnail: product.thumbnail ?? '',
    previewImages: Array.isArray(product.previewImages) ? product.previewImages : [],
    shortDescription: product.shortDescription ?? '',
    regularPrice,
    discountPrice,
    price: discountPrice ?? regularPrice,
    averageRating: product.averageRating ?? 0,
    ratingCount: product.ratingCount ?? 0,
    totalSales: product.totalSales ?? 0,
    fileType: product.fileType ?? '',
    fileSize: product.fileSize ?? 0,
    tags: Array.isArray(product.tags) ? product.tags : [],
    sellerId: product.sellerId ?? '',
    createdAt: product.createdAt ?? null,
  };

  if (reason !== undefined) card.reason = reason;
  return card;
}

async function loadCandidates(): Promise<ProductCandidate[]> {
  const rows: Array<Record<string, unknown>> = await Product.aggregate([
    { $match: { status: 'approved' } },
    { $sort: { totalSales: -1, averageRating: -1, createdAt: -1 } },
    { $limit: 30 },
    {
      $lookup: {
        from: 'categories',
        localField: 'category',
        foreignField: '_id',
        as: 'categoryInfo',
      },
    },
    {
      $project: {
        _id: 0,
        productId: { $toString: '$_id' },
        name: 1,
        category: { $ifNull: [{ $arrayElemAt: ['$categoryInfo.name', 0] }, 'Uncategorized'] },
        shortDescription: 1,
        tags: { $ifNull: ['$tags', []] },
        price: { $ifNull: ['$discountPrice', '$regularPrice'] },
        averageRating: { $ifNull: ['$averageRating', 0] },
      },
    },
  ]);

  return rows.map((row) => ({
    productId: String(row.productId ?? ''),
    name: String(row.name ?? ''),
    category: String(row.category ?? 'Uncategorized'),
    shortDescription: String(row.shortDescription ?? ''),
    tags: Array.isArray(row.tags) ? row.tags.map((tag) => String(tag)) : [],
    price: Number(row.price ?? 0),
    averageRating: Number(row.averageRating ?? 0),
  }));
}

function buildPrompt(query: string, candidates: ProductCandidate[]): string {
  return [
    'You are a helpful product recommendation assistant for PixelMart, a digital product marketplace.',
    'Select the products from the candidate list that best match what the user is looking for.',
    `User query: ${JSON.stringify(query)}`,
    'Candidate products (JSON):',
    JSON.stringify(candidates),
    'Return ONLY a JSON object with exactly this shape:',
    '{"recommendations":[{"productId":"...","reason":"..."}],"message":"..."}',
    'Rules:',
    `- Recommend at most ${MAX_PRODUCTS} products, ranked by relevance.`,
    '- Use only productId values that appear in the candidate list; never invent an ID.',
    '- Each reason must be one short sentence (at most 20 words) explaining the match.',
    '- message must be one short friendly sentence.',
    '- If no product is a good match, return an empty recommendations array and a helpful message.',
    '- Do not include markdown, code fences, or any text outside the JSON object.',
  ].join('\n');
}

async function callGemini(prompt: string): Promise<string> {
  const baseUrl = env.geminiApiBaseUrl.replace(/\/+$/, '');
  const url =
    `${baseUrl}/models/${encodeURIComponent(env.geminiModel)}:generateContent` +
    `?key=${encodeURIComponent(env.geminiApiKey)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Gemini API returned ${response.status}: ${detail.slice(0, 300)}`);
  }

  const payload = (await response.json()) as GeminiResponse;
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim();
  if (!text) throw new Error('Gemini API returned no content');
  return text;
}

function parseGeminiResult(text: string): ParsedGeminiResult {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  const parsed: unknown = JSON.parse(cleaned);

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Gemini returned an invalid JSON object');
  }

  const result = parsed as Record<string, unknown>;
  const rawRecommendations = Array.isArray(result.recommendations) ? result.recommendations : [];

  const recommendations = rawRecommendations
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      productId: String(item.productId ?? ''),
      reason: String(item.reason ?? '').trim(),
    }))
    .filter((item) => item.productId && item.reason);

  const message =
    typeof result.message === 'string' && result.message.trim()
      ? result.message.trim()
      : 'Here are a few picks based on your search.';

  return { recommendations, message };
}

async function attachProducts(
  recommendations: GeminiRecommendation[],
  candidateIds: Set<string>,
): Promise<Record<string, unknown>[]> {
  const seen = new Set<string>();
  const chosen: GeminiRecommendation[] = [];

  for (const item of recommendations) {
    if (chosen.length >= MAX_PRODUCTS) break;
    if (!candidateIds.has(item.productId) || seen.has(item.productId)) continue;
    seen.add(item.productId);
    chosen.push(item);
  }

  if (chosen.length === 0) return [];

  const docs = await Product.find({
    _id: { $in: chosen.map((item) => new Types.ObjectId(item.productId)) },
    status: 'approved',
  }).populate('category', 'name slug');

  const byId = new Map(docs.map((doc) => [String(doc._id), doc]));

  return chosen.flatMap((item) => {
    const doc = byId.get(item.productId);
    return doc ? [toProductCard(doc, item.reason)] : [];
  });
}

async function getFallback(): Promise<RecommendationResult> {
  const products = await Product.find({ status: 'approved' })
    .populate('category', 'name slug')
    .sort({ totalSales: -1, averageRating: -1, createdAt: -1 })
    .limit(MAX_PRODUCTS);

  return {
    recommendations: products.map((product) => toProductCard(product)),
    message: FALLBACK_MESSAGE,
    source: 'fallback',
  };
}

function safeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const redacted = env.geminiApiKey ? message.split(env.geminiApiKey).join('[redacted]') : message;
  return redacted.slice(0, 500);
}

export async function getRecommendations(query: string): Promise<RecommendationResult> {
  const candidates = await loadCandidates();
  if (candidates.length === 0 || !env.geminiApiKey) {
    return getFallback();
  }

  try {
    const text = await callGemini(buildPrompt(query, candidates));
    const parsed = parseGeminiResult(text);
    const recommendations = await attachProducts(
      parsed.recommendations,
      new Set(candidates.map((candidate) => candidate.productId)),
    );

    if (recommendations.length === 0) {
      return getFallback();
    }

    return { recommendations, message: parsed.message, source: 'ai' };
  } catch (error) {
    console.error('Gemini recommendation failed:', safeErrorMessage(error));
    return getFallback();
  }
}
