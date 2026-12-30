import type { BanterEntry, CharacterId, EmoteIndex } from './types';

export interface EmoteMeta {
  char: CharacterId;
  index: EmoteIndex;
  code: string;
  label: string;
  hotkeyDesc: string;
  quote: string;
}

export const EMOTE_CATALOG: EmoteMeta[] = [
  { char: 'phoebe', index: 0, code: 'happy_bbq', label: '干饭啾比', hotkeyDesc: 'F1', quote: '哇！这只声骸好像很好吃……不是，很强！' },
  { char: 'phoebe', index: 1, code: 'starry_fever', label: '星星眼狂热', hotkeyDesc: 'F2', quote: '启明之誓愿——闪耀吧镜之环！' },
  { char: 'phoebe', index: 2, code: 'clueless_q', label: '没头脑疑惑', hotkeyDesc: 'F3', quote: '欸？这个金色宝箱刚才是不是舔了我一下？' },
  { char: 'phoebe', index: 3, code: 'dizzy_panic', label: '晕头转向', hotkeyDesc: 'F4', quote: '呜哇！120 级红名怪怎么追过来啦！' },
  { char: 'phoebe', index: 4, code: 'smug_proud', label: '得意叉腰', hotkeyDesc: 'F5', quote: '铛！铛！铛！本啾比弹反超厉害吧！' },
  { char: 'phoebe', index: 5, code: 'sad_cry', label: '哭唧唧', hotkeyDesc: 'F6', quote: '呜呜弗洛洛快切人救我呀！' },

  { char: 'phrolova', index: 0, code: 'deadpan_baton', label: '死鱼眼指挥', hotkeyDesc: 'F1', quote: '……先把那只彩虹异相河豚留住。' },
  { char: 'phrolova', index: 1, code: 'exasperated_dark', label: '嫌弃黑线', hotkeyDesc: 'F2', quote: '那只棱镜免疫衍射，换我上场。' },
  { char: 'phrolova', index: 2, code: 'serious_ult', label: '红眼认真指挥', hotkeyDesc: 'F3', quote: '赫卡忒就位——以六乐声奏响终末！' },
  { char: 'phrolova', index: 3, code: 'shocked_sweat', label: '震惊无语', hotkeyDesc: 'F4', quote: '……你居然真的空手弹了四下红名鞭子？' },
  { char: 'phrolova', index: 4, code: 'tsundere_blush', label: '傲娇脸红', hotkeyDesc: 'F5', quote: '协奏变奏接得还不赖……勉强夸你一句。' },
  { char: 'phrolova', index: 5, code: 'exhausted_soul', label: '灵魂出窍', hotkeyDesc: 'F6', quote: '全息 6 的红名精英……工伤保险翻倍。' },
];

export const BANTER_LINES = {
  parry: [
    { phoebe: '铛——！弹飞它啦！', phrolova: '漂亮，继续削白条！' },
    { phoebe: '黄金双圈太好按啦！', phrolova: '逆势回击命中，破韧近在眼前。' },
  ],
  stagger: [
    { phoebe: '它趴下啦！赦罪大爆发！', phrolova: '五秒瘫痪窗口——全火力倾泻！' },
  ],
  shiny: [
    { phoebe: '哇！彩虹闪光异相声骸！', phrolova: '别让它跑了，掉满词条金声骸！' },
  ],
  red120: [
    { phoebe: '救命！头顶 Lv.120 红字在冒电！', phrolova: '高危奇遇怪——不强求击杀，想踢馆就弹反它！' },
  ],
  switchToPhoebe: [
    { phoebe: '镜之环展开！交给我吧！', phrolova: '赫卡忒留场协同，按 Q 就能触发强化斩击！' },
  ],
  switchToPhrolova: [
    { phoebe: '光噪叠好啦，快用彼岸花收割！', phrolova: '重世起手——亡与死的乐章。' },
  ],
  mimic: [
    { phoebe: '哇啊！宝箱长舌头咬人啦！', phrolova: '那是欺诈奇藏，打死必爆好声骸。' },
  ],
  libPhoebe: [
    { phoebe: '启明之誓愿——碎镜光辉！', phrolova: '……真刺眼，不过干得不错。' },
  ],
  libPhrolova: [
    { phoebe: '哇好大的红眼赫卡忒！', phrolova: '指挥状态展开——六枚乐声，齐鸣！' },
  ],
  absorbShiny: [
    { phoebe: '闪光金声骸到手啦！', phrolova: '按 C 一键最优装配试试看。' },
  ],
  biome2: [
    { phoebe: '地板裂开冒火啦！', phrolova: '焚炎悲恸荒原——准备迎接叹息古龙。' },
  ],
  biome3: [
    { phoebe: '好华丽的终末歌剧院！', phrolova: '站进暗红聚光灯暴击 +50%，迎接梦魇·赫卡忒！' },
  ],
};

export class BanterSystem {
  public phoebeEmote: EmoteIndex = 0;
  public phrolovaEmote: EmoteIndex = 0;
  public phoebeBanter: BanterEntry | null = null;
  public phrolovaBanter: BanterEntry | null = null;
  private lockTimer = 0;
  private nextId = 1;

  reset(): void {
    this.phoebeEmote = 0;
    this.phrolovaEmote = 0;
    this.phoebeBanter = null;
    this.phrolovaBanter = null;
    this.lockTimer = 0;
  }

  setEmote(char: CharacterId, emote: EmoteIndex, text?: string, ttl = 2.6, lockSec = 0): void {
    if (char === 'phoebe') {
      this.phoebeEmote = emote;
      if (text) this.phoebeBanter = { character: 'phoebe', emote, text, ttl, maxTtl: ttl, id: this.nextId++ };
    } else {
      this.phrolovaEmote = emote;
      if (text) this.phrolovaBanter = { character: 'phrolova', emote, text, ttl, maxTtl: ttl, id: this.nextId++ };
    }
    if (lockSec > this.lockTimer) this.lockTimer = lockSec;
  }

  triggerPair(
    pEmote: EmoteIndex,
    rEmote: EmoteIndex,
    pair?: { phoebe: string; phrolova: string },
    ttl = 2.8,
    lockSec = 0.7
  ): void {
    this.setEmote('phoebe', pEmote, pair?.phoebe, ttl, lockSec);
    this.setEmote('phrolova', rEmote, pair?.phrolova, ttl, lockSec);
  }

  update(dt: number, hpRatio: number): void {
    if (this.phoebeBanter && (this.phoebeBanter.ttl -= dt) <= 0) this.phoebeBanter = null;
    if (this.phrolovaBanter && (this.phrolovaBanter.ttl -= dt) <= 0) this.phrolovaBanter = null;
    if (this.lockTimer > 0) {
      this.lockTimer = Math.max(0, this.lockTimer - dt);
      return;
    }
    if (hpRatio <= 0.25) {
      this.phoebeEmote = 5;
      this.phrolovaEmote = 5;
      return;
    }
    if (!this.phoebeBanter) this.phoebeEmote = 0;
    if (!this.phrolovaBanter) this.phrolovaEmote = 0;
  }
}
