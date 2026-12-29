export interface ZhuyinSymbolInfo {
  symbol: string;
  group: 'initial' | 'medial' | 'final';
  subGroup: string;
  pinyin: string;
  moeChar: string; // Taiwan MOE homophone for clean zh-TW TTS
  englishCue: string;
  articulationTip: string;
  mnemonic: string;
  keyboardKey: string;
  examples: { hanzi: string; zhuyin: string; pinyin: string; en: string }[];
}

export const ZHUYIN_SYMBOLS: ZhuyinSymbolInfo[] = [
  // === 21 INITIALS (聲母) ===
  { symbol: 'ㄅ', group: 'initial', subGroup: 'Labials (唇音)', pinyin: 'b', moeChar: '波', englishCue: 'unaspirated "p" in "spy"', articulationTip: 'Close both lips gently and release with NO puff of air.', mnemonic: 'Derived from 包 (bāo, wrap) — looks like a wrapped pouch.', keyboardKey: '1', examples: [{ hanzi: '半導體', zhuyin: 'ㄅㄢˋ ㄉㄠˇ ㄊㄧˇ', pinyin: 'bàn dǎo tǐ', en: 'semiconductor' }, { hanzi: '便當', zhuyin: 'ㄅㄧㄢˋ ㄉㄤ', pinyin: 'biàn dāng', en: 'bento box' }, { hanzi: '台北', zhuyin: 'ㄊㄞˊ ㄅㄟˇ', pinyin: 'Tái běi', en: 'Taipei' }] },
  { symbol: 'ㄆ', group: 'initial', subGroup: 'Labials (唇音)', pinyin: 'p', moeChar: '坡', englishCue: 'aspirated "p" in "pie"', articulationTip: 'Close both lips and release with a strong puff of air.', mnemonic: 'Derived from 攵 (strike) — a crisp pop of air.', keyboardKey: 'q', examples: [{ hanzi: '朋友', zhuyin: 'ㄆㄥˊ ㄧㄡˇ', pinyin: 'péng yǒu', en: 'friend' }, { hanzi: '晶片', zhuyin: 'ㄐㄧㄥ ㄆㄧㄢˋ', pinyin: 'jīng piàn', en: 'chip' }, { hanzi: '曝光', zhuyin: 'ㄆㄨˋ ㄍㄨㄤ', pinyin: 'pù guāng', en: 'exposure' }] },
  { symbol: 'ㄇ', group: 'initial', subGroup: 'Labials (唇音)', pinyin: 'm', moeChar: '摸', englishCue: '"m" in "mother"', articulationTip: 'Lips closed, sound resonates smoothly through the nose.', mnemonic: 'Derived from 冂 (cover/mantle) — looks like a draped cloth.', keyboardKey: 'a', examples: [{ hanzi: '麻煩', zhuyin: 'ㄇㄚˊ ㄈㄢˊ', pinyin: 'má fán', en: 'trouble / please' }, { hanzi: '奈米', zhuyin: 'ㄋㄞˋ ㄇㄧˇ', pinyin: 'nài mǐ', en: 'nanometer' }, { hanzi: '薄膜', zhuyin: 'ㄅㄛˊ ㄇㄛˊ', pinyin: 'bó mó', en: 'thin film' }] },
  { symbol: 'ㄈ', group: 'initial', subGroup: 'Labials (唇音)', pinyin: 'f', moeChar: '佛', englishCue: '"f" in "fun"', articulationTip: 'Upper teeth lightly touch lower lip; steady air friction.', mnemonic: 'Derived from 匚 (box) — shaped like an open frame.', keyboardKey: 'z', examples: [{ hanzi: '方便', zhuyin: 'ㄈㄤ ㄅㄧㄢˋ', pinyin: 'fāng biàn', en: 'convenient' }, { hanzi: '發票', zhuyin: 'ㄈㄚ ㄆㄧㄠˋ', pinyin: 'fā piào', en: 'receipt' }, { hanzi: '封裝', zhuyin: 'ㄈㄥ ㄓㄨㄤ', pinyin: 'fēng zhuāng', en: 'packaging' }] },

  { symbol: 'ㄉ', group: 'initial', subGroup: 'Alveolars (舌尖音)', pinyin: 'd', moeChar: '得', englishCue: 'unaspirated "t" in "stay"', articulationTip: 'Tongue tip taps behind upper teeth with NO puff of air.', mnemonic: 'Derived from 刀 (dāo, knife).', keyboardKey: '2', examples: [{ hanzi: '電晶體', zhuyin: 'ㄉㄧㄢˋ ㄐㄧㄥ ㄊㄧˇ', pinyin: 'diàn jīng tǐ', en: 'transistor' }, { hanzi: '蛋餅', zhuyin: 'ㄉㄢˋ ㄅㄧㄥˇ', pinyin: 'dàn bǐng', en: 'egg crepe' }, { hanzi: '大學', zhuyin: 'ㄉㄚˋ ㄒㄩㄝˊ', pinyin: 'dà xué', en: 'university' }] },
  { symbol: 'ㄊ', group: 'initial', subGroup: 'Alveolars (舌尖音)', pinyin: 't', moeChar: '特', englishCue: 'aspirated "t" in "top"', articulationTip: 'Tongue tip behind upper teeth; release with a strong puff of air.', mnemonic: 'Looks like a tilted "t" with a crossbar.', keyboardKey: 'w', examples: [{ hanzi: '台灣', zhuyin: 'ㄊㄞˊ ㄨㄢ', pinyin: 'Tái wān', en: 'Taiwan' }, { hanzi: '同學', zhuyin: 'ㄊㄨㄥˊ ㄒㄩㄝˊ', pinyin: 'tóng xué', en: 'classmate' }, { hanzi: '梯度', zhuyin: 'ㄊㄧ ㄉㄨˋ', pinyin: 'tī dù', en: 'gradient' }] },
  { symbol: 'ㄋ', group: 'initial', subGroup: 'Alveolars (舌尖音)', pinyin: 'n', moeChar: '訥', englishCue: '"n" in "nice"', articulationTip: 'Tongue tip against alveolar ridge; nasal airflow.', mnemonic: 'Derived from 乃 (nǎi).', keyboardKey: 's', examples: [{ hanzi: '你好', zhuyin: 'ㄋㄧˇ ㄏㄠˇ', pinyin: 'nǐ hǎo', en: 'hello' }, { hanzi: '能隙', zhuyin: 'ㄋㄥˊ ㄒㄧˋ', pinyin: 'néng xì', en: 'bandgap' }, { hanzi: '奶茶', zhuyin: 'ㄋㄞˇ ㄔㄚˊ', pinyin: 'nǎi chá', en: 'milk tea' }] },
  { symbol: 'ㄌ', group: 'initial', subGroup: 'Alveolars (舌尖音)', pinyin: 'l', moeChar: '勒', englishCue: '"l" in "light"', articulationTip: 'Tongue tip touches ridge; air flows cleanly around both sides.', mnemonic: 'Derived from 力 (lì, strength).', keyboardKey: 'x', examples: [{ hanzi: '良率', zhuyin: 'ㄌㄧㄤˊ ㄌㄩˋ', pinyin: 'liáng lǜ', en: 'yield rate' }, { hanzi: '垃圾', zhuyin: 'ㄌㄜˋ ㄙㄜˋ', pinyin: 'lè sè', en: 'trash (TW)' }, { hanzi: '雷射', zhuyin: 'ㄌㄟˊ ㄕㄜˋ', pinyin: 'léi shè', en: 'laser' }] },

  { symbol: 'ㄍ', group: 'initial', subGroup: 'Velars (舌根音)', pinyin: 'g', moeChar: '哥', englishCue: 'unaspirated "k" in "sky"', articulationTip: 'Back of tongue lifts to soft palate; release with NO puff of air.', mnemonic: 'Looks like a sharp angle/elbow (<).', keyboardKey: 'e', examples: [{ hanzi: '高鐵', zhuyin: 'ㄍㄠ ㄊㄧㄝˇ', pinyin: 'gāo tiě', en: 'High Speed Rail' }, { hanzi: '光罩', zhuyin: 'ㄍㄨㄤ ㄓㄠˋ', pinyin: 'guāng zhào', en: 'photomask' }, { hanzi: '公車', zhuyin: 'ㄍㄨㄥ ㄔㄜ', pinyin: 'gōng chē', en: 'bus' }] },
  { symbol: 'ㄎ', group: 'initial', subGroup: 'Velars (舌根音)', pinyin: 'k', moeChar: '科', englishCue: 'aspirated "k" in "key"', articulationTip: 'Same tongue position as ㄍ, released with a strong burst of air.', mnemonic: 'Derived from 丂 (exhale breath).', keyboardKey: 'd', examples: [{ hanzi: '咖啡', zhuyin: 'ㄎㄚ ㄈㄟ', pinyin: 'kā fēi', en: 'coffee' }, { hanzi: '蝕刻', zhuyin: 'ㄕˊ ㄎㄜˋ', pinyin: 'shí kè', en: 'etching' }, { hanzi: '科學', zhuyin: 'ㄎㄜ ㄒㄩㄝˊ', pinyin: 'kē xué', en: 'science' }] },
  { symbol: 'ㄏ', group: 'initial', subGroup: 'Velars (舌根音)', pinyin: 'h', moeChar: '喝', englishCue: 'breathy "h" in "hot"', articulationTip: 'Gentle friction at the back of the throat (softer in Taiwan than Beijing).', mnemonic: 'Derived from 厂 (cliff).', keyboardKey: 'c', examples: [{ hanzi: '好吃', zhuyin: 'ㄏㄠˇ ㄔ', pinyin: 'hǎo chī', en: 'delicious' }, { hanzi: '函數', zhuyin: 'ㄏㄢˊ ㄕㄨˋ', pinyin: 'hán shù', en: 'function' }, { hanzi: '環繞閘極', zhuyin: 'ㄏㄨㄢˊ ㄖㄠˋ ㄓㄚˊ ㄐㄧˊ', pinyin: 'huán rào zhá jí', en: 'GAA' }] },

  { symbol: 'ㄐ', group: 'initial', subGroup: 'Palatals (舌面音)', pinyin: 'j', moeChar: '基', englishCue: 'unaspirated "j" in "jeep" (tongue flat)', articulationTip: 'Press tongue blade flat behind lower teeth; pairs ONLY with ㄧ and ㄩ.', mnemonic: 'Derived from 丩 (twine).', keyboardKey: 'r', examples: [{ hanzi: '捷運', zhuyin: 'ㄐㄧㄝˊ ㄩㄣˋ', pinyin: 'jié yùn', en: 'MRT' }, { hanzi: '晶圓', zhuyin: 'ㄐㄧㄥ ㄩㄢˊ', pinyin: 'jīng yuán', en: 'wafer' }, { hanzi: '矩陣', zhuyin: 'ㄐㄩˇ ㄓㄣˋ', pinyin: 'jǔ zhèn', en: 'matrix' }] },
  { symbol: 'ㄑ', group: 'initial', subGroup: 'Palatals (舌面音)', pinyin: 'q', moeChar: '欺', englishCue: 'aspirated "ch" in "cheese" (lips spread)', articulationTip: 'Same flat tongue as ㄐ, with a crisp burst of air; pairs ONLY with ㄧ and ㄩ.', mnemonic: 'Looks like a sharp "<" arrow shooting air out.', keyboardKey: 'f', examples: [{ hanzi: '請問', zhuyin: 'ㄑㄧㄥˇ ㄨㄣˋ', pinyin: 'qǐng wèn', en: 'excuse me' }, { hanzi: '清華', zhuyin: 'ㄑㄧㄥ ㄏㄨㄚˊ', pinyin: 'Qīng huá', en: 'NTHU' }, { hanzi: '遷移率', zhuyin: 'ㄑㄧㄢ ㄧˊ ㄌㄩˋ', pinyin: 'qiān yí lǜ', en: 'mobility' }] },
  { symbol: 'ㄒ', group: 'initial', subGroup: 'Palatals (舌面音)', pinyin: 'x', moeChar: '希', englishCue: 'whispered "sh" in "sheep" (smile)', articulationTip: 'Smile slightly, tongue tip down behind lower teeth; pairs ONLY with ㄧ and ㄩ.', mnemonic: 'Derived from 下 (xià, down).', keyboardKey: 'v', examples: [{ hanzi: '謝謝', zhuyin: 'ㄒㄧㄝˋ ㄒㄧㄝ˙', pinyin: 'xiè xie', en: 'thank you' }, { hanzi: '新竹', zhuyin: 'ㄒㄧㄣ ㄓㄨˊ', pinyin: 'Xīn zhú', en: 'Hsinchu' }, { hanzi: '線性代數', zhuyin: 'ㄒㄧㄢˋ ㄒㄧㄥˋ ㄉㄞˋ ㄕㄨˋ', pinyin: 'xiàn xìng dài shù', en: 'linear algebra' }] },

  { symbol: 'ㄓ', group: 'initial', subGroup: 'Retroflexes (翹舌音)', pinyin: 'zh', moeChar: '知', englishCue: 'unaspirated "j" in "jar" (tongue curled)', articulationTip: 'Curl tongue tip slightly up/back (softer in casual Taiwan speech); stands alone without ㄧ.', mnemonic: 'Derived from 之 (zhī).', keyboardKey: '5', examples: [{ hanzi: '珍珠奶茶', zhuyin: 'ㄓㄣ ㄓㄨ ㄋㄞˇ ㄔㄚˊ', pinyin: 'zhēn zhū nǎi chá', en: 'bubble tea' }, { hanzi: '製程', zhuyin: 'ㄓˋ ㄔㄥˊ', pinyin: 'zhì chéng', en: 'process' }, { hanzi: '閘極', zhuyin: 'ㄓㄚˊ ㄐㄧˊ', pinyin: 'zhá jí', en: 'gate' }] },
  { symbol: 'ㄔ', group: 'initial', subGroup: 'Retroflexes (翹舌音)', pinyin: 'ch', moeChar: '吃', englishCue: 'aspirated "ch" in "church"', articulationTip: 'Same curled tongue as ㄓ with strong puff of air; stands alone without ㄧ.', mnemonic: 'Derived from 彳 (step).', keyboardKey: 't', examples: [{ hanzi: '超商', zhuyin: 'ㄔㄠ ㄕㄤ', pinyin: 'chāo shāng', en: 'convenience store' }, { hanzi: '程式', zhuyin: 'ㄔㄥˊ ㄕˋ', pinyin: 'chéng shì', en: 'program' }, { hanzi: '穿隧', zhuyin: 'ㄔㄨㄢ ㄙㄨㄟˋ', pinyin: 'chuān suì', en: 'tunneling' }] },
  { symbol: 'ㄕ', group: 'initial', subGroup: 'Retroflexes (翹舌音)', pinyin: 'sh', moeChar: '詩', englishCue: '"sh" in "shirt"', articulationTip: 'Tongue slightly curled up; continuous friction; stands alone without ㄧ.', mnemonic: 'Derived from 尸 (shī).', keyboardKey: 'g', examples: [{ hanzi: '老師', zhuyin: 'ㄌㄠˇ ㄕ', pinyin: 'lǎo shī', en: 'teacher' }, { hanzi: '蝕刻', zhuyin: 'ㄕˊ ㄎㄜˋ', pinyin: 'shí kè', en: 'etching' }, { hanzi: '實驗室', zhuyin: 'ㄕˊ ㄧㄢˋ ㄕˋ', pinyin: 'shí yàn shì', en: 'laboratory' }] },
  { symbol: 'ㄖ', group: 'initial', subGroup: 'Retroflexes (翹舌音)', pinyin: 'r', moeChar: '日', englishCue: 'blend of "r" in "run" + "z" in "azure"', articulationTip: 'Tongue curled back without touching roof; voiced gentle hum.', mnemonic: 'Derived from 日 (rì, sun).', keyboardKey: 'b', examples: [{ hanzi: '軟體', zhuyin: 'ㄖㄨㄢˇ ㄊㄧˇ', pinyin: 'ruǎn tǐ', en: 'software' }, { hanzi: '熱力學', zhuyin: 'ㄖㄜˋ ㄌㄧˋ ㄒㄩㄝˊ', pinyin: 'rè lì xué', en: 'thermodynamics' }, { hanzi: '日本', zhuyin: 'ㄖˋ ㄅㄣˇ', pinyin: 'Rì běn', en: 'Japan' }] },

  { symbol: 'ㄗ', group: 'initial', subGroup: 'Dental Sibilants (平舌音)', pinyin: 'z', moeChar: '資', englishCue: 'unaspirated "ds" in "kids"', articulationTip: 'Tongue flat behind front teeth, NO air puff; stands alone without ㄧ.', mnemonic: 'Derived from 卩 (seal).', keyboardKey: 'y', examples: [{ hanzi: '早安', zhuyin: 'ㄗㄠˇ ㄢ', pinyin: 'zǎo ān', en: 'good morning' }, { hanzi: '載具', zhuyin: 'ㄗㄞˇ ㄐㄩˋ', pinyin: 'zǎi jù', en: 'digital receipt carrier' }, { hanzi: '資訊', zhuyin: 'ㄗ ㄒㄩㄣˋ', pinyin: 'zī xùn', en: 'information' }] },
  { symbol: 'ㄘ', group: 'initial', subGroup: 'Dental Sibilants (平舌音)', pinyin: 'c', moeChar: '雌', englishCue: 'aspirated "ts" in "cats"', articulationTip: 'Flat tongue behind teeth with a sharp "ts!" burst of air.', mnemonic: 'Derived from 七 (qī).', keyboardKey: 'h', examples: [{ hanzi: '早餐店', zhuyin: 'ㄗㄠˇ ㄘㄢ ㄉㄧㄢˋ', pinyin: 'zǎo cān diàn', en: 'breakfast shop' }, { hanzi: '測試', zhuyin: 'ㄘㄜˋ ㄕˋ', pinyin: 'cè shì', en: 'testing' }, { hanzi: '磁通量', zhuyin: 'ㄘˊ ㄊㄨㄥ ㄌㄧㄤˋ', pinyin: 'cí tōng liàng', en: 'magnetic flux' }] },
  { symbol: 'ㄙ', group: 'initial', subGroup: 'Dental Sibilants (平舌音)', pinyin: 's', moeChar: '思', englishCue: '"s" in "sun"', articulationTip: 'Flat tongue behind teeth; crisp continuous hiss.', mnemonic: 'Derived from 厶 (private/self).', keyboardKey: 'n', examples: [{ hanzi: '伺服器', zhuyin: 'ㄙˋ ㄈㄨˊ ㄑㄧˋ', pinyin: 'sì fú qì', en: 'server' }, { hanzi: '散度', zhuyin: 'ㄙㄢˋ ㄉㄨˋ', pinyin: 'sàn dù', en: 'divergence' }, { hanzi: '不好意思', zhuyin: 'ㄅㄨˋ ㄏㄠˇ ㄧˋ ㄙ˙', pinyin: 'bù hǎo yì si', en: 'excuse me' }] },

  // === 3 MEDIALS (介音) ===
  { symbol: 'ㄧ', group: 'medial', subGroup: 'Medials (介音)', pinyin: 'i / y', moeChar: '衣', englishCue: '"ee" in "see"', articulationTip: 'Spread lips wide like a smile; bridges initials and finals.', mnemonic: 'Derived from 一 (yī, one). Written horizontally in horizontal text.', keyboardKey: 'u', examples: [{ hanzi: '影片', zhuyin: 'ㄧㄥˇ ㄆㄧㄢˋ', pinyin: 'yǐng piàn', en: 'video' }, { hanzi: '微影', zhuyin: 'ㄨㄟˊ ㄧㄥˇ', pinyin: 'wéi yǐng', en: 'lithography' }, { hanzi: '夜市', zhuyin: 'ㄧㄝˋ ㄕˋ', pinyin: 'yè shì', en: 'night market' }] },
  { symbol: 'ㄨ', group: 'medial', subGroup: 'Medials (介音)', pinyin: 'u / w', moeChar: '屋', englishCue: '"oo" in "food"', articulationTip: 'Round your lips tightly forward.', mnemonic: 'Derived from 五 (wǔ, five).', keyboardKey: 'j', examples: [{ hanzi: '物理', zhuyin: 'ㄨˋ ㄌㄧˇ', pinyin: 'wù lǐ', en: 'physics' }, { hanzi: '無塵室', zhuyin: 'ㄨˊ ㄔㄣˊ ㄕˋ', pinyin: 'wú chén shì', en: 'cleanroom' }, { hanzi: '外帶', zhuyin: 'ㄨㄞˋ ㄉㄞˋ', pinyin: 'wài dài', en: 'takeout' }] },
  { symbol: 'ㄩ', group: 'medial', subGroup: 'Medials (介音)', pinyin: 'ü / yu', moeChar: '迂', englishCue: 'say "ee" while rounding lips like "oo"', articulationTip: 'Keep tongue forward in "ee" position, round lips tightly like whistling.', mnemonic: 'Looks like an open cup catching rounded sound.', keyboardKey: 'm', examples: [{ hanzi: '捷運', zhuyin: 'ㄐㄧㄝˊ ㄩㄣˋ', pinyin: 'jié yùn', en: 'MRT' }, { hanzi: '預約', zhuyin: 'ㄩˋ ㄩㄝ', pinyin: 'yù yuē', en: 'reserve' }, { hanzi: '晶圓', zhuyin: 'ㄐㄧㄥ ㄩㄢˊ', pinyin: 'jīng yuán', en: 'wafer' }] },

  // === 13 FINALS (韻母) ===
  { symbol: 'ㄚ', group: 'final', subGroup: 'Simple Finals', pinyin: 'a', moeChar: '啊', englishCue: '"a" in "father"', articulationTip: 'Open mouth wide and relaxed.', mnemonic: 'Derived from 丫 (forked branch).', keyboardKey: '8', examples: [{ hanzi: '大家', zhuyin: 'ㄉㄚˋ ㄐㄧㄚ', pinyin: 'dà jiā', en: 'everyone' }, { hanzi: '閘極', zhuyin: 'ㄓㄚˊ ㄐㄧˊ', pinyin: 'zhá jí', en: 'gate' }, { hanzi: '發票', zhuyin: 'ㄈㄚ ㄆㄧㄠˋ', pinyin: 'fā piào', en: 'invoice' }] },
  { symbol: 'ㄛ', group: 'final', subGroup: 'Simple Finals', pinyin: 'o', moeChar: '喔', englishCue: '"o" in "more" (rounded)', articulationTip: 'Mid-open rounded lips; follows ㄅㄆㄇㄈ (波坡摸佛).', mnemonic: 'Derived from 呵.', keyboardKey: 'i', examples: [{ hanzi: '喔', zhuyin: 'ㄛ', pinyin: 'o', en: 'oh (TW particle)' }, { hanzi: '薄膜', zhuyin: 'ㄅㄛˊ ㄇㄛˊ', pinyin: 'bó mó', en: 'thin film' }, { hanzi: '波粒二象性', zhuyin: 'ㄅㄛ ㄌㄧˋ ㄦˋ ㄒㄧㄤˋ ㄒㄧㄥˋ', pinyin: 'bō lì èr xiàng xìng', en: 'wave-particle duality' }] },
  { symbol: 'ㄜ', group: 'final', subGroup: 'Simple Finals', pinyin: 'e', moeChar: '鵝', englishCue: '"uh" in "her" (unrounded)', articulationTip: 'Keep lips unrounded and relaxed; tongue mid-back.', mnemonic: 'Derived from ㄛ with an extra stroke.', keyboardKey: 'k', examples: [{ hanzi: '垃圾', zhuyin: 'ㄌㄜˋ ㄙㄜˋ', pinyin: 'lè sè', en: 'trash (TW)' }, { hanzi: '熱力學', zhuyin: 'ㄖㄜˋ ㄌㄧˋ ㄒㄩㄝˊ', pinyin: 'rè lì xué', en: 'thermodynamics' }, { hanzi: '折射率', zhuyin: 'ㄓㄜˊ ㄕㄜˋ ㄌㄩˋ', pinyin: 'zhé shè lǜ', en: 'refractive index' }] },
  { symbol: 'ㄝ', group: 'final', subGroup: 'Simple Finals', pinyin: 'ê / ie / üe', moeChar: '耶', englishCue: '"e" in "yes"', articulationTip: 'Used after ㄧ (ㄧㄝ = ie) and ㄩ (ㄩㄝ = üe), or alone as Taiwanese 耶!', mnemonic: 'Derived from 也 (yě).', keyboardKey: ',', examples: [{ hanzi: '謝謝', zhuyin: 'ㄒㄧㄝˋ ㄒㄧㄝ˙', pinyin: 'xiè xie', en: 'thank you' }, { hanzi: '捷運', zhuyin: 'ㄐㄧㄝˊ ㄩㄣˋ', pinyin: 'jié yùn', en: 'MRT' }, { hanzi: '節點', zhuyin: 'ㄐㄧㄝˊ ㄉㄧㄢˇ', pinyin: 'jié diǎn', en: 'node' }] },

  { symbol: 'ㄞ', group: 'final', subGroup: 'Compound Finals', pinyin: 'ai', moeChar: '哀', englishCue: '"eye" in "sky"', articulationTip: 'Glide smoothly from wide ㄚ to high ㄧ.', mnemonic: 'Derived from 亥.', keyboardKey: '9', examples: [{ hanzi: '台灣', zhuyin: 'ㄊㄞˊ ㄨㄢ', pinyin: 'Tái wān', en: 'Taiwan' }, { hanzi: '奈米', zhuyin: 'ㄋㄞˋ ㄇㄧˇ', pinyin: 'nài mǐ', en: 'nanometer' }, { hanzi: '外帶', zhuyin: 'ㄨㄞˋ ㄉㄞˋ', pinyin: 'wài dài', en: 'takeout' }] },
  { symbol: 'ㄟ', group: 'final', subGroup: 'Compound Finals', pinyin: 'ei', moeChar: '欸', englishCue: '"ay" in "day"', articulationTip: 'Glide smoothly from "e" to "ee"; also used in ㄨㄟ (ui/wei).', mnemonic: 'Looks like a lightning bolt sliding down.', keyboardKey: 'o', examples: [{ hanzi: '台北', zhuyin: 'ㄊㄞˊ ㄅㄟˇ', pinyin: 'Tái běi', en: 'Taipei' }, { hanzi: '微積分', zhuyin: 'ㄨㄟˊ ㄐㄧ ㄈㄣ', pinyin: 'wéi jī fēn', en: 'calculus' }, { hanzi: '雷射', zhuyin: 'ㄌㄟˊ ㄕㄜˋ', pinyin: 'léi shè', en: 'laser' }] },
  { symbol: 'ㄠ', group: 'final', subGroup: 'Compound Finals', pinyin: 'ao', moeChar: '熬', englishCue: '"ow" in "cow"', articulationTip: 'Start wide ㄚ and round smoothly to ㄨ.', mnemonic: 'Derived from 幺 (tiny).', keyboardKey: 'l', examples: [{ hanzi: '早安', zhuyin: 'ㄗㄠˇ ㄢ', pinyin: 'zǎo ān', en: 'good morning' }, { hanzi: '高鐵', zhuyin: 'ㄍㄠ ㄊㄧㄝˇ', pinyin: 'gāo tiě', en: 'HSR' }, { hanzi: '半導體', zhuyin: 'ㄅㄢˋ ㄉㄠˇ ㄊㄧˇ', pinyin: 'bàn dǎo tǐ', en: 'semiconductor' }] },
  { symbol: 'ㄡ', group: 'final', subGroup: 'Compound Finals', pinyin: 'ou', moeChar: '歐', englishCue: '"oh" in "go"', articulationTip: 'Rounded glide; also reveals hidden vowel in Pinyin iu = ㄧㄡ.', mnemonic: 'Derived from 又 (yòu).', keyboardKey: '.', examples: [{ hanzi: '悠遊卡', zhuyin: 'ㄧㄡ ㄧㄡˊ ㄎㄚˇ', pinyin: 'yōu yóu kǎ', en: 'EasyCard' }, { hanzi: '手機', zhuyin: 'ㄕㄡˇ ㄐㄧ', pinyin: 'shǒu jī', en: 'phone' }, { hanzi: '收斂', zhuyin: 'ㄕㄡ ㄌㄧㄢˇ', pinyin: 'shōu liǎn', en: 'converge' }] },

  { symbol: 'ㄢ', group: 'final', subGroup: 'Nasal Finals', pinyin: 'an', moeChar: '安', englishCue: '"an" in "fan" (or "en" in ㄧㄢ/ㄩㄢ)', articulationTip: 'Ends with tongue tip touching front alveolar ridge (-n).', mnemonic: 'Looks like a seated person resting in peace (安).', keyboardKey: '0', examples: [{ hanzi: '半導體', zhuyin: 'ㄅㄢˋ ㄉㄠˇ ㄊㄧˇ', pinyin: 'bàn dǎo tǐ', en: 'semiconductor' }, { hanzi: '安全', zhuyin: 'ㄢ ㄑㄩㄢˊ', pinyin: 'ān quán', en: 'safe' }, { hanzi: '晶圓', zhuyin: 'ㄐㄧㄥ ㄩㄢˊ', pinyin: 'jīng yuán', en: 'wafer' }] },
  { symbol: 'ㄣ', group: 'final', subGroup: 'Nasal Finals', pinyin: 'en', moeChar: '恩', englishCue: '"un" in "sun"', articulationTip: 'Front nasal -n; also in ㄧㄣ (in), ㄨㄣ (un/wen), ㄩㄣ (ün).', mnemonic: 'Looks like a sharp checkmark.', keyboardKey: 'p', examples: [{ hanzi: '珍珠', zhuyin: 'ㄓㄣ ㄓㄨ', pinyin: 'zhēn zhū', en: 'boba pearls' }, { hanzi: '微積分', zhuyin: 'ㄨㄟˊ ㄐㄧ ㄈㄣ', pinyin: 'wéi jī fēn', en: 'calculus' }, { hanzi: '矩陣', zhuyin: 'ㄐㄩˇ ㄓㄣˋ', pinyin: 'jǔ zhèn', en: 'matrix' }] },
  { symbol: 'ㄤ', group: 'final', subGroup: 'Nasal Finals', pinyin: 'ang', moeChar: '昂', englishCue: '"ong" in "song"', articulationTip: 'Back nasal -ng (back of tongue lifts to soft palate).', mnemonic: 'Derived from 尢.', keyboardKey: ';', examples: [{ hanzi: '方便', zhuyin: 'ㄈㄤ ㄅㄧㄢˋ', pinyin: 'fāng biàn', en: 'convenient' }, { hanzi: '良率', zhuyin: 'ㄌㄧㄤˊ ㄌㄩˋ', pinyin: 'liáng lǜ', en: 'yield' }, { hanzi: '量子', zhuyin: 'ㄌㄧㄤˋ ㄗˇ', pinyin: 'liàng zǐ', en: 'quantum' }] },
  { symbol: 'ㄥ', group: 'final', subGroup: 'Nasal Finals', pinyin: 'eng', moeChar: '亨', englishCue: '"ung" in "sung"', articulationTip: 'Back nasal -ng; also in ㄧㄥ (ing), ㄨㄥ (ong/weng), ㄩㄥ (iong).', mnemonic: 'Derived from 肱 (bent arm).', keyboardKey: '/', examples: [{ hanzi: '製程', zhuyin: 'ㄓˋ ㄔㄥˊ', pinyin: 'zhì chéng', en: 'process' }, { hanzi: '能隙', zhuyin: 'ㄋㄥˊ ㄒㄧˋ', pinyin: 'néng xì', en: 'bandgap' }, { hanzi: '電晶體', zhuyin: 'ㄉㄧㄢˋ ㄐㄧㄥ ㄊㄧˇ', pinyin: 'diàn jīng tǐ', en: 'transistor' }] },

  { symbol: 'ㄦ', group: 'final', subGroup: 'Retroflex Final', pinyin: 'er', moeChar: '兒', englishCue: '"er" in "her"', articulationTip: 'Curl tongue tip gently upward; stands alone (never takes an initial).', mnemonic: 'Derived from 兒 (ér, child).', keyboardKey: '-', examples: [{ hanzi: '二奈米', zhuyin: 'ㄦˋ ㄋㄞˋ ㄇㄧˇ', pinyin: 'èr nài mǐ', en: '2 nanometer' }, { hanzi: '而且', zhuyin: 'ㄦˊ ㄑㄧㄝˇ', pinyin: 'ér qiě', en: 'moreover' }, { hanzi: '波粒二象性', zhuyin: 'ㄅㄛ ㄌㄧˋ ㄦˋ ㄒㄧㄤˋ ㄒㄧㄥˋ', pinyin: 'bō lì èr xiàng xìng', en: 'wave-particle duality' }] },
];

export const ZHUYIN_TONES_INFO = [
  { tone: 1, name: '1st Tone (陰平)', mark: '(no mark)', placement: 'No mark written', contour: '55 High & level', sampleZhuyin: 'ㄇㄚ', sampleHanzi: '媽', sampleEn: 'mom', key: 'Space' },
  { tone: 2, name: '2nd Tone (陽平)', mark: 'ˊ', placement: 'Right of bottom symbol', contour: '35 Rising (like "what?")', sampleZhuyin: 'ㄇㄚˊ', sampleHanzi: '麻', sampleEn: 'hemp / numb', key: '6' },
  { tone: 3, name: '3rd Tone (上聲)', mark: 'ˇ', placement: 'Right of bottom symbol', contour: '214 Low dipping', sampleZhuyin: 'ㄇㄚˇ', sampleHanzi: '馬', sampleEn: 'horse', key: '3' },
  { tone: 4, name: '4th Tone (去聲)', mark: 'ˋ', placement: 'Right of bottom symbol', contour: '51 Sharp falling', sampleZhuyin: 'ㄇㄚˋ', sampleHanzi: '罵', sampleEn: 'scold', key: '4' },
  { tone: 5, name: 'Neutral Tone (輕聲)', mark: '˙', placement: 'ABOVE / BEFORE syllable', contour: 'Light & short', sampleZhuyin: '˙ㄇㄚ', sampleHanzi: '嗎', sampleEn: 'question particle', key: '7' },
];

export const ZHUYIN_SLANG_TAIWAN = [
  { slang: 'ㄉ', hanzi: '的', pinyin: 'de', usage: 'Possessive / modifier', lineExample: '這家蛋餅真ㄉ超好吃！', fullHanzi: '這家蛋餅真的超好吃！', en: 'This shop’s egg crepe is really super delicious!' },
  { slang: 'ㄌ', hanzi: '了', pinyin: 'le', usage: 'Completion / change', lineExample: '我已經到捷運站ㄌ！', fullHanzi: '我已經到捷運站了！', en: 'I already arrived at the MRT station!' },
  { slang: 'ㄇ', hanzi: '嗎', pinyin: 'ma', usage: 'Casual yes/no question', lineExample: '你明天有要去實驗室ㄇ？', fullHanzi: '你明天有要去實驗室嗎？', en: 'Are you going to the lab tomorrow?' },
  { slang: 'ㄋ', hanzi: '呢', pinyin: 'ne', usage: 'Bounce-back question', lineExample: '我點微糖去冰，你ㄋ？', fullHanzi: '我點微糖去冰，你呢？', en: 'I ordered light sugar no ice, how about you?' },
  { slang: 'ㄚ', hanzi: '啊', pinyin: 'a', usage: 'Friendly agreement / filler', lineExample: '好ㄚ，等一下見！', fullHanzi: '好啊，等一下見！', en: 'Sure, see you in a bit!' },
  { slang: 'ㄛ', hanzi: '喔', pinyin: 'o', usage: 'Warm acknowledgement', lineExample: '收到，謝啦ㄛ！', fullHanzi: '收到，謝啦喔！', en: 'Got it, thanks!' },
  { slang: 'ㄟ', hanzi: '欸', pinyin: 'ei', usage: '"Hey!" attention-getter', lineExample: 'ㄟ，你看今天的良率報表了沒？', fullHanzi: '欸，你看今天的良率報表了沒？', en: 'Hey, did you check today’s yield report yet?' },
  { slang: 'ㄝ', hanzi: '耶', pinyin: 'ye', usage: 'Playful surprise', lineExample: '這題居然算出來了ㄝ！', fullHanzi: '這題居然算出來了耶！', en: 'Whoa, this problem actually worked out!' },
  { slang: 'ㄏㄏ', hanzi: '呵呵', pinyin: 'hē hē', usage: 'Chuckle / "hehe"', lineExample: 'ㄏㄏ，這也太巧了吧', fullHanzi: '呵呵，這也太巧了吧', en: 'Hehe, what a coincidence!' },
  { slang: 'ㄎㄎ', hanzi: '科科', pinyin: 'kē kē', usage: 'Classic PTT/Taiwanese cheeky laugh', lineExample: '終於放假了ㄎㄎ', fullHanzi: '終於放假了科科', en: 'Finally on holiday hehe' },
  { slang: 'ㄅㄅ', hanzi: '掰掰', pinyin: 'bāi bāi', usage: '"Bye bye!"', lineExample: '先去搭高鐵了，ㄅㄅ！', fullHanzi: '先去搭高鐵了，掰掰！', en: 'Heading to catch the HSR, bye!' },
  { slang: 'ㄅ欠', hanzi: '抱歉', pinyin: 'bào qiàn', usage: '"Sorry!" in quick texts', lineExample: 'ㄅ欠剛剛在開會沒接到', fullHanzi: '抱歉剛剛在開會沒接到', en: 'Sorry, was in a meeting and missed your call' },
  { slang: 'ㄓ道', hanzi: '知道', pinyin: 'zhī dào', usage: '"Got it / I know"', lineExample: '好喔我ㄓ道了', fullHanzi: '好喔我知道了', en: 'Okay got it!' },
  { slang: 'ㄏㄚˊ', hanzi: '蛤', pinyin: 'há', usage: 'Iconic Taiwanese "huh? / really?"', lineExample: 'ㄏㄚˊ？明天要交報告喔？', fullHanzi: '蛤？明天要交報告喔？', en: 'Huh?! The report is due tomorrow?!' },
];

export const REAL_LIFE_ZHUYIN_DECKS = [
  {
    id: 'mrt',
    title: 'Taipei MRT & Signs (台北捷運)',
    items: [
      { hanzi: '台北車站', en: 'Taipei Main Station' },
      { hanzi: '公館', en: 'Gongguan (NTU)' },
      { hanzi: '台大醫院', en: 'NTU Hospital' },
      { hanzi: '出口', en: 'Exit' },
      { hanzi: '請排隊', en: 'Please line up' },
      { hanzi: '小心月台間隙', en: 'Mind the platform gap' },
    ],
  },
  {
    id: 'food',
    title: 'Boba & Breakfast Menus (飲料與早餐)',
    items: [
      { hanzi: '珍珠奶茶', en: 'Bubble milk tea' },
      { hanzi: '微糖少冰', en: '30% sugar, less ice' },
      { hanzi: '蛋餅', en: 'Taiwanese egg crepe' },
      { hanzi: '豆漿', en: 'Soy milk' },
      { hanzi: '外帶', en: 'Takeout' },
      { hanzi: '內用', en: 'Dine in' },
    ],
  },
  {
    id: 'survival',
    title: 'Daily A1 Survival Sentences (日常實用)',
    items: [
      { hanzi: '請問洗手間在哪裡？', en: 'Excuse me, where is the restroom?' },
      { hanzi: '不好意思，借過一下。', en: 'Excuse me, coming through.' },
      { hanzi: '我要刷悠遊卡。', en: 'I will pay with EasyCard.' },
      { hanzi: '發票存載具就好。', en: 'Just save the receipt to my carrier.' },
    ],
  },
  {
    id: 'stem',
    title: 'STEM & Campus Starters (理工與校園)',
    items: [
      { hanzi: '半導體', en: 'Semiconductor' },
      { hanzi: '晶圓', en: 'Silicon wafer' },
      { hanzi: '電晶體', en: 'Transistor' },
      { hanzi: '物理', en: 'Physics' },
      { hanzi: '微積分', en: 'Calculus' },
      { hanzi: '矩陣', en: 'Matrix' },
    ],
  },
];

export const DAQIAN_KEYBOARD_ROWS: { key: string; zhuyin: string; group: 'initial' | 'medial' | 'final' | 'tone' }[][] = [
  [
    { key: '1', zhuyin: 'ㄅ', group: 'initial' },
    { key: '2', zhuyin: 'ㄉ', group: 'initial' },
    { key: '3', zhuyin: 'ˇ', group: 'tone' },
    { key: '4', zhuyin: 'ˋ', group: 'tone' },
    { key: '5', zhuyin: 'ㄓ', group: 'initial' },
    { key: '6', zhuyin: 'ˊ', group: 'tone' },
    { key: '7', zhuyin: '˙', group: 'tone' },
    { key: '8', zhuyin: 'ㄚ', group: 'final' },
    { key: '9', zhuyin: 'ㄞ', group: 'final' },
    { key: '0', zhuyin: 'ㄢ', group: 'final' },
    { key: '-', zhuyin: 'ㄦ', group: 'final' },
  ],
  [
    { key: 'Q', zhuyin: 'ㄆ', group: 'initial' },
    { key: 'W', zhuyin: 'ㄊ', group: 'initial' },
    { key: 'E', zhuyin: 'ㄍ', group: 'initial' },
    { key: 'R', zhuyin: 'ㄐ', group: 'initial' },
    { key: 'T', zhuyin: 'ㄔ', group: 'initial' },
    { key: 'Y', zhuyin: 'ㄗ', group: 'initial' },
    { key: 'U', zhuyin: 'ㄧ', group: 'medial' },
    { key: 'I', zhuyin: 'ㄛ', group: 'final' },
    { key: 'O', zhuyin: 'ㄟ', group: 'final' },
    { key: 'P', zhuyin: 'ㄣ', group: 'final' },
  ],
  [
    { key: 'A', zhuyin: 'ㄇ', group: 'initial' },
    { key: 'S', zhuyin: 'ㄋ', group: 'initial' },
    { key: 'D', zhuyin: 'ㄎ', group: 'initial' },
    { key: 'F', zhuyin: 'ㄑ', group: 'initial' },
    { key: 'G', zhuyin: 'ㄕ', group: 'initial' },
    { key: 'H', zhuyin: 'ㄘ', group: 'initial' },
    { key: 'J', zhuyin: 'ㄨ', group: 'medial' },
    { key: 'K', zhuyin: 'ㄜ', group: 'final' },
    { key: 'L', zhuyin: 'ㄠ', group: 'final' },
    { key: ';', zhuyin: 'ㄤ', group: 'final' },
  ],
  [
    { key: 'Z', zhuyin: 'ㄈ', group: 'initial' },
    { key: 'X', zhuyin: 'ㄌ', group: 'initial' },
    { key: 'C', zhuyin: 'ㄏ', group: 'initial' },
    { key: 'V', zhuyin: 'ㄒ', group: 'initial' },
    { key: 'B', zhuyin: 'ㄖ', group: 'initial' },
    { key: 'N', zhuyin: 'ㄙ', group: 'initial' },
    { key: 'M', zhuyin: 'ㄩ', group: 'medial' },
    { key: ',', zhuyin: 'ㄝ', group: 'final' },
    { key: '.', zhuyin: 'ㄡ', group: 'final' },
    { key: '/', zhuyin: 'ㄥ', group: 'final' },
  ],
];
