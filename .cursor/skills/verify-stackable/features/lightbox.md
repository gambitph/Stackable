# Image and video lightbox

An image or video popup can open a larger view when the visitor clicks it.

Edition: free.

Map status: mapped.

## Sub-features

- `lightbox-open` a click opens the lightbox and a close control dismisses it.

## How to get to it (user POV)

- Insert an Image or Video Popup block.
- Turn on the lightbox or popup action in the Inspector.
- Publish and click the image.

## Driving it with Playwright

There is no `drive.js` spec for this feature yet.
Insert Image (`.editor-block-list-item-stackable-image`) or Video Popup (`.editor-block-list-item-stackable-video-popup`) from the inserter.
The side effect is a lightbox node that is absent before the click and visible after it.

## Gotchas

- Video Popup needs a video URL. An empty block that does not open is a failed journey, not a skip.
