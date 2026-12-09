#import <AppKit/AppKit.h>
#import <CoreGraphics/CoreGraphics.h>
#import <Foundation/Foundation.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static BOOL parseHexColor(const char *hexStr, CGFloat *r, CGFloat *g, CGFloat *b) {
    if (!hexStr) return NO;
    if (hexStr[0] == '#') hexStr++;
    if (strlen(hexStr) != 6) return NO;
    for (int i = 0; i < 6; i++) {
        char c = hexStr[i];
        BOOL ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
        if (!ok) return NO;
    }
    unsigned int val = 0;
    if (sscanf(hexStr, "%x", &val) != 1) return NO;
    *r = ((val >> 16) & 0xFF) / 255.0;
    *g = ((val >> 8) & 0xFF) / 255.0;
    *b = (val & 0xFF) / 255.0;
    return YES;
}

static BOOL parseColorSpec(
    const char *spec,
    CGFloat *r1, CGFloat *g1, CGFloat *b1,
    CGFloat *r2, CGFloat *g2, CGFloat *b2,
    BOOL *isDual
) {
    if (!spec) return NO;
    const char *comma = strchr(spec, ',');
    if (!comma) {
        *isDual = NO;
        if (!parseHexColor(spec, r1, g1, b1)) return NO;
        *r2 = *r1; *g2 = *g1; *b2 = *b1;
        return YES;
    }
    size_t len1 = (size_t)(comma - spec);
    if (len1 == 0 || len1 >= 16) return NO;
    char first[16];
    memcpy(first, spec, len1);
    first[len1] = '\0';
    if (!parseHexColor(first, r1, g1, b1)) return NO;
    if (!parseHexColor(comma + 1, r2, g2, b2)) return NO;
    *isDual = YES;
    return YES;
}

static CGFloat clamp01(CGFloat v) {
    if (v < 0.0) return 0.0;
    if (v > 1.0) return 1.0;
    return v;
}

// Create a continuous macOS-style squircle (superellipse n = 5) inside rect
static CGPathRef createSquirclePath(CGRect rect) {
    CGMutablePathRef path = CGPathCreateMutable();
    const CGFloat cx = CGRectGetMidX(rect);
    const CGFloat cy = CGRectGetMidY(rect);
    const CGFloat rx = CGRectGetWidth(rect) / 2.0;
    const CGFloat ry = CGRectGetHeight(rect) / 2.0;
    const double n = 5.0;
    const int steps = 512;
    for (int i = 0; i <= steps; i++) {
        double theta = (2.0 * M_PI * i) / steps;
        double ct = cos(theta);
        double st = sin(theta);
        double x = cx + rx * copysign(pow(fabs(ct), 2.0 / n), ct);
        double y = cy + ry * copysign(pow(fabs(st), 2.0 / n), st);
        if (i == 0) {
            CGPathMoveToPoint(path, NULL, x, y);
        } else {
            CGPathAddLineToPoint(path, NULL, x, y);
        }
    }
    CGPathCloseSubpath(path);
    return path;
}

static int extractMark(const char *appPath, const char *outPngPath) {
    NSString *appNSPath = [NSString stringWithUTF8String:appPath];
    NSBundle *bundle = [NSBundle bundleWithPath:appNSPath];
    if (!bundle) {
        fprintf(stderr, "Failed to open app bundle: %s\n", appPath);
        return 1;
    }

    NSArray<NSString *> *candidates = @[
        @"AppIcon_Assets/antigravity_mark",
        @"antigravity_mark",
        @"AppIcon_Assets/Mark",
        @"AppIcon_Assets/Logo"
    ];
    NSImage *img = nil;
    BOOL fromOpaqueFallback = NO;
    for (NSString *name in candidates) {
        img = [bundle imageForResource:name];
        if (img) break;
    }
    if (!img) {
        NSString *icnsName = [[bundle infoDictionary] objectForKey:@"CFBundleIconFile"];
        if (icnsName.length > 0) {
            img = [bundle imageForResource:icnsName];
        }
        if (!img) {
            img = [[NSWorkspace sharedWorkspace] iconForFile:appNSPath];
        }
        fromOpaqueFallback = YES;
    }
    if (!img) {
        fprintf(stderr, "Could not find mark or icon asset in %s\n", appPath);
        return 1;
    }

    const int size = 1024;
    NSBitmapImageRep *rep = [[NSBitmapImageRep alloc]
        initWithBitmapDataPlanes:NULL
                      pixelsWide:size
                      pixelsHigh:size
                   bitsPerSample:8
                 samplesPerPixel:4
                        hasAlpha:YES
                        isPlanar:NO
                  colorSpaceName:NSCalibratedRGBColorSpace
                     bytesPerRow:size * 4
                    bitsPerPixel:32];
    if (!rep) {
        fprintf(stderr, "Failed to allocate bitmap representation\n");
        return 1;
    }

    NSGraphicsContext *nsCtx = [NSGraphicsContext graphicsContextWithBitmapImageRep:rep];
    [NSGraphicsContext saveGraphicsState];
    [NSGraphicsContext setCurrentContext:nsCtx];
    CGContextSetInterpolationQuality([nsCtx CGContext], kCGInterpolationHigh);
    [img drawInRect:NSMakeRect(0, 0, size, size)
           fromRect:NSZeroRect
          operation:NSCompositingOperationCopy
           fraction:1.0];
    [NSGraphicsContext restoreGraphicsState];

    if (fromOpaqueFallback) {
        unsigned char *px = [rep bitmapData];
        const int total = size * size;
        for (int i = 0; i < total; i++) {
            unsigned char *p = px + i * 4;
            unsigned char a = p[3];
            if (a == 0) continue;
            double af = a / 255.0;
            double r = clamp01((p[0] / 255.0) / af);
            double g = clamp01((p[1] / 255.0) / af);
            double b = clamp01((p[2] / 255.0) / af);
            double minC = fmin(r, fmin(g, b));
            double maxC = fmax(r, fmax(g, b));
            double sat = maxC - minC;
            if (minC > 0.90 && sat < 0.08) {
                p[0] = p[1] = p[2] = p[3] = 0;
            } else if (minC > 0.72 && sat < 0.25) {
                double keep = clamp01((1.0 - minC) / 0.28 + sat * 2.5);
                double newA = af * keep;
                double nr = clamp01((r - (1.0 - keep)) / fmax(keep, 0.01));
                double ng = clamp01((g - (1.0 - keep)) / fmax(keep, 0.01));
                double nb = clamp01((b - (1.0 - keep)) / fmax(keep, 0.01));
                p[0] = (unsigned char)llround(nr * newA * 255.0);
                p[1] = (unsigned char)llround(ng * newA * 255.0);
                p[2] = (unsigned char)llround(nb * newA * 255.0);
                p[3] = (unsigned char)llround(newA * 255.0);
            }
        }
    }

    NSData *png = [rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
    if (!png || ![png writeToFile:[NSString stringWithUTF8String:outPngPath] atomically:YES]) {
        fprintf(stderr, "Failed to write extracted mark to: %s\n", outPngPath);
        return 1;
    }
    return 0;
}

static void drawBadgePill(CGContextRef ctx, CGColorSpaceRef srgb, CGRect tileRect, NSString *badgeText) {
    if (!badgeText || badgeText.length == 0) return;

    // Trim whitespace and cap length cleanly for Dock readability
    NSString *clean = [badgeText stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
    if (clean.length == 0) return;
    if (clean.length > 8) {
        clean = [clean substringToIndex:8];
    }

    CGFloat fontSize = 112.0;
    if (clean.length >= 6) fontSize = 86.0;
    else if (clean.length >= 4) fontSize = 98.0;

    NSFont *font = [NSFont systemFontOfSize:fontSize weight:NSFontWeightBold];
    NSDictionary *attrs = @{
        NSFontAttributeName: font,
        NSForegroundColorAttributeName: [NSColor colorWithSRGBRed:1.0 green:1.0 blue:1.0 alpha:0.97],
        NSKernAttributeName: @(2.0)
    };
    NSSize textSize = [clean sizeWithAttributes:attrs];

    CGFloat padX = 48.0;
    CGFloat pillH = 166.0;
    CGFloat pillW = fmax(pillH, textSize.width + padX * 2.0);
    CGFloat maxPillW = CGRectGetWidth(tileRect) - 96.0;
    if (pillW > maxPillW) {
        CGFloat scale = (maxPillW - padX * 2.0) / fmax(textSize.width, 1.0);
        font = [NSFont systemFontOfSize:fmax(56.0, fontSize * scale) weight:NSFontWeightBold];
        attrs = @{
            NSFontAttributeName: font,
            NSForegroundColorAttributeName: [NSColor colorWithSRGBRed:1.0 green:1.0 blue:1.0 alpha:0.97],
            NSKernAttributeName: @(1.0)
        };
        textSize = [clean sizeWithAttributes:attrs];
        pillW = fmin(maxPillW, textSize.width + padX * 2.0);
    }

    // Bottom-right anchored pill sitting cleanly inside the squircle margin
    CGFloat marginRight = 46.0;
    CGFloat marginBottom = 46.0;
    CGRect pillRect = CGRectMake(
        CGRectGetMaxX(tileRect) - marginRight - pillW,
        CGRectGetMinY(tileRect) + marginBottom,
        pillW,
        pillH
    );
    CGFloat radius = pillH / 2.0;
    CGPathRef pillPath = CGPathCreateWithRoundedRect(pillRect, radius, radius, NULL);

    // Subtle lift shadow beneath badge pill
    CGContextSaveGState(ctx);
    CGFloat pillShadowComps[4] = {0.0, 0.0, 0.0, 0.42};
    CGColorRef pillShadow = CGColorCreate(srgb, pillShadowComps);
    CGContextSetShadowWithColor(ctx, CGSizeMake(0.0, -8.0), 18.0, pillShadow);
    CGContextAddPath(ctx, pillPath);
    CGContextSetRGBFillColor(ctx, 0.06, 0.08, 0.12, 0.80);
    CGContextFillPath(ctx);
    CGColorRelease(pillShadow);
    CGContextRestoreGState(ctx);

    // Subtle specular border around pill
    CGContextSaveGState(ctx);
    CGContextAddPath(ctx, pillPath);
    CGContextSetRGBStrokeColor(ctx, 1.0, 1.0, 1.0, 0.30);
    CGContextSetLineWidth(ctx, 5.0);
    CGContextStrokePath(ctx);
    CGContextRestoreGState(ctx);

    // Center text vertically and horizontally inside pill
    CGFloat tx = CGRectGetMidX(pillRect) - textSize.width / 2.0;
    CGFloat ty = CGRectGetMidY(pillRect) - textSize.height / 2.0 - 2.0;
    [clean drawAtPoint:NSMakePoint(tx, ty) withAttributes:attrs];

    CGPathRelease(pillPath);
}

static int renderIcon(const char *glyphPath, const char *colorSpec, const char *outPngPath, const char *badgeCStr) {
    CGFloat r1 = 0, g1 = 0, b1 = 0;
    CGFloat r2 = 0, g2 = 0, b2 = 0;
    BOOL isDual = NO;
    if (!parseColorSpec(colorSpec, &r1, &g1, &b1, &r2, &g2, &b2, &isDual)) {
        fprintf(stderr, "Invalid color spec (expected #RRGGBB or #RRGGBB,#RRGGBB): %s\n", colorSpec);
        return 1;
    }

    NSString *glyphNSPath = [NSString stringWithUTF8String:glyphPath];
    NSImage *glyphImg = [[NSImage alloc] initWithContentsOfFile:glyphNSPath];
    if (!glyphImg) {
        fprintf(stderr, "Failed to load glyph image: %s\n", glyphPath);
        return 1;
    }

    const int size = 1024;
    NSBitmapImageRep *rep = [[NSBitmapImageRep alloc]
        initWithBitmapDataPlanes:NULL
                      pixelsWide:size
                      pixelsHigh:size
                   bitsPerSample:8
                 samplesPerPixel:4
                        hasAlpha:YES
                        isPlanar:NO
                  colorSpaceName:NSCalibratedRGBColorSpace
                     bytesPerRow:size * 4
                    bitsPerPixel:32];
    if (!rep) {
        fprintf(stderr, "Failed to create bitmap representation\n");
        return 1;
    }

    NSGraphicsContext *nsCtx = [NSGraphicsContext graphicsContextWithBitmapImageRep:rep];
    [NSGraphicsContext saveGraphicsState];
    [NSGraphicsContext setCurrentContext:nsCtx];
    CGContextRef ctx = [nsCtx CGContext];
    CGContextSetInterpolationQuality(ctx, kCGInterpolationHigh);
    CGContextSetShouldAntialias(ctx, YES);

    CGRect tileRect = CGRectMake(100.0, 100.0, 824.0, 824.0);
    CGPathRef squircle = createSquirclePath(tileRect);
    CGColorSpaceRef srgb = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);

    // 1. Soft macOS icon drop shadow
    CGContextSaveGState(ctx);
    CGFloat shadowComps[4] = {0.0, 0.0, 0.0, 0.28};
    CGColorRef shadowColor = CGColorCreate(srgb, shadowComps);
    CGContextSetShadowWithColor(ctx, CGSizeMake(0.0, -14.0), 26.0, shadowColor);
    CGContextAddPath(ctx, squircle);
    CGContextSetRGBFillColor(ctx, r1, g1, b1, 1.0);
    CGContextFillPath(ctx);
    CGColorRelease(shadowColor);
    CGContextRestoreGState(ctx);

    // 2. Clipped tile background (single-color shaded OR dual-color diagonal gradient)
    CGContextSaveGState(ctx);
    CGContextAddPath(ctx, squircle);
    CGContextClip(ctx);

    if (isDual) {
        CGFloat gradComps[8] = {
            r1, g1, b1, 1.0,
            r2, g2, b2, 1.0
        };
        CGFloat locs[2] = {0.0, 1.0};
        CGGradientRef grad = CGGradientCreateWithColorComponents(srgb, gradComps, locs, 2);
        CGContextDrawLinearGradient(
            ctx, grad,
            CGPointMake(CGRectGetMinX(tileRect), CGRectGetMaxY(tileRect)),
            CGPointMake(CGRectGetMaxX(tileRect), CGRectGetMinY(tileRect)),
            kCGGradientDrawsBeforeStartLocation | kCGGradientDrawsAfterEndLocation
        );
        CGGradientRelease(grad);
    } else {
        CGFloat topR = clamp01(r1 * 1.26 + 0.02);
        CGFloat topG = clamp01(g1 * 1.24 + 0.02);
        CGFloat topB = clamp01(b1 * 1.20 + 0.03);
        CGFloat botR = clamp01(r1 * 0.78);
        CGFloat botG = clamp01(g1 * 0.80);
        CGFloat botB = clamp01(b1 * 0.84);
        CGFloat gradComps[12] = {
            topR, topG, topB, 1.0,
            r1,   g1,   b1,   1.0,
            botR, botG, botB, 1.0
        };
        CGFloat locs[3] = {0.0, 0.50, 1.0};
        CGGradientRef grad = CGGradientCreateWithColorComponents(srgb, gradComps, locs, 3);
        CGContextDrawLinearGradient(
            ctx, grad,
            CGPointMake(size / 2.0, CGRectGetMaxY(tileRect)),
            CGPointMake(size / 2.0, CGRectGetMinY(tileRect)),
            kCGGradientDrawsBeforeStartLocation | kCGGradientDrawsAfterEndLocation
        );
        CGGradientRelease(grad);
    }

    // Subtle top ambient highlight
    CGFloat glowComps[8] = {
        1.0, 1.0, 1.0, 0.09,
        1.0, 1.0, 1.0, 0.0
    };
    CGFloat glowLocs[2] = {0.0, 1.0};
    CGGradientRef glow = CGGradientCreateWithColorComponents(srgb, glowComps, glowLocs, 2);
    CGContextDrawRadialGradient(
        ctx, glow,
        CGPointMake(size / 2.0, CGRectGetMaxY(tileRect) - 40.0), 0.0,
        CGPointMake(size / 2.0, CGRectGetMaxY(tileRect) - 120.0), 620.0,
        kCGGradientDrawsAfterEndLocation
    );
    CGGradientRelease(glow);

    // 3. Draw foreground glyph (nudge slightly up when badge is present for visual balance)
    BOOL hasBadge = (badgeCStr != NULL && strlen(badgeCStr) > 0);
    CGContextSaveGState(ctx);
    CGFloat glyphShadowComps[4] = {0.0, 0.0, 0.0, 0.30};
    CGColorRef glyphShadow = CGColorCreate(srgb, glyphShadowComps);
    CGContextSetShadowWithColor(ctx, CGSizeMake(0.0, -8.0), 18.0, glyphShadow);
    CGFloat glyphBox = hasBadge ? 820.0 : 880.0;
    CGFloat offsetY = hasBadge ? 28.0 : 0.0;
    NSRect glyphRect = NSMakeRect(
        (size - glyphBox) / 2.0,
        (size - glyphBox) / 2.0 + offsetY,
        glyphBox,
        glyphBox
    );
    [glyphImg drawInRect:glyphRect
                fromRect:NSZeroRect
               operation:NSCompositingOperationSourceOver
                fraction:1.0];
    CGColorRelease(glyphShadow);
    CGContextRestoreGState(ctx);

    // 4. Optional pill badge
    if (hasBadge) {
        NSString *badgeNS = [NSString stringWithUTF8String:badgeCStr];
        drawBadgePill(ctx, srgb, tileRect, badgeNS);
    }

    // 5. Inner specular border along the squircle edge
    CGContextAddPath(ctx, squircle);
    CGContextSetRGBStrokeColor(ctx, 1.0, 1.0, 1.0, 0.16);
    CGContextSetLineWidth(ctx, 4.0);
    CGContextStrokePath(ctx);

    CGContextRestoreGState(ctx);

    CGPathRelease(squircle);
    CGColorSpaceRelease(srgb);
    [NSGraphicsContext restoreGraphicsState];

    NSData *pngData = [rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
    if (!pngData || ![pngData writeToFile:[NSString stringWithUTF8String:outPngPath] atomically:YES]) {
        fprintf(stderr, "Failed to write rendered icon PNG: %s\n", outPngPath);
        return 1;
    }
    return 0;
}

static int applyIcon(const char *iconPath, const char *targetPath) {
    NSString *iconNSPath = [NSString stringWithUTF8String:iconPath];
    NSString *targetNSPath = [NSString stringWithUTF8String:targetPath];
    NSImage *image = [[NSImage alloc] initWithContentsOfFile:iconNSPath];
    if (!image) {
        fprintf(stderr, "Failed to load icon image: %s\n", iconPath);
        return 1;
    }
    BOOL ok = [[NSWorkspace sharedWorkspace] setIcon:image forFile:targetNSPath options:0];
    if (!ok) {
        fprintf(stderr, "NSWorkspace setIcon failed for: %s\n", targetPath);
        return 1;
    }
    return 0;
}

static int clearIcon(const char *targetPath) {
    NSString *targetNSPath = [NSString stringWithUTF8String:targetPath];
    BOOL ok = [[NSWorkspace sharedWorkspace] setIcon:nil forFile:targetNSPath options:0];
    return ok ? 0 : 1;
}

static int activatePid(const char *pidStr) {
    pid_t pid = (pid_t)strtol(pidStr, NULL, 10);
    if (pid <= 0) return 1;
    NSRunningApplication *app = [NSRunningApplication runningApplicationWithProcessIdentifier:pid];
    if (!app) return 1;
    BOOL ok = [app activateWithOptions:0];
    return ok ? 0 : 1;
}

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if (argc < 2) {
            fprintf(stderr,
                    "Usage:\n"
                    "  %s extract-mark <Antigravity.app> <out_png>\n"
                    "  %s render-icon <glyph_png> <#RRGGBB[,#RRGGBB]> <out_png> [badge_text]\n"
                    "  %s apply-icon <icon_png> <target_app>\n"
                    "  %s clear-icon <target_app>\n"
                    "  %s activate <pid>\n",
                    argv[0], argv[0], argv[0], argv[0], argv[0]);
            return 2;
        }
        if (strcmp(argv[1], "extract-mark") == 0 && argc == 4) {
            return extractMark(argv[2], argv[3]);
        }
        if (strcmp(argv[1], "render-icon") == 0 && (argc == 5 || argc == 6)) {
            const char *badge = (argc == 6) ? argv[5] : NULL;
            return renderIcon(argv[2], argv[3], argv[4], badge);
        }
        if (strcmp(argv[1], "apply-icon") == 0 && argc == 4) {
            return applyIcon(argv[2], argv[3]);
        }
        if (strcmp(argv[1], "clear-icon") == 0 && argc == 3) {
            return clearIcon(argv[2]);
        }
        if (strcmp(argv[1], "activate") == 0 && argc == 3) {
            return activatePid(argv[2]);
        }
        fprintf(stderr, "Unknown command or invalid argument count.\n");
        return 2;
    }
}
