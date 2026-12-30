import React, { useState } from 'react';
import { Swords, X } from 'lucide-react';
import { getSkinUrl, getWeaponUrl } from '../engine/AssetLoader';
import { ALL_WEAPON_IDS, SKIN_DEFS, WEAPON_DEFS } from '../game/GachaDataBank';
import type { CharacterId, MetaSave, SkinId, WeaponId } from '../game/types';

interface ArmoryModalProps {
  save: MetaSave;
  onEquipWeapon: (char: CharacterId, wid: WeaponId) => void;
  onEquipSkin: (char: CharacterId, sid: SkinId) => void;
  onClose: () => void;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({ save, onEquipWeapon, onEquipSkin, onClose }) => {
  const [charTab, setCharTab] = useState<CharacterId>('phoebe');
  const weapons = ALL_WEAPON_IDS.filter((id) => WEAPON_DEFS[id].char === charTab);
  const skins = (Object.keys(SKIN_DEFS) as SkinId[]).filter((id) => SKIN_DEFS[id].char === charTab);

  const curSkinId = save.equippedSkins[charTab];
  const curSkin = SKIN_DEFS[curSkinId];
  const curWeaponId = save.equippedWeapons[charTab];

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#261a24]/82 p-4">
      <div className="storybook-panel flex max-h-[92vh] w-full max-w-5xl flex-col gap-3 rounded-[32px] p-5 animate-pop-in">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Swords className="h-5 w-5 text-phrolova" />
            <h2 className="text-xl font-black text-ink">角色整备 &amp; 高定涂装衣橱</h2>
          </div>
          <button type="button" onClick={onClose} className="storybook-btn rounded-xl bg-cream p-1.5"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={() => setCharTab('phoebe')} className={`storybook-btn flex-1 rounded-2xl py-2 text-sm font-black ${charTab === 'phoebe' ? 'bg-[#fde047]' : 'bg-cream'}`}>菲比（衍射 · 4套涂装 / 3把武器）</button>
          <button type="button" onClick={() => setCharTab('phrolova')} className={`storybook-btn flex-1 rounded-2xl py-2 text-sm font-black ${charTab === 'phrolova' ? 'bg-[#fda4af]' : 'bg-cream'}`}>弗洛洛（湮灭 · 4套涂装 / 3把武器）</button>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-4 overflow-hidden md:grid-cols-[1fr_260px]">
          {/* Left: Weapons + Skins Grid */}
          <div className="storybook-scroll flex flex-col gap-4 overflow-y-auto pr-1">
            <div>
              <div className="mb-1.5 text-xs font-black text-ink-soft">专属武器（精炼 R1~R5 · 局内浮空跟宠与特效实时生效）</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {weapons.map((wid) => {
                  const def = WEAPON_DEFS[wid];
                  const refine = save.weapons[wid] ?? 0;
                  const eq = curWeaponId === wid;
                  return (
                    <div key={wid} className={`flex flex-col justify-between rounded-2xl border-2 p-2.5 ${eq ? 'border-[#dc2626] bg-[#fef9c3] ring-2 ring-[#facc15]' : refine > 0 ? 'border-ink bg-white' : 'border-ink/30 bg-gray-100 opacity-65'}`}>
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="rounded bg-cream px-1.5 text-[10px] font-black">{def.rarity}★ {refine > 0 ? `R${refine}` : '未获取'}</span>
                        </div>
                        <img src={getWeaponUrl(wid)} alt={def.name} className="mx-auto my-1 h-16 w-16 object-contain" />
                        <div className="text-center text-xs font-black">{def.name}</div>
                        <div className="text-center text-[10px] font-black text-phrolova">{def.passiveTitle}</div>
                        <p className="mt-0.5 text-[9px] font-bold text-ink-soft">{def.passiveDesc}</p>
                      </div>
                      <button type="button" disabled={refine === 0 || eq} onClick={() => onEquipWeapon(charTab, wid)} className="storybook-btn mt-2 w-full rounded-xl bg-[#fde047] py-1 text-xs font-black disabled:opacity-50">
                        {eq ? '已装备' : refine > 0 ? '装备' : '前往唤取'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-black text-ink-soft">角色涂装衣橱（非默认涂装在战场直接切换为对应全身立绘！）</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {skins.map((sid) => {
                  const def = SKIN_DEFS[sid];
                  const owned = save.unlockedSkins.includes(sid);
                  const eq = curSkinId === sid;
                  return (
                    <div key={sid} className={`flex flex-col justify-between rounded-2xl border-2 p-2 text-center ${eq ? 'border-[#0284c7] bg-[#e0f2fe] ring-2 ring-[#38bdf8]' : owned ? 'border-ink bg-white' : 'border-ink/30 bg-gray-100 opacity-65'}`}>
                      <div>
                        <span className="rounded bg-cream px-1.5 text-[9px] font-black">{def.tag} · {def.rarity}★</span>
                        <img src={getSkinUrl(sid)} alt={def.name} className="mx-auto my-1 h-24 w-auto object-contain" />
                        <div className="text-[11px] font-black">{def.name}</div>
                      </div>
                      <button type="button" disabled={!owned || eq} onClick={() => onEquipSkin(charTab, sid)} className="storybook-btn mt-1.5 w-full rounded-xl bg-[#bae6fd] py-1 text-[10px] font-black disabled:opacity-50">
                        {eq ? '穿戴中' : owned ? '切换穿戴' : '唤取解锁'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Live Full-Body Showcase Stage */}
          <div className="flex flex-col items-center justify-between rounded-3xl border-[3px] border-ink bg-gradient-to-b from-[#2e1e36] via-[#3f2c44] to-[#23162b] p-4 text-center text-white">
            <div className="text-xs font-black text-[#fde047]">实时外观预览</div>
            <div className="relative flex h-64 w-full items-end justify-center">
              <div
                className="absolute bottom-6 h-10 w-36 rounded-full opacity-55"
                style={{ backgroundColor: curSkin.haloColor }}
              />
              <img src={getSkinUrl(curSkinId)} alt={curSkin.name} className="relative z-10 h-60 w-auto object-contain" />
              {curWeaponId && (
                <img
                  src={getWeaponUrl(curWeaponId)}
                  alt={WEAPON_DEFS[curWeaponId].name}
                  className="absolute right-2 top-8 z-20 h-16 w-16 animate-float-slow object-contain"
                />
              )}
            </div>
            <div className="w-full">
              <div className="text-sm font-black">{curSkin.name}</div>
              <div className="mt-0.5 text-[10px] font-bold text-white/80">{curSkin.desc}</div>
              <div className="mt-2 flex items-center justify-center gap-2">
                <span className="h-4 w-4 rounded-full border border-white" style={{ backgroundColor: curSkin.haloColor }} title="光环色" />
                <span className="h-4 w-4 rounded-full border border-white" style={{ backgroundColor: curSkin.trailColor }} title="拖尾色" />
                <span className="h-4 w-4 rounded-full border border-white" style={{ backgroundColor: curSkin.accentColor }} title="点缀色" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
