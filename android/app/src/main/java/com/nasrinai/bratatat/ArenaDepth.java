package com.nasrinai.bratatat;

import java.nio.ByteBuffer;

/** Pure arithmetic shared by the GL renderer and CPU unit tests. */
final class ArenaDepth {
    static final int WIDTH = 24;
    static final int HEIGHT = 14;
    static final int SAMPLES = WIDTH * HEIGHT;

    private ArenaDepth() {}

    static float[] centres() {
        float[] xy = new float[SAMPLES * 2];
        // Row-major from the top left of the display, before ARCore applies
        // the texture crop and rotation for the current device orientation.
        for (int i = 0; i < SAMPLES; i++) {
            xy[2 * i] = 2 * ((i % WIDTH + .5f) / WIDTH) - 1;
            xy[2 * i + 1] = 1 - 2 * ((i / WIDTH + .5f) / HEIGHT);
        }
        return xy;
    }

    static int sample(ByteBuffer data, int width, int height, int rowStride, int pixelStride,
                      float u, float v) {
        if (!(u >= 0 && v >= 0 && u < 1 && v < 1)) return 0;
        int offset = data.position() + (int)(v * height) * rowStride + (int)(u * width) * pixelStride;
        if (offset < 0 || offset + 2 > data.limit()) return 0;
        int mm = data.getShort(offset) & 0xffff;
        return mm < 150 || mm > 12500 ? 0 : (mm + 25) / 50;
    }
}
