package com.qrko.app;

import android.Manifest;
import android.os.Build;
import android.util.Base64;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Lets the web side of the app save a picture to the gallery. Used by src/lib/saveImage.ts. */
@CapacitorPlugin(
    name = "SaveImage",
    permissions = @Permission(alias = "storage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
)
public class SaveImagePlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        // Android 10 and newer let an app add its own pictures without permission.
        boolean allowed =
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q || getPermissionState("storage") == PermissionState.GRANTED;
        if (allowed) write(call);
        else requestPermissionForAlias("storage", call, "afterPermission");
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (getPermissionState("storage") == PermissionState.GRANTED) write(call);
        else call.reject("Storage permission was not given");
    }

    private void write(PluginCall call) {
        String name = call.getString("name");
        String data = call.getString("data");
        if (name == null || data == null) {
            call.reject("A name and data are required");
            return;
        }
        try {
            ImageSaver.save(getContext(), name, Base64.decode(data, Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) {
            call.reject("The picture could not be saved", e);
        }
    }
}
