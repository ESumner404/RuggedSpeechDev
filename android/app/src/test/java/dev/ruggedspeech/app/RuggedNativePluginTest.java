package dev.ruggedspeech.app;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class RuggedNativePluginTest {
    @Test
    public void aFileNameKeepsNoFolderAndNothingSpecial() {
        assertEquals("backup.mwbackup", RuggedNativePlugin.safeFileName("backup.mwbackup", "x.txt"));
        assertEquals("evil_name.csv", RuggedNativePlugin.safeFileName("evil/name.csv", "x.txt"));
        assertEquals("_.._.passwd", RuggedNativePlugin.safeFileName("..\\..\\.passwd", "x.txt"));
        assertEquals("x.txt", RuggedNativePlugin.safeFileName("   ", "x.txt"));
        assertEquals("x.txt", RuggedNativePlugin.safeFileName(null, "x.txt"));
        assertEquals(100, RuggedNativePlugin.safeFileName("a".repeat(300), "x.txt").length());
    }
}
