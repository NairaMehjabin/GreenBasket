'use client';

import React, { Suspense, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  LogOut,
  Sparkles,
  Store,
  Eye,
  Trash2,
  Edit3,
  SlidersHorizontal,
  Grid,
  Search,
  Filter,
  ArrowUpDown,
  Inbox,
  RotateCcw,
  ImagePlus,
  X,
  ZoomIn,
  Move,
  ArrowLeft,
  AlertTriangle,
  Save,
  Loader2,
  Package,
  Tag,
} from 'lucide-react';
import { authClient } from '@/lib/authClient';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);
const FALLBACK_PRODUCT_IMAGE = '/assets/logo.png';

const GROCERY_CATEGORIES = [
  { key: 'vegetables', label: 'Vegetables', emoji: '🥬' },
  { key: 'fruits', label: 'Fruits', emoji: '🍓' },
  { key: 'dairy-eggs', label: 'Dairy & Milk', emoji: '🥛' },
  { key: 'packaged-foods', label: 'Packaged Foods', emoji: '📦' },
  { key: 'bakery-bread', label: 'Bakery & Bread', emoji: '🍞' },
  { key: 'grains-staples', label: 'Grains & Staples', emoji: '🌾' },
  { key: 'snacks-confectionery', label: 'Snacks & Confectionery', emoji: '🍪' },
  { key: 'beverages', label: 'Beverages', emoji: '🧃' },
  { key: 'meat-seafood', label: 'Meat & Seafood', emoji: '🍗' },
  { key: 'oils-spices', label: 'Oils & Spices', emoji: '🫙' },
  { key: 'frozen-foods', label: 'Frozen Foods', emoji: '🧊' },
  { key: 'household-care', label: 'Household & Care', emoji: '🧼' },
] as const;

const CATEGORY_LABEL_MAP = new Map<string, string>(
  GROCERY_CATEGORIES.map((c) => [c.key, c.label])
);

interface SessionUser {
  id?: string;
  _id?: string;
  authUserId?: string;
  name?: string;
  email?: string;
  role?: string;
  image?: string | null;
  photoUrl?: string | null;
  storeName?: string;
}

interface ManagerProfileInfo {
  id?: string;
  _id?: string;
  authUserId?: string;
  name?: string;
  email?: string;
  storeName?: string;
  image?: string | null;
  photoUrl?: string | null;
  role?: string;
}

export interface ManagerProductItem {
  _id: string;
  storeId?: string;
  managerId?: string;
  ownerId?: string;
  storeName: string;
  managerName?: string;
  name: string;
  description?: string;
  category: string;
  unit: string;
  price: number;
  discountPrice?: number | null;
  stock: number;
  imageUrl: string;
  isFeatured?: boolean;
  createdAt?: string;
}

interface ImageFraming {
  zoom: number;
  offsetX: number;
  offsetY: number;
}

const DEFAULT_FRAMING: ImageFraming = { zoom: 1, offsetX: 0, offsetY: 0 };

function normalizeProductItem(raw: Record<string, unknown>): ManagerProductItem {
  const imagesArr = Array.isArray(raw.images)
    ? raw.images.map((item) => String(item).trim()).filter(Boolean)
    : [];
  const primaryImg =
    (typeof raw.imageUrl === 'string' && raw.imageUrl.trim()) ||
    (typeof raw.image === 'string' && raw.image.trim()) ||
    imagesArr[0] ||
    FALLBACK_PRODUCT_IMAGE;

  const discountVal =
    raw.discountPrice === null || raw.discountPrice === undefined || raw.discountPrice === ''
      ? null
      : Number(raw.discountPrice);

  return {
    _id: String(raw._id || raw.id || ''),
    storeId: raw.storeId ? String(raw.storeId).trim() : undefined,
    managerId: raw.managerId ? String(raw.managerId).trim() : undefined,
    ownerId: raw.ownerId ? String(raw.ownerId).trim() : undefined,
    storeName: String(raw.storeName || '').trim(),
    managerName: raw.managerName ? String(raw.managerName).trim() : undefined,
    name: String(raw.name || 'Untitled Grocery'),
    description: raw.description ? String(raw.description) : '',
    category: String(raw.category || 'packaged-foods'),
    unit: String(raw.unit || '1 kg'),
    price: Number(raw.price ?? 0),
    discountPrice:
      discountVal !== null && Number.isFinite(discountVal) && discountVal > 0
        ? discountVal
        : null,
    stock: Math.max(0, Math.floor(Number(raw.stock ?? 0))),
    imageUrl: primaryImg,
    isFeatured: Boolean(raw.isFeatured),
    createdAt: raw.createdAt ? String(raw.createdAt) : undefined,
  };
}

function getUserId(u?: SessionUser | ManagerProfileInfo | null): string {
  return String(u?.id || u?._id || '');
}

function buildDicebearAvatar(seed: string): string {
  return `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(
    seed || 'GreenBasketStore'
  )}`;
}

function cleanImageUrl(input?: string | null): string {
  if (!input) return '';
  const trimmed = String(input).trim();
  if (!trimmed || trimmed.includes('ui-avatars.com')) return '';
  return trimmed;
}

async function bakeFramedImageToDataUrl(
  src: string,
  framing: ImageFraming,
  outputSize = 400
): Promise<string | null> {
  if (framing.zoom === 1 && framing.offsetX === 0 && framing.offsetY === 0) {
    return null;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = outputSize;
        canvas.height = outputSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        const natRatio = img.naturalWidth / (img.naturalHeight || 1);
        const baseW = natRatio > 1 ? outputSize * natRatio : outputSize;
        const baseH = natRatio > 1 ? outputSize : outputSize / (natRatio || 1);

        const tx = (framing.offsetX / 100) * outputSize;
        const ty = (framing.offsetY / 100) * outputSize;

        ctx.clearRect(0, 0, outputSize, outputSize);
        ctx.save();
        ctx.translate(outputSize / 2 + tx, outputSize / 2 + ty);
        ctx.scale(framing.zoom, framing.zoom);
        ctx.drawImage(img, -baseW / 2, -baseH / 2, baseW, baseH);
        ctx.restore();

        resolve(canvas.toDataURL('image/jpeg', 0.9));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function ManagerProfileLoadingFallback() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#FFFDF5] pt-28 text-[#2b2a16]">
      <Loader2 className="h-6 w-6 animate-spin text-[#de5b2d]" />
      <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#394d22]/75 uppercase">
        Opening Store Profile...
      </p>
    </div>
  );
}

function ManagerProfileContent() {
  const router = useRouter();
  const params = useParams<{ id?: string }>();
  const { data: sessionData } = authClient.useSession();

  const [mounted, setMounted] = useState(false);
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);

  const profileId = params?.id ? decodeURIComponent(String(params.id)).trim() : getUserId(currentUser);
  const [publicManagerInfo, setPublicManagerInfo] = useState<ManagerProfileInfo | null>(null);

  const isOwner = useMemo(() => {
    if (!currentUser || !profileId) return false;
    const ids = [
      String(currentUser.id || ''),
      String(currentUser._id || ''),
      String(currentUser.authUserId || ''),
    ]
      .map((s) => s.trim())
      .filter(Boolean);
    if (ids.includes(profileId)) return true;

    const pubIds = [
      String(publicManagerInfo?.id || ''),
      String(publicManagerInfo?._id || ''),
      String(publicManagerInfo?.authUserId || ''),
    ]
      .map((s) => s.trim())
      .filter(Boolean);

    return (
      Boolean(currentUser.email && publicManagerInfo?.email) &&
      currentUser.email!.toLowerCase() === publicManagerInfo!.email!.toLowerCase() &&
      pubIds.includes(profileId)
    );
  }, [currentUser, profileId, publicManagerInfo]);

  const [formData, setFormData] = useState({
    name: '',
    storeName: '',
    photoUrl: '',
  });

  const [framing, setFraming] = useState<ImageFraming>(DEFAULT_FRAMING);
  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const [products, setProducts] = useState<ManagerProductItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const fetchedKeyRef = useRef<string | null>(null);

  const [editingProduct, setEditingProduct] = useState<ManagerProductItem | null>(null);
  const [editProductForm, setEditProductForm] = useState({
    name: '',
    category: 'packaged-foods',
    unit: '1 kg',
    price: '',
    discountPrice: '',
    stock: '0',
    description: '',
    imageUrl: '',
    isFeatured: false,
  });
  const [savingProductEdit, setSavingProductEdit] = useState(false);

  const [productToDelete, setProductToDelete] = useState<ManagerProductItem | null>(null);
  const [deletingProduct, setDeletingProduct] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [offersOnly, setOffersOnly] = useState(false);
  const [minPrice, setMinPrice] = useState<number | ''>('');
  const [maxPrice, setMaxPrice] = useState<number | ''>('');
  const [sortBy, setSortBy] = useState<'newest' | 'price-low' | 'price-high'>('newest');

  const resetEditFormToSaved = useCallback((userObj: SessionUser | null) => {
    const savedImg = cleanImageUrl(userObj?.photoUrl || userObj?.image);
    setFormData({
      name: userObj?.name || '',
      storeName: userObj?.storeName || '',
      photoUrl: savedImg,
    });
    setFraming(DEFAULT_FRAMING);
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let active = true;

    async function syncSession() {
      try {
        const res = await fetch(`${API_BASE}/api/auth/me`, {
          cache: 'no-store',
          credentials: 'include',
        });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          const fresh = data?.user;
          if (active && fresh?.email) {
            setCurrentUser(fresh);
          }
        } else if (sessionData?.user && active) {
          const u = sessionData.user as unknown as Record<string, unknown>;
          setCurrentUser({
            id: String(u.id || ''),
            name: String(u.name || ''),
            email: String(u.email || ''),
            role: String(u.role || 'customer'),
            image: typeof u.image === 'string' ? u.image : null,
          });
        }
      } catch {
        // Keep unauthenticated state
      } finally {
        if (active) setAuthLoaded(true);
      }
    }

    void syncSession();
    return () => {
      active = false;
    };
  }, [mounted, sessionData?.user]);

  useEffect(() => {
    if (!mounted || !authLoaded) return;
    if (!currentUser && !params?.id) {
      router.replace('/sign-in');
      return;
    }
    if (currentUser && isOwner) {
      resetEditFormToSaved(currentUser);
    }
  }, [mounted, authLoaded, currentUser, isOwner, params?.id, router, resetEditFormToSaved]);

  const fetchManagerAndProducts = useCallback(
    async (signal?: AbortSignal, force = false) => {
      if (!mounted || !authLoaded) return;
      if (!profileId) {
        setProducts([]);
        setLoadingProducts(false);
        return;
      }

      const fetchKey = `${profileId}:${currentUser?.email || 'anon'}`;
      if (!force && fetchedKeyRef.current === fetchKey) {
        setLoadingProducts(false);
        return;
      }

      fetchedKeyRef.current = fetchKey;
      setLoadingProducts(true);

      try {
        let resolvedInfo: ManagerProfileInfo | null = null;

        const userRes = await fetch(
          `${API_BASE}/api/auth/user/${encodeURIComponent(profileId)}`,
          { credentials: 'include', signal }
        );
        if (userRes.ok) {
          const userData = await userRes.json().catch(() => null);
          if (userData?.user) {
            resolvedInfo = userData.user as ManagerProfileInfo;
          }
        }

        if (!resolvedInfo) {
          const byStoreRes = await fetch(
            `${API_BASE}/api/auth/manager-by-store?storeName=${encodeURIComponent(profileId)}`,
            { credentials: 'include', signal }
          );
          if (byStoreRes.ok) {
            const storeData = await byStoreRes.json().catch(() => null);
            if (storeData?.user) {
              resolvedInfo = storeData.user as ManagerProfileInfo;
            }
          }
        }

        if (!signal?.aborted) {
          setPublicManagerInfo(resolvedInfo);
        }

        const ownerCheck =
          Boolean(currentUser) &&
          ([currentUser?.id, currentUser?._id, currentUser?.authUserId]
            .map((v) => String(v || '').trim())
            .filter(Boolean)
            .includes(profileId) ||
            (Boolean(currentUser?.email && resolvedInfo?.email) &&
              currentUser!.email!.toLowerCase() === resolvedInfo!.email!.toLowerCase()));

        const storeTarget = (
          (ownerCheck ? currentUser?.storeName : resolvedInfo?.storeName) || ''
        ).trim();

        const managerTargetId = String(
          resolvedInfo?.id ||
            resolvedInfo?._id ||
            resolvedInfo?.authUserId ||
            (!ownerCheck ? profileId : '')
        ).trim();

        const queryParts = ['limit=200', 'sort=newest'];
        if (storeTarget) {
          queryParts.push(`storeName=${encodeURIComponent(storeTarget)}`);
        } else if (managerTargetId) {
          queryParts.push(`managerId=${encodeURIComponent(managerTargetId)}`);
        }

        const prodRes = await fetch(`${API_BASE}/api/products?${queryParts.join('&')}`, {
          cache: 'no-store',
          signal,
        });

        if (prodRes.ok) {
          const data = await prodRes.json().catch(() => null);
          const rawList: Record<string, unknown>[] = Array.isArray(data?.products)
            ? data.products
            : [];
          const normalized = rawList
            .map(normalizeProductItem)
            .filter((p) => Boolean(p._id));

          const targetStoreLower = storeTarget.toLowerCase();
          const allowedManagerIds = new Set(
            [
              resolvedInfo?.id,
              resolvedInfo?._id,
              resolvedInfo?.authUserId,
              ownerCheck ? currentUser?.id : '',
              ownerCheck ? currentUser?._id : '',
              ownerCheck ? currentUser?.authUserId : '',
              managerTargetId,
            ]
              .map((v) => String(v || '').trim())
              .filter(Boolean)
          );

          const strictScopedProducts = normalized.filter((item) => {
            if (targetStoreLower) {
              return item.storeName.trim().toLowerCase() === targetStoreLower;
            }
            if (allowedManagerIds.size > 0) {
              return (
                (item.managerId && allowedManagerIds.has(item.managerId)) ||
                (item.ownerId && allowedManagerIds.has(item.ownerId)) ||
                (item.storeId && allowedManagerIds.has(item.storeId))
              );
            }
            return false;
          });

          if (!signal?.aborted) {
            setProducts(strictScopedProducts);
          }
        } else if (!signal?.aborted) {
          setProducts([]);
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          toast.error('Could not load store products.');
          if (!signal?.aborted) setProducts([]);
        }
      } finally {
        if (!signal?.aborted) setLoadingProducts(false);
      }
    },
    [mounted, authLoaded, profileId, currentUser]
  );

  useEffect(() => {
    if (!mounted || !authLoaded) return;
    const controller = new AbortController();
    void fetchManagerAndProducts(controller.signal);
    return () => controller.abort();
  }, [mounted, authLoaded, fetchManagerAndProducts]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
      await authClient.signOut();
    } finally {
      window.dispatchEvent(new Event('greenbasket-auth-changed'));
      router.replace('/sign-in');
      router.refresh();
    }
  };

  const categories = useMemo(() => {
    const keys = new Set<string>(GROCERY_CATEGORIES.map((c) => c.key));
    for (const p of products) {
      if (p.category) keys.add(p.category);
    }
    return ['all', ...Array.from(keys)];
  }, [products]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'all' ||
    inStockOnly ||
    offersOnly ||
    minPrice !== '' ||
    maxPrice !== '';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setInStockOnly(false);
    setOffersOnly(false);
    setMinPrice('');
    setMaxPrice('');
    setSortBy('newest');
  };

  const filteredAndSortedProducts = useMemo(() => {
    const parsedMin =
      minPrice === '' || Number.isNaN(Number(minPrice)) ? null : Number(minPrice);
    const parsedMax =
      maxPrice === '' || Number.isNaN(Number(maxPrice)) ? null : Number(maxPrice);

    return products
      .filter((item) => {
        if (selectedCategory !== 'all' && item.category !== selectedCategory) {
          return false;
        }
        if (inStockOnly && item.stock <= 0) return false;
        if (
          offersOnly &&
          !(
            typeof item.discountPrice === 'number' &&
            item.discountPrice > 0 &&
            item.discountPrice < item.price
          )
        ) {
          return false;
        }

        const q = searchQuery.trim().toLowerCase();
        if (q) {
          const catLabel = (CATEGORY_LABEL_MAP.get(item.category) || '').toLowerCase();
          const match =
            item.name.toLowerCase().includes(q) ||
            item.storeName.toLowerCase().includes(q) ||
            catLabel.includes(q) ||
            (item.description || '').toLowerCase().includes(q);
          if (!match) return false;
        }

        const effPrice =
          typeof item.discountPrice === 'number' &&
          item.discountPrice > 0 &&
          item.discountPrice < item.price
            ? item.discountPrice
            : item.price;

        if (parsedMin !== null && effPrice < parsedMin) return false;
        if (parsedMax !== null && effPrice > parsedMax) return false;
        return true;
      })
      .sort((a, b) => {
        const effA =
          typeof a.discountPrice === 'number' && a.discountPrice > 0 && a.discountPrice < a.price
            ? a.discountPrice
            : a.price;
        const effB =
          typeof b.discountPrice === 'number' && b.discountPrice > 0 && b.discountPrice < b.price
            ? b.discountPrice
            : b.price;
        if (sortBy === 'price-low') return effA - effB;
        if (sortBy === 'price-high') return effB - effA;
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });
  }, [
    products,
    selectedCategory,
    inStockOnly,
    offersOnly,
    searchQuery,
    minPrice,
    maxPrice,
    sortBy,
  ]);

  if (!mounted || !authLoaded) {
    return <ManagerProfileLoadingFallback />;
  }

  const activeSource = isOwner ? currentUser : publicManagerInfo;
  const displayStoreName =
    (activeSource?.storeName || '').trim() ||
    (isOwner ? (products[0]?.storeName || '').trim() : '') ||
    'GreenBasket Store';
  const displayManagerName =
    (activeSource?.name || '').trim() ||
    (products[0]?.managerName || '').trim() ||
    'Store Manager';

  const resolveAvatar = () => {
    const candidate = isOwner
      ? cleanImageUrl(formData.photoUrl) ||
        cleanImageUrl(currentUser?.photoUrl) ||
        cleanImageUrl(currentUser?.image)
      : cleanImageUrl(publicManagerInfo?.photoUrl) ||
        cleanImageUrl(publicManagerInfo?.image);

    if (candidate) return candidate;
    return buildDicebearAvatar(displayManagerName || displayStoreName);
  };

  const displayAvatar = resolveAvatar();
  const displayRole = String(activeSource?.role || 'manager').toUpperCase();

  const normalizedSavedImg = cleanImageUrl(currentUser?.photoUrl || currentUser?.image);
  const isFramingAdjusted =
    framing.zoom !== 1 || framing.offsetX !== 0 || framing.offsetY !== 0;

  const isFormChanged =
    formData.name.trim() !== (currentUser?.name || '') ||
    formData.storeName.trim() !== (currentUser?.storeName || '') ||
    formData.photoUrl.trim() !== normalizedSavedImg ||
    isFramingAdjusted;

  const framingStyle: React.CSSProperties | undefined =
    isOwner && isEditing
      ? {
          transform: `translate(${framing.offsetX}%, ${framing.offsetY}%) scale(${framing.zoom})`,
          transformOrigin: 'center center',
        }
      : undefined;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: framing.offsetX,
      origY: framing.offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.dragging) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const deltaPctX = ((e.clientX - dragStateRef.current.startX) / (rect.width || 1)) * 100;
    const deltaPctY = ((e.clientY - dragStateRef.current.startY) / (rect.height || 1)) * 100;
    setFraming((prev) => ({
      ...prev,
      offsetX: Math.max(-45, Math.min(45, Math.round(dragStateRef.current.origX + deltaPctX))),
      offsetY: Math.max(-45, Math.min(45, Math.round(dragStateRef.current.origY + deltaPctY))),
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.dragging) return;
    dragStateRef.current.dragging = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormChanged || updating || !isOwner || !currentUser) return;

    if (!formData.name.trim()) {
      toast.error('Please enter your name.');
      return;
    }

    try {
      setUpdating(true);
      let finalPhotoUrl = formData.photoUrl.trim();
      if (finalPhotoUrl && isFramingAdjusted) {
        const baked = await bakeFramedImageToDataUrl(finalPhotoUrl, framing);
        if (baked) finalPhotoUrl = baked;
      }

      const res = await fetch(`${API_BASE}/api/auth/update-profile`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name.trim(),
          storeName: formData.storeName.trim(),
          photoUrl: finalPhotoUrl,
          image: finalPhotoUrl,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success === false) {
        toast.error(data?.message || 'Failed to update profile.');
        return;
      }

      const returnedPhoto = String(data?.user?.photoUrl || finalPhotoUrl || '');
      setCurrentUser((prev) => ({
        ...prev,
        ...(data?.user || {}),
        name: formData.name.trim(),
        storeName: formData.storeName.trim(),
        photoUrl: returnedPhoto,
        image: returnedPhoto,
      }));
      setFraming(DEFAULT_FRAMING);
      setIsEditing(false);
      toast.success('Store profile updated!');
      fetchedKeyRef.current = null;
      void fetchManagerAndProducts(undefined, true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setUpdating(false);
    }
  };

  const openEditProductModal = (prod: ManagerProductItem) => {
    if (!isOwner) return;
    setEditingProduct(prod);
    setEditProductForm({
      name: prod.name,
      category: prod.category || 'packaged-foods',
      unit: prod.unit || '1 kg',
      price: String(prod.price ?? ''),
      discountPrice: prod.discountPrice ? String(prod.discountPrice) : '',
      stock: String(prod.stock ?? 0),
      description: prod.description || '',
      imageUrl: prod.imageUrl || '',
      isFeatured: Boolean(prod.isFeatured),
    });
  };

  const handleSaveProductEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !editingProduct || savingProductEdit) return;

    const cleanName = editProductForm.name.trim();
    const numericPrice = Number(editProductForm.price);
    const numericStock = Math.max(0, Math.floor(Number(editProductForm.stock || 0)));
    const discountRaw = editProductForm.discountPrice.trim();
    const numericDiscount = discountRaw === '' ? null : Number(discountRaw);

    if (!cleanName || !Number.isFinite(numericPrice) || numericPrice < 0) {
      toast.error('Please enter a valid name and price.');
      return;
    }

    try {
      setSavingProductEdit(true);
      const resolvedImg = editProductForm.imageUrl.trim() || editingProduct.imageUrl;

      const res = await fetch(
        `${API_BASE}/api/products/${encodeURIComponent(editingProduct._id)}`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            category: editProductForm.category,
            unit: editProductForm.unit.trim() || '1 kg',
            price: numericPrice,
            discountPrice: numericDiscount,
            stock: numericStock,
            description: editProductForm.description.trim(),
            imageUrl: resolvedImg,
            isFeatured: editProductForm.isFeatured,
          }),
        }
      );

      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success === false) {
        toast.error(data?.message || 'Failed to update product.');
        return;
      }

      setProducts((prev) =>
        prev.map((item) =>
          item._id === editingProduct._id
            ? {
                ...item,
                name: cleanName,
                category: editProductForm.category,
                unit: editProductForm.unit.trim() || '1 kg',
                price: numericPrice,
                discountPrice:
                  numericDiscount && numericDiscount > 0 ? numericDiscount : null,
                stock: numericStock,
                description: editProductForm.description.trim(),
                imageUrl: resolvedImg,
                isFeatured: editProductForm.isFeatured,
              }
            : item
        )
      );
      setEditingProduct(null);
      toast.success('Product updated!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update product.');
    } finally {
      setSavingProductEdit(false);
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!isOwner || !productToDelete || deletingProduct) return;
    try {
      setDeletingProduct(true);
      const res = await fetch(
        `${API_BASE}/api/products/${encodeURIComponent(productToDelete._id)}`,
        { method: 'DELETE', credentials: 'include' }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success === false) {
        toast.error(data?.message || 'Failed to delete product.');
        return;
      }
      const deletedId = productToDelete._id;
      setProducts((prev) => prev.filter((p) => p._id !== deletedId));
      setProductToDelete(null);
      toast.success('Product removed.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete product.');
    } finally {
      setDeletingProduct(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-x-clip bg-[#FFFDF5] px-4 pt-36 pb-16 text-[#2b2a16] sm:px-6 sm:pt-40 lg:px-8">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          style={{
            backgroundImage: 'radial-gradient(rgba(57, 77, 34, 0.14) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
          className="absolute inset-0"
        />
        <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#eef3e2]/80 blur-3xl" />
        <div className="absolute right-[-80px] bottom-12 h-96 w-96 rounded-full bg-[#de5b2d]/10 blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <motion.aside
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-5 lg:sticky lg:top-40 lg:col-span-4"
        >
          <div className="rounded-[2rem] border-[2.5px] border-[#394d22] bg-[#eef3e2] p-6 shadow-[6px_6px_0px_0px_#394d22]">
            <div className="flex flex-col items-center space-y-3.5 text-center">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#394d22] bg-[#FFFDF5] shadow-[3px_3px_0px_0px_#394d22]">
                <img
                  src={displayAvatar}
                  alt={displayStoreName}
                  style={framingStyle}
                  className="h-full w-full object-cover transition-transform duration-150"
                  onError={(e) => {
                    e.currentTarget.src = buildDicebearAvatar(displayManagerName || displayStoreName);
                  }}
                />
              </div>
              <span className="inline-block rounded-full border border-[#394d22]/25 bg-[#FFFDF5] px-3 py-0.5 font-mono text-[10px] font-black tracking-wider text-[#556B2F] uppercase">
                {displayRole}
              </span>

              <div className="w-full space-y-1">
                <h1 className="text-2xl font-black tracking-tight text-[#2b2a16]">
                  {displayStoreName}
                </h1>
                <p className="text-xs font-semibold text-[#2b2a16]/75">
                  Managed by {displayManagerName}
                </p>
                {isOwner && currentUser?.email && (
                  <p className="pt-0.5 font-mono text-[11px] break-all text-[#2b2a16]/60 select-all">
                    {currentUser.email}
                  </p>
                )}
                <p className="pt-1 font-mono text-[10px] font-bold tracking-[0.18em] text-[#556B2F] uppercase">
                  {isOwner ? 'Owner Store View' : 'Public Store Showcase'}
                </p>
              </div>

              {isOwner && (
                <div className="flex w-full flex-col gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (isEditing) {
                        resetEditFormToSaved(currentUser);
                        setIsEditing(false);
                      } else {
                        setIsEditing(true);
                      }
                    }}
                    className="w-full cursor-pointer rounded-2xl border-2 border-[#394d22] bg-[#FFFDF5] px-4 py-2.5 font-mono text-xs font-black tracking-wider text-[#394d22] uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
                  >
                    {isEditing ? 'Exit Edit Mode' : 'Configure Store Profile'}
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push('/dashboard/manager')}
                    className="w-full cursor-pointer rounded-2xl bg-[#556B2F] px-4 py-2.5 font-mono text-xs font-black tracking-wider text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d]"
                  >
                    Manager Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-[#9b2c2c]/30 bg-[#fef2f2] px-4 py-2.5 font-mono text-xs font-black tracking-wider text-[#9b2c2c] uppercase transition hover:bg-[#9b2c2c] hover:text-[#FFFDF5] disabled:opacity-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{loggingOut ? 'Signing Out...' : 'Sign Out'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <AnimatePresence>
            {isOwner && isEditing && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden rounded-[2rem] border-[2.5px] border-[#394d22] bg-[#FFFDF5] p-5 shadow-[6px_6px_0px_0px_#394d22]"
              >
                <div className="mb-4 flex items-center justify-between gap-2 border-b border-dashed border-[#394d22]/25 pb-3">
                  <h3 className="flex items-center gap-2 font-mono text-xs font-black tracking-wider text-[#394d22] uppercase">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#de5b2d]" />
                    <span>Store Profile Parameters</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      resetEditFormToSaved(currentUser);
                      setIsEditing(false);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#394d22]/25 bg-[#eef3e2] px-2.5 py-1 font-mono text-[10px] font-bold text-[#394d22] uppercase"
                  >
                    <ArrowLeft className="h-3 w-3 text-[#de5b2d]" />
                    <span>Exit</span>
                  </button>
                </div>

                <form noValidate onSubmit={handleUpdateProfile} className="space-y-4">
                  <div className="space-y-3 rounded-2xl border-2 border-[#394d22]/20 bg-[#eef3e2]/65 p-3.5">
                    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                      <div
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerUp}
                        title="Drag to pan image"
                        className="relative h-20 w-20 shrink-0 cursor-grab touch-none overflow-hidden rounded-2xl border-2 border-[#394d22] bg-[#FFFDF5] active:cursor-grabbing"
                      >
                        <img
                          src={displayAvatar}
                          alt="Framing preview"
                          draggable={false}
                          style={{
                            transform: `translate(${framing.offsetX}%, ${framing.offsetY}%) scale(${framing.zoom})`,
                            transformOrigin: 'center center',
                          }}
                          className="h-full w-full object-cover select-none"
                        />
                      </div>

                      <div className="w-full min-w-0 flex-1 space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="flex items-center gap-1 font-mono text-[10px] font-black text-[#394d22] uppercase">
                            <ImagePlus className="h-3 w-3 text-[#de5b2d]" />
                            <span>Store Photo URL</span>
                          </label>
                          {formData.photoUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setFormData((p) => ({ ...p, photoUrl: '' }));
                                setFraming(DEFAULT_FRAMING);
                              }}
                              className="inline-flex cursor-pointer items-center gap-0.5 font-mono text-[10px] font-bold text-[#9b2c2c]"
                            >
                              <X className="h-3 w-3" />
                              Clear
                            </button>
                          )}
                        </div>
                        <input
                          type="url"
                          value={formData.photoUrl}
                          onChange={(e) => setFormData({ ...formData, photoUrl: e.target.value })}
                          placeholder="https://example.com/store.jpg"
                          className="w-full rounded-xl border-2 border-[#394d22]/25 bg-[#FFFDF5] px-3 py-2 text-xs font-semibold outline-none focus:border-[#556B2F]"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setFraming(DEFAULT_FRAMING);
                              setFormData((p) => ({
                                ...p,
                                photoUrl: buildDicebearAvatar(
                                  `${p.storeName || p.name || 'Store'}-${Date.now().toString().slice(-3)}`
                                ),
                              }));
                            }}
                            className="cursor-pointer rounded-lg border border-[#394d22]/25 bg-[#FFFDF5] px-2.5 py-1 font-mono text-[10px] font-bold text-[#394d22] uppercase"
                          >
                            New Avatar
                          </button>
                          {isFramingAdjusted && (
                            <button
                              type="button"
                              onClick={() => setFraming(DEFAULT_FRAMING)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#394d22]/25 bg-[#FFFDF5] px-2.5 py-1 font-mono text-[10px] font-bold text-[#9b2c2c] uppercase"
                            >
                              <RotateCcw className="h-2.5 w-2.5" />
                              Reset Crop
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-dashed border-[#394d22]/20 pt-2.5">
                      <div>
                        <div className="flex justify-between font-mono text-[10px] font-bold uppercase">
                          <span className="inline-flex items-center gap-1">
                            <ZoomIn className="h-3 w-3 text-[#556B2F]" /> Zoom
                          </span>
                          <span>{framing.zoom.toFixed(2)}x</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={2.5}
                          step={0.05}
                          value={framing.zoom}
                          onChange={(e) =>
                            setFraming((p) => ({ ...p, zoom: Number(e.target.value) }))
                          }
                          className="w-full cursor-pointer accent-[#556B2F]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between font-mono text-[10px] font-bold uppercase">
                            <span className="inline-flex items-center gap-1">
                              <Move className="h-3 w-3" /> X
                            </span>
                            <span>{framing.offsetX}%</span>
                          </div>
                          <input
                            type="range"
                            min={-45}
                            max={45}
                            step={1}
                            value={framing.offsetX}
                            onChange={(e) =>
                              setFraming((p) => ({ ...p, offsetX: Number(e.target.value) }))
                            }
                            className="w-full cursor-pointer accent-[#394d22]"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between font-mono text-[10px] font-bold uppercase">
                            <span className="inline-flex items-center gap-1">
                              <Move className="h-3 w-3" /> Y
                            </span>
                            <span>{framing.offsetY}%</span>
                          </div>
                          <input
                            type="range"
                            min={-45}
                            max={45}
                            step={1}
                            value={framing.offsetY}
                            onChange={(e) =>
                              setFraming((p) => ({ ...p, offsetY: Number(e.target.value) }))
                            }
                            className="w-full cursor-pointer accent-[#394d22]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-mono text-[10px] font-black text-[#394d22] uppercase">
                      Manager Name
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full rounded-xl border-2 border-[#394d22]/25 bg-[#FFFDF5] p-2.5 text-xs font-semibold outline-none focus:border-[#556B2F]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-mono text-[10px] font-black text-[#394d22] uppercase">
                      Store Name
                    </label>
                    <input
                      type="text"
                      value={formData.storeName}
                      onChange={(e) => setFormData({ ...formData, storeName: e.target.value })}
                      placeholder="e.g., GreenBasket Gulshan"
                      className="w-full rounded-xl border-2 border-[#394d22]/25 bg-[#FFFDF5] p-2.5 text-xs font-semibold outline-none focus:border-[#556B2F]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!isFormChanged || updating}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#556B2F] py-3 font-mono text-xs font-black tracking-wider text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d] disabled:opacity-50"
                  >
                    <Store className="h-3.5 w-3.5" />
                    <span>{updating ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.aside>

        <section className="flex max-h-[78vh] flex-col overflow-hidden rounded-[2rem] border-[2.5px] border-[#394d22] bg-[#FFFDF5] p-5 shadow-[6px_6px_0px_0px_#394d22] lg:col-span-8 lg:max-h-[calc(100vh-11rem)]">
          <div className="flex shrink-0 flex-col justify-between gap-3 border-b-2 border-dashed border-[#394d22]/20 pb-4 md:flex-row md:items-center">
            <div className="flex flex-wrap items-center gap-2">
              <Grid className="h-4 w-4 text-[#556B2F]" />
              <h2 className="font-mono text-xs font-black tracking-[0.18em] text-[#394d22] uppercase">
                {displayStoreName} Catalog
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#394d22]/25 bg-[#eef3e2] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#556B2F]">
                <Sparkles className="h-3 w-3 text-[#de5b2d]" />
                {products.length} Listed
              </span>
            </div>

            <div className="relative w-full md:w-64">
              <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#556B2F]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search item, category, notes..."
                className="w-full rounded-2xl border-2 border-[#394d22]/25 bg-[#eef3e2]/60 py-2 pr-3 pl-9 text-xs font-semibold outline-none focus:border-[#556B2F] focus:bg-[#FFFDF5]"
              />
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-3 border-b border-dashed border-[#394d22]/20 py-3.5">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <Filter className="mr-1 h-3.5 w-3.5 shrink-0 text-[#de5b2d]" />
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 cursor-pointer rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase transition ${
                    selectedCategory === cat
                      ? 'bg-[#556B2F] text-[#FFFDF5]'
                      : 'border border-[#394d22]/20 bg-[#eef3e2]/70 text-[#394d22] hover:border-[#556B2F]'
                  }`}
                >
                  {cat === 'all' ? 'All' : CATEGORY_LABEL_MAP.get(cat) || cat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOffersOnly((p) => !p)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border-2 px-2.5 py-1 font-mono text-[10px] font-black uppercase ${
                    offersOnly
                      ? 'border-[#de5b2d] bg-[#de5b2d] text-[#FFFDF5]'
                      : 'border-[#394d22]/25 bg-[#FFFDF5] text-[#394d22]'
                  }`}
                >
                  <Tag className="h-3 w-3" /> Offers
                </button>
                <button
                  type="button"
                  onClick={() => setInStockOnly((p) => !p)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border-2 px-2.5 py-1 font-mono text-[10px] font-black uppercase ${
                    inStockOnly
                      ? 'border-[#394d22] bg-[#556B2F] text-[#FFFDF5]'
                      : 'border-[#394d22]/25 bg-[#FFFDF5] text-[#394d22]'
                  }`}
                >
                  <Package className="h-3 w-3" /> In Stock
                </button>
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="Min ৳"
                  className="w-20 rounded-xl border-2 border-[#394d22]/25 bg-[#FFFDF5] px-2 py-1 font-mono text-[11px] font-bold outline-none"
                />
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="Max ৳"
                  className="w-20 rounded-xl border-2 border-[#394d22]/25 bg-[#FFFDF5] px-2 py-1 font-mono text-[11px] font-bold outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <ArrowUpDown className="h-3.5 w-3.5 text-[#556B2F]" />
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'newest' | 'price-low' | 'price-high')
                  }
                  className="cursor-pointer rounded-xl border-2 border-[#394d22]/25 bg-[#FFFDF5] px-2.5 py-1 font-mono text-[10px] font-bold uppercase outline-none"
                >
                  <option value="newest">Newest</option>
                  <option value="price-low">Price: Low → High</option>
                  <option value="price-high">Price: High → Low</option>
                </select>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#9b2c2c]/30 bg-[#fef2f2] px-2.5 py-1 font-mono text-[10px] font-bold text-[#9b2c2c] uppercase"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
            {loadingProducts ? (
              <div className="flex items-center justify-center gap-2 py-20 font-mono text-xs font-bold text-[#394d22]/70">
                <Loader2 className="h-4 w-4 animate-spin text-[#de5b2d]" />
                Loading store products...
              </div>
            ) : filteredAndSortedProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#394d22]/30 bg-[#eef3e2]/65 p-12 text-center">
                <Inbox className="mb-2 h-6 w-6 text-[#556B2F]" />
                <p className="font-mono text-xs font-bold text-[#394d22] uppercase">
                  {hasActiveFilters
                    ? 'No products match your filters.'
                    : 'No products listed for this store yet.'}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-3 cursor-pointer rounded-full bg-[#556B2F] px-4 py-1.5 font-mono text-[10px] font-bold text-[#FFFDF5] uppercase"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 pb-3 md:grid-cols-2">
                <AnimatePresence mode="popLayout">
                  {filteredAndSortedProducts.map((prod) => {
                    const effPrice =
                      typeof prod.discountPrice === 'number' &&
                      prod.discountPrice > 0 &&
                      prod.discountPrice < prod.price
                        ? prod.discountPrice
                        : prod.price;
                    const catLabel = CATEGORY_LABEL_MAP.get(prod.category) || prod.category;

                    return (
                      <motion.article
                        key={prod._id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        className="group flex flex-col overflow-hidden rounded-2xl border-2 border-[#394d22]/20 bg-[#FFFDF5] shadow-xs transition hover:border-[#394d22]"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#394d22]/15 bg-[#eef3e2]">
                          <img
                            src={prod.imageUrl || FALLBACK_PRODUCT_IMAGE}
                            alt={prod.name}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                            }}
                          />
                          <span className="absolute top-2.5 left-2.5 rounded-full border border-[#394d22]/25 bg-[#FFFDF5]/95 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#394d22] uppercase">
                            {catLabel}
                          </span>
                          <span
                            className={`absolute top-2.5 right-2.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                              prod.stock > 0
                                ? 'bg-[#eef3e2]/95 text-[#394d22]'
                                : 'bg-[#fef2f2]/95 text-[#9b2c2c]'
                            }`}
                          >
                            {prod.stock > 0 ? `${prod.stock} left` : 'Out'}
                          </span>
                        </div>

                        <div className="flex flex-1 flex-col gap-2.5 p-4">
                          <div>
                            <p className="font-mono text-[10px] font-bold text-[#556B2F] uppercase">
                              {prod.storeName || displayStoreName}
                            </p>
                            <h3 className="mt-0.5 line-clamp-1 text-base font-black text-[#2b2a16]">
                              {prod.name}
                            </h3>
                            <div className="mt-1 flex items-baseline gap-2 font-mono">
                              <span className="text-sm font-black text-[#de5b2d]">
                                ৳{effPrice.toLocaleString('en-BD')}
                              </span>
                              {effPrice < prod.price && (
                                <span className="text-xs text-[#2b2a16]/50 line-through">
                                  ৳{prod.price.toLocaleString('en-BD')}
                                </span>
                              )}
                              <span className="text-[11px] text-[#2b2a16]/65">/ {prod.unit}</span>
                            </div>
                            {prod.description && (
                              <p className="mt-1.5 line-clamp-2 text-xs text-[#2b2a16]/75">
                                {prod.description}
                              </p>
                            )}
                          </div>

                          <div className="mt-auto space-y-2 border-t border-dashed border-[#394d22]/15 pt-3">
                            <Link
                              href={`/products/${encodeURIComponent(prod._id)}`}
                              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#556B2F] py-2 font-mono text-[10px] font-black tracking-wider text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Inspect Product
                            </Link>
                            {isOwner && (
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditProductModal(prod)}
                                  className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#394d22]/25 bg-[#eef3e2] py-1.5 font-mono text-[10px] font-bold text-[#394d22] uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
                                >
                                  <Edit3 className="h-3 w-3" /> Modify
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setProductToDelete(prod)}
                                  className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#9b2c2c]/30 bg-[#fef2f2] py-1.5 font-mono text-[10px] font-bold text-[#9b2c2c] uppercase transition hover:bg-[#9b2c2c] hover:text-[#FFFDF5]"
                                >
                                  <Trash2 className="h-3 w-3" /> Remove
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        </section>
      </div>

      <AnimatePresence>
        {isOwner && editingProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !savingProductEdit && setEditingProduct(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#2b2a16]/50 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[2rem] border-[2.5px] border-[#394d22] bg-[#FFFDF5] p-6 shadow-[7px_7px_0px_0px_#394d22]"
            >
              <div className="mb-4 flex items-center justify-between border-b border-dashed border-[#394d22]/25 pb-3">
                <div>
                  <span className="font-mono text-[10px] font-black text-[#556B2F] uppercase">
                    Update Listing
                  </span>
                  <h3 className="text-xl font-black text-[#2b2a16]">Modify Product</h3>
                </div>
                <button
                  type="button"
                  disabled={savingProductEdit}
                  onClick={() => setEditingProduct(null)}
                  className="cursor-pointer rounded-xl border border-[#394d22]/25 bg-[#eef3e2] p-2"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveProductEdit} className="space-y-3.5">
                <input
                  type="text"
                  value={editProductForm.name}
                  onChange={(e) => setEditProductForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Product name"
                  required
                  className="w-full rounded-xl border-2 border-[#394d22]/25 bg-[#eef3e2]/50 px-3.5 py-2 text-xs font-semibold outline-none focus:border-[#556B2F] focus:bg-[#FFFDF5]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={editProductForm.category}
                    onChange={(e) =>
                      setEditProductForm((p) => ({ ...p, category: e.target.value }))
                    }
                    className="rounded-xl border-2 border-[#394d22]/25 bg-[#eef3e2]/50 px-3 py-2 font-mono text-xs font-bold outline-none"
                  >
                    {GROCERY_CATEGORIES.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={editProductForm.unit}
                    onChange={(e) => setEditProductForm((p) => ({ ...p, unit: e.target.value }))}
                    placeholder="Unit (e.g., 1 kg)"
                    className="rounded-xl border-2 border-[#394d22]/25 bg-[#eef3e2]/50 px-3 py-2 text-xs font-semibold outline-none"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <input
                    type="number"
                    min={0}
                    value={editProductForm.price}
                    onChange={(e) => setEditProductForm((p) => ({ ...p, price: e.target.value }))}
                    placeholder="Price ৳"
                    required
                    className="rounded-xl border-2 border-[#394d22]/25 bg-[#eef3e2]/50 px-3 py-2 font-mono text-xs font-bold outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    value={editProductForm.discountPrice}
                    onChange={(e) =>
                      setEditProductForm((p) => ({ ...p, discountPrice: e.target.value }))
                    }
                    placeholder="Offer ৳"
                    className="rounded-xl border-2 border-[#394d22]/25 bg-[#eef3e2]/50 px-3 py-2 font-mono text-xs font-bold outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    value={editProductForm.stock}
                    onChange={(e) => setEditProductForm((p) => ({ ...p, stock: e.target.value }))}
                    placeholder="Stock"
                    required
                    className="rounded-xl border-2 border-[#394d22]/25 bg-[#eef3e2]/50 px-3 py-2 font-mono text-xs font-bold outline-none"
                  />
                </div>
                <input
                  type="url"
                  value={editProductForm.imageUrl}
                  onChange={(e) => setEditProductForm((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="Image URL"
                  className="w-full rounded-xl border-2 border-[#394d22]/25 bg-[#eef3e2]/50 px-3.5 py-2 text-xs font-semibold outline-none"
                />
                <textarea
                  rows={3}
                  value={editProductForm.description}
                  onChange={(e) =>
                    setEditProductForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Description"
                  className="w-full rounded-xl border-2 border-[#394d22]/25 bg-[#eef3e2]/50 px-3.5 py-2 text-xs font-semibold outline-none"
                />
                <label className="flex cursor-pointer items-center gap-2 font-mono text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={editProductForm.isFeatured}
                    onChange={(e) =>
                      setEditProductForm((p) => ({ ...p, isFeatured: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#556B2F]"
                  />
                  Featured on GreenBasket
                </label>

                <div className="flex justify-end gap-2 border-t border-dashed border-[#394d22]/20 pt-3">
                  <button
                    type="button"
                    disabled={savingProductEdit}
                    onClick={() => setEditingProduct(null)}
                    className="cursor-pointer rounded-xl border border-[#394d22]/25 px-4 py-2 font-mono text-xs font-bold uppercase"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProductEdit}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#556B2F] px-5 py-2 font-mono text-xs font-black text-[#FFFDF5] uppercase hover:bg-[#de5b2d] disabled:opacity-60"
                  >
                    {savingProductEdit ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    {savingProductEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOwner && productToDelete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !deletingProduct && setProductToDelete(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#2b2a16]/50 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-[2rem] border-[2.5px] border-[#394d22] bg-[#FFFDF5] p-6 shadow-[7px_7px_0px_0px_#394d22]"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#9b2c2c]/30 bg-[#fef2f2] text-[#9b2c2c]">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-xl font-black">Delete Product?</h3>
                  <p className="mt-1 text-xs text-[#2b2a16]/75">
                    Remove <strong>&ldquo;{productToDelete.name}&rdquo;</strong> from{' '}
                    <strong>{productToDelete.storeName}</strong> permanently?
                  </p>
                </div>
              </div>
              <div className="mt-5 flex justify-end gap-2 border-t border-dashed border-[#394d22]/20 pt-4">
                <button
                  type="button"
                  disabled={deletingProduct}
                  onClick={() => setProductToDelete(null)}
                  className="cursor-pointer rounded-xl border border-[#394d22]/25 px-4 py-2 font-mono text-xs font-bold uppercase"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingProduct}
                  onClick={handleConfirmDeleteProduct}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9b2c2c] px-4 py-2 font-mono text-xs font-black text-[#FFFDF5] uppercase hover:bg-[#de5b2d] disabled:opacity-60"
                >
                  {deletingProduct ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  {deletingProduct ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

export default function ManagerProfilePage() {
  return (
    <Suspense fallback={<ManagerProfileLoadingFallback />}>
      <ManagerProfileContent />
    </Suspense>
  );
}