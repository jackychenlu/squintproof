# squintproof

[English](README.md)

丟一張遊戲截圖進來，看哪些字太小、顏色太淡、色盲玩家看不清楚，或被手機鏡頭擋住。

![頁面畫面，範例遊戲截圖上標出了四個問題](docs/page.png)

## 試試看

下載 [`squintproof.html`](squintproof.html)，用瀏覽器打開就能用，不用安裝。接著選一張截圖，或是把圖拖進頁面、直接貼上。

截圖只留在你的裝置上。頁面設了一條擋掉所有連線的安全規則，測試也會檢查這條規則。

## 它會看什麼

| 結果 | 什麼時候會提醒 |
| :-- | :-- |
| 字太小 | 比 [Xbox 指引](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101)小：1080p 的電視要 26 像素，電腦螢幕要 18 像素；手機每 100 dpi 要 18 像素。 |
| 字的顏色太淡 | 對比低於 4.5，大字低於 3，出自[同一套指引](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102)。字有描邊或底板時會一起算進去。 |
| 有些地方看不清楚 | 大部分沒問題，但有一段壓在顏色太接近的東西上。 |
| 色盲玩家看不清楚 | 一般人看對比夠，紅色盲、綠色盲或藍色盲看就不夠。 |
| 形狀一樣，顏色又分不出來 | 兩組形狀相同的東西，例如紅寶石和綠寶石，在色盲玩家眼中幾乎一樣。 |
| 被手機擋住 | 字在鏡頭開孔底下，或超出安全範圍。 |

也可以把整張圖換成色盲玩家看到的樣子。

## 它有多確定？

程式不一定分得出字和裝飾，所以每項結果都會標**很可能**、**可能**或**不確定**，也會說明它在懷疑什麼。「不確定」的平常會收起來。

找到的字都有細框。漏掉的字可以按**標出漏掉的字**，自己拖一個框圈起來。判斷錯了就按**這不是問題**。

下面是它在 100 張隨機畫面上的成績，這些畫面在找字方法定案後才拿來算。字型都是它沒學過的，五種背景有三種、六種物件有三種也是新的。很多畫面比真的遊戲亂得多，有些字幾乎看不見。

| 它說 | 次數 | 真的是字 |
| :-- | --: | --: |
| 很可能 | 354 | 96% |
| 可能 | 120 | 32% |
| 不確定 | 92 | 14% |

451 段文字找到 350 段。量到的大小範圍有包含真實大小的，372 段裡有 335 段。執行 `npm run score` 可以重算一次。

**這些都是畫出來的圖，不是真的遊戲。** 另外用六張其他小專案的畫面看過，它會漏掉一部分小字，也有一次把一排按鈕當成字。它還沒有在市售遊戲上算過成績。

## 它做不到的事

- 它只看一個瞬間。背景會動的話，請多檢查幾張。
- 它不會讀字的內容，不知道哪些是標誌、哪些是故意變灰，也不知道哪些不重要。
- 手寫字、斜的字、單獨一個字母，和填滿花紋的字常常會漏掉。
- 手機的部分只檢查文字，不檢查按鈕和圖示。
- Apple 沒有公布鏡頭開孔的大小，所以是照常見的數字畫的。Android 手機每支都不同，那個選項只是常見的樣子。
- 色盲的畫面是最嚴重的程度，大部分色盲的人看到的比這個好。
- 沒有找到問題，不代表每個人都看得清楚，還是要問玩家。

**還沒有真人動手試過這個頁面。** 測試是在真正的 Chromium 裡，用電腦和手機的寬度跑的。Firefox、Safari 和真的手機都還沒試過。

## 它怎麼做的

頁面會先找出在任何亮度下都和周圍不一樣的色塊，把排得像字的接起來，再用一個很小的神經網路判斷像不像文字。這個網路只有 10 個節點，就放在頁面裡，而且只用這個專案畫的圖學過。最後再從像素量出高度和對比。

## 一起改

```sh
npm install
npm test
npm run build
```

`npm run build` 會產生 `squintproof.html`，`npm run dev` 會在 http://localhost:8080 顯示頁面。`npm run shots` 會重畫測試截圖，`npm run fit` 會重新調整找字的部分，系統裡要有 DejaVu、Liberation 和文泉驛正黑這幾套字型。

測試會檢查 12 張已知有問題或沒問題的截圖、全新的隨機畫面、測量本身，還有完成的頁面。

## 類似的工具

- Ubisoft 的 [Chroma](https://github.com/ubisoft/Chroma)：在 Windows 上，把執行中的遊戲變成色盲玩家看到的樣子。
- EA 的 [Fonttik](https://github.com/electronicarts/fonttik)：用指令檢查文字大小和對比。
- EA 的 [IRIS](https://github.com/electronicarts/IRIS)：檢查影片裡可能引發癲癇的閃光。這個頁面不檢查閃光。

## 出處

程式和所有圖片都是原創。圖片用了 [Rubik](https://fonts.google.com/specimen/Rubik) 和 [Noto Sans TC](https://fonts.google.com/noto/specimen/Noto+Sans+TC) 字型，採用 SIL Open Font License。色盲畫面的數字來自 Machado、Oliveira 和 Fernandes（2009）。安全範圍來自 [Use Your Loaf](https://useyourloaf.com/blog/iphone-17-screen-sizes/)。

採用 MIT 授權。
