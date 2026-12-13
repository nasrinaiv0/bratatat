package com.nasrinai.bratatat;

import android.Manifest;
import android.app.ActivityManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;
import android.os.PowerManager;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.view.WindowManager;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** OS services unavailable or restricted inside a mobile WebView. */
@CapacitorPlugin(name = "VoltMobile", permissions = {
    @Permission(strings = { Manifest.permission.ACCESS_LOCAL_NETWORK }, alias = "lan")
})
public class VoltMobile extends Plugin {
    private static final String VAULT = "bratatat.session";
    private static final int STRONG = BiometricManager.Authenticators.BIOMETRIC_STRONG;
    private AudioFocusRequest focusRequest;
    private boolean playing;
    private boolean audioWanted;

    private SharedPreferences vault() {
        return getContext().getSharedPreferences(VAULT, Context.MODE_PRIVATE);
    }

    private boolean canLock() {
        return BiometricManager.from(getContext()).canAuthenticate(STRONG) == BiometricManager.BIOMETRIC_SUCCESS;
    }

    @PluginMethod
    public void sessionInfo(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", vault().contains("sealed"));
        result.put("locked", vault().getBoolean("locked", false));
        result.put("biometric", canLock());
        call.resolve(result);
    }

    private static SecretKey key(boolean locked, boolean create) throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        String alias = VAULT + (locked ? ".biometric" : ".plain");
        if (store.containsAlias(alias)) return (SecretKey) store.getKey(alias, null);
        if (!create) throw new IllegalStateException("Missing key");
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        KeyGenParameterSpec.Builder spec = new KeyGenParameterSpec.Builder(alias,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setKeySize(256)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE);
        if (locked) {
            spec.setUserAuthenticationRequired(true).setInvalidatedByBiometricEnrollment(true);
            if (Build.VERSION.SDK_INT >= 30) {
                spec.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
            }
        }
        generator.init(spec.build());
        return generator.generateKey();
    }

    private void finishVault(PluginCall call, Cipher cipher, boolean write, boolean locked) {
        try {
            JSObject result = new JSObject();
            if (write) {
                byte[] data = call.getString("token", "").getBytes(StandardCharsets.UTF_8);
                if (data.length < 24 || data.length > 256) throw new IllegalArgumentException();
                byte[] encrypted = cipher.doFinal(data);
                vault().edit().putBoolean("locked", locked)
                    .putString("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP))
                    .putString("sealed", Base64.encodeToString(encrypted, Base64.NO_WRAP)).apply();
            } else {
                byte[] sealed = Base64.decode(vault().getString("sealed", ""), Base64.NO_WRAP);
                result.put("token", new String(cipher.doFinal(sealed), StandardCharsets.UTF_8));
            }
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Session unavailable. Sign in again.");
        }
    }

    private void processVault(PluginCall call, boolean write) {
        boolean locked = write ? call.getBoolean("locked", false) : vault().getBoolean("locked", false);
        if (!write && !vault().contains("sealed")) {
            call.resolve(new JSObject());
            return;
        }
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            if (write) cipher.init(Cipher.ENCRYPT_MODE, key(locked, true));
            else cipher.init(Cipher.DECRYPT_MODE, key(locked, false),
                new GCMParameterSpec(128, Base64.decode(vault().getString("iv", ""), Base64.NO_WRAP)));
            if (!locked) {
                finishVault(call, cipher, write, false);
                return;
            }
            if (!canLock()) {
                call.reject("Biometric unlock unavailable.");
                return;
            }
            getActivity().runOnUiThread(() -> {
                BiometricPrompt prompt = new BiometricPrompt(getActivity(),
                    ContextCompat.getMainExecutor(getContext()), new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationError(int code, CharSequence message) {
                        call.reject("Biometric unlock canceled.");
                    }

                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult auth) {
                        BiometricPrompt.CryptoObject crypto = auth.getCryptoObject();
                        if (crypto == null || crypto.getCipher() == null) {
                            call.reject("Unable to unlock session.");
                            return;
                        }
                        finishVault(call, crypto.getCipher(), write, true);
                    }
                });
                BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(write ? "Protect BRATATAT sign-in" : "Unlock BRATATAT")
                    .setAllowedAuthenticators(STRONG).setNegativeButtonText("Cancel").build();
                prompt.authenticate(info, new BiometricPrompt.CryptoObject(cipher));
            });
        } catch (Exception e) {
            call.reject("Secure storage unavailable. Sign in again.");
        }
    }

    @PluginMethod
    public void readSession(PluginCall call) {
        processVault(call, false);
    }

    @PluginMethod
    public void writeSession(PluginCall call) {
        processVault(call, true);
    }

    @PluginMethod
    public void removeSession(PluginCall call) {
        vault().edit().clear().apply();
        try {
            KeyStore store = KeyStore.getInstance("AndroidKeyStore");
            store.load(null);
            store.deleteEntry(VAULT + ".plain");
            store.deleteEntry(VAULT + ".biometric");
        } catch (Exception ignored) {
            // The ciphertext and IV were already erased.
        }
        call.resolve();
    }

    @PluginMethod
    public void requestLan(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 37 && getPermissionState("lan") != PermissionState.GRANTED) {
            requestPermissionForAlias("lan", call, "lanResult");
        } else {
            lanResult(call);
        }
    }

    @PermissionCallback
    private void lanResult(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", Build.VERSION.SDK_INT < 37 || getPermissionState("lan") == PermissionState.GRANTED);
        call.resolve(result);
    }

    @PluginMethod
    public void deviceState(PluginCall call) {
        PowerManager manager = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        ActivityManager memory = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        JSObject result = new JSObject();
        result.put("lowMemory", memory.isLowRamDevice());
        result.put("batterySaver", manager.isPowerSaveMode());
        result.put("thermal", Build.VERSION.SDK_INT >= 29 ? manager.getCurrentThermalStatus() : 0);
        result.put("pushConfigured", BuildConfig.PUSH_CONFIGURED);
        call.resolve(result);
    }

    private void audio(boolean allowed) {
        JSObject result = new JSObject();
        result.put("allowed", allowed);
        notifyListeners("audioFocus", result);
    }

    private void focus(boolean acquire) {
        AudioManager manager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (acquire && focusRequest == null) {
            focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                .setOnAudioFocusChangeListener(change -> audio(change == AudioManager.AUDIOFOCUS_GAIN))
                .setWillPauseWhenDucked(true).build();
            audio(manager.requestAudioFocus(focusRequest) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED);
        } else if (!acquire && focusRequest != null) {
            manager.abandonAudioFocusRequest(focusRequest);
            focusRequest = null;
        }
    }

    @PluginMethod
    public void gameMode(PluginCall call) {
        playing = call.getBoolean("active", false);
        audioWanted = playing && call.getBoolean("audio", true);
        getActivity().runOnUiThread(() -> {
            if (playing) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            focus(audioWanted);
            call.resolve();
        });
    }

    @Override
    protected void handleOnPause() { focus(false); }

    @Override
    protected void handleOnResume() { focus(audioWanted); }

    @Override
    protected void handleOnDestroy() { focus(false); }
}
