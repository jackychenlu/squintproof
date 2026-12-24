# squintproof

[繁體中文](README.zh-TW.md)

Drop in screenshots of your game. See which text is too small, too faint, lost to colour-blind players or hidden by a phone camera.

![The page, with four problems marked on an example game screen](docs/page.png)

## Try it

Download [`squintproof.html`](squintproof.html) and open it in a browser. There is nothing to install. Then choose your screenshots, drop them on the page or paste one. A folder works too.

With more than one, each screenshot shows how many problems it has, and a problem that comes back in the same place says on how many others. **Save a report** writes one file with every screenshot and its marked problems, to send to someone else.

Your screenshots stay on your device. The page has a security rule that blocks every connection, and a test checks that rule.

## What it looks for

| Finding | When it speaks up |
| :-- | :-- |
| Text is too small | Shorter than the [Xbox guideline](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101): 26 px on a TV and 18 px on a monitor at 1080p, or 18 px for every 100 dots per inch on a phone. |
| Text is too faint | Contrast under 4.5, or under 3 for large text, as in the [same guidelines](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102). An outline or a panel behind the text counts in its favour. |
| Hard to read in places | Fine in most places, but part of the text sits on something too similar. |
| Lost to colour-blind players | Good contrast for most people, too little for someone who is red-, green- or blue-blind. |
| Same shape, similar colours | Two sets of the same shape, such as red and green gems, that look alike to colour-blind players. |
| Hidden on a phone | Text under the camera cut-out, or outside the safe area. |

You can also look at the whole picture as a colour-blind player would.

## How sure is it?

A program cannot always tell lettering from decoration, so every finding says **very likely**, **maybe** or **not sure**, and says why it has doubts. "Not sure" stays folded away.

All text that it found has a thin outline. If it missed some, press **Mark missed text** and drag a box around it. If it is wrong, press **Not a problem**, or **Not a problem on any of them** when other screenshots have the same.

This is how it did on 100 random made-up screens, drawn after the last change to the text finder. They use fonts that it was not fitted on, and three of the five backgrounds and three of the six kinds of objects were new to it too. Many are far messier than a real game, with text that is almost invisible.

| It said | Times | Really text |
| :-- | --: | --: |
| Very likely | 354 | 96% |
| Maybe | 120 | 32% |
| Not sure | 92 | 14% |

It found 350 of the 451 texts. The true text size was inside the range it measured 335 times out of 372. Run `npm run score` to repeat this.

**These are drawings, not real games.** It was also tried by eye on six pictures from other small projects, where it missed parts of small text and once took a row of buttons for a word. It has not been measured on commercial games.

## What it cannot do

- It sees one moment. If the background moves, drop in a few.
- It does not read the words. It cannot know that text is a logo, is switched off on purpose or does not matter.
- Handwriting, tilted text, single letters and letters full of texture are often missed.
- For phones it checks text only, not buttons or icons.
- The camera cut-outs are drawn from commonly quoted sizes, because Apple does not publish them. Android phones all differ, so that choice is only typical.
- Colour blindness is shown at full strength. Most colour-blind people see more than that.
- No findings does not mean that everyone can read your game. Ask players too.

**No person has tried the page by hand yet.** The tests run it in real Chromium at computer and phone widths. Dropping a whole folder is not covered by them. Firefox, Safari and real phones have not been tried.

## How it works

The page looks for patches that stand out from their surroundings at any brightness, joins those that line up like letters, and asks a very small neural network whether the result looks like writing. The network has 10 nodes, is part of the page and was fitted only on drawings from this repository. Then it measures height and contrast from the pixels.

## Working on it

```sh
npm install
npm test
npm run build
```

`npm run build` writes `squintproof.html`, and `npm run dev` shows the page at http://localhost:8080. `npm run shots` draws the test screenshots again. `npm run fit` fits the text finder again. It needs the DejaVu, Liberation and WenQuanYi Zen Hei fonts on your system.

The tests check 12 drawn screenshots with known problems or none, fresh random screens, the measuring itself and the finished page.

## Similar tools

- [Chroma](https://github.com/ubisoft/Chroma) by Ubisoft shows a running game as colour-blind players see it, on Windows.
- [Fonttik](https://github.com/electronicarts/fonttik) by EA checks text size and contrast from the command line.
- [IRIS](https://github.com/electronicarts/IRIS) by EA checks videos for flashes that can cause seizures. This page does not check that.

## Credits

The code and all pictures are original. The pictures use the [Rubik](https://fonts.google.com/specimen/Rubik) and [Noto Sans TC](https://fonts.google.com/noto/specimen/Noto+Sans+TC) fonts, under the SIL Open Font License. The colour-blind views use the numbers from Machado, Oliveira and Fernandes (2009). Safe areas come from [Use Your Loaf](https://useyourloaf.com/blog/iphone-17-screen-sizes/).

MIT licence.
