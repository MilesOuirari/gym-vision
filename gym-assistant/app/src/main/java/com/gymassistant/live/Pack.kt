package com.gymassistant.live

import android.app.ActivityManager
import android.content.Context
import com.gymassistant.talk.LiveVoice
import com.gymassistant.talk.Thinker
import java.io.File

/** The models that are not part of the app but fetched when somebody wants them. */
enum class Pack(private val folder: String, val event: String, val parts: List<LiveFiles.Part>) {
    /** LFM3-Audio-2B: hears and speaks by itself, in English. */
    VOICE("live", "live_files", LiveFiles.PARTS),
    /** Gemma 4 E2B: understands questions in all the app's languages. */
    MIND(
        "mind", "think_files",
        listOf(
            LiveFiles.Part(
                "gemma-4-E2B-it-Q4_0.gguf",
                // One published version, so that the checksum stays right.
                "https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF/resolve/2a8538c2e2d4687953a86c422c7c623cfd022880/gemma-4-E2B-it-Q4_0.gguf",
                2_841_481_184, "8e30dff3ac4c8434c49a7036fa15564bdbb6044e42bf04550bf1a096ad7e6a52",
            ),
        ),
    );

    // Not part of a backup, and gone with the app.
    fun files(context: Context) = LiveFiles(File(context.noBackupFilesDir, folder), parts)

    fun isPossible(context: Context): Boolean = when (this) {
        VOICE -> LiveVoice.isPossible()
        MIND -> Thinker.isPossible() && enough(memory(context))
    }

    companion object {
        private fun memory(context: Context): Long =
            ActivityManager.MemoryInfo().also { context.getSystemService(ActivityManager::class.java)?.getMemoryInfo(it) }.totalMem

        /** Gemma takes about 2.3 GB of it. A phone sold with 8 GB reports a little over 7. */
        internal fun enough(total: Long): Boolean = total >= 6_800_000_000
    }
}
