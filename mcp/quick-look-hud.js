#!/usr/bin/osascript -l JavaScript
/**
 * Zero-dependency macOS Quick Look floating HUD for Antigravity Finder Reveal.
 * - Images render directly via native NSImageView (instant, never blank/white).
 * - Video/PDF/audio/docs render via native Quartz QLPreviewView (autostarts).
 * - Positions in free screen space around Antigravity without covering its bottom chat composer.
 * - Supports Space / Esc / Cmd+W to close, Cmd+C to copy real file object,
 *   native drag-to-share (drag preview/handle or titlebar proxy icon into Finder/WeChat/Slack),
 *   and native macOS Share sheet (NSSharingServicePicker).
 */
ObjC.import("AppKit");
ObjC.import("Quartz");
ObjC.import("CoreGraphics");
ObjC.import("Foundation");

const IMAGE_EXTS = {
  ".png": true,
  ".jpg": true,
  ".jpeg": true,
  ".webp": true,
  ".gif": true,
  ".heic": true,
  ".bmp": true,
  ".tiff": true,
  ".tif": true,
};

function getExtLower(pathStr) {
  const idx = pathStr.lastIndexOf(".");
  if (idx === -1) return "";
  return pathStr.slice(idx).toLowerCase();
}

function computeSmartRect(screens, primaryH, aspectRatio) {
  let agy = null;
  try {
    const raw = $.CGWindowListCopyWindowInfo(
      $.kCGWindowListOptionOnScreenOnly | $.kCGWindowListExcludeDesktopElements,
      0
    );
    const list = ObjC.deepUnwrap(ObjC.castRefToObject(raw)) || [];
    for (const d of list) {
      const owner = String(d.kCGWindowOwnerName || "");
      if (d.kCGWindowLayer === 0 && owner.indexOf("Antigravity") !== -1) {
        const b = d.kCGWindowBounds || {};
        if ((b.Width || 0) >= 320 && (b.Height || 0) >= 240) {
          agy = { x: b.X, y: b.Y, w: b.Width, h: b.Height };
          break;
        }
      }
    }
  } catch (e) {
    agy = null;
  }

  const count = screens.count;
  const cgScreens = [];
  for (let i = 0; i < count; i++) {
    const s = screens.objectAtIndex(i);
    const vf = s.visibleFrame;
    cgScreens.push({
      x: vf.origin.x,
      y: primaryH - (vf.origin.y + vf.size.height),
      w: vf.size.width,
      h: vf.size.height,
    });
  }

  let scr = cgScreens[0] || { x: 0, y: 32, w: 1440, h: 860 };
  if (agy) {
    const cx = agy.x + agy.w / 2;
    const cy = agy.y + agy.h / 2;
    for (const s of cgScreens) {
      if (cx >= s.x && cx <= s.x + s.w && cy >= s.y && cy <= s.y + s.h) {
        scr = s;
        break;
      }
    }
  }

  const margin = 16;
  const barH = 40;
  const maxW = Math.max(360, scr.w - margin * 2);
  const maxH = Math.max(280, scr.h - margin * 2);
  let prefW = Math.min(maxW, Math.min(720, Math.max(460, Math.round(scr.w * 0.36))));
  let prefH = Math.min(maxH, Math.min(580, Math.max(380, Math.round(scr.h * 0.54))));

  if (aspectRatio && aspectRatio > 0.25 && aspectRatio < 4.5) {
    const targetContentH = Math.round(prefW / aspectRatio);
    const desiredH = targetContentH + barH + 16;
    if (desiredH <= prefH) {
      prefH = Math.max(300, desiredH);
    } else {
      const fitW = Math.round((prefH - barH - 16) * aspectRatio);
      prefW = Math.max(360, Math.min(prefW, fitW));
    }
  }

  let cgX = scr.x + Math.round((scr.w - prefW) / 2);
  let cgY = scr.y + margin + 8;
  let w = prefW;
  let h = prefH;

  if (agy) {
    const rightSpace = scr.x + scr.w - (agy.x + agy.w) - margin * 2;
    const leftSpace = agy.x - scr.x - margin * 2;

    if (rightSpace >= 360) {
      w = Math.min(prefW, Math.floor(rightSpace));
      h = Math.min(prefH, maxH);
      cgX = agy.x + agy.w + margin;
      cgY = Math.max(scr.y + margin, Math.min(agy.y, scr.y + scr.h - h - margin));
    } else if (leftSpace >= 360) {
      w = Math.min(prefW, Math.floor(leftSpace));
      h = Math.min(prefH, maxH);
      cgX = agy.x - margin - w;
      cgY = Math.max(scr.y + margin, Math.min(agy.y, scr.y + scr.h - h - margin));
    } else {
      // Antigravity spans the display width: stay above its bottom ~38% prompt composer area.
      const safeBottom = Math.min(scr.y + scr.h - margin, agy.y + Math.round(agy.h * 0.62));
      const availH = Math.max(260, safeBottom - (scr.y + margin));
      h = Math.min(prefH, availH);
      w = Math.min(prefW, Math.max(380, Math.round(scr.w * 0.46)));
      cgX = scr.x + scr.w - w - 20;
      cgY = scr.y + 20;
    }
  }

  const cocoaY = primaryH - (cgY + h);
  return $.NSMakeRect(cgX, cocoaY, w, h);
}

function copyFileToPasteboard(fileUrl) {
  const pb = $.NSPasteboard.generalPasteboard;
  pb.clearContents;
  const arr = $.NSMutableArray.array;
  arr.addObject(fileUrl);
  return Boolean(pb.writeObjects(arr));
}

function run(argv) {
  if (!argv || argv.length < 1) return;
  const filePath = String(argv[0]);
  const lang = argv.length >= 2 && String(argv[1]).toLowerCase().startsWith("zh") ? "zh" : "en";
  const isZh = lang === "zh";

  const app = $.NSApplication.sharedApplication;
  app.setActivationPolicy($.NSApplicationActivationPolicyAccessory);

  const fileUrl = $.NSURL.fileURLWithPath(filePath);
  const fileName = ObjC.unwrap(fileUrl.lastPathComponent) || filePath;
  const ext = getExtLower(filePath);

  let nativeImage = null;
  let aspectRatio = null;
  if (IMAGE_EXTS[ext]) {
    const img = $.NSImage.alloc.initWithContentsOfFile(filePath);
    if (img && !img.isNil()) {
      const sz = img.size;
      if (sz.width > 0 && sz.height > 0) {
        nativeImage = img;
        aspectRatio = sz.width / sz.height;
      }
    }
  }

  const screens = $.NSScreen.screens;
  const primaryH = screens.count > 0 ? screens.objectAtIndex(0).frame.size.height : 900;
  const rect = computeSmartRect(screens, primaryH, aspectRatio);

  const style =
    $.NSWindowStyleMaskTitled |
    $.NSWindowStyleMaskClosable |
    $.NSWindowStyleMaskResizable;

  const win = $.NSPanel.alloc.initWithContentRectStyleMaskBackingDefer(
    rect,
    style,
    $.NSBackingStoreBuffered,
    false
  );
  win.setTitle(fileName);
  win.setRepresentedURL(fileUrl);
  win.setLevel($.NSFloatingWindowLevel);
  win.setHidesOnDeactivate(false);
  win.setFloatingPanel(true);
  win.setCollectionBehavior($.NSWindowCollectionBehaviorMoveToActiveSpace);

  const contentW = rect.size.width;
  const contentH = rect.size.height;
  const barH = 40;
  const previewH = Math.max(120, contentH - barH);

  const container = $.NSView.alloc.initWithFrame($.NSMakeRect(0, 0, contentW, contentH));
  container.setAutoresizingMask($.NSViewWidthSizable | $.NSViewHeightSizable);

  const fileIcon = $.NSWorkspace.sharedWorkspace.iconForFile(filePath);

  // Native NSDraggingSource view so dragging the chip (or image preview) drops the real local file into Finder/WeChat/Slack.
  ObjC.registerSubclass({
    name: "AgyFileDragView",
    superclass: "NSView",
    protocols: ["NSDraggingSource"],
    methods: {
      "draggingSession:sourceOperationMaskForDraggingContext:": {
        types: ["unsigned long", ["id", "long"]],
        implementation: function () {
          return $.NSDragOperationCopy;
        },
      },
      "mouseDown:": {
        types: ["void", ["id"]],
        implementation: function (ev) {
          this._agyDownPt = ev.locationInWindow;
        },
      },
      "mouseDragged:": {
        types: ["void", ["id"]],
        implementation: function (ev) {
          const item = $.NSDraggingItem.alloc.initWithPasteboardWriter(fileUrl);
          const dragImg = nativeImage ? nativeImage : fileIcon;
          const pt = this.convertPointFromView(ev.locationInWindow, null);
          const frame = $.NSMakeRect(pt.x - 28, pt.y - 28, 56, 56);
          item.setDraggingFrameContents(frame, dragImg);
          const items = $.NSMutableArray.array;
          items.addObject(item);
          this.beginDraggingSessionWithItemsEventSource(items, ev, this);
        },
      },
    },
  });

  if (nativeImage) {
    const imgWrap = $.NSView.alloc.initWithFrame($.NSMakeRect(0, barH, contentW, previewH));
    imgWrap.setAutoresizingMask($.NSViewWidthSizable | $.NSViewHeightSizable);
    imgWrap.setWantsLayer(true);
    imgWrap.layer.setBackgroundColor($.NSColor.windowBackgroundColor.CGColor);

    const imgView = $.NSImageView.alloc.initWithFrame(
      $.NSMakeRect(8, 8, Math.max(60, contentW - 16), Math.max(60, previewH - 16))
    );
    imgView.setAutoresizingMask($.NSViewWidthSizable | $.NSViewHeightSizable);
    imgView.setImageScaling($.NSImageScaleProportionallyUpOrDown);
    imgView.setImageAlignment($.NSImageAlignCenter);
    imgView.setEditable(false);
    imgView.setImage(nativeImage);
    imgWrap.addSubview(imgView);

    // Transparent drag overlay on top of image so dragging anywhere on the image shares the file.
    const dragOverlay = $.AgyFileDragView.alloc.initWithFrame($.NSMakeRect(0, 0, contentW, previewH));
    dragOverlay.setAutoresizingMask($.NSViewWidthSizable | $.NSViewHeightSizable);
    imgWrap.addSubview(dragOverlay);

    container.addSubview(imgWrap);
  } else {
    const ql = $.QLPreviewView.alloc.initWithFrameStyle(
      $.NSMakeRect(0, barH, contentW, previewH),
      $.QLPreviewViewStyleNormal
    );
    ql.setAutoresizingMask($.NSViewWidthSizable | $.NSViewHeightSizable);
    ql.setAutostarts(true);
    ql.setPreviewItem(fileUrl);
    container.addSubview(ql);
  }

  const bar = $.NSView.alloc.initWithFrame($.NSMakeRect(0, 0, contentW, barH));
  bar.setAutoresizingMask($.NSViewWidthSizable | $.NSViewMaxYMargin);

  const divider = $.NSBox.alloc.initWithFrame($.NSMakeRect(0, barH - 1, contentW, 1));
  divider.setBoxType($.NSBoxSeparator);
  divider.setAutoresizingMask($.NSViewWidthSizable | $.NSViewMinYMargin);
  bar.addSubview(divider);

  // Draggable file handle chip on the left of the bottom bar
  const dragChipW = isZh ? 116 : 122;
  const dragChip = $.AgyFileDragView.alloc.initWithFrame($.NSMakeRect(10, 7, dragChipW, 25));
  dragChip.setWantsLayer(true);
  dragChip.layer.setCornerRadius(6);
  dragChip.layer.setBackgroundColor($.NSColor.quaternaryLabelColor.CGColor);
  dragChip.setToolTip(
    isZh
      ? "按住拖拽到微信、访达、桌面或邮件即可分享原文件"
      : "Drag and drop into Finder, Messages, Slack, or Desktop to share"
  );
  const dragLabel = $.NSTextField.labelWithString(isZh ? "⠿ 拖拽分享文件" : "⠿ Drag to Share");
  dragLabel.setAlignment($.NSTextAlignmentCenter);
  dragLabel.setFrame($.NSMakeRect(0, 4, dragChipW, 17));
  dragLabel.setFont($.NSFont.systemFontOfSize(11.5));
  dragLabel.setTextColor($.NSColor.labelColor);
  dragChip.addSubview(dragLabel);
  bar.addSubview(dragChip);

  let copyBtnRef = null;
  let shareBtnRef = null;

  ObjC.registerSubclass({
    name: "AgyQuickLookDelegate",
    superclass: "NSObject",
    protocols: ["NSWindowDelegate"],
    methods: {
      "windowWillClose:": {
        types: ["void", ["id"]],
        implementation: function () {
          $.NSApplication.sharedApplication.terminate(null);
        },
      },
      "onCopyFile:": {
        types: ["void", ["id"]],
        implementation: function () {
          const ok = copyFileToPasteboard(fileUrl);
          if (copyBtnRef && ok) {
            copyBtnRef.setTitle(isZh ? "已复制文件" : "Copied");
          }
        },
      },
      "onShare:": {
        types: ["void", ["id"]],
        implementation: function () {
          if (!shareBtnRef) return;
          const items = $.NSMutableArray.array;
          items.addObject(fileUrl);
          const picker = $.NSSharingServicePicker.alloc.initWithItems(items);
          picker.showRelativeToRectOfViewPreferredEdge(
            shareBtnRef.bounds,
            shareBtnRef,
            $.NSRectEdgeMinY
          );
        },
      },
      "onReveal:": {
        types: ["void", ["id"]],
        implementation: function () {
          const urls = $.NSMutableArray.array;
          urls.addObject(fileUrl);
          $.NSWorkspace.sharedWorkspace.activateFileViewerSelectingURLs(urls);
        },
      },
    },
  });

  const delegate = $.AgyQuickLookDelegate.alloc.init;
  win.setDelegate(delegate);

  function makeBtn(title, x, w, actionSel) {
    const btn = $.NSButton.alloc.initWithFrame($.NSMakeRect(x, 6, w, 26));
    btn.setTitle(title);
    btn.setBezelStyle($.NSBezelStyleRounded);
    btn.setFont($.NSFont.systemFontOfSize(12));
    btn.setTarget(delegate);
    btn.setAction(actionSel);
    btn.setAutoresizingMask($.NSViewMinXMargin | $.NSViewMaxYMargin);
    return btn;
  }

  const finderW = isZh ? 56 : 64;
  const shareW = isZh ? 56 : 62;
  const copyW = isZh ? 82 : 84;
  const gap = 6;
  const rightPad = 10;

  const finderX = contentW - rightPad - finderW;
  const shareX = finderX - gap - shareW;
  const copyX = shareX - gap - copyW;

  copyBtnRef = makeBtn(isZh ? "复制文件" : "Copy File", copyX, copyW, "onCopyFile:");
  shareBtnRef = makeBtn(isZh ? "分享" : "Share", shareX, shareW, "onShare:");
  const finderBtn = makeBtn(isZh ? "访达" : "Finder", finderX, finderW, "onReveal:");

  bar.addSubview(copyBtnRef);
  bar.addSubview(shareBtnRef);
  bar.addSubview(finderBtn);
  container.addSubview(bar);

  win.setContentView(container);

  // Close on Space / Esc / Cmd+W; copy real file object on Cmd+C.
  $.NSEvent.addLocalMonitorForEventsMatchingMaskHandler($.NSEventMaskKeyDown, function (ev) {
    const code = ev.keyCode;
    const flags = ev.modifierFlags;
    const hasCmd = (flags & $.NSEventModifierFlagCommand) !== 0;
    if (code === 49 || code === 53 || (hasCmd && code === 13)) {
      $.NSApplication.sharedApplication.terminate(null);
      return null;
    }
    if (hasCmd && code === 8) {
      const ok = copyFileToPasteboard(fileUrl);
      if (copyBtnRef && ok) {
        copyBtnRef.setTitle(isZh ? "已复制文件" : "Copied");
      }
      return null;
    }
    return ev;
  });

  // Order front without stealing focus from Antigravity's chat input box.
  win.orderFrontRegardless;
  app.run;
}
