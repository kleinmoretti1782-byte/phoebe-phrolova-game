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
  { char: 'phoebe', index: 0, code: 'happy_bbq', label: '干饭啾比', hotkeyDesc: '1', quote: '哇！刚出炉的烤串香喷喷！' },
  { char: 'phoebe', index: 1, code: 'starry_fever', label: '星星眼狂热', hotkeyDesc: '2', quote: '这就是闪闪发光的协奏曲吗！' },
  { char: 'phoebe', index: 2, code: 'clueless_q', label: '没头脑疑惑', hotkeyDesc: '3', quote: '欸？刚才是不是漏了一拍？' },
  { char: 'phoebe', index: 3, code: 'dizzy_panic', label: '晕头转向', hotkeyDesc: '4', quote: '呜哇哇好晕，烤串在转圈圈！' },
  { char: 'phoebe', index: 4, code: 'smug_proud', label: '得意叉腰', hotkeyDesc: '5', quote: '嘿嘿，连按十下是不是超厉害！' },
  { char: 'phoebe', index: 5, code: 'sad_cry', label: '哭唧唧', hotkeyDesc: '6', quote: '疼疼疼……弗诺诺救命呀！' },

  { char: 'phrolova', index: 0, code: 'deadpan_baton', label: '死鱼眼指挥', hotkeyDesc: '1', quote: '……把串拿远点，沾到谱子了。' },
  { char: 'phrolova', index: 1, code: 'exasperated_dark', label: '嫌弃黑线', hotkeyDesc: '2', quote: '别再像无头苍蝇一样乱跑了！' },
  { char: 'phrolova', index: 2, code: 'serious_ult', label: '红眼认真指挥', hotkeyDesc: '3', quote: '全乐章就位——以彼岸之名合奏！' },
  { char: 'phrolova', index: 3, code: 'shocked_sweat', label: '震惊无语', hotkeyDesc: '4', quote: '你……你是怎么踩到这个拍子上的？' },
  { char: 'phrolova', index: 4, code: 'tsundere_blush', label: '傲娇脸红', hotkeyDesc: '5', quote: '才、才不是夸你合拍呢……笨蛋。' },
  { char: 'phrolova', index: 5, code: 'exhausted_soul', label: '灵魂出窍', hotkeyDesc: '6', quote: '我的工伤保险……谁来报销一下……' },
];

export const BANTER_LINES = {
  yank: [
    { phoebe: '欸？怎么飞回来啦！', phrolova: '琴弦都快扯断了，给我待在身边！' },
    { phoebe: '我只是想追那只烤串怪嘛！', phrolova: '追丢了你自己负责，回来！' },
    { phoebe: '哇——好有弹性的绳子！', phrolova: '……这不是跳绳，是共鸣弦！' },
  ],
  pickupSkewer: [
    { phoebe: '真香！分你一口！', phrolova: '……我只吃边上不辣的那块。' },
    { phoebe: '烤串万岁——！', phrolova: '注意别滴油在琴弦上。' },
  ],
  charred: [
    { phoebe: '咳咳咳！！这串喷火啦！', phrolova: '早就说了别烤过头……快离我远点！' },
  ],
  missBeat: [
    { phoebe: '哎呀手滑了！', phrolova: '我的耳朵……刚那一下绝对走音了。' },
    { phoebe: '再来一次肯定中！', phrolova: '第四拍！是第四拍！红圈闪的时候！' },
  ],
  combo10: [
    { phoebe: '哼哼，本啾比是节奏天才！', phrolova: '……勉强算是及格了。别得意。' },
    { phoebe: '弗诺诺你是不是笑啦？', phrolova: '没、没有！那是灯光反光！' },
  ],
  overdrive: [
    { phoebe: '超级闪耀二重奏——出发！', phrolova: '协奏过载展开，跟上我的指挥！' },
  ],
  lowHp: [
    { phoebe: '呜哇哇要吃光烤串才能撑住！', phrolova: '我已经能看见自己的魂在飘了……' },
  ],
  revive: [
    { phoebe: '唔…还好留了半串肉！', phrolova: '下次敢这么乱冲，连半串都没得吃。' },
  ],
  levelUp: [
    { phoebe: '升级啦升级啦！', phrolova: '挑个靠谱的，别全拿零食。' },
  ],
};

export class BanterSystem {
  public phoebeEmote: EmoteIndex = 0;
  public phoebeEmoteTick = 0;
  public phrolovaEmote: EmoteIndex = 0;
  public phrolovaEmoteTick = 0;

  public phoebeBanter: BanterEntry | null = null;
  public phrolovaBanter: BanterEntry | null = null;

  private lockTimer = 0;
  private nextId = 1;
  private lastLowHpWarn = -999;

  reset(): void {
    this.phoebeEmote = 0;
    this.phrolovaEmote = 0;
    this.phoebeBanter = null;
    this.phrolovaBanter = null;
    this.lockTimer = 0;
    this.lastLowHpWarn = -999;
  }

  setEmote(char: CharacterId, emote: EmoteIndex, text?: string, ttl = 2.6, lockSec = 0): void {
    if (char === 'phoebe') {
      this.phoebeEmote = emote;
      this.phoebeEmoteTick++;
      if (text) {
        this.phoebeBanter = { character: 'phoebe', emote, text, ttl, maxTtl: ttl, id: this.nextId++ };
      }
    } else {
      this.phrolovaEmote = emote;
      this.phrolovaEmoteTick++;
      if (text) {
        this.phrolovaBanter = { character: 'phrolova', emote, text, ttl, maxTtl: ttl, id: this.nextId++ };
      }
    }
    if (lockSec > this.lockTimer) this.lockTimer = lockSec;
  }

  triggerPair(
    pEmote: EmoteIndex,
    rEmote: EmoteIndex,
    pair?: { phoebe: string; phrolova: string },
    ttl = 2.8,
    lockSec = 0.8
  ): void {
    this.setEmote('phoebe', pEmote, pair?.phoebe, ttl, lockSec);
    this.setEmote('phrolova', rEmote, pair?.phrolova, ttl, lockSec);
  }

  update(dt: number, timeSec: number, hpRatio: number, overdriveActive: boolean): void {
    if (this.phoebeBanter) {
      this.phoebeBanter.ttl -= dt;
      if (this.phoebeBanter.ttl <= 0) this.phoebeBanter = null;
    }
    if (this.phrolovaBanter) {
      this.phrolovaBanter.ttl -= dt;
      if (this.phrolovaBanter.ttl <= 0) this.phrolovaBanter = null;
    }
    if (this.lockTimer > 0) {
      this.lockTimer = Math.max(0, this.lockTimer - dt);
      return;
    }

    if (overdriveActive) {
      if (this.phoebeEmote !== 1) this.setEmote('phoebe', 1);
      if (this.phrolovaEmote !== 2) this.setEmote('phrolova', 2);
      return;
    }

    if (hpRatio <= 0.25) {
      if (this.phoebeEmote !== 5) this.setEmote('phoebe', 5);
      if (this.phrolovaEmote !== 5) this.setEmote('phrolova', 5);
      if (timeSec - this.lastLowHpWarn > 14) {
        this.lastLowHpWarn = timeSec;
        this.triggerPair(5, 5, BANTER_LINES.lowHp[0], 3.0, 1.0);
      }
      return;
    }

    // Gentle recovery to baseline idle expressions
    if (this.phoebeEmote !== 0 && !this.phoebeBanter) this.setEmote('phoebe', 0);
    if (this.phrolovaEmote !== 0 && !this.phrolovaBanter) this.setEmote('phrolova', 0);
  }
}
