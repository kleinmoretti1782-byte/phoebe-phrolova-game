import React from 'react';
import { HelpCircle, Keyboard, Sparkles, X } from 'lucide-react';
import { getEmoteUrl } from '../engine/AssetLoader';

interface GuideModalProps {
  onClose: () => void;
}

const KEY_GROUPS = [
  {
    title: '移动与机动',
    accent: '#dbeafe',
    items: [
      { key: 'WASD / 方向键', desc: '360° 移动领队' },
      { key: 'Shift', desc: '短按闪避（极限时停）· 菲比御杖滑行 / 守岸人长按化蝶穿行' },
      { key: 'T', desc: '钩锁锚点飞跃 · 破韧 Boss 锁头下落猛击' },
    ],
  },
  {
    title: '核心战斗',
    accent: '#ffe4e6',
    items: [
      { key: '左键', desc: '三段普攻（赞妮大剑狂暴三连斩 / 守岸人追踪星芒）' },
      { key: '右键 (RMB)', desc: '战术技：菲比光盾 / 弗洛洛华尔兹 / 赞妮长按盾反 / 守岸人星盾' },
      { key: 'E', desc: '菲比镜环 / 弗洛洛重世 / 赞妮引爆光噪×2 / 守岸人星蝶回血' },
      { key: 'R / G', desc: 'R 单人解放（赞妮大剑狂暴 / 守岸人三阶免死星域）· G 合体技' },
      { key: 'Space', desc: '黄白双圈重合瞬间「逆势回击」弹反破韧' },
    ],
  },
  {
    title: '三人合轴与声骸',
    accent: '#fef9c3',
    items: [
      { key: '1 / 2 / 3 / Tab', desc: '三人小队瞬切合轴（原角色留场打完脱手技能！）' },
      { key: 'Q', desc: '释放主声骸技（赫卡忒在场额外追击）' },
      { key: 'F / C', desc: 'F 吸收掉落声骸 · C 配装/调谐/5合1融合' },
      { key: 'H / V / F1~F6', desc: 'H 指南速查 · V 20枚全角色表情轮盘' },
    ],
  },
];

export const GuideModal: React.FC<GuideModalProps> = ({ onClose }) => {
  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#281b28]/78 p-4">
      <div className="storybook-panel picnic-stripe flex max-h-[90vh] w-full max-w-4xl flex-col gap-3 overflow-y-auto rounded-[32px] p-5 animate-pop-in">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-ink bg-[#bbf7d0]">
              <HelpCircle className="h-5 w-5 text-[#14532d]" />
            </div>
            <div>
              <h2 className="text-xl font-black text-ink">一图看懂键位 &amp; 双角色 3 步傻瓜连招</h2>
              <p className="text-[11px] font-bold text-ink-soft">游戏已暂停 · 按 H 或点击按钮继续战斗（恢复时帧间隔自动安全钳制）</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="storybook-btn rounded-xl bg-cream p-2">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {/* Left: Grouped Keybinds */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-sm font-black text-ink">
              <Keyboard className="h-4 w-4 text-[#0284c7]" />键位速查表
            </div>
            {KEY_GROUPS.map((grp) => (
              <div key={grp.title} className="rounded-2xl border-2 border-ink p-3" style={{ backgroundColor: grp.accent }}>
                <div className="mb-1.5 text-xs font-black text-ink">{grp.title}</div>
                <div className="flex flex-col gap-1.5">
                  {grp.items.map((it) => (
                    <div key={it.key} className="flex items-start justify-between gap-2 rounded-xl bg-white/90 px-2.5 py-1.5 text-[11px] font-bold">
                      <kbd className="shrink-0 rounded-md border border-ink bg-cream px-1.5 py-0.5 font-mono text-[10px] font-black text-ink">{it.key}</kbd>
                      <span className="text-right text-ink-soft">{it.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Right: 3-Step Foolproof Combos + Mode & Meta Primer */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-sm font-black text-ink">
              <Sparkles className="h-4 w-4 text-[#d97706]" />全 4 角色核心连招 &amp; 光噪国家队合轴
            </div>

            <div className="flex flex-col gap-2 rounded-2xl border-2 border-ink bg-[#eff6ff] p-3">
              <div className="flex items-center gap-2">
                <img src={getEmoteUrl('phoebe', 4)} alt="菲比" className="h-12 w-12 rounded-xl border-2 border-ink bg-white object-contain p-0.5" />
                <div>
                  <div className="text-sm font-black text-[#1d4ed8]">菲比 · 衍射核爆流</div>
                  <div className="text-[10px] font-bold text-ink-soft">口诀：镜环聚怪 → 告解叠光噪 → 赦罪核爆</div>
                </div>
              </div>
              <ol className="flex flex-col gap-1 text-[11px] font-black text-ink">
                <li className="rounded-lg bg-white px-2.5 py-1">1. 按 <kbd className="rounded border border-ink bg-cream px-1">E</kbd> 放【镜之环】停滞聚怪（可二段瞬移进环）</li>
                <li className="rounded-lg bg-white px-2.5 py-1">2. 祈愿满时长按 <kbd className="rounded border border-ink bg-cream px-1">E</kbd> 切蓝光告解 → 重击叠满光噪</li>
                <li className="rounded-lg bg-white px-2.5 py-1">3. 长按 <kbd className="rounded border border-ink bg-cream px-1">左键</kbd> 切金光赦罪，再按 <kbd className="rounded border border-ink bg-[#ffe4e6] px-1">R</kbd> 誓愿收割！</li>
              </ol>
            </div>

            <div className="flex flex-col gap-2 rounded-2xl border-2 border-ink bg-[#fff1f2] p-3">
              <div className="flex items-center gap-2">
                <img src={getEmoteUrl('phrolova', 2)} alt="弗洛洛" className="h-12 w-12 rounded-xl border-2 border-ink bg-white object-contain p-0.5" />
                <div>
                  <div className="text-sm font-black text-phrolova">弗洛洛 · 赫卡忒协奏流</div>
                  <div className="text-[10px] font-bold text-ink-soft">口诀：攒满6音符 → 长按定音 → 切人狂按Q</div>
                </div>
              </div>
              <ol className="flex flex-col gap-1 text-[11px] font-black text-ink">
                <li className="rounded-lg bg-white px-2.5 py-1">1. <kbd className="rounded border border-ink bg-cream px-1">E</kbd> 进重世接左键/E，攒满技能栏上方 6 枚【乐声】</li>
                <li className="rounded-lg bg-white px-2.5 py-1">2. 6 音符亮起后长按 <kbd className="rounded border border-ink bg-cream px-1">左键</kbd> 释放【谱曲终末】进入定音</li>
                <li className="rounded-lg bg-white px-2.5 py-1">3. 按 <kbd className="rounded border border-ink bg-[#ffe4e6] px-1">R</kbd> 召唤赫卡忒，切菲比站场每按 <kbd className="rounded border border-ink bg-[#f3e8ff] px-1">Q</kbd> 触发追击！</li>
              </ol>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-1 rounded-2xl border-2 border-ink bg-[#fff7ed] p-2.5">
                <div className="flex items-center gap-1.5">
                  <img src={getEmoteUrl('zani', 1)} alt="赞妮" className="h-9 w-9 rounded-lg border border-ink bg-white object-contain" />
                  <div>
                    <div className="text-xs font-black text-[#c2410c]">赞妮 · 盾反大剑狂暴</div>
                    <div className="text-[9px] font-bold text-ink-soft">长按右键盾反 → E引爆菲比光噪 → R大剑狂暴！</div>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-1 rounded-2xl border-2 border-ink bg-[#f0f9ff] p-2.5">
                <div className="flex items-center gap-1.5">
                  <img src={getEmoteUrl('shorekeeper', 0)} alt="守岸人" className="h-9 w-9 rounded-lg border border-ink bg-white object-contain" />
                  <div>
                    <div className="text-xs font-black text-[#0369a1]">守岸人 · 三阶免死星域</div>
                    <div className="text-[9px] font-bold text-ink-soft">R展开星域 → 变奏切人进化至3阶 → Shift长按化蝶！</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border-2 border-ink bg-[#fefce8] p-2.5 text-[10px] font-bold leading-relaxed text-ink-soft">
              <div className="mb-0.5 font-black text-ink">四大模式 &amp; 养成速览</div>
              <div>• <b>声骸潮</b>：6分钟3幕+烤串休整 · <b>全息六阶</b>：自选12危机Boss速通</div>
              <div>• <b>逆境深塔</b>：紧凑角斗场爬塔 · <b>演练场</b>：DPS木桩与赫卡忒四连鞭特训</div>
              <div>• 局内按 <b>C</b> 调谐赌双暴与5合1融合；主界面可进<b>星声唤取</b>与<b>专武/涂装</b>衣橱！</div>
            </div>
          </div>
        </div>

        <button type="button" onClick={onClose} className="storybook-btn w-full rounded-2xl bg-[#fde047] py-2.5 text-sm font-black text-ink">
          看懂了！继续战斗 (H / Esc)
        </button>
      </div>
    </div>
  );
};
