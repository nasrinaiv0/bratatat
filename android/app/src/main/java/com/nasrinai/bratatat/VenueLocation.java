package com.nasrinai.bratatat;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Looper;
import android.os.SystemClock;
import androidx.core.content.ContextCompat;
import androidx.core.location.LocationCompat;
import androidx.core.location.LocationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Match-scoped, foreground-only permission and provider checks. No cached
 * locations, location history, background service or persistent identifier. */
@CapacitorPlugin(name = "VenueLocation", permissions = {
    @Permission(alias = "precise", strings = {
        Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION
    })
})
public final class VenueLocation extends Plugin {
    private LocationManager manager;
    private LocationListener subscriber;
    private int session;
    private boolean background;

    @PluginMethod public void start(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            int id = call.getInt("session", 0);
            if (background || id <= 0 || session != 0) {
                call.reject("A foreground location check is required.");
                return;
            }
            session = id;
            if (getPermissionState("precise") == PermissionState.GRANTED) {
                subscribe(call);
            } else {
                requestPermissionForAlias("precise", call, "locationResult");
            }
        });
    }

    @PermissionCallback private void locationResult(PluginCall call) {
        getActivity().runOnUiThread(() -> subscribe(call));
    }

    private void subscribe(PluginCall call) {
        if (background || session == 0 || call.getInt("session", 0) != session) {
            call.reject("Venue check cancelled.");
            return;
        }
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION)
                != PackageManager.PERMISSION_GRANTED) {
            close();
            call.reject("Precise location access is required.");
            return;
        }
        manager = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        final int id = session;
        subscriber = new LocationListener() {
            @Override public void onLocationChanged(Location value) {
                if (session != id || background || subscriber != this) return;
                if (LocationCompat.isMock(value)) {
                    interrupt("mocked");
                    return;
                }
                long age = (SystemClock.elapsedRealtimeNanos() - value.getElapsedRealtimeNanos()) / 1_000_000L;
                if (age < 0 || age >= 15_000 || !value.hasAccuracy() || value.getAccuracy() <= 0 ||
                    !Float.isFinite(value.getAccuracy()) || value.getAccuracy() > 25) return;
                JSObject fix = new JSObject().put("session", id)
                    .put("lat", value.getLatitude()).put("lon", value.getLongitude())
                    .put("accuracy", value.getAccuracy()).put("at", System.currentTimeMillis() - age);
                if (value.hasSpeed()) fix.put("speed", value.getSpeed());
                notifyListeners("venueFix", fix);
            }

            @Override public void onProviderDisabled(String provider) {
                if (id == session && subscriber == this && manager != null && !LocationManagerCompat.isLocationEnabled(manager))
                    interrupt("unavailable");
            }

            @Override public void onProviderEnabled(String provider) {}
            @Override public void onStatusChanged(String provider, int status, Bundle extras) {}
        };
        boolean started = false;
        try {
            // The Android fused provider is optional. Prefer it when enabled,
            // otherwise use the device's own foreground providers.
            for (String provider : new String[]{"fused", LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) {
                if (manager == null || !manager.getAllProviders().contains(provider) || !manager.isProviderEnabled(provider)) continue;
                manager.requestLocationUpdates(provider, 3000L, 0f, subscriber, Looper.getMainLooper());
                started = true;
                if ("fused".equals(provider)) break;
            }
        } catch (RuntimeException denied) { started = false; }
        if (started) call.resolve();
        else {
            close();
            call.reject("Enable precise location to check venue access.");
        }
    }

    private void close() {
        session = 0;
        if (manager != null && subscriber != null) {
            try { manager.removeUpdates(subscriber); } catch (SecurityException ignored) { /* revoked */ }
        }
        subscriber = null;
        manager = null;
    }

    private void interrupt(String reason) {
        int id = session;
        close();
        if (id != 0) notifyListeners("venueFix", new JSObject().put("session", id).put("error", reason));
    }

    @PluginMethod public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (session == call.getInt("session", 0)) close();
            call.resolve();
        });
    }

    @Override protected void handleOnStop() { background = true; interrupt("unavailable"); }
    @Override protected void handleOnResume() { background = false; }
    @Override protected void handleOnDestroy() { close(); }
}
