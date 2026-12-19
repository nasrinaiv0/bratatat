package com.nasrinai.bratatat;

import android.media.Image;
import android.opengl.GLES11Ext;
import android.opengl.GLSurfaceView;
import android.view.Display;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.google.ar.core.Anchor;
import com.google.ar.core.Camera;
import com.google.ar.core.Coordinates2d;
import com.google.ar.core.Frame;
import com.google.ar.core.HitResult;
import com.google.ar.core.LightEstimate;
import com.google.ar.core.Plane;
import com.google.ar.core.Pose;
import com.google.ar.core.Session;
import com.google.ar.core.TrackingState;
import com.google.ar.core.exceptions.NotYetAvailableException;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.BiConsumer;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

import static android.opengl.GLES20.*;

/** A zero-copy local ARCore camera background and the centre-plane ray. */
final class ArenaRenderer implements GLSurfaceView.Renderer {
    private static final int EXTERNAL = GLES11Ext.GL_TEXTURE_EXTERNAL_OES;
    private static final String VERTEX =
        "attribute vec2 point,uv; varying vec2 tex; uniform float zoom;" +
        "void main(){ tex=uv; gl_Position=vec4(point*zoom,0.0,1.0); }";
    private static final String FRAGMENT =
        "#extension GL_OES_EGL_image_external : require\n" +
        "precision mediump float; uniform samplerExternalOES image; varying vec2 tex;" +
        "void main(){ gl_FragColor=texture2D(image,tex); }";
    private final Session session;
    private final GLSurfaceView view;
    private final BiConsumer<ArenaRenderer, JSObject> output;
    private final AtomicBoolean pending = new AtomicBoolean();
    private final float[] pose = new float[16], projection = new float[16], correction = new float[4];
    private final FloatBuffer quad = buffer(), uv = buffer();
    private final Anchor[] marks = new Anchor[2];
    private final int[] texture = new int[1], status = new int[1];
    private int program, point, coords, scale;
    private int width, height, rotation = -1;
    private final boolean depth;
    private final float[] samples = ArenaDepth.centres();
    private final float[] depthUV = new float[samples.length];
    private long lastTime, lastDepth;
    volatile boolean stopped;
    volatile float zoom = 1f;

    ArenaRenderer(Session session, GLSurfaceView view, BiConsumer<ArenaRenderer, JSObject> output,
                  boolean depth) {
        this.depth = depth;
        this.session = session;
        this.view = view;
        this.output = output;
        quad.put(new float[]{-1,-1, 1,-1, -1,1, 1,1}).rewind();
    }

    private static FloatBuffer buffer() {
        return ByteBuffer.allocateDirect(8 * Float.BYTES).order(ByteOrder.nativeOrder()).asFloatBuffer();
    }

    private void attach(int type, String code) {
        int shader = glCreateShader(type);
        glShaderSource(shader, code);
        glCompileShader(shader);
        glGetShaderiv(shader, GL_COMPILE_STATUS, status, 0);
        if (status[0] == 0) throw new IllegalStateException("Camera shader unavailable");
        glAttachShader(program, shader);
        glDeleteShader(shader);
    }

    @Override public void onSurfaceCreated(GL10 ignored, EGLConfig config) {
        if (stopped) return;
        try {
            program = glCreateProgram();
            attach(GL_VERTEX_SHADER, VERTEX);
            attach(GL_FRAGMENT_SHADER, FRAGMENT);
            glLinkProgram(program);
            glGetProgramiv(program, GL_LINK_STATUS, status, 0);
            if (status[0] == 0) throw new IllegalStateException("Camera program unavailable");
            glUseProgram(program);
            point = glGetAttribLocation(program, "point");
            coords = glGetAttribLocation(program, "uv");
            scale = glGetUniformLocation(program, "zoom");
            glUniform1i(glGetUniformLocation(program, "image"), 0);
            glActiveTexture(GL_TEXTURE0);
            glGenTextures(1, texture, 0);
            glBindTexture(EXTERNAL, texture[0]);
            glTexParameteri(EXTERNAL, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
            glTexParameteri(EXTERNAL, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
            glTexParameteri(EXTERNAL, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
            glTexParameteri(EXTERNAL, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
            session.setCameraTextureName(texture[0]);
            rotation = -1;
            lastTime = 0;
        } catch (RuntimeException error) { fail(); }
    }

    @Override public void onSurfaceChanged(GL10 ignored, int w, int h) {
        width = w;
        height = h;
        rotation = -1;
        glViewport(0, 0, w, h);
    }

    /** Called on the GL thread, only after a player confirms an AR plane hit. */
    void mark(int index, float x, float y, float z) {
        if (stopped) return;
        try {
            for (int i = index == 2 ? 1 : 0; i < 2; i++) {
                if (marks[i] != null) marks[i].detach();
                marks[i] = null;
            }
            if (index > 0) marks[index - 1] = session.createAnchor(Pose.makeTranslation(x, y, -z));
        } catch (RuntimeException unavailable) { fail(); }
    }

    @Override public void onDrawFrame(GL10 ignored) {
        if (stopped || width < 1 || height < 1) return;
        try {
            Display display = view.getDisplay();
            if (display == null) return;
            int current = display.getRotation();
            boolean changed = current != rotation;
            if (changed) {
                rotation = current;
                session.setDisplayGeometry(rotation, width, height);
            }
            Frame frame = session.update();
            if (stopped) return;
            if (changed || lastTime == 0 || frame.hasDisplayGeometryChanged()) {
                quad.rewind(); uv.rewind();
                frame.transformCoordinates2d(Coordinates2d.OPENGL_NORMALIZED_DEVICE_COORDINATES,
                    quad, Coordinates2d.TEXTURE_NORMALIZED, uv);
            }
            long time = frame.getTimestamp();
            if (time == 0) { glClear(GL_COLOR_BUFFER_BIT); return; }
            glUseProgram(program);
            glActiveTexture(GL_TEXTURE0);
            glBindTexture(EXTERNAL, texture[0]);
            glUniform1f(scale, zoom);
            quad.rewind(); uv.rewind();
            glEnableVertexAttribArray(point);
            glEnableVertexAttribArray(coords);
            glVertexAttribPointer(point, 2, GL_FLOAT, false, 0, quad);
            glVertexAttribPointer(coords, 2, GL_FLOAT, false, 0, uv);
            glDrawArrays(GL_TRIANGLE_STRIP, 0, 4);

            // No repeated timestamps or stale backlog across a busy WebView.
            if (time == lastTime || !pending.compareAndSet(false, true)) return;
            lastTime = time;
            JSObject sample = read(frame);
            view.post(() -> {
                pending.set(false);
                if (!stopped) output.accept(this, sample);
            });
        } catch (Exception ex) { fail(); }
    }

    private void fail() {
        if (stopped) return;
        stopped = true;
        view.post(() -> output.accept(this, new JSObject().put("error", true)));
    }

    private static JSObject xyz(Pose p) {
        return new JSObject().put("x", p.tx()).put("y", p.ty()).put("z", -p.tz());
    }

    /**
     * Read only sparse distance samples, using the same crop and rotation
     * as the ARCore camera texture. Close the native image before dispatch.
     */
    private void clearance(Frame frame, JSObject result) {
        if (!depth || frame.getTimestamp() - lastDepth < 90_000_000L) return;
        lastDepth = frame.getTimestamp();
        try (Image image = frame.acquireDepthImage16Bits()) {
            if (Math.abs(image.getTimestamp() - lastDepth) > 250_000_000L) return;
            frame.transformCoordinates2d(Coordinates2d.OPENGL_NORMALIZED_DEVICE_COORDINATES,
                samples, Coordinates2d.TEXTURE_NORMALIZED, depthUV);
            Image.Plane plane = image.getPlanes()[0];
            ByteBuffer data = plane.getBuffer().order(ByteOrder.LITTLE_ENDIAN);
            int row = plane.getRowStride(), stride = plane.getPixelStride();
            JSArray grid = new JSArray();
            for (int i = 0; i < depthUV.length; i += 2) {
                grid.put(ArenaDepth.sample(data, image.getWidth(), image.getHeight(),
                    row, stride, depthUV[i], depthUV[i + 1]));
            }
            result.put("depth", grid);
        } catch (NotYetAvailableException | RuntimeException unavailable) {
            // A sparse scene, a busy sensor or a missing depth frame can
            // still provide a valid camera pose. The previous grid expires.
        }
    }

    private JSObject read(Frame frame) {
        Camera camera = frame.getCamera();
        if (camera.getTrackingState() != TrackingState.TRACKING)
            return new JSObject().put("tracking", false);
        Pose transform = camera.getDisplayOrientedPose();
        transform.toMatrix(pose, 0);
        camera.getProjectionMatrix(projection, 0, .05f, 50f);
        JSObject out = xyz(transform).put("tracking", true);
        out.put("yaw", Math.atan2(-pose[8], pose[10]));
        out.put("pitch", Math.asin(Math.max(-1f, Math.min(1f, -pose[9]))));
        out.put("roll", Math.atan2(pose[1], pose[5]));
        out.put("fov", Math.toDegrees(2 * Math.atan(1.0 / projection[5])));
        for (int i = 0; i < marks.length; i++) {
            Anchor anchor = marks[i];
            if (anchor == null) continue;
            if (anchor.getTrackingState() != TrackingState.TRACKING)
                return new JSObject().put("tracking", false);
            out.put(i == 0 ? "a" : "b", xyz(anchor.getPose()));
        }
        // Only level floors below the phone. Ignore point clouds, faces,
        // arbitrary depth samples, walls and table-height near hits.
        if (pose[9] > .08f) {
            for (HitResult hit : frame.hitTest(width * .5f, height * .5f)) {
                if (!(hit.getTrackable() instanceof Plane plane) ||
                    plane.getType() != Plane.Type.HORIZONTAL_UPWARD_FACING ||
                    plane.getTrackingState() != TrackingState.TRACKING) continue;
                Pose target = hit.getHitPose();
                float drop = transform.ty() - target.ty();
                if (drop >= .7f && drop <= 2.4f && plane.isPoseInPolygon(target)) {
                    out.put("surface", xyz(target));
                    break;
                }
            }
        }
        clearance(frame, out);
        LightEstimate light = frame.getLightEstimate();
        if (light.getState() == LightEstimate.State.VALID) {
            light.getColorCorrection(correction, 0);
            out.put("lux", 2000 * light.getPixelIntensity());
            // ARCore supplies RGB correction, not a calibrated thermometer.
            out.put("warmth", correction[0] - correction[2]);
        }
        return out;
    }
}
