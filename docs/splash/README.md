# Launch splash

The app plays `assets/splash/splash.mp4` (see `components/app-launch/AnimatedSplash`).
That video is rendered from `splash-prototype.html` in this folder, which draws
every frame as a function of time.

- `splash-prototype.html`: open it in a browser to watch the full splash, fade-out included.
- `thriftverse-splash.mp4` / `.gif`: previews with the fade-out baked in (for sharing).

## Re-rendering the in-app video

The in-app video has **no fade-out**: the app fades it out live when it is ready.
It runs 10.5s so it never ends before the app's 10s safety timeout.

```sh
# 1. a copy of the prototype with the exit switched off
sed 's/let EXIT=3.0;/let EXIT=1e9;/' splash-prototype.html > /tmp/splash-app.html
cp logo.png PlusJakartaSans_*.ttf /tmp/

# 2. frames at 2x (needs Chrome and `npm i puppeteer-core` next to the script)
node render-frames.mjs /tmp/splash-app.html /tmp/frames 30 10.5

# 3. encode
ffmpeg -framerate 30 -i /tmp/frames/f%04d.png -an -c:v libx264 -profile:v high \
  -level 4.1 -pix_fmt yuv420p -crf 16 -preset veryslow -tune animation \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart \
  ../../assets/splash/splash.mp4
```

Keep the first frames as the bare ground: the native splash is `colors.launch`
with no logo, and the app fades the video in over it.
