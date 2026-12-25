'use client';

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion';
import {
  Sparkles,
  Trash2,
  Download,
  Upload,
  Image as ImageIcon,
  ShoppingBasket,
  Flower2,
  Undo2,
  Redo2,
  RotateCcw,
  RotateCw,
  History,
  Layers,
  ChevronUp,
  ChevronDown,
  X,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import toast from 'react-hot-toast';

type StudioTab = 'background' | 'groceries' | 'decorations';

interface StickerAsset {
  id: string;
  url: string;
  label: string;
  defaultScale: number;
}

const STICKER_ASSETS: Record<StudioTab, StickerAsset[]> = {
  background: [
    { id: 'bg-grid', url: '/assets/grid.png', label: 'Paper Grid', defaultScale: 1.0 },
    { id: 'bg-polka', url: '/assets/polka.png', label: 'Polka Dots', defaultScale: 1.0 },
    { id: 'bg-stripe', url: '/assets/stripe.png', label: 'Berry Stripe', defaultScale: 1.0 },
    { id: 'bg-stripe-2', url: '/assets/stripe-2.png', label: 'Sage Stripe', defaultScale: 1.0 },
  ],
  groceries: [
    { id: 'g-kiwi', url: '/assets/kiwi.png', label: 'Kiwi', defaultScale: 1.1 },
    { id: 'g-strawberry-milk', url: '/assets/strawberry-milk.png', label: 'Strawberry Milk', defaultScale: 1.15 },
    { id: 'g-mushroom', url: '/assets/mushroom.png', label: 'Mushroom', defaultScale: 1.15 },
    { id: 'g-pudding', url: '/assets/pudding.png', label: 'Pudding', defaultScale: 1.15 },
  ],
  decorations: [
    { id: 'd-bow', url: '/assets/bow.png', label: 'Gingham Bow', defaultScale: 1.0 },
    { id: 'd-button', url: '/assets/button.png', label: 'Wood Button', defaultScale: 1.0 },
    { id: 'd-garland', url: '/assets/garland.png', label: 'Star Garland', defaultScale: 1.25 },
    { id: 'd-sparkle', url: '/assets/sparkle.png', label: 'Sparkles', defaultScale: 1.0 },
  ],
};

interface CanvasItem {
  id: string;
  url: string;
  label: string;
  type: StudioTab | 'custom';
  x: number;
  y: number;
  scale: number;
  rotate: number;
  zIndex: number;
}

const STORAGE_ITEMS_KEY = 'greenbasket_sticker_canvas_items';
const STORAGE_HISTORY_KEY = 'greenbasket_sticker_history';
const STORAGE_BG_KEY = 'greenbasket_sticker_background';

const showCozyToast = (message: string, icon: string) => {
  toast(message, {
    icon,
    style: {
      background: '#FFFDF5',
      color: '#2b2a16',
      border: '3px solid #394d22',
      borderRadius: '1rem',
      fontSize: '11px',
      fontWeight: 900,
      letterSpacing: '0.025em',
      boxShadow: '3px 3px 0px #394d22',
    },
  });
};

export default function GreenBasketStickerStudio() {
  const [activeTab, setActiveTab] = useState<StudioTab>('groceries');
  const [selectedBgUrl, setSelectedBgUrl] = useState<string | null>(null);
  const [canvasItems, setCanvasItems] = useState<CanvasItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [maxZIndex, setMaxZIndex] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const [stickerHistory, setStickerHistory] = useState<string[]>([]);

  const [historyStack, setHistoryStack] = useState<CanvasItem[][]>([]);
  const [redoStack, setRedoStack] = useState<CanvasItem[][]>([]);

  const canvasRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const studioRef = useRef<HTMLElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springX = useSpring(mouseX, { stiffness: 50, damping: 22 });
  const springY = useSpring(mouseY, { stiffness: 50, damping: 22 });

  const auraX = useTransform(springX, (val) => `${val * 0.04}px`);
  const auraY = useTransform(springY, (val) => `${val * 0.04}px`);

  useEffect(() => {
    const savedItems = localStorage.getItem(STORAGE_ITEMS_KEY);
    const savedHistory = localStorage.getItem(STORAGE_HISTORY_KEY);
    const savedBg = localStorage.getItem(STORAGE_BG_KEY);

    if (savedBg) {
      setSelectedBgUrl(savedBg);
    }

    if (savedItems) {
      try {
        const parsed = JSON.parse(savedItems) as CanvasItem[];
        setCanvasItems(parsed);
        if (parsed.length > 0) {
          const highestZ = Math.max(...parsed.map((i) => i.zIndex), 1);
          setMaxZIndex(highestZ);
        }
      } catch (e) {
        console.error('Error reading sticker canvas cache:', e);
      }
    }

    if (savedHistory) {
      try {
        setStickerHistory(JSON.parse(savedHistory) as string[]);
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  const saveToBoardState = (newItems: CanvasItem[]) => {
    setHistoryStack((prev) => [...prev, canvasItems]);
    setRedoStack([]);
    setCanvasItems(newItems);
    localStorage.setItem(STORAGE_ITEMS_KEY, JSON.stringify(newItems));
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!studioRef.current) return;
    const { left, top, width, height } = studioRef.current.getBoundingClientRect();
    mouseX.set(e.clientX - left - width / 2);
    mouseY.set(e.clientY - top - height / 2);
  };

  const handleStickerDeckWheelScroll = (e: React.WheelEvent) => {
    if (scrollContainerRef.current) {
      e.preventDefault();
      scrollContainerRef.current.scrollLeft += e.deltaY;
    }
  };

  const getBroughtToFrontItems = (items: CanvasItem[], id: string, currentMaxZ: number) => {
    const nextZ = currentMaxZ + 1;
    setMaxZIndex(nextZ);
    return items.map((item) => (item.id === id ? { ...item, zIndex: nextZ } : item));
  };

  const handleAssetClick = (asset: StickerAsset) => {
    if (activeTab === 'background') {
      const nextBg = selectedBgUrl === asset.url ? null : asset.url;
      setSelectedBgUrl(nextBg);
      if (nextBg) {
        localStorage.setItem(STORAGE_BG_KEY, nextBg);
        showCozyToast(`${asset.label} background set!`, '🧺');
      } else {
        localStorage.removeItem(STORAGE_BG_KEY);
        showCozyToast('Background cleared to transparent!', '✨');
      }
      return;
    }

    const nextZ = maxZIndex + 1;
    const offsetScatter = (canvasItems.length * 14) % 70;

    const newItem: CanvasItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      url: asset.url,
      label: asset.label,
      type: activeTab,
      x: 72 + offsetScatter,
      y: 72 + offsetScatter,
      scale: asset.defaultScale,
      rotate: 0,
      zIndex: nextZ,
    };

    setMaxZIndex(nextZ);
    saveToBoardState([...canvasItems, newItem]);
    setSelectedItemId(newItem.id);
    showCozyToast(`${asset.label} added to your crate!`, activeTab === 'groceries' ? '🥬' : '🎀');
  };

  const handleCustomUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    const nextZ = maxZIndex + 1;
    const newItem: CanvasItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      url,
      label: 'Custom Cutout',
      type: 'custom',
      x: 84,
      y: 84,
      scale: 1.0,
      rotate: 0,
      zIndex: nextZ,
    };
    setMaxZIndex(nextZ);
    saveToBoardState([...canvasItems, newItem]);
    setSelectedItemId(newItem.id);
    showCozyToast('Custom Cutout added to your crate!', '🎨');
    e.target.value = '';
  };

  const updateTransform = (property: 'scale' | 'rotate', amount: number) => {
    if (!selectedItemId) return;
    const nextItems = canvasItems.map((item) => {
      if (item.id === selectedItemId) {
        const fallback = property === 'scale' ? 1 : 0;
        const currentVal = item[property] ?? fallback;
        let nextVal = currentVal + amount;
        if (property === 'scale') nextVal = Math.max(0.2, Math.min(nextVal, 4.0));
        return { ...item, [property]: nextVal };
      }
      return item;
    });
    saveToBoardState(nextItems);
  };

  const handleCanvasWheel = (e: React.WheelEvent, id: string) => {
    if (id !== selectedItemId) return;
    e.preventDefault();
    updateTransform('scale', e.deltaY < 0 ? 0.05 : -0.05);
  };

  const resetSelectedItem = () => {
    if (!selectedItemId) return;
    const nextItems = canvasItems.map((item) =>
      item.id === selectedItemId ? { ...item, scale: 1.0, rotate: 0 } : item
    );
    saveToBoardState(nextItems);
    showCozyToast('Sticker reset!', '🌱');
  };

  const deleteSelectedItem = () => {
    if (!selectedItemId) return;
    const targetItem = canvasItems.find((item) => item.id === selectedItemId);
    const filtered = canvasItems.filter((item) => item.id !== selectedItemId);
    saveToBoardState(filtered);
    setSelectedItemId(null);
    if (targetItem) {
      showCozyToast(`${targetItem.label} removed!`, '🧹');
    }
  };

  const clearWholeCanvas = () => {
    if (canvasItems.length === 0 && !selectedBgUrl) return;
    saveToBoardState([]);
    setSelectedItemId(null);
    setSelectedBgUrl(null);
    localStorage.removeItem(STORAGE_BG_KEY);
    showCozyToast('Board swept clean!', '🧼');
  };

  const handleUndo = () => {
    if (historyStack.length === 0) return;
    const previous = historyStack[historyStack.length - 1];
    setRedoStack((prev) => [canvasItems, ...prev]);
    setHistoryStack((prev) => prev.slice(0, -1));
    setCanvasItems(previous);
    localStorage.setItem(STORAGE_ITEMS_KEY, JSON.stringify(previous));
    showCozyToast('Undid last change!', '⏳');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    setHistoryStack((prev) => [...prev, canvasItems]);
    setRedoStack((prev) => prev.slice(1));
    setCanvasItems(next);
    localStorage.setItem(STORAGE_ITEMS_KEY, JSON.stringify(next));
    showCozyToast('Redid change!', '🔮');
  };

  const selectAndBringToFront = (id: string) => {
    const updated = getBroughtToFrontItems(canvasItems, id, maxZIndex);
    setCanvasItems(updated);
    localStorage.setItem(STORAGE_ITEMS_KEY, JSON.stringify(updated));
    setSelectedItemId(id);
  };

  const adjustLayerDepth = (id: string, direction: 'up' | 'down') => {
    const targetIndex = canvasItems.findIndex((i) => i.id === id);
    if (targetIndex === -1) return;

    const updated = [...canvasItems];
    if (direction === 'up' && targetIndex < updated.length - 1) {
      const tempZ = updated[targetIndex].zIndex;
      updated[targetIndex].zIndex = updated[targetIndex + 1].zIndex;
      updated[targetIndex + 1].zIndex = tempZ;
    } else if (direction === 'down' && targetIndex > 0) {
      const tempZ = updated[targetIndex].zIndex;
      updated[targetIndex].zIndex = updated[targetIndex - 1].zIndex;
      updated[targetIndex - 1].zIndex = tempZ;
    }

    updated.sort((a, b) => a.zIndex - b.zIndex);
    saveToBoardState(updated);
  };

  const handleDragEnd = (id: string, info: { offset: { x: number; y: number } }) => {
    const updated = canvasItems.map((item) =>
      item.id === id ? { ...item, x: item.x + info.offset.x, y: item.y + info.offset.y } : item
    );
    const broughtToFront = getBroughtToFrontItems(updated, id, maxZIndex);
    saveToBoardState(broughtToFront);
  };

  const exportStickerCanvas = async () => {
    if (!canvasRef.current) return;
    try {
      setIsExporting(true);
      setSelectedItemId(null);
      await new Promise((resolve) => setTimeout(resolve, 250));

      const dataUrl = await toPng(canvasRef.current, {
        cacheBust: true,
        backgroundColor: selectedBgUrl ? '#FFFDF5' : 'transparent',
      });

      const link = document.createElement('a');
      link.download = `greenbasket-sticker-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();

      const updatedHistory = [dataUrl, ...stickerHistory.slice(0, 5)];
      setStickerHistory(updatedHistory);
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(updatedHistory));

      showCozyToast('Sticker exported!', '✨');
    } catch (error) {
      console.error('Sticker export failed:', error);
      showCozyToast('Export failed—try again.', '🩹');
    } finally {
      setIsExporting(false);
    }
  };

  const deleteHistoryItem = (indexToDelete: number) => {
    const updated = stickerHistory.filter((_, idx) => idx !== indexToDelete);
    setStickerHistory(updated);
    localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(updated));
    showCozyToast('Frame deleted!', '🗑️');
  };

  const clearAllHistory = () => {
    setStickerHistory([]);
    localStorage.removeItem(STORAGE_HISTORY_KEY);
    showCozyToast('History cleared!', '🧺');
  };

  const hasBoardContent = canvasItems.length > 0 || Boolean(selectedBgUrl);

  return (
    <section
      ref={studioRef}
      id="greenbasket-sticker-studio"
      onMouseMove={handleMouseMove}
      className="relative flex flex-col items-center justify-start overflow-hidden bg-[#FFFDF5] px-4 py-16 text-[#2b2a16] select-none sm:px-6"
    >
      <div className="pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(to_right,#394d22_1px,transparent_1px),linear-gradient(to_bottom,#394d22_1px,transparent_1px)] [background-size:28px_28px] opacity-[0.07]" />

      <motion.div style={{ x: auraX, y: auraY }} className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute top-[8%] right-[8%] h-[340px] w-[340px] rounded-full bg-[#eef3e2] opacity-80 blur-[100px]" />
        <div className="absolute bottom-[15%] left-[6%] h-[360px] w-[360px] rounded-full bg-[#de5b2d]/15 blur-[110px]" />
      </motion.div>

      <div className="relative z-10 mb-8 flex w-full max-w-4xl flex-wrap items-center justify-center gap-3 px-2">
        <h2 className="text-3xl font-black tracking-tight text-[#2b2a16] sm:text-5xl">
          The Sticker Studio
        </h2>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#394d22]/25 bg-[#eef3e2] px-3 py-1 font-mono text-[10px] font-black tracking-wider text-[#394d22] uppercase">
          <Sparkles className="h-3 w-3 text-[#de5b2d]" /> Crate Bonus
        </span>
      </div>

      <div className="relative z-10 grid w-full max-w-6xl grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* WORKSPACE */}
        <div className="col-span-1 mx-auto flex w-full max-w-[400px] flex-col items-center lg:col-span-5">
          <div className="mb-1.5 flex w-full items-center justify-between px-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyStack.length === 0}
                aria-label="Undo"
                className="rounded-md border border-[#394d22]/25 bg-white p-1.5 text-[#394d22] transition hover:border-[#394d22] disabled:opacity-30"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                aria-label="Redo"
                className="rounded-md border border-[#394d22]/25 bg-white p-1.5 text-[#394d22] transition hover:border-[#394d22] disabled:opacity-30"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              <div className="mx-1 h-4 w-[1px] bg-[#394d22]/20" />
              <button
                type="button"
                onClick={clearWholeCanvas}
                disabled={!hasBoardContent}
                className="rounded-md border border-[#de5b2d] px-2 py-1.5 font-mono text-[9px] font-black text-[#de5b2d] uppercase transition hover:bg-[#de5b2d]/10 disabled:opacity-30"
              >
                Clear Board
              </button>
            </div>
            <span className="font-mono text-[9px] font-black tracking-wider text-[#556B2F] uppercase">
              {selectedBgUrl ? 'Styled Board' : 'Transparent Board'}
            </span>
          </div>

          <div
            ref={canvasRef}
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedItemId(null);
            }}
            className="relative aspect-square w-full overflow-hidden rounded-[2rem] border-4 border-[#394d22] bg-[#eef3e2]/45 shadow-sm"
          >
            {selectedBgUrl ? (
              <img
                src={selectedBgUrl}
                alt="Selected background"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                draggable={false}
              />
            ) : (
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#394d22_1px,transparent_1px)] [background-size:14px_14px] opacity-[0.12]" />
            )}

            {canvasItems.length === 0 && !selectedBgUrl && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-4 text-center opacity-50">
                <ShoppingBasket className="mb-1 h-8 w-8 stroke-[1.5] text-[#556B2F]" />
                <p className="font-mono text-xs font-black text-[#394d22]">Pick a background or sticker</p>
              </div>
            )}

            {canvasItems.map((item) => {
              const isSelected = selectedItemId === item.id;

              return (
                <motion.div
                  key={item.id}
                  drag
                  dragMomentum={false}
                  dragElastic={0}
                  onDragStart={() => selectAndBringToFront(item.id)}
                  onDragEnd={(_, info) => handleDragEnd(item.id, info)}
                  onWheel={(e) => handleCanvasWheel(e, item.id)}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    selectAndBringToFront(item.id);
                  }}
                  style={{
                    position: 'absolute',
                    x: item.x,
                    y: item.y,
                    zIndex: item.zIndex,
                    scale: item.scale,
                    rotate: item.rotate,
                    cursor: 'grab',
                    pointerEvents: selectedItemId && !isSelected ? 'none' : 'auto',
                  }}
                  className={`touch-none p-2 select-none active:cursor-grabbing ${
                    isSelected ? 'rounded-2xl ring-2 ring-[#de5b2d]/70' : ''
                  }`}
                >
                  <img
                    src={item.url}
                    alt={item.label}
                    className="pointer-events-none h-16 w-16 object-contain drop-shadow-md sm:h-20 sm:w-20"
                    draggable={false}
                  />
                </motion.div>
              );
            })}
          </div>

          <AnimatePresence>
            {selectedItemId && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                onClick={(e) => e.stopPropagation()}
                className="mt-2 flex w-full items-center justify-between gap-2 rounded-xl border-2 border-[#394d22] bg-white p-1.5 shadow-sm"
              >
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateTransform('scale', -0.1)}
                    className="h-6 rounded border border-[#394d22]/25 bg-[#FFFDF5] px-1.5 font-mono text-[10px] font-black text-[#394d22] hover:border-[#394d22]"
                  >
                    -
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTransform('scale', 0.1)}
                    className="h-6 rounded border border-[#394d22]/25 bg-[#FFFDF5] px-1.5 font-mono text-[10px] font-black text-[#394d22] hover:border-[#394d22]"
                  >
                    +
                  </button>
                  <div className="mx-0.5 h-3 w-[1px] bg-[#394d22]/20" />
                  <button
                    type="button"
                    onClick={() => updateTransform('rotate', -15)}
                    aria-label="Rotate left"
                    className="flex h-6 w-6 items-center justify-center rounded border border-[#394d22]/25 bg-[#FFFDF5] text-[#394d22] hover:border-[#394d22]"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTransform('rotate', 15)}
                    aria-label="Rotate right"
                    className="flex h-6 w-6 items-center justify-center rounded border border-[#394d22]/25 bg-[#FFFDF5] text-[#394d22] hover:border-[#394d22]"
                  >
                    <RotateCw className="h-2.5 w-2.5" />
                  </button>
                  <button
                    type="button"
                    onClick={resetSelectedItem}
                    className="h-6 rounded border border-[#394d22]/25 bg-[#FFFDF5] px-1.5 font-mono text-[9px] font-black text-[#394d22] hover:border-[#394d22]"
                  >
                    Reset
                  </button>
                </div>
                <button
                  type="button"
                  onClick={deleteSelectedItem}
                  aria-label="Delete selected sticker"
                  className="rounded p-1 text-[#de5b2d] hover:bg-[#de5b2d]/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ASSET DECK */}
        <div className="col-span-1 mx-auto flex w-full max-w-[400px] flex-col lg:col-span-4 lg:max-w-none">
          <div className="flex flex-col justify-between rounded-[1.5rem] border-4 border-[#394d22] bg-white p-3.5 shadow-sm">
            <div>
              <div className="mb-3 grid grid-cols-3 rounded-lg border-2 border-[#394d22]/20 bg-[#eef3e2] p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('background')}
                  className={`flex items-center justify-center gap-1 rounded-md py-1 font-mono text-[10px] font-black transition-colors sm:text-[11px] ${
                    activeTab === 'background' ? 'bg-[#394d22] text-[#FFFDF5]' : 'text-[#394d22]'
                  }`}
                >
                  <ImageIcon className="h-3 w-3" /> Background
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('groceries')}
                  className={`flex items-center justify-center gap-1 rounded-md py-1 font-mono text-[10px] font-black transition-colors sm:text-[11px] ${
                    activeTab === 'groceries' ? 'bg-[#394d22] text-[#FFFDF5]' : 'text-[#394d22]'
                  }`}
                >
                  <ShoppingBasket className="h-3 w-3" /> Groceries
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('decorations')}
                  className={`flex items-center justify-center gap-1 rounded-md py-1 font-mono text-[10px] font-black transition-colors sm:text-[11px] ${
                    activeTab === 'decorations' ? 'bg-[#394d22] text-[#FFFDF5]' : 'text-[#394d22]'
                  }`}
                >
                  <Flower2 className="h-3 w-3" /> Decorations
                </button>
              </div>

              <div
                ref={scrollContainerRef}
                onWheel={handleStickerDeckWheelScroll}
                className="max-h-[180px] min-h-[140px] overflow-x-auto pr-0.5 sm:max-h-[240px] lg:overflow-y-auto"
              >
                <div className="flex flex-row gap-2 pb-2 lg:grid lg:grid-cols-2 lg:pb-0">
                  {STICKER_ASSETS[activeTab].map((asset) => {
                    const isActiveBg = activeTab === 'background' && selectedBgUrl === asset.url;

                    return (
                      <button
                        type="button"
                        key={asset.id}
                        onClick={() => handleAssetClick(asset)}
                        className={`group flex min-w-[96px] flex-col items-center justify-center gap-1 rounded-xl border-2 p-1.5 text-center transition-all lg:min-w-0 ${
                          isActiveBg
                            ? 'border-[#de5b2d] bg-[#eef3e2]'
                            : 'border-[#394d22]/20 bg-[#FFFDF5] hover:border-[#394d22]'
                        }`}
                      >
                        <div className="flex h-14 w-14 items-center justify-center overflow-hidden">
                          <img
                            src={asset.url}
                            alt={asset.label}
                            className="h-12 w-12 object-contain transition-transform duration-200 group-hover:scale-105"
                            draggable={false}
                          />
                        </div>
                        <span className="w-full truncate px-0.5 font-mono text-[9px] font-black text-[#2b2a16]">
                          {asset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-3 space-y-1.5 border-t-2 border-dashed border-[#394d22]/20 pt-2">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleCustomUpload}
                accept="image/*"
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border-2 border-[#394d22] bg-[#FFFDF5] py-2 font-mono text-[10px] font-black text-[#394d22] shadow-[2px_2px_0px_#394d22] transition-all hover:bg-[#eef3e2]"
              >
                <Upload className="h-3 w-3" />
                <span>Upload Custom Cutout</span>
              </button>

              {hasBoardContent && (
                <button
                  type="button"
                  onClick={exportStickerCanvas}
                  disabled={isExporting}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border-2 border-[#394d22] bg-[#556B2F] py-2 font-mono text-[10px] font-black text-[#FFFDF5] shadow-[2px_2px_0px_#394d22] transition-all hover:bg-[#de5b2d] disabled:opacity-50"
                >
                  <Download className="h-3 w-3" />
                  <span>{isExporting ? 'Compiling PNG...' : 'Export Sticker PNG'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* LAYERS & HISTORY */}
        <div className="col-span-1 mx-auto flex h-full w-full max-w-[400px] flex-col gap-4 lg:col-span-3 lg:max-w-none">
          <div className="flex min-h-[160px] flex-1 flex-col rounded-[1.5rem] border-4 border-[#394d22] bg-white p-3 shadow-sm">
            <span className="mb-2 flex items-center gap-1 font-mono text-[11px] font-black text-[#2b2a16]">
              <Layers className="h-3 w-3 text-[#556B2F]" /> Canvas Layers
            </span>

            {canvasItems.length === 0 ? (
              <div className="flex flex-1 items-center justify-center rounded-xl border-2 border-dashed border-[#394d22]/20 bg-[#FFFDF5] font-mono text-[9px] font-black opacity-50">
                No active stickers
              </div>
            ) : (
              <div className="flex max-h-[140px] flex-col gap-1 overflow-y-auto pr-0.5">
                {[...canvasItems].reverse().map((item, index) => {
                  const actualIdx = canvasItems.length - 1 - index;
                  return (
                    <div
                      key={item.id}
                      onClick={() => selectAndBringToFront(item.id)}
                      className={`flex cursor-pointer items-center justify-between rounded-lg border p-1.5 font-mono text-[10px] font-bold transition-all ${
                        selectedItemId === item.id
                          ? 'border-[#de5b2d] bg-[#de5b2d]/10 text-[#2b2a16]'
                          : 'border-[#394d22]/20 bg-[#FFFDF5] text-[#556B2F] hover:border-[#394d22]'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <img
                          src={item.url}
                          className="h-5 w-5 rounded border border-[#394d22]/20 bg-white object-contain"
                          alt=""
                        />
                        <span className="max-w-[90px] truncate">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          disabled={actualIdx === canvasItems.length - 1}
                          onClick={() => adjustLayerDepth(item.id, 'up')}
                          aria-label="Move layer up"
                          className="rounded border border-transparent p-0.5 hover:border-[#394d22]/25 hover:bg-white disabled:opacity-20"
                        >
                          <ChevronUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={actualIdx === 0}
                          onClick={() => adjustLayerDepth(item.id, 'down')}
                          aria-label="Move layer down"
                          className="rounded border border-transparent p-0.5 hover:border-[#394d22]/25 hover:bg-white disabled:opacity-20"
                        >
                          <ChevronDown className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex h-fit min-h-[140px] flex-col rounded-[1.5rem] border-4 border-[#394d22] bg-white p-3.5 shadow-sm">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="flex items-center gap-1 font-mono text-[11px] font-black text-[#2b2a16]">
                <History className="h-3 w-3 text-[#de5b2d]" /> Studio History
              </span>
              {stickerHistory.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllHistory}
                  className="rounded border border-[#de5b2d]/40 px-1.5 py-0.5 font-mono text-[8px] font-black text-[#de5b2d] uppercase transition-colors hover:bg-[#de5b2d]/10"
                >
                  Clear All
                </button>
              )}
            </div>

            {stickerHistory.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#394d22]/20 bg-[#FFFDF5] p-3 text-center opacity-50">
                <p className="font-mono text-[9px] font-black">History Log Clear</p>
              </div>
            ) : (
              <div className="grid max-h-[140px] grid-cols-2 gap-2 overflow-y-auto pr-1">
                {stickerHistory.map((srcUrl, idx) => (
                  <div
                    key={idx}
                    className="group relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border-2 border-[#394d22]/20 bg-white p-1 transition-all hover:border-[#394d22]"
                  >
                    <img
                      src={srcUrl}
                      alt="Exported sticker"
                      className="pointer-events-none h-full w-full object-contain"
                    />
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 bg-black/70 p-1.5 opacity-0 transition-all duration-150 group-hover:opacity-100">
                      <a
                        href={srcUrl}
                        download={`greenbasket-sticker-${idx}.png`}
                        className="w-full rounded bg-[#556B2F] py-1 text-center font-mono text-[8px] font-black text-white uppercase hover:bg-[#394d22]"
                      >
                        Save
                      </a>
                      <button
                        type="button"
                        onClick={() => deleteHistoryItem(idx)}
                        className="flex w-full items-center justify-center gap-0.5 rounded bg-[#de5b2d] py-1 font-mono text-[8px] font-black text-white uppercase hover:bg-[#b94922]"
                      >
                        <X className="h-2 w-2" /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}