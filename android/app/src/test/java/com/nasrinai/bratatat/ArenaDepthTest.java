package com.nasrinai.bratatat;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import org.junit.Test;
import static org.junit.Assert.*;

public class ArenaDepthTest {
    @Test public void displayCoordinatesAreMirrorSymmetricAboutTheReticle() {
        float[] cells = ArenaDepth.centres();
        assertEquals(24 * 14 * 2, cells.length);
        assertTrue(cells[0] < 0 && cells[1] > 0);
        for (int i = 0; i < cells.length; i += 2) {
            assertEquals(cells[i], -cells[cells.length - i - 2], 1e-6f);
            assertEquals(cells[i + 1], -cells[cells.length - i - 1], 1e-6f);
        }
    }

    @Test public void samplingRespectsCropRotationAndSensorPadding() {
        ByteBuffer data = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN);
        data.position(4);
        data.putShort(4, (short) 600);
        data.putShort(8, (short) 1100);
        data.putShort(24, (short) 2200);
        data.putShort(28, (short) 4500);
        float u = .2f, v = .3f;
        assertEquals(12, ArenaDepth.sample(data,2,2,20,4,u,v));
        assertEquals(90, ArenaDepth.sample(data,2,2,20,4,1-u,1-v));
        assertEquals(22, ArenaDepth.sample(data,2,2,20,4,1-v,u));
        assertEquals(44, ArenaDepth.sample(data,2,2,20,4,v,1-u));
        assertEquals(4, data.position());
    }

    @Test public void unknownMeasurementsNeverBecomeObstacles() {
        ByteBuffer data = ByteBuffer.allocate(2).order(ByteOrder.LITTLE_ENDIAN);
        for (int mm : new int[]{0, 135, 12501, 65535}) {
            data.putShort(0, (short) mm);
            assertEquals(0, ArenaDepth.sample(data,1,1,2,2,.5f,.5f));
        }
        data.putShort(0, (short) 575);
        assertEquals(12, ArenaDepth.sample(data,1,1,2,2,.5f,.5f));
        for (float invalid : new float[]{-.1f,1f,Float.NaN})
            assertEquals(0, ArenaDepth.sample(data,1,1,2,2,invalid,.5f));
        assertEquals(0, ArenaDepth.sample(data,2,1,4,2,.8f,.2f));
    }
}
