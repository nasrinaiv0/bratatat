package com.nasrinai.bratatat;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.opengl.GLSurfaceView;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.ar.core.ArCoreApk;
import com.google.ar.core.Config;
import com.google.ar.core.Session;

/**
 * Optional single-owner rear camera. All image sampling and plane queries
 * stay in ARCore. Only the local pose, light and centre ray reach the WebView.
 * There is no recording, cloud-anchor, geospatial or face-tracking session.
 */
@CapacitorPlugin(name = "ArenaTracking")
public final class ArenaTracking extends Plugin {
    private Session session;
    private GLSurfaceView surface;
    private WebView web;
    private ArenaRenderer renderer;
    private boolean foreground = true;

    @PluginMethod
    public void availability(PluginCall call) {
        try {
            ArCoreApk.getInstance().checkAvailabilityAsync(getContext(), result ->
                call.resolve(new JSObject().put("supported",
                    result == ArCoreApk.Availability.SUPPORTED_INSTALLED)));
        } catch (RuntimeException unavailable) {
            call.resolve(new JSObject().put("supported", false));
        }
    }

    @PluginMethod
    public void start(PluginCall call) {
        Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            if (!foreground || activity.isFinishing() || session != null ||
                ContextCompat.checkSelfPermission(activity, Manifest.permission.CAMERA)
                    != PackageManager.PERMISSION_GRANTED) {
                call.reject("A foreground camera permission and an unused camera are required.");
                return;
            }
            try {
                session = new Session(activity);
                Config config = new Config(session);
                config.setPlaneFindingMode(Config.PlaneFindingMode.HORIZONTAL);
                config.setLightEstimationMode(Config.LightEstimationMode.AMBIENT_INTENSITY);
                // One background draw per new camera frame. The actual game
                // runs independently at its own adaptive refresh rate.
                config.setUpdateMode(Config.UpdateMode.BLOCKING);
                config.setFocusMode(Config.FocusMode.AUTO);
                boolean depth = call.getBoolean("depth", true)
                    && session.isDepthModeSupported(Config.DepthMode.AUTOMATIC);
                if (depth) config.setDepthMode(Config.DepthMode.AUTOMATIC);
                session.configure(config);
                session.resume();

                web = getBridge().getWebView();
                ViewGroup parent = (ViewGroup) web.getParent();
                surface = new GLSurfaceView(activity);
                surface.setEGLContextClientVersion(2);
                surface.setEGLConfigChooser(8, 8, 8, 0, 0, 0);
                renderer = new ArenaRenderer(session, surface, this::deliver, depth);
                surface.setRenderer(renderer);
                parent.addView(surface, parent.indexOfChild(web),
                    new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                                               ViewGroup.LayoutParams.MATCH_PARENT));
                web.setBackgroundColor(Color.TRANSPARENT);
                call.resolve();
            } catch (Exception | LinkageError failure) {
                closeCamera();
                call.reject("ARCore could not open the rear camera.");
            }
        });
    }

    private void deliver(ArenaRenderer source, JSObject pose) {
        if (renderer != source) return;
        if (pose.optBoolean("error")) closeCamera();
        notifyListeners("arenaPose", pose);
    }

    @PluginMethod
    public void setMark(PluginCall call) {
        int index = call.getInt("index", -1);
        float x = call.getFloat("x", 0f);
        float y = call.getFloat("y", 0f);
        float z = call.getFloat("z", 0f);
        getActivity().runOnUiThread(() -> {
            if (surface == null || index < 0 || index > 2 ||
                !Float.isFinite(x) || !Float.isFinite(y) || !Float.isFinite(z)) {
                call.reject("A live horizontal plane is required.");
                return;
            }
            ArenaRenderer target = renderer;
            surface.queueEvent(() -> target.mark(index, x, y, z));
            call.resolve();
        });
    }

    @PluginMethod
    public void setZoom(PluginCall call) {
        float zoom = Math.max(1f, Math.min(5f, call.getFloat("zoom", 1f)));
        getActivity().runOnUiThread(() -> {
            if (surface != null && Float.isFinite(zoom)) renderer.zoom = zoom;
            call.resolve();
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            closeCamera();
            call.resolve();
        });
    }

    private void closeCamera() {
        if (renderer != null) renderer.stopped = true;
        if (surface != null) {
            // Finish any update before releasing the native camera. Tear
            // down the EGL context with the surface and its OES texture.
            if (renderer != null) surface.onPause();
            if (surface.getParent() instanceof ViewGroup parent) parent.removeView(surface);
        }
        if (web != null) web.setBackgroundColor(0xff131129);
        if (session != null) {
            Session old = session;
            try { old.pause(); } catch (RuntimeException ignored) { /* interrupted by OS */ }
            new Thread(old::close, "Arena-AR-release").start();
        }
        web = null;
        renderer = null;
        session = null;
        surface = null;
    }

    @Override protected void handleOnPause() {
        foreground = false;
        if (session != null) {
            closeCamera();
            notifyListeners("arenaPose", new JSObject().put("error", true));
        }
    }

    @Override protected void handleOnResume() { foreground = true; }
    @Override protected void handleOnDestroy() { closeCamera(); }
}
