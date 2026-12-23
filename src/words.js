// Everything the page says, in English and Traditional Chinese.
import { hex } from './colour.js'
const n = (v) => (v < 10 ? v.toFixed(1) : String(Math.round(v)))
const EYES = {
  en: { protan: 'red-blind', deutan: 'green-blind', tritan: 'blue-blind' },
  zh: { protan: '紅色盲', deutan: '綠色盲', tritan: '藍色盲' },
}
const eyes = (lang, views) => views.map((v) => EYES[lang][v]).join(lang === 'zh' ? '、' : ' and ')

export const WORDS = {
  en: {
    other: '中文',
    lead: 'Drop in a game screenshot. See which text is too small, too faint, lost to colour-blind players or hidden by a phone camera.',
    pick: 'Choose a screenshot', drop: 'or drop it on the picture, or paste it',
    private: 'The picture stays on your device. The page is locked so that it cannot connect to anything.',
    sample: 'This is a made-up example with four planted problems.',
    where: 'Played on', eyes: 'See it as', draw: 'Mark missed text', drawing: 'Drag a box around the text',
    tv: 'TV', pc: 'Computer monitor', plain: 'Phone without a cut-out',
    views: { none: 'Full colour vision', protan: 'Red-blind', deutan: 'Green-blind', tritan: 'Blue-blind' },
    working: 'Looking at the picture…',
    count: (k) => (k === 0 ? 'Nothing stands out' : k === 1 ? '1 thing to look at' : `${k} things to look at`),
    clear: 'That does not prove that everything is readable. Text can be missed, so mark any that has no thin outline.',
    texts: (k) => `Text found: ${k}. It is outlined in the picture.`,
    levels: { likely: 'Very likely', maybe: 'Maybe', unsure: 'Not sure' },
    unsure: (k) => `Not sure (${k})`,
    hide: 'Not a problem', undo: 'Bring back what I hid', copy: 'Copy the list', copied: 'Copied',
    noText: 'I could not make out any text in that box. Try a box closer around the letters.',
    badFile: 'That file could not be opened as a picture.', tooBig: 'That picture is too large. The limit is 40 million pixels.', failed: 'Something went wrong while looking at the picture. Please try another one.',
    kinds: {
      size: (f) => ['Text is too small', `It is ${n(f.low)}${f.high > f.low * 1.1 ? ` to ${n(f.high)}` : ''} px tall. The Xbox guideline asks for ${n(f.need)} px on this screen.`],
      contrast: (f) => ['Text is too faint', `${hex(f.ink)} on ${hex(f.paper)} has a contrast of ${f.ratio.toFixed(1)}. ${f.large ? 'Large text' : 'Text'} needs ${f.ask}.`],
      patchy: (f) => ['Text is hard to read in places', `The contrast is ${f.usual.toFixed(1)} in most places and ${f.ratio.toFixed(1)} in the worst one. It needs ${f.ask}. A panel or an outline behind it would help.`],
      'blind-text': (f) => ['Colour-blind players lose this text', `For ${eyes('en', f.views)} players the contrast drops from ${f.usual.toFixed(1)} to ${f.ratio.toFixed(1)}. It needs ${f.ask}.`],
      twins: (f) => ['Same shape, and colours that look alike', `${hex(f.a)} and ${hex(f.b)} look nearly the same to ${eyes('en', f.views)} players. Give one of them another shape, a symbol or another brightness.`],
      covered: () => ['The phone camera covers this text', 'Move it inside the dashed line.'],
      edge: () => ['Text is outside the safe area', 'Rounded corners, the camera strip or the swipe bar can get in its way. Move it inside the dashed line.'],
    },
    doubts: {
      text: 'This may not be text.', letters: 'These letters may not show the full height of the font.', thin: 'The strokes are so thin that the real colour may be stronger.',
      title: 'If this is a logo or a title, it may look as it likes.', moving: 'If the background moves, check other moments too.', stretched: 'The screenshot does not have the shape of this phone.',
      meaning: 'It only matters if players have to tell these two apart.', pattern: 'There are many copies, so this may be decoration.',
    },
  },
  zh: {
    other: 'English',
    lead: '丟一張遊戲截圖進來，看哪些字太小、顏色太淡、色盲玩家看不清楚，或被手機鏡頭擋住。',
    pick: '選一張截圖', drop: '也可以把圖拖到畫面上，或直接貼上',
    private: '圖片只留在你的裝置上，這個頁面已鎖住，不能連到任何地方。',
    sample: '這是自己畫的範例，故意放了四個問題。',
    where: '在哪裡玩', eyes: '用誰的眼睛看', draw: '標出漏掉的字', drawing: '拖一個框把字圈起來',
    tv: '電視', pc: '電腦螢幕', plain: '沒有瀏海的手機',
    views: { none: '一般色覺', protan: '紅色盲', deutan: '綠色盲', tritan: '藍色盲' },
    working: '正在看這張圖…',
    count: (k) => (k === 0 ? '沒有看到明顯的問題' : `有 ${k} 個地方要看一下`),
    clear: '這不代表全部都看得清楚。有些字可能沒找到，沒有細框的字請自己標出來。',
    texts: (k) => `找到 ${k} 段文字，圖上用細框標出來了。`,
    levels: { likely: '很可能', maybe: '可能', unsure: '不確定' },
    unsure: (k) => `不確定的（${k}）`,
    hide: '這不是問題', undo: '把隱藏的放回來', copy: '複製清單', copied: '已複製',
    noText: '框裡面看不出文字，請把框拉得更貼近字。',
    badFile: '這個檔案沒辦法當成圖片打開。', tooBig: '這張圖太大了，上限是 4000 萬像素。', failed: '檢查這張圖的時候出錯了，請換一張試試。',
    kinds: {
      size: (f) => ['字太小', `高 ${n(f.low)}${f.high > f.low * 1.1 ? ` 到 ${n(f.high)}` : ''} 像素。Xbox 的指引建議在這種螢幕上至少要 ${n(f.need)} 像素。`],
      contrast: (f) => ['字的顏色太淡', `${hex(f.ink)} 放在 ${hex(f.paper)} 上，對比只有 ${f.ratio.toFixed(1)}，${f.large ? '大字' : '一般文字'}需要 ${f.ask}。`],
      patchy: (f) => ['有些地方看不清楚', `大部分的對比是 ${f.usual.toFixed(1)}，最差的地方只有 ${f.ratio.toFixed(1)}，需要 ${f.ask}。在字後面加底板或描邊會有幫助。`],
      'blind-text': (f) => ['色盲玩家看不清楚這段字', `對${eyes('zh', f.views)}玩家來說，對比會從 ${f.usual.toFixed(1)} 掉到 ${f.ratio.toFixed(1)}，需要 ${f.ask}。`],
      twins: (f) => ['形狀一樣，顏色又分不出來', `${hex(f.a)} 和 ${hex(f.b)} 在${eyes('zh', f.views)}玩家眼中幾乎一樣。可以換形狀、加符號，或把其中一個調亮或調暗。`],
      covered: () => ['手機鏡頭會擋住這段字', '請把它移到虛線裡面。'],
      edge: () => ['字超出安全範圍', '圓角、鏡頭旁邊的區域或底部的滑動條可能會擋到它，請把它移到虛線裡面。'],
    },
    doubts: {
      text: '這裡不一定是文字。', letters: '這幾個字不一定看得出字型的完整高度。', thin: '筆畫太細，實際的顏色可能比量到的更深。',
      title: '如果這是標誌或標題，可以不照規定。', moving: '如果背景會動，其他時刻也要看一下。', stretched: '這張截圖的比例和這支手機不同。',
      meaning: '只有玩家需要分辨這兩個時才要改。', pattern: '同樣的東西很多，可能只是裝飾。',
    },
  },
}
