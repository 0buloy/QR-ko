package com.qrko.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Saves PNG pictures where the phone's gallery shows them, in an album called "QR ko". */
final class ImageSaver {

    static final String ALBUM = "QR ko";

    private ImageSaver() {}

    static void save(Context context, String name, byte[] png) throws IOException {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            saveToMediaStore(context.getContentResolver(), name, png);
        } else {
            saveToPicturesFolder(context, name, png);
        }
    }

    @androidx.annotation.RequiresApi(Build.VERSION_CODES.Q)
    private static void saveToMediaStore(ContentResolver resolver, String name, byte[] png) throws IOException {
        ContentValues values = new ContentValues();
        values.put(MediaStore.Images.Media.DISPLAY_NAME, name);
        values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
        values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/" + ALBUM);
        // Hidden from other apps until it is completely written.
        values.put(MediaStore.Images.Media.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IOException("The gallery did not accept the picture");
        try {
            try (OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) throw new IOException("The gallery did not open the picture");
                out.write(png);
            }
            values.clear();
            values.put(MediaStore.Images.Media.IS_PENDING, 0);
            resolver.update(uri, values, null, null);
        } catch (IOException | RuntimeException e) {
            resolver.delete(uri, null, null);
            throw e;
        }
    }

    /** Android 9 and older. Needs the storage permission. */
    private static void saveToPicturesFolder(Context context, String name, byte[] png) throws IOException {
        File pictures = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES);
        File album = new File(pictures, ALBUM);
        if (!album.isDirectory() && !album.mkdirs()) throw new IOException("Could not create the album folder");
        String base = name.replaceFirst("\\.png$", "");
        File file = new File(album, name);
        for (int i = 1; file.exists(); i++) file = new File(album, base + " (" + i + ").png");
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(png);
        }
        MediaScannerConnection.scanFile(context, new String[] { file.getPath() }, new String[] { "image/png" }, null);
    }
}
