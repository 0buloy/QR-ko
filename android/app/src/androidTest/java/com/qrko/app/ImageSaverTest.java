package com.qrko.app;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.filters.SdkSuppress;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
@SdkSuppress(minSdkVersion = Build.VERSION_CODES.Q)
public class ImageSaverTest {

    @Test
    public void savesPictureToTheAlbum() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        ContentResolver resolver = context.getContentResolver();
        ByteArrayOutputStream png = new ByteArrayOutputStream();
        Bitmap.createBitmap(8, 8, Bitmap.Config.ARGB_8888).compress(Bitmap.CompressFormat.PNG, 100, png);
        String name = "QR-ko-test-" + System.currentTimeMillis() + ".png";

        ImageSaver.save(context, name, png.toByteArray());

        String[] columns = { MediaStore.Images.Media._ID, MediaStore.Images.Media.RELATIVE_PATH };
        try (
            Cursor found = resolver.query(
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                columns,
                MediaStore.Images.Media.DISPLAY_NAME + "=?",
                new String[] { name },
                null
            )
        ) {
            assertTrue("listed in the gallery", found.moveToFirst());
            assertEquals("Pictures/QR ko/", found.getString(1));
            Uri uri = ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, found.getLong(0));
            ByteArrayOutputStream saved = new ByteArrayOutputStream();
            try (InputStream in = resolver.openInputStream(uri)) {
                byte[] buffer = new byte[4096];
                for (int n; (n = in.read(buffer)) > 0; ) saved.write(buffer, 0, n);
            }
            resolver.delete(uri, null, null);
            assertArrayEquals(png.toByteArray(), saved.toByteArray());
        }
    }
}
