import { useEffect, useState } from 'react';
import { hideBanner, showBanner, showRewarded } from '../services/admob';
import { hapticReward, hapticTap } from '../services/haptics';

export interface AstralSkinCatalogItem {
  id: string;
  name: string;
  subtitle: string;
  cost: number;
  badge: string;
  primaryHex: string;
  accentHex: string;
  robeHex: string;
}

export interface BeamEffectCatalogItem {
  id: string;
  name: string;
  subtitle: string;
  cost: number;
  badge: string;
  coreHex: string;
  glowHex: string;
  haloHex: string;
}

export interface ConsumableCatalogItem {
  id: string;
  name: string;
  subtitle: string;
  cost: number;
  badge: string;
  icon: string;
  primaryHex: string;
  accentHex: string;
}

export interface ShopCatalog {
  astralSkins: AstralSkinCatalogItem[];
  beamEffects: BeamEffectCatalogItem[];
  consumables: ConsumableCatalogItem[];
}

export interface ShopStateSnapshot {
  sunShards: number;
  unlockedAstralSkins: string[];
  equippedAstralSkin: string;
  unlockedBeamEffects: string[];
  equippedBeamEffect: string;
  inventory: Record<string, number>;
  solarFlareUnlocked: boolean;
  consecutiveDays: number;
}

interface GameProgressBridge {
  getShopCatalog?: () => ShopCatalog;
  getShopState?: () => ShopStateSnapshot;
  buyOrEquipShopItem?: (
    category: 'astralSkins' | 'beamEffects' | 'consumables',
    itemId: string
  ) => { ok: boolean; purchased?: boolean; equipped?: string; reason?: string; count?: number };
  buyConsumable?: (itemId: string) => {
    ok: boolean;
    purchased?: boolean;
    count?: number;
    reason?: string;
  };
  grantAdReward?: (kind: string, amount?: number) => { shards?: number };
}

interface GameGlobalBridge {
  GAME?: {
    Progress?: GameProgressBridge;
    Simulation?: {
      useConsumableItem?: (
        itemId: string,
        instant?: boolean
      ) => { ok: boolean; reason?: string; remaining?: number };
    };
    HUD?: {
      showToast?: (msg: string, tone?: string) => void;
      isWelcomeOpen?: () => boolean;
      dismissWelcome?: (silent?: boolean) => void;
    };
    Audio?: {
      playSelect?: () => void;
      playVictory?: () => void;
      playError?: () => void;
    };
  };
}

const FALLBACK_CATALOG: ShopCatalog = {
  astralSkins: [
    {
      id: 'classic_starlight',
      name: 'Starlight Ivory',
      subtitle: 'Original cyan-gold arcane robe & time crystal',
      cost: 0,
      badge: 'Classic',
      primaryHex: '#7EF9FF',
      accentHex: '#FFE47A',
      robeHex: '#E9F7FF',
    },
    {
      id: 'crimson_bloodmoon',
      name: 'Bloodmoon Embers',
      subtitle: 'Scarlet astral aura with molten ember prism cage',
      cost: 120,
      badge: 'Crimson',
      primaryHex: '#FF6250',
      accentHex: '#FFD166',
      robeHex: '#FFD8D0',
    },
    {
      id: 'emerald_chronos',
      name: 'Verdant Chronos',
      subtitle: 'Jade time-weaver veil & luminous moss sigils',
      cost: 180,
      badge: 'Emerald',
      primaryHex: '#3CF59C',
      accentHex: '#E2FFE8',
      robeHex: '#D8FFE9',
    },
    {
      id: 'amethyst_crown',
      name: 'Imperial Amethyst',
      subtitle: 'Royal violet star-beam & gilded astrolabe lock',
      cost: 260,
      badge: 'Mythic',
      primaryHex: '#D580FF',
      accentHex: '#FFE985',
      robeHex: '#F3D9FF',
    },
  ],
  beamEffects: [
    {
      id: 'solar_gold',
      name: 'Helios Amber',
      subtitle: 'Warm sanctuary sunbeam & blazing gold flares',
      cost: 0,
      badge: 'Default',
      coreHex: '#FFFBE2',
      glowHex: '#FFC832',
      haloHex: '#FF8800',
    },
    {
      id: 'cerulean_frost',
      name: 'Astral Sapphire',
      subtitle: 'Crisp glacier-blue ray with diamond lens shimmer',
      cost: 110,
      badge: 'Frost',
      coreHex: '#EEFCFF',
      glowHex: '#56D6FF',
      haloHex: '#1D74F2',
    },
    {
      id: 'emerald_aurora',
      name: 'Sylvan Prism',
      subtitle: 'Radiant emerald aurora ribbons across sandstone tiles',
      cost: 175,
      badge: 'Aurora',
      coreHex: '#EDFFF4',
      glowHex: '#4BFF9D',
      haloHex: '#00A86B',
    },
    {
      id: 'eclipse_violet',
      name: 'Eclipse Nova',
      subtitle: 'Royal ultraviolet solar arc with orchid star-flares',
      cost: 250,
      badge: 'Obsidian',
      coreHex: '#FFF0FF',
      glowHex: '#DC6EFF',
      haloHex: '#7B2CBF',
    },
  ],
  consumables: [
    {
      id: 'solar_flare',
      name: 'Solar Flare Charge',
      subtitle: 'Shatters 1 stone Gargoyle (or cracks Boss armor) & freezes Shadow Rogues 2 steps. Hotkey [G].',
      cost: 80,
      badge: '5-Day Power',
      icon: '☀️',
      primaryHex: '#FFD452',
      accentHex: '#FF6B2B',
    },
    {
      id: 'astral_elixir',
      name: 'Astral Aid Elixir',
      subtitle: 'Grants +1 instant Mage Time-Freeze [F] charge on your active Sky Island.',
      cost: 45,
      badge: 'Tactical',
      icon: '⚡',
      primaryHex: '#6FE6FF',
      accentHex: '#1C7ED6',
    },
    {
      id: 'vitality_tonic',
      name: 'Sanctum Vitality Tonic',
      subtitle: 'Restores +12 Warrior HP immediately (great vs Boss & Spike Traps).',
      cost: 35,
      badge: 'Heal +12',
      icon: '💚',
      primaryHex: '#63F29C',
      accentHex: '#1FA968',
    },
    {
      id: 'chronos_prism',
      name: 'Aegis Ward Prism',
      subtitle: 'Surrounds your Knight with a Chronos Ward blocking the next trap, Boss blast, or Ambush.',
      cost: 60,
      badge: 'Shield',
      icon: '🛡️',
      primaryHex: '#C89BFF',
      accentHex: '#6F42C1',
    },
  ],
};

function readShopSnapshot(): { catalog: ShopCatalog; state: ShopStateSnapshot } {
  const g = (window as unknown as GameGlobalBridge).GAME;
  const prog = g?.Progress;
  const rawCat = prog?.getShopCatalog?.();
  const catalog: ShopCatalog = {
    astralSkins: rawCat?.astralSkins ?? FALLBACK_CATALOG.astralSkins,
    beamEffects: rawCat?.beamEffects ?? FALLBACK_CATALOG.beamEffects,
    consumables: rawCat?.consumables ?? FALLBACK_CATALOG.consumables,
  };
  const rawState = prog?.getShopState?.();
  const state: ShopStateSnapshot = {
    sunShards: rawState?.sunShards ?? 0,
    unlockedAstralSkins: rawState?.unlockedAstralSkins ?? ['classic_starlight'],
    equippedAstralSkin: rawState?.equippedAstralSkin ?? 'classic_starlight',
    unlockedBeamEffects: rawState?.unlockedBeamEffects ?? ['solar_gold'],
    equippedBeamEffect: rawState?.equippedBeamEffect ?? 'solar_gold',
    inventory: rawState?.inventory ?? {
      solar_flare: 0,
      astral_elixir: 0,
      vitality_tonic: 0,
      chronos_prism: 0,
    },
    solarFlareUnlocked: rawState?.solarFlareUnlocked ?? false,
    consecutiveDays: rawState?.consecutiveDays ?? 1,
  };
  return { catalog, state };
}

interface SanctumShopModalProps {
  open: boolean;
  onClose: () => void;
}

export function SanctumShopModal({ open, onClose }: SanctumShopModalProps) {
  const [tab, setTab] = useState<'consumables' | 'astralSkins' | 'beamEffects'>('consumables');
  const [snapshot, setSnapshot] = useState(() => readShopSnapshot());
  const [busyAd, setBusyAd] = useState(false);

  useEffect(() => {
    const sync = () => setSnapshot(readShopSnapshot());
    sync();
    window.addEventListener('game:progress-change', sync);
    return () => window.removeEventListener('game:progress-change', sync);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    void hideBanner();
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const g = (window as unknown as GameGlobalBridge).GAME;
      const welcomeOpen = g?.HUD?.isWelcomeOpen?.() ?? false;
      if (!welcomeOpen) {
        void showBanner();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  const { catalog, state } = snapshot;

  const handleBuyOrEquip = (category: 'astralSkins' | 'beamEffects', itemId: string, name: string) => {
    const g = (window as unknown as GameGlobalBridge).GAME;
    const res = g?.Progress?.buyOrEquipShopItem?.(category, itemId);
    if (!res) return;
    if (!res.ok) {
      g?.Audio?.playError?.();
      g?.HUD?.showToast?.(`Need more Sun Shards to unlock ${name}!`, 'warn');
      return;
    }
    setSnapshot(readShopSnapshot());
    if (res.purchased) {
      void hapticReward();
      g?.Audio?.playVictory?.();
      g?.HUD?.showToast?.(`Unlocked & Equipped ${name}!`, 'gold');
    } else {
      void hapticTap();
      g?.Audio?.playSelect?.();
      g?.HUD?.showToast?.(`Equipped ${name}!`, 'gold');
    }
  };

  const handleBuyConsumable = (item: ConsumableCatalogItem) => {
    const g = (window as unknown as GameGlobalBridge).GAME;
    const res = g?.Progress?.buyConsumable?.(item.id) ?? g?.Progress?.buyOrEquipShopItem?.('consumables', item.id);
    if (!res) return;
    if (!res.ok) {
      g?.Audio?.playError?.();
      g?.HUD?.showToast?.(`Need 💎 ${item.cost} Sun Shards to buy ${item.name}!`, 'warn');
      return;
    }
    setSnapshot(readShopSnapshot());
    void hapticReward();
    g?.Audio?.playVictory?.();
    g?.HUD?.showToast?.(`Purchased ${item.name}! Owned: ${res.count ?? 1}`, 'gold');
  };

  const handleUseConsumable = (item: ConsumableCatalogItem) => {
    const g = (window as unknown as GameGlobalBridge).GAME;
    if (g?.HUD?.isWelcomeOpen?.()) {
      g?.HUD?.dismissWelcome?.(true);
    }
    const res = g?.Simulation?.useConsumableItem?.(item.id, false);
    if (!res || !res.ok) {
      g?.Audio?.playError?.();
      const reasonMsg =
        res?.reason === 'full_hp'
          ? 'Warrior is already at full HP!'
          : res?.reason === 'inactive_level'
            ? 'Start or reset an active island to use combat items!'
            : res?.reason === 'no_targets'
              ? 'No active Gargoyles or Rogues on board right now!'
              : `Buy ${item.name} first to use it!`;
      g?.HUD?.showToast?.(reasonMsg, 'warn');
      return;
    }
    setSnapshot(readShopSnapshot());
    onClose();
  };

  const handleWatchAdShards = async () => {
    if (busyAd) return;
    setBusyAd(true);
    try {
      const granted = await showRewarded('shards');
      if (granted) {
        const g = (window as unknown as GameGlobalBridge).GAME;
        g?.Progress?.grantAdReward?.('shards', 35);
        void hapticReward();
        g?.Audio?.playVictory?.();
        g?.HUD?.showToast?.('+35 Sun Shards granted from Sponsor Chest!', 'gold');
        setSnapshot(readShopSnapshot());
      }
    } finally {
      setBusyAd(false);
    }
  };

  return (
    <div
      className="cs-shop-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Sanctum Armory Shop"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <div className="cs-shop-card">
        <div className="cs-shop-header">
          <div>
            <h2 className="cs-shop-title">Sanctum Armory</h2>
            <p className="cs-shop-subtitle">Real combat consumables, Astral Aid skins &amp; prismatic sunbeams</p>
          </div>
          <div className="cs-shop-header-right">
            <div className="cs-shop-shards-readout" aria-label="Sun Shards Balance">
              <span>💎</span>
              <span className="cs-shop-num">{state.sunShards}</span>
            </div>
            <button
              type="button"
              className="cs-shop-close"
              onClick={onClose}
              aria-label="Close Shop"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="cs-shop-tabs" role="tablist" aria-label="Shop Categories">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'consumables'}
            className={`cs-shop-tab ${tab === 'consumables' ? 'is-active' : ''}`}
            onClick={() => setTab('consumables')}
          >
            ⚔️ Usable Items
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'astralSkins'}
            className={`cs-shop-tab ${tab === 'astralSkins' ? 'is-active' : ''}`}
            onClick={() => setTab('astralSkins')}
          >
            ✨ Astral Skins
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'beamEffects'}
            className={`cs-shop-tab ${tab === 'beamEffects' ? 'is-active' : ''}`}
            onClick={() => setTab('beamEffects')}
          >
            ☀️ Sunbeam FX
          </button>
        </div>

        <div className="cs-shop-body">
          {tab === 'consumables' ? (
            <div className="cs-shop-grid">
              {catalog.consumables.map((item) => {
                const owned = Number(state.inventory?.[item.id] ?? 0);
                const affordable = state.sunShards >= item.cost;
                const isSolarFlare = item.id === 'solar_flare';
                const statusTag = isSolarFlare
                  ? state.solarFlareUnlocked
                    ? 'Streak Unlocked ✓'
                    : `Day ${Math.min(5, state.consecutiveDays)}/5 Free`
                  : item.badge;

                return (
                  <div
                    key={item.id}
                    className={`cs-shop-item ${owned > 0 ? 'is-unlocked' : ''}`}
                  >
                    <div
                      className="cs-shop-swatch"
                      style={{
                        background: `radial-gradient(circle at 35% 30%, ${item.primaryHex} 0%, ${item.accentHex} 100%)`,
                      }}
                      aria-hidden="true"
                    >
                      <span className="cs-shop-swatch-icon">{item.icon}</span>
                    </div>
                    <div className="cs-shop-item-info">
                      <div className="cs-shop-item-top">
                        <span className="cs-shop-item-name">{item.name}</span>
                        <span className="cs-shop-item-tag">{statusTag}</span>
                      </div>
                      <p className="cs-shop-item-desc">{item.subtitle}</p>
                      <div className="cs-shop-owned-line">
                        <span>Owned: </span>
                        <strong className="cs-shop-num">{owned}</strong>
                      </div>
                      <div className="cs-shop-item-actions">
                        <button
                          type="button"
                          className={`cs-shop-action ${affordable ? 'is-buy' : 'is-locked'}`}
                          disabled={!affordable}
                          onClick={() => handleBuyConsumable(item)}
                        >
                          {affordable ? `Buy +1 · 💎 ${item.cost}` : `Need 💎 ${item.cost}`}
                        </button>
                        <button
                          type="button"
                          className={`cs-shop-action ${owned > 0 ? 'is-equip' : 'is-locked'}`}
                          disabled={owned <= 0}
                          onClick={() => handleUseConsumable(item)}
                        >
                          Use Now
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : tab === 'astralSkins' ? (
            <div className="cs-shop-grid">
              {catalog.astralSkins.map((skin) => {
                const unlocked = state.unlockedAstralSkins.includes(skin.id);
                const equipped = state.equippedAstralSkin === skin.id;
                const affordable = state.sunShards >= skin.cost;

                return (
                  <div
                    key={skin.id}
                    className={`cs-shop-item ${equipped ? 'is-equipped' : unlocked ? 'is-unlocked' : ''}`}
                  >
                    <div
                      className="cs-shop-swatch is-astral"
                      style={{
                        background: `radial-gradient(circle at 35% 32%, ${skin.robeHex} 0%, ${skin.primaryHex} 58%, ${skin.accentHex} 100%)`,
                      }}
                      aria-hidden="true"
                    >
                      <span className="cs-shop-swatch-icon">✨</span>
                    </div>
                    <div className="cs-shop-item-info">
                      <div className="cs-shop-item-top">
                        <span className="cs-shop-item-name">{skin.name}</span>
                        <span className="cs-shop-item-tag">{skin.badge}</span>
                      </div>
                      <p className="cs-shop-item-desc">{skin.subtitle}</p>
                      <button
                        type="button"
                        className={`cs-shop-action ${equipped ? 'is-equipped' : unlocked ? 'is-equip' : affordable ? 'is-buy' : 'is-locked'}`}
                        disabled={equipped || (!unlocked && !affordable)}
                        onClick={() => handleBuyOrEquip('astralSkins', skin.id, skin.name)}
                      >
                        {equipped
                          ? 'Equipped ✓'
                          : unlocked
                            ? 'Equip Skin'
                            : affordable
                              ? `Unlock · 💎 ${skin.cost}`
                              : `Need 💎 ${skin.cost}`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="cs-shop-grid">
              {catalog.beamEffects.map((fx) => {
                const unlocked = state.unlockedBeamEffects.includes(fx.id);
                const equipped = state.equippedBeamEffect === fx.id;
                const affordable = state.sunShards >= fx.cost;

                return (
                  <div
                    key={fx.id}
                    className={`cs-shop-item ${equipped ? 'is-equipped' : unlocked ? 'is-unlocked' : ''}`}
                  >
                    <div
                      className="cs-shop-swatch is-beam"
                      style={{
                        background: `linear-gradient(135deg, ${fx.haloHex} 0%, ${fx.glowHex} 45%, ${fx.coreHex} 55%, ${fx.glowHex} 68%, ${fx.haloHex} 100%)`,
                      }}
                      aria-hidden="true"
                    >
                      <span className="cs-shop-swatch-icon">☀️</span>
                    </div>
                    <div className="cs-shop-item-info">
                      <div className="cs-shop-item-top">
                        <span className="cs-shop-item-name">{fx.name}</span>
                        <span className="cs-shop-item-tag">{fx.badge}</span>
                      </div>
                      <p className="cs-shop-item-desc">{fx.subtitle}</p>
                      <button
                        type="button"
                        className={`cs-shop-action ${equipped ? 'is-equipped' : unlocked ? 'is-equip' : affordable ? 'is-buy' : 'is-locked'}`}
                        disabled={equipped || (!unlocked && !affordable)}
                        onClick={() => handleBuyOrEquip('beamEffects', fx.id, fx.name)}
                      >
                        {equipped
                          ? 'Equipped ✓'
                          : unlocked
                            ? 'Equip Beam'
                            : affordable
                              ? `Unlock · 💎 ${fx.cost}`
                              : `Need 💎 ${fx.cost}`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="cs-shop-footer">
          <span className="cs-shop-footer-note">Every item works in live levels · Maintain a 5-Day Streak for free Solar Flares.</span>
          <button
            type="button"
            className="cs-vic-btn is-ad-reward cs-shop-ad-btn"
            disabled={busyAd}
            onClick={() => void handleWatchAdShards()}
          >
            {busyAd ? 'Loading Ad...' : '🎬 Free +35 💎 (Ad)'}
          </button>
        </div>
      </div>
    </div>
  );
}
